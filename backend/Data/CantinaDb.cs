using Cantina.Api.Models;
using Microsoft.EntityFrameworkCore;
namespace Cantina.Api.Data;
public class CantinaDb(DbContextOptions<CantinaDb> options) : DbContext(options) {
    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<CantinaSettings> Settings => Set<CantinaSettings>();
    public DbSet<Order> Orders => Set<Order>();
    protected override void OnModelCreating(ModelBuilder model) {
        model.Entity<CantinaSettings>().ToTable("CantinaSettings");
        model.Entity<Order>().HasIndex(o => o.PickupCode).IsUnique();
        model.Entity<Order>().HasIndex(o => new { o.PickupDate, o.PickupTime });
        model.Entity<Account>().HasIndex(a => a.Email).IsUnique();
        model.Entity<Order>().HasOne<Account>().WithMany().HasForeignKey(o => o.AccountId);
        model.Entity<Product>().Property(p => p.Price).HasPrecision(12, 2);
        model.Entity<Order>().Property(o => o.Total).HasPrecision(12, 2);
        model.Entity<OrderItem>().Property(i => i.UnitPrice).HasPrecision(12, 2);
        model.Entity<Order>().HasMany(o => o.Items).WithOne().HasForeignKey("OrderId");
    }
}
