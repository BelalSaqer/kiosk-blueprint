using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace KioskDesigner.Server.Tests;

/// <summary>A folder of its own for one test, deleted afterwards.</summary>
public sealed class TempDir : IDisposable
{
    public string Path { get; } = Directory.CreateTempSubdirectory("kiosk-server-tests-").FullName;
    public void Dispose()
    {
        try { Directory.Delete(Path, recursive: true); } catch (IOException) { /* a file still open: the OS cleans the temp folder */ }
    }
}

/// <summary>
/// The server in memory (no port), keeping its designs in a temporary folder.
/// The test server gives requests no remote address, which the write rule
/// counts as "not this computer", so each request names its address in a
/// test-only header; without it a request comes from 127.0.0.1.
/// </summary>
public sealed class ServerFactory : WebApplicationFactory<Program>
{
    private readonly TempDir data = new();
    public string DataPath => data.Path;
    public bool AllowRemoteEdits { get; init; }
    public string? EditHosts { get; init; }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("Designer:DataPath", data.Path);
        builder.UseSetting("Designer:AllowRemoteEdits", AllowRemoteEdits ? "true" : "false");
        if (EditHosts is not null) builder.UseSetting("Designer:EditHosts", EditHosts);
        builder.ConfigureServices(s => s.AddSingleton<IStartupFilter, RemoteAddressFilter>());
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing) data.Dispose();
    }
}

/// <summary>Sets the request's remote address from <see cref="Api.RemoteIpHeader"/>, before the server's own middleware.</summary>
internal sealed class RemoteAddressFilter : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(async (ctx, nextMiddleware) =>
        {
            var ip = ctx.Request.Headers[Api.RemoteIpHeader].FirstOrDefault();
            ctx.Connection.RemoteIpAddress = IPAddress.Parse(ip ?? "127.0.0.1");
            await nextMiddleware();
        });
        next(app);
    };
}

/// <summary>Requests as the designer page sends them, with the parts a test changes.</summary>
public static class Api
{
    public const string RemoteIpHeader = "X-Test-Remote-Ip";
    public static CancellationToken Ct => TestContext.Current.CancellationToken;

    /// <summary>A request to the in-memory server, under the given host name and from the given address.</summary>
    public static HttpRequestMessage Request(HttpMethod method, string path, HttpContent? body = null,
        string host = "localhost", string ip = "127.0.0.1", bool scriptHeader = true)
    {
        var r = new HttpRequestMessage(method, new Uri($"http://{host}{path}")) { Content = body };
        r.Headers.Add(RemoteIpHeader, ip);
        if (scriptHeader) r.Headers.Add("X-Requested-With", "XMLHttpRequest");
        return r;
    }

    public static HttpRequestMessage NewDesign(string name = "Lunch", string host = "localhost", string ip = "127.0.0.1", bool scriptHeader = true) =>
        Request(HttpMethod.Post, "/api/designs",
            JsonContent.Create(new { name, description = (string?)null, basePreset = "neutral", draft = new { } }),
            host, ip, scriptHeader);

    /// <summary>Creates a design on this computer; returns its id.</summary>
    public static async Task<Guid> CreateDesign(HttpClient c, string name = "Lunch", JsonObject? draft = null)
    {
        var r = await c.SendAsync(Request(HttpMethod.Post, "/api/designs",
            JsonContent.Create(new { name, description = (string?)null, basePreset = "neutral", draft = draft ?? new JsonObject() })), Ct);
        r.EnsureSuccessStatusCode();
        return (await r.Content.ReadFromJsonAsync<JsonObject>(Ct))!["id"]!.GetValue<Guid>();
    }

    /// <summary>Uploads a file as the designer does (multipart, with the measured size).</summary>
    public static HttpRequestMessage Upload(byte[] bytes, string type, string fileName, int? width = null, int? height = null)
    {
        var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new(type);
        form.Add(file, "file", fileName);
        if (width is { } w) form.Add(new StringContent(w.ToString()), "width");
        if (height is { } h) form.Add(new StringContent(h.ToString()), "height");
        return Request(HttpMethod.Post, "/api/media", form);
    }

    public static async Task<string> Error(HttpResponseMessage r) =>
        (await r.Content.ReadFromJsonAsync<JsonObject>(Ct))?["error"]?.GetValue<string>() ?? "";
}

/// <summary>A logger that keeps what is written to it, so a test can check a warning was given.</summary>
public sealed class ListLogger<T> : Microsoft.Extensions.Logging.ILogger<T>
{
    public List<(Microsoft.Extensions.Logging.LogLevel Level, string Message)> Entries { get; } = [];
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public bool IsEnabled(Microsoft.Extensions.Logging.LogLevel logLevel) => true;
    public void Log<TState>(Microsoft.Extensions.Logging.LogLevel logLevel, Microsoft.Extensions.Logging.EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
    {
        lock (Entries) Entries.Add((logLevel, formatter(state, exception)));
    }
}

/// <summary>The first bytes of real files of each kind (what the server's type check reads), padded.</summary>
public static class Bytes
{
    public static byte[] Png(int size = 64) => Pad([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D, 0x49, 0x48, 0x44, 0x52], size);
    public static byte[] Jpeg(int size = 64) => Pad([0xFF, 0xD8, 0xFF, 0xE0], size);
    public static byte[] Mp4(int size = 64) => Pad([0, 0, 0, 0x18, (byte)'f', (byte)'t', (byte)'y', (byte)'p', (byte)'i', (byte)'s', (byte)'o', (byte)'m'], size);

    private static byte[] Pad(byte[] start, int size)
    {
        var b = new byte[Math.Max(size, start.Length)];
        start.CopyTo(b, 0);
        for (var i = start.Length; i < b.Length; i++) b[i] = (byte)(i * 7);
        return b;
    }

    /// <summary>An upload as an IFormFile, for calling DesignStore directly.</summary>
    public static IFormFile FormFile(byte[] bytes, string type, string fileName) =>
        new Microsoft.AspNetCore.Http.FormFile(new MemoryStream(bytes), 0, bytes.Length, "file", fileName)
        {
            Headers = new HeaderDictionary(),
            ContentType = type,
        };
}
