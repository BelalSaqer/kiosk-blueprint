using System.Net;
using System.Text.Json.Nodes;
using KioskDesigner.Server;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;

// The kiosk designer's server: it saves designs and their media, serves the
// designer (wwwroot) and gives each design to kiosks as one file. Nothing
// else: no accounts, no menus, no sales, no payments.

var builder = WebApplication.CreateBuilder(args);
if (string.IsNullOrEmpty(builder.Configuration["urls"]) && string.IsNullOrEmpty(builder.Configuration["ASPNETCORE_URLS"]))
    builder.WebHost.UseUrls("http://localhost:5100");

// A media upload or a design file with its media may be large; a design's settings never are, so the
// JSON calls that carry only settings get a small limit of their own (a 200 MB JSON body would be
// parsed into memory whole).
const long MaxUpload = 200L * 1024 * 1024;
const long MaxSettingsJson = 4L * 1024 * 1024;
builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = MaxUpload);
builder.Services.Configure<FormOptions>(o => o.MultipartBodyLengthLimit = MaxUpload);

var dataPath = Path.GetFullPath(builder.Configuration["Designer:DataPath"] ?? Path.Combine(builder.Environment.ContentRootPath, "App_Data"));
builder.Services.AddSingleton(sp => new DesignStore(dataPath, logger: sp.GetRequiredService<ILogger<DesignStore>>()));

var app = builder.Build();
var store = app.Services.GetRequiredService<DesignStore>();
var allowRemoteEdits = builder.Configuration.GetValue("Designer:AllowRemoteEdits", false);
// The host names a change may arrive under: this machine's own, and with remote edits on, the
// server's network names given in Designer:EditHosts (for example "192.168.1.20;kiosk-server").
var editHosts = new HashSet<string>(["localhost", "127.0.0.1", "::1", "[::1]"], StringComparer.OrdinalIgnoreCase);
if (allowRemoteEdits)
    foreach (var h in (builder.Configuration["Designer:EditHosts"] ?? "").Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        editHosts.Add(h);

// Every response, refusals and static files included: no sniffing a type other than the one sent, and
// no page of another site may frame the designer (a framed page's own script would pass every write
// check below, so a click on the other site could press Delete or Save here).
app.Use(async (ctx, next) =>
{
    var headers = ctx.Response.Headers;
    headers["X-Content-Type-Options"] = "nosniff";
    headers["X-Frame-Options"] = "DENY";
    headers.ContentSecurityPolicy = "frame-ancestors 'none'";
    await next();
});

// Errors the store refuses come back as { "error": "…" }.
app.Use(async (ctx, next) =>
{
    try { await next(); }
    catch (StoreException e)
    {
        ctx.Response.StatusCode = e.Status;
        await ctx.Response.WriteAsJsonAsync(new { error = e.Message });
    }
    catch (BadHttpRequestException e)
    {
        ctx.Response.StatusCode = e.StatusCode;
        await ctx.Response.WriteAsJsonAsync(new { error = "The request was too large or not readable." });
    }
});

// Changes come only from the designer page on this machine (unless allowed
// for the network), only under one of the server's own host names, and only
// with the header a page's script adds, which a form on another site cannot
// send. The host check stops DNS rebinding: a page on another site whose name
// is made to point at 127.0.0.1 counts as same-origin and comes from this
// machine, but its requests still carry that site's name as the Host.
// Kiosks only read, under any name.
app.Use(async (ctx, next) =>
{
    var write = !HttpMethods.IsGet(ctx.Request.Method) && !HttpMethods.IsHead(ctx.Request.Method);
    if (write && ctx.Request.Path.StartsWithSegments("/api"))
    {
        var local = ctx.Connection.RemoteIpAddress is { } ip && IPAddress.IsLoopback(ip);
        if (!local && !allowRemoteEdits)
        {
            ctx.Response.StatusCode = 403;
            await ctx.Response.WriteAsJsonAsync(new { error = "Designs can be changed only on the server's own computer." });
            return;
        }
        if (!editHosts.Contains(ctx.Request.Host.Host))
        {
            ctx.Response.StatusCode = 403;
            await ctx.Response.WriteAsJsonAsync(new { error = "Request refused: unexpected host." });
            return;
        }
        if (ctx.Request.Headers["X-Requested-With"] != "XMLHttpRequest")
        {
            ctx.Response.StatusCode = 403;
            await ctx.Response.WriteAsJsonAsync(new { error = "Request refused." });
            return;
        }
    }
    await next();
});

app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRouting();
app.UseEndpointSizeLimits();

var api = app.MapGroup("/api");

api.MapGet("/designs", () => store.RowsAsync());
api.MapPost("/designs", async (CreateInput i) => new { id = await store.CreateAsync(i.Name, i.Description, i.BasePreset, i.Draft) })
    .WithMetadata(new RequestSizeLimitAttribute(MaxSettingsJson));
api.MapGet("/designs/{id:guid}", (Guid id) => store.GetAsync(id));
api.MapPut("/designs/{id:guid}", async (Guid id, SaveInput i) => new { updatedAtUtc = await store.SaveAsync(id, i.Draft) })
    .WithMetadata(new RequestSizeLimitAttribute(MaxSettingsJson));
api.MapPost("/designs/{id:guid}/rename", async (Guid id, RenameInput i) => { await store.RenameAsync(id, i.Name, i.Description); return Results.NoContent(); })
    .WithMetadata(new RequestSizeLimitAttribute(MaxSettingsJson));
api.MapPost("/designs/{id:guid}/duplicate", async (Guid id, RenameInput i) => new { id = await store.DuplicateAsync(id, i.Name) })
    .WithMetadata(new RequestSizeLimitAttribute(MaxSettingsJson));
api.MapDelete("/designs/{id:guid}", async (Guid id) => { await store.DeleteAsync(id); return Results.NoContent(); });

// One file per design, for kiosks and for keeping a copy.
api.MapGet("/designs/{id:guid}/file", async (Guid id, HttpContext ctx) =>
{
    var file = await store.FileAsync(id);
    // The characters no file name may hold on Windows, whatever the server runs on (on Linux,
    // Path.GetInvalidFileNameChars is only '/' and NUL), so a download saves on any computer.
    var name = string.Concat((file["name"]?.GetValue<string>() ?? "design").Select(c => char.IsControl(c) || "\\/:*?\"<>|".Contains(c) ? ' ' : c)).Trim();
    // ASP.NET's own header: filename* carries any name in UTF-8 (RFC 6266), on one line. The mail
    // class used before folded a long encoded name onto several lines, which breaks the header.
    var disposition = new Microsoft.Net.Http.Headers.ContentDispositionHeaderValue("attachment");
    disposition.SetHttpFileName($"{name}.kiosk-design.json");
    ctx.Response.Headers.ContentDisposition = disposition.ToString();
    return Results.Text(file.ToJsonString(), "application/json");
});
api.MapPost("/designs/file", async (JsonObject file) => new { id = await store.ImportAsync(file) });

// Media: the designer measures pictures and videos and sends the sizes with the file.
api.MapPost("/media", async (HttpRequest req) =>
{
    var form = await req.ReadFormAsync();
    var file = form.Files.GetFile("file") ?? throw new StoreException("No file was sent.");
    int? Int(string k) => int.TryParse(form[k], out var v) ? v : null;
    double? Num(string k) => double.TryParse(form[k], System.Globalization.CultureInfo.InvariantCulture, out var v) ? v : null;
    return await store.UploadAsync(file, Int("width"), Int("height"), Num("duration"));
}).DisableAntiforgery();
api.MapGet("/media/{id:guid}", async (Guid id) => await store.MediaInfoAsync(id) is { } m ? Results.Ok(m) : Results.NotFound());
app.MapGet("/media/{id:guid}", async (Guid id) =>
{
    var m = await store.MediaInfoAsync(id);
    if (m is null) return Results.NotFound();
    // Opened here, not when the response is written: a file deleted since its details were read is a 404, not a 500.
    try { return Results.Stream(File.OpenRead(store.MediaPath(id)), m.ContentType, enableRangeProcessing: true); }
    catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException) { return Results.NotFound(); }
});

api.MapFallback(() => Results.NotFound(new { error = "Not found." }));
app.MapFallbackToFile("index.html");
Log.DataPath(app.Logger, dataPath);
app.Run();

record CreateInput(string? Name, string? Description, string? BasePreset, JsonObject? Draft);
record SaveInput(JsonObject? Draft);
record RenameInput(string? Name, string? Description);
