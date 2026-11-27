using System.Collections.Concurrent;
using System.Threading.Channels;

namespace Cantina.Api.Services;

// In-process invalidation only: clients still fetch authorized data from the API.
public sealed class OrderEvents {
    private sealed record Listener(Guid AccountId, bool Admin, Channel<byte> Channel);
    private readonly ConcurrentDictionary<Guid, Listener> listeners = new();
    public void Publish(Guid? accountId) {
        foreach (var listener in listeners.Values)
            if (listener.Admin || (accountId.HasValue && listener.AccountId == accountId.Value))
                listener.Channel.Writer.TryWrite(1);
    }
    public async Task Stream(HttpContext context, Guid accountId, bool admin) {
        var key = Guid.NewGuid();
        var channel = Channel.CreateBounded<byte>(new BoundedChannelOptions(1) { FullMode = BoundedChannelFullMode.DropOldest });
        listeners[key] = new Listener(accountId, admin, channel);
        using var lifetime = CancellationTokenSource.CreateLinkedTokenSource(context.RequestAborted);
        lifetime.CancelAfter(TimeSpan.FromMinutes(2)); // Reconnect periodically to revalidate cookie.
        var token = lifetime.Token;
        try {
            context.Response.ContentType = "text/event-stream";
            context.Response.Headers.CacheControl = "no-store, no-transform";
            context.Response.Headers["X-Accel-Buffering"] = "no";
            await context.Response.WriteAsync("retry: 3000\n\n", token);
            await context.Response.Body.FlushAsync(token);
            while (!token.IsCancellationRequested) {
                using var heartbeat = CancellationTokenSource.CreateLinkedTokenSource(token);
                heartbeat.CancelAfter(TimeSpan.FromSeconds(15));
                string message;
                try { await channel.Reader.ReadAsync(heartbeat.Token); message = "event: orders\ndata: changed\n\n"; }
                catch (OperationCanceledException) when (!token.IsCancellationRequested) { message = ": heartbeat\n\n"; }
                await context.Response.WriteAsync(message, token);
                await context.Response.Body.FlushAsync(token);
            }
        } catch (OperationCanceledException) when (token.IsCancellationRequested) { }
        catch (IOException) { /* Client disconnected. */ }
        finally { listeners.TryRemove(key, out _); channel.Writer.TryComplete(); }
    }
}
