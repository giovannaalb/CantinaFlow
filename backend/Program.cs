using Cantina.Api.Services;
using Cantina.Api.Data;
using Cantina.Api.Models;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using System.Globalization;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using System.Net;

var builder = WebApplication.CreateBuilder(args);
var development = builder.Environment.IsDevelopment();
var publicOrigin = builder.Configuration["PublicOrigin"]?.TrimEnd('/');
if (!development && (!Uri.TryCreate(publicOrigin, UriKind.Absolute, out var originUri) ||
    originUri.Scheme != "https" || originUri.AbsolutePath != "/" ||
    !string.IsNullOrEmpty(originUri.Query) || !string.IsNullOrEmpty(originUri.Fragment) ||
    !string.IsNullOrEmpty(originUri.UserInfo)))
    throw new InvalidOperationException("Configure PublicOrigin com o endereço HTTPS público, sem caminho.");
builder.WebHost.ConfigureKestrel(o => { o.AddServerHeader = false; o.Limits.MaxRequestBodySize = 128 * 1024; });
var keys = builder.Configuration["DataProtection:KeysPath"];
var protection = builder.Services.AddDataProtection().SetApplicationName("Cantina.App");
if (!string.IsNullOrWhiteSpace(keys)) protection.PersistKeysToFileSystem(new DirectoryInfo(keys));
if (!development && string.IsNullOrWhiteSpace(keys))
    throw new InvalidOperationException("Configure DataProtection:KeysPath em um volume persistente e protegido.");
var proxyIp = builder.Configuration["Proxy:KnownIp"];
if (!string.IsNullOrWhiteSpace(proxyIp)) {
    builder.Services.Configure<ForwardedHeadersOptions>(o => {
        o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        o.ForwardLimit = 1;
        o.KnownProxies.Add(IPAddress.Parse(proxyIp));
    });
}
var connection = builder.Configuration.GetConnectionString("Cantina")
    ?? throw new InvalidOperationException("Configure ConnectionStrings:Cantina conforme o README.");
builder.Services.AddDbContext<CantinaDb>(options => options.UseNpgsql(connection));
builder.Services.AddScoped<IPasswordHasher<Account>, PasswordHasher<Account>>();
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(options => {
    options.Cookie.Name = "Cantina.Session";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = development ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
    options.Events.OnValidatePrincipal = async ctx => {
        var id = ctx.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
        var db = ctx.HttpContext.RequestServices.GetRequiredService<CantinaDb>();
        var role = ctx.Principal?.FindFirstValue(ClaimTypes.Role);
        if (!Guid.TryParse(id, out var accountId) || !await db.Accounts.AsNoTracking().AnyAsync(a => a.Id == accountId && a.Role == role)) {
            ctx.RejectPrincipal(); await ctx.HttpContext.SignOutAsync();
        }
    };
    options.ExpireTimeSpan = TimeSpan.FromHours(8);
    options.SlidingExpiration = false;
    options.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = 401; return Task.CompletedTask; };
    options.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = 403; return Task.CompletedTask; };
});
builder.Services.AddAuthorization();
builder.Services.AddSingleton<OrderEvents>();
builder.Services.AddRateLimiter(options => {
    options.RejectionStatusCode = 429;
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "local", _ => new FixedWindowRateLimiterOptions {
            PermitLimit = 12, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy("orders", context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? context.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy("stream", context => RateLimitPartition.GetConcurrencyLimiter(
        context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous",
        _ => new ConcurrencyLimiterOptions { PermitLimit = 4, QueueLimit = 0 }));
});
var app = builder.Build();
if (!string.IsNullOrWhiteSpace(proxyIp)) app.UseForwardedHeaders();
app.Use(async (ctx, next) => {
    var headers = ctx.Response.Headers;
    headers["X-Content-Type-Options"] = "nosniff";
    headers["X-Frame-Options"] = "DENY";
    headers["Referrer-Policy"] = "no-referrer";
    headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    if (!development) {
        headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
        if (!ctx.Request.IsHttps || !string.Equals($"https://{ctx.Request.Host}", publicOrigin, StringComparison.OrdinalIgnoreCase)) {
            ctx.Response.StatusCode = 400; await ctx.Response.WriteAsJsonAsync(new {message="Use o endereço HTTPS oficial."}); return;
        }
        headers["Strict-Transport-Security"] = "max-age=31536000";
    }
    if (ctx.Request.Path.StartsWithSegments("/api")) {
        headers.CacheControl = "no-store";
        if (!HttpMethods.IsGet(ctx.Request.Method) && !HttpMethods.IsHead(ctx.Request.Method)) {
            var origin = ctx.Request.Headers.Origin.ToString();
            if (ctx.Request.Headers["X-Cantina-Request"] != "1" ||
                (!development && origin.Length > 0 && !string.Equals(origin, publicOrigin, StringComparison.OrdinalIgnoreCase))) {
                ctx.Response.StatusCode = 403; await ctx.Response.WriteAsJsonAsync(new {message="Requisição não autorizada."}); return;
            }
        }
    }
    await next();
});
app.UseExceptionHandler(error => error.Run(async ctx => {
    ctx.Response.StatusCode = 500;
    ctx.Response.Headers.CacheControl = "no-store";
    await ctx.Response.WriteAsJsonAsync(new { message = "O servidor encontrou um erro. Tente novamente ou informe o código de atendimento.", traceId = ctx.TraceIdentifier });
}));
app.UseStaticFiles(new StaticFileOptions { OnPrepareResponse = ctx => {
    if (ctx.File.Name == "index.html") ctx.Context.Response.Headers.CacheControl = "no-cache";
}});
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
using (var scope = app.Services.CreateScope()) {
    var db = scope.ServiceProvider.GetRequiredService<CantinaDb>();
    await db.Database.EnsureCreatedAsync();
    // Upgrade local V3 without deleting existing orders.
    await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS "Accounts" (
            "Id" uuid PRIMARY KEY, "Name" text NOT NULL, "Email" text NOT NULL,
            "PasswordHash" text NOT NULL, "Role" text NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_Accounts_Email" ON "Accounts" ("Email");
        ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "AccountId" uuid NULL REFERENCES "Accounts" ("Id");
        CREATE INDEX IF NOT EXISTS "IX_Orders_AccountId" ON "Orders" ("AccountId");
        ALTER TABLE "Products" ADD COLUMN IF NOT EXISTS "Available" boolean NOT NULL DEFAULT true;
        ALTER TABLE "Products" ADD COLUMN IF NOT EXISTS "Stock" integer NOT NULL DEFAULT 30;
        ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "StockReserved" boolean NOT NULL DEFAULT false;
        ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "Status" text NOT NULL DEFAULT 'Received';
        ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "PickupDate" text NULL;
        ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "PickupCode" text NULL;
        ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "PaymentStatus" text NOT NULL DEFAULT 'Legacy';
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_Orders_PickupCode" ON "Orders" ("PickupCode");
        CREATE INDEX IF NOT EXISTS "IX_Orders_PickupDate_PickupTime" ON "Orders" ("PickupDate", "PickupTime");
        CREATE TABLE IF NOT EXISTS "CantinaSettings" (
            "Id" integer PRIMARY KEY, "Open" boolean NOT NULL, "Days" text NOT NULL,
            "OpensAt" text NOT NULL, "ClosesAt" text NOT NULL, "SlotMinutes" integer NOT NULL,
            "Capacity" integer NOT NULL, "Pix" boolean NOT NULL, "Cash" boolean NOT NULL, "Card" boolean NOT NULL);
        INSERT INTO "CantinaSettings" ("Id", "Open", "Days", "OpensAt", "ClosesAt", "SlotMinutes", "Capacity", "Pix", "Cash", "Card")
        VALUES (1, true, '1,2,3,4,5', '20:30', '20:55', 5, 10, true, true, true) ON CONFLICT ("Id") DO NOTHING;
        """);
    var adminEmail = builder.Configuration["Admin:Email"]?.Trim().ToLowerInvariant();
    var adminPassword = builder.Configuration["Admin:Password"];
    if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrEmpty(adminPassword)) {
        if (!ValidEmail(adminEmail) || adminPassword.Length is < 12 or > 128) throw new InvalidOperationException("Configure um e-mail válido e senha administrativa de 12 a 128 caracteres.");
        var account = await db.Accounts.SingleOrDefaultAsync(a => a.Email == adminEmail);
        if (account is null) {
            account = new Account { Id = Guid.NewGuid(), Name = "Administrador", Email = adminEmail, Role = "Admin" };
            account.PasswordHash = scope.ServiceProvider.GetRequiredService<IPasswordHasher<Account>>().HashPassword(account, adminPassword);
            db.Accounts.Add(account); await db.SaveChangesAsync();
        } else if (account.Role != "Admin") throw new InvalidOperationException("O e-mail administrativo já pertence a um cliente. Escolha outro.");
    }
    if (!await db.Products.AnyAsync()) {
        var json = await File.ReadAllTextAsync(Path.Combine(app.Environment.ContentRootPath, "Data", "products.json"));
        var products = JsonSerializer.Deserialize<List<Product>>(json, new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        db.Products.AddRange(products);
        await db.SaveChangesAsync();
    }
    // Explicit seed IDs do not advance the PostgreSQL identity sequence.
    // Preserve a sequence that is already ahead of the largest ID.
    await using var sequenceTx = await db.Database.BeginTransactionAsync();
    await db.Database.ExecuteSqlRawAsync("""
        LOCK TABLE "Products" IN SHARE ROW EXCLUSIVE MODE;
        SELECT setval(pg_get_serial_sequence('"Products"', 'Id'),
            GREATEST(COALESCE(MAX("Id"), 0)::bigint + 1,
                nextval(pg_get_serial_sequence('"Products"', 'Id'))), false)
        FROM "Products";
        """);
    await sequenceTx.CommitAsync();
}
app.MapGet("/api/health", async (CantinaDb db) => await db.Database.CanConnectAsync()
    ? Results.Ok(new { status = "ok", database = "connected", version = "9" }) : Results.StatusCode(503));
app.MapGet("/api/products", async (CantinaDb db) => await db.Products.AsNoTracking().Where(p => p.Available).OrderBy(p => p.Id).ToListAsync());
app.MapPost("/api/auth/register", Register).RequireRateLimiting("auth");
app.MapPost("/api/auth/login", Login).RequireRateLimiting("auth");
app.MapPost("/api/auth/logout", async (HttpContext ctx) => { await ctx.SignOutAsync(); return Results.Ok(new { message = "Sessão encerrada." }); });
app.MapGet("/api/auth/me", (ClaimsPrincipal user) => Results.Ok(new { id = AccountId(user), name = user.Identity!.Name, email = user.FindFirstValue(ClaimTypes.Email), role = user.FindFirstValue(ClaimTypes.Role) })).RequireAuthorization();
app.MapGet("/api/orders/events", (HttpContext ctx, OrderEvents events) =>
    events.Stream(ctx, AccountId(ctx.User), ctx.User.IsInRole("Admin")))
    .RequireAuthorization(p => p.RequireRole("Customer", "Admin")).RequireRateLimiting("stream");
app.MapGet("/api/pickup", GetPickup);
app.MapGet("/api/admin/settings", async (CantinaDb db) => Results.Ok(await db.Settings.AsNoTracking().SingleAsync(x => x.Id == 1))).RequireAuthorization(p => p.RequireRole("Admin"));
app.MapPut("/api/admin/settings", SaveSettings).RequireAuthorization(p => p.RequireRole("Admin"));
app.MapPatch("/api/admin/orders/{id:guid}/payment", UpdatePayment).RequireAuthorization(p => p.RequireRole("Admin"));
app.MapPost("/api/orders", CreateOrder).RequireAuthorization(p => p.RequireRole("Customer")).RequireRateLimiting("orders");
app.MapGet("/api/orders", async (ClaimsPrincipal user, CantinaDb db) => {
    var id = AccountId(user);
    var orders = await db.Orders.AsNoTracking().Include(o => o.Items).Where(o => o.AccountId == id).OrderByDescending(o => o.CreatedAt).ToListAsync();
    return Results.Ok(orders.Select(o => ToResponse(o)));
}).RequireAuthorization(p => p.RequireRole("Customer"));
app.MapGet("/api/admin/orders", async (CantinaDb db) => {
    var orders = await db.Orders.AsNoTracking().Include(o => o.Items).OrderByDescending(o => o.CreatedAt).ToListAsync();
    return Results.Ok(orders.Select(o => ToResponse(o, false)));
}).RequireAuthorization(p => p.RequireRole("Admin"));
app.MapPatch("/api/admin/orders/{id:guid}/status", async (Guid id, StatusInput input, CantinaDb db, OrderEvents events) => {
    await using var tx = await db.Database.BeginTransactionAsync();
    var current = await db.Orders.AsNoTracking().SingleOrDefaultAsync(o => o.Id == id);
    if (current is null) return Results.NotFound(new { message = "Pedido não encontrado." });
    var allowed = current.Status switch {
        "Received" => new[] { "Preparing", "Cancelled" },
        "Preparing" => new[] { "Ready", "Cancelled" },
        "Ready" => new[] { "Delivered", "Cancelled" },
        _ => Array.Empty<string>()
    };
    if (input.Status is null || !allowed.Contains(input.Status))
        return Results.BadRequest(new { message = "Transição de status não permitida." });
    if (input.Status == "Delivered" && current.PickupCode is not null &&
        (current.PaymentStatus != "Paid" || !string.Equals(current.PickupCode, input.PickupCode?.Trim(), StringComparison.OrdinalIgnoreCase)))
        return Results.BadRequest(new { message = "Confirme o pagamento e informe o código de retirada correto." });
    var financial = input.Status == "Cancelled" ? CancelPayment(current.PaymentStatus) : current.PaymentStatus;
    var changed = await db.Orders.Where(o => o.Id == id && o.Status == current.Status && o.PaymentStatus == current.PaymentStatus)
        .ExecuteUpdateAsync(setters => setters.SetProperty(o => o.Status, input.Status!).SetProperty(o => o.PaymentStatus, financial));
    if (changed != 1) return Results.Conflict(new { message = "O pedido foi alterado. Atualize a lista." });
    if (input.Status == "Cancelled" && current.StockReserved) {
        var items = await db.Orders.Where(o => o.Id == id).SelectMany(o => o.Items).OrderBy(i => i.ProductId).ToListAsync();
        foreach (var item in items) await db.Products.Where(p => p.Id == item.ProductId).ExecuteUpdateAsync(setters => setters.SetProperty(p => p.Stock, p => p.Stock + item.Quantity));
    }
    await tx.CommitAsync();
    events.Publish(current.AccountId);
    var updated = await db.Orders.AsNoTracking().Include(o => o.Items).SingleAsync(o => o.Id == id);
    return Results.Ok(ToResponse(updated, false));
}).RequireAuthorization(p => p.RequireRole("Admin"));
app.MapPatch("/api/orders/{id:guid}/cancel", async (Guid id, ClaimsPrincipal user, CantinaDb db, OrderEvents events) => {
    var accountId = AccountId(user);
    await using var tx = await db.Database.BeginTransactionAsync();
    var current = await db.Orders.AsNoTracking().SingleOrDefaultAsync(o => o.Id == id && o.AccountId == accountId);
    if (current is null) return Results.NotFound(new { message = "Pedido não encontrado." });
    if (current.Status != "Received") return Results.Conflict(new { message = "Só é possível cancelar antes do início do preparo. Se necessário, fale com a cantina." });
    var financial = CancelPayment(current.PaymentStatus);
    var changed = await db.Orders.Where(o => o.Id == id && o.AccountId == accountId && o.Status == "Received" && o.PaymentStatus == current.PaymentStatus)
        .ExecuteUpdateAsync(setters => setters.SetProperty(o => o.Status, "Cancelled").SetProperty(o => o.PaymentStatus, financial));
    if (changed != 1) return Results.Conflict(new { message = "O pedido mudou de status. Confira a lista atualizada." });
    if (current.StockReserved) {
        var items = await db.Orders.Where(o => o.Id == id).SelectMany(o => o.Items).OrderBy(i => i.ProductId).ToListAsync();
        foreach (var item in items) await db.Products.Where(p => p.Id == item.ProductId).ExecuteUpdateAsync(setters => setters.SetProperty(p => p.Stock, p => p.Stock + item.Quantity));
    }
    await tx.CommitAsync();
    events.Publish(accountId);
    var updated = await db.Orders.AsNoTracking().Include(o => o.Items).SingleAsync(o => o.Id == id);
    return Results.Ok(ToResponse(updated));
}).RequireAuthorization(p => p.RequireRole("Customer"));
app.MapGet("/api/admin/products", async (CantinaDb db) => await db.Products.AsNoTracking().OrderBy(p => p.Id).ToListAsync()).RequireAuthorization(p => p.RequireRole("Admin"));
app.MapPost("/api/admin/products", (ProductInput input, CantinaDb db) => SaveProduct(null, input, db)).RequireAuthorization(p => p.RequireRole("Admin"));
app.MapPut("/api/admin/products/{id:int}", (int id, ProductInput input, CantinaDb db) => SaveProduct(id, input, db)).RequireAuthorization(p => p.RequireRole("Admin"));
// Preserve real API 404s instead of returning the React index for unknown API paths.
app.MapFallback("/api/{**path}", () => Results.NotFound(new {message="Rota da API não encontrada."}));
app.MapFallbackToFile("index.html", new StaticFileOptions { OnPrepareResponse = ctx => ctx.Context.Response.Headers.CacheControl = "no-cache" });
app.Run();
static async Task<IResult> SaveProduct(int? id, ProductInput input, CantinaDb db) {
    if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Length > 100 || input.Description is null || input.Description.Length > 500 || input.Price is null or <= 0 or > 10000 || decimal.Round(input.Price.Value, 2) != input.Price.Value || input.Stock is null or < 0 or > 100000 || !new[]{"Lanches","Bebidas","Doces","Refeições"}.Contains(input.Category) || input.Image is null || input.Image.Length > 2000 || !Uri.TryCreate(input.Image, UriKind.Absolute, out var uri) || uri.Scheme != "https") return Results.BadRequest(new {message="Confira os campos e informe uma URL HTTPS para a foto."});
    await using var tx = await db.Database.BeginTransactionAsync();
    Product? p = id is null ? new Product() : await db.Products.FromSqlInterpolated($"SELECT * FROM \"Products\" WHERE \"Id\" = {id.Value} FOR UPDATE").SingleOrDefaultAsync();
    if (p is null) return Results.NotFound();
    p.Name=input.Name.Trim(); p.Description=input.Description.Trim(); p.Price=input.Price.Value; p.Category=input.Category!; p.Image=input.Image; p.Popular=input.Popular; p.Available=input.Available; p.Stock=input.Stock.Value;
    if (id is null) db.Products.Add(p);
    try { await db.SaveChangesAsync(); await tx.CommitAsync(); }
    catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "23505" }) {
        await tx.RollbackAsync();
        return Results.Conflict(new { message = "Conflito ao gerar o código do produto. Reinicie a API e tente novamente." });
    }
    return Results.Ok(p);
}

static async Task<IResult> CreateOrder(OrderInput input, CantinaDb db, ClaimsPrincipal user, OrderEvents events) {
    var accountId = AccountId(user);
    if (input.Id == Guid.Empty || string.IsNullOrWhiteSpace(input.Customer) || input.Customer.Length > 100 ||
        !TryDate(input.PickupDate, out var date) || !TryTime(input.PickupTime, out var time) || input.Items is null ||
        input.Items.Count is < 1 or > 50 || input.Items.Any(i => i is null || i.Quantity is < 1 or > 99) ||
        input.Items.Select(i => i.ProductId).Distinct().Count() != input.Items.Count)
        return Results.BadRequest(new { message = "Confira o nome, horário, pagamento e quantidades (1 a 99)." });
    await using var tx = await db.Database.BeginTransactionAsync();
    await LockSchedule(db);
    var existing = await db.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == input.Id);
    if (existing != null) return existing.AccountId == accountId ? Results.Ok(ToResponse(existing)) : Results.Conflict(new { message = "Código de pedido indisponível." });
    var settings = await db.Settings.AsNoTracking().SingleAsync(x => x.Id == 1);
    var now = LocalNow();
    if (!ValidSlot(settings, date, time, now) || !PaymentMethods(settings).Contains(input.Payment))
        return Results.BadRequest(new { message = "Horário ou pagamento indisponível. Atualize as opções." });
    var booked = await db.Orders.CountAsync(o => o.PickupDate == input.PickupDate && o.PickupTime == input.PickupTime && o.Status != "Cancelled");
    if (booked >= settings.Capacity) return Results.Conflict(new { message = "Este horário lotou. Escolha outro horário." });
    var order = new Order { Id = input.Id, AccountId = accountId, CreatedAt = DateTime.UtcNow, Customer = input.Customer.Trim(), PickupDate = input.PickupDate, PickupTime = input.PickupTime!, Payment = input.Payment!, PaymentStatus = "Pending", PickupCode = Convert.ToHexString(RandomNumberGenerator.GetBytes(4)), StockReserved = true };
    foreach (var item in input.Items.OrderBy(i => i.ProductId)) {
        var changed = await db.Products.Where(p => p.Id == item.ProductId && p.Available && p.Stock >= item.Quantity).ExecuteUpdateAsync(setters => setters.SetProperty(p => p.Stock, p => p.Stock - item.Quantity));
        if (changed != 1) { await tx.RollbackAsync(); return Results.Conflict(new { message = "Estoque insuficiente ou produto indisponível. Confira o carrinho." }); }
        var p = await db.Products.AsNoTracking().SingleAsync(p => p.Id == item.ProductId);
        order.Items.Add(new OrderItem { ProductId = p.Id, ProductName = p.Name, UnitPrice = p.Price, Quantity = item.Quantity });
    }
    order.Total = order.Items.Sum(i => i.UnitPrice * i.Quantity);
    db.Orders.Add(order);
    try { await db.SaveChangesAsync(); await tx.CommitAsync(); }
    catch (DbUpdateException) { await tx.RollbackAsync(); return Results.Conflict(new {message="Pedido não registrado. Atualize e tente novamente."}); }
    events.Publish(order.AccountId);
    return Results.Ok(ToResponse(order));
}
static object ToResponse(Order o, bool exposePickupCode = true) => new { o.Id, o.CreatedAt, o.Customer, o.PickupTime, o.PickupDate, PickupCode = exposePickupCode ? o.PickupCode : null, HasPickupCode = o.PickupCode != null, o.Payment, o.PaymentStatus, o.Total, o.Status,
    Items = o.Items.Select(i => new { i.Quantity, Product = new { Id = i.ProductId, Name = i.ProductName, Price = i.UnitPrice, Description = "", Category = "Lanches", Image = "" } }) };

static Guid AccountId(ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
static bool ValidEmail(string email) => email.Length <= 254 && System.Net.Mail.MailAddress.TryCreate(email, out var address) && address.Address == email;
static object PublicAccount(Account a) => new { a.Id, a.Name, a.Email, a.Role };
static async Task SignIn(HttpContext ctx, Account a) {
    var identity = new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier, a.Id.ToString()), new Claim(ClaimTypes.Name, a.Name), new Claim(ClaimTypes.Email, a.Email), new Claim(ClaimTypes.Role, a.Role) }, CookieAuthenticationDefaults.AuthenticationScheme);
    await ctx.SignInAsync(new ClaimsPrincipal(identity));
}
static async Task<IResult> Register(RegisterInput input, CantinaDb db, IPasswordHasher<Account> hasher, HttpContext ctx) {
    var email = input.Email?.Trim().ToLowerInvariant() ?? "";
    var name = input.Name?.Trim() ?? "";
    if (name.Length is < 2 or > 100 || !ValidEmail(email) || input.Password is null || input.Password.Length is < 8 or > 128)
        return Results.BadRequest(new { message = "Informe nome, e-mail válido e senha de 8 a 128 caracteres." });
    if (await db.Accounts.AnyAsync(a => a.Email == email)) return Results.Conflict(new { message = "Não foi possível cadastrar este e-mail." });
    var a = new Account { Id = Guid.NewGuid(), Name = name, Email = email, Role = "Customer" };
    a.PasswordHash = hasher.HashPassword(a, input.Password);
    db.Accounts.Add(a);
    try { await db.SaveChangesAsync(); } catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "23505" }) { return Results.Conflict(new { message = "Não foi possível cadastrar este e-mail." }); }
    await SignIn(ctx, a); return Results.Ok(PublicAccount(a));
}
static async Task<IResult> Login(LoginInput input, CantinaDb db, IPasswordHasher<Account> hasher, HttpContext ctx) {
    var email = input.Email?.Trim().ToLowerInvariant() ?? "";
    if (!ValidEmail(email) || input.Password is null || input.Password.Length > 128) return Results.Unauthorized();
    var a = await db.Accounts.SingleOrDefaultAsync(a => a.Email == email);
    if (a is null) { hasher.HashPassword(new Account(), input.Password); return Results.Unauthorized(); }
    var result = hasher.VerifyHashedPassword(a, a.PasswordHash, input.Password);
    if (result == PasswordVerificationResult.Failed) return Results.Unauthorized();
    if (result == PasswordVerificationResult.SuccessRehashNeeded) { a.PasswordHash = hasher.HashPassword(a, input.Password); await db.SaveChangesAsync(); }
    await SignIn(ctx, a); return Results.Ok(PublicAccount(a));
}

// Serialize reservations and settings changes across API instances.
static Task LockSchedule(CantinaDb db) => db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(83712008)");
static DateTime LocalNow() => TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo"));
static bool TryDate(string? s, out DateOnly d) => DateOnly.TryParseExact(s, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out d);
static bool TryTime(string? s, out TimeOnly t) => TimeOnly.TryParseExact(s, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out t);
static string DateKey(DateOnly d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
static string TimeKey(TimeOnly t) => t.ToString("HH:mm", CultureInfo.InvariantCulture);
static string[] PaymentMethods(CantinaSettings s) => new[] { s.Pix ? "Pix" : null, s.Cash ? "Dinheiro na retirada" : null, s.Card ? "Cartão na retirada" : null }.OfType<string>().ToArray();
static bool ValidSlot(CantinaSettings s, DateOnly date, TimeOnly time, DateTime now) {
    var today = DateOnly.FromDateTime(now);
    return s.Open && date >= today && date <= today.AddDays(6) && s.Days.Split(',').Contains(((int)date.DayOfWeek).ToString()) &&
        TryTime(s.OpensAt, out var start) && TryTime(s.ClosesAt, out var end) && time >= start && time < end &&
        (time.ToTimeSpan() - start.ToTimeSpan()).TotalMinutes % s.SlotMinutes == 0 && date.ToDateTime(time) > now;
}
static async Task<IResult> GetPickup(CantinaDb db) {
    var s = await db.Settings.AsNoTracking().SingleAsync(x => x.Id == 1);
    var now = LocalNow(); var today = DateOnly.FromDateTime(now);
    var dates = Enumerable.Range(0, 7).Select(i => DateKey(today.AddDays(i))).ToArray();
    var booked = await db.Orders.AsNoTracking().Where(o => o.PickupDate != null && o.Status != "Cancelled" && dates.Contains(o.PickupDate))
        .GroupBy(o => new { o.PickupDate, o.PickupTime }).Select(g => new { g.Key.PickupDate, g.Key.PickupTime, Count = g.Count() }).ToListAsync();
    var counts = booked.ToDictionary(x => (x.PickupDate, x.PickupTime), x => x.Count);
    var slots = new List<object>();
    if (TryTime(s.OpensAt, out var start) && TryTime(s.ClosesAt, out var end)) {
        for (int d = 0; d < 7; d++) {
            var date = today.AddDays(d);
            for (int minute = start.Hour * 60 + start.Minute; minute < end.Hour * 60 + end.Minute; minute += s.SlotMinutes) {
                var time = new TimeOnly(minute / 60, minute % 60);
                if (!ValidSlot(s, date, time, now)) continue;
                var day = DateKey(date); var hour = TimeKey(time);
                slots.Add(new { date = day, time = hour, remaining = Math.Max(0, s.Capacity - counts.GetValueOrDefault((day, hour))) });
            }
        }
    }
    return Results.Ok(new { open = s.Open, slots, payments = PaymentMethods(s) });
}
static async Task<IResult> SaveSettings(SettingsInput input, CantinaDb db) {
    var days = input.Days?.Split(',') ?? Array.Empty<string>();
    if (days.Length == 0 || days.Any(d => !new[]{"0","1","2","3","4","5","6"}.Contains(d)) ||
        !TryTime(input.OpensAt, out var start) || !TryTime(input.ClosesAt, out var end) || start >= end ||
        input.SlotMinutes is < 5 or > 120 || input.Capacity is < 1 or > 500 || !(input.Pix || input.Cash || input.Card))
        return Results.BadRequest(new { message = "Confira dias, horários, intervalo, capacidade e formas de pagamento." });
    await using var tx = await db.Database.BeginTransactionAsync(); await LockSchedule(db);
    var s = await db.Settings.SingleAsync(x => x.Id == 1);
    s.Open = input.Open; s.Days = string.Join(",", days.Distinct().OrderBy(d => d)); s.OpensAt = TimeKey(start); s.ClosesAt = TimeKey(end);
    s.SlotMinutes = input.SlotMinutes; s.Capacity = input.Capacity; s.Pix = input.Pix; s.Cash = input.Cash; s.Card = input.Card;
    await db.SaveChangesAsync(); await tx.CommitAsync(); return Results.Ok(s);
}
static string CancelPayment(string status) => status switch { "Paid" => "RefundPending", "Pending" => "Cancelled", _ => status };
static async Task<IResult> UpdatePayment(Guid id, PaymentInput input, CantinaDb db, OrderEvents events) {
    var o = await db.Orders.AsNoTracking().SingleOrDefaultAsync(o => o.Id == id);
    if (o is null) return Results.NotFound(new { message = "Pedido não encontrado." });
    var allowed = (o.Status != "Cancelled" && o.PaymentStatus == "Pending" && input.Status == "Paid") ||
        (o.Status == "Cancelled" && o.PaymentStatus == "RefundPending" && input.Status == "Refunded");
    if (!allowed) return Results.BadRequest(new { message = "Alteração financeira não permitida." });
    var changed = await db.Orders.Where(x => x.Id == id && x.Status == o.Status && x.PaymentStatus == o.PaymentStatus)
        .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.PaymentStatus, input.Status!));
    if (changed != 1) return Results.Conflict(new { message = "O pedido foi alterado. Atualize a lista." });
    events.Publish(o.AccountId);
    return Results.Ok(ToResponse(await db.Orders.AsNoTracking().Include(x => x.Items).SingleAsync(x => x.Id == id), false));
}
