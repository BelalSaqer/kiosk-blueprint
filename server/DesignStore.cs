using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

// The tests reach the two test-only hooks below (AfterPruneScan, BeforeFileRead).
[assembly: System.Runtime.CompilerServices.InternalsVisibleTo("KioskDesigner.Server.Tests")]

namespace KioskDesigner.Server;

/// <summary>A saved design: its name and its settings (the kiosk's configuration).</summary>
public record Design(Guid Id, string Name, string? Description, string BasePreset, DateTime CreatedAtUtc, DateTime UpdatedAtUtc, JsonObject Draft);

/// <summary>A design in the list: what its card shows.</summary>
public record DesignRow(Guid Id, string Name, string? Description, string BasePreset, DateTime UpdatedAtUtc, string[] Colors);

/// <summary>A picture or video a design uses, as it was uploaded.</summary>
public record MediaInfo(Guid MediaId, string Url, string FileName, string ContentType, long Size, string Kind,
    int? Width, int? Height, double? DurationSeconds);

/// <summary>Thrown for a request the store refuses; its message is shown to the user.</summary>
public class StoreException(string message, int status = 400) : Exception(message)
{
    public int Status { get; } = status;
}

/// <summary>
/// The designs and their media as plain files under one folder:
/// designs/{id}.json, media/{id} (the bytes) and media/{id}.json (what they are).
/// Every write goes to a temporary file first and then replaces the old one.
/// </summary>
public class DesignStore
{
    public static readonly string[] Presets = ["neutral", "demo", "cafe"];

    /// <summary>The kinds of file a design may use, and how each one starts.</summary>
    private static readonly Dictionary<string, (string Kind, Func<byte[], bool> Looks)> MediaTypes = new()
    {
        ["image/png"] = ("image", b => b.Length > 8 && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47),
        ["image/jpeg"] = ("image", b => b.Length > 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF),
        ["image/gif"] = ("image", b => b.Length > 6 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8'),
        ["image/webp"] = ("image", b => b.Length > 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P'),
        ["video/mp4"] = ("video", IsIsoMedia),
        ["video/quicktime"] = ("video", b => IsIsoMedia(b) || IsQuickTime(b)),
        ["video/x-m4v"] = ("video", IsIsoMedia),
        ["video/webm"] = ("video", IsEbml),
        ["video/x-matroska"] = ("video", IsEbml),
        ["video/x-msvideo"] = ("video", b => b.Length > 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'A' && b[9] == 'V' && b[10] == 'I' && b[11] == ' '),
    };

    /// <summary>MP4, M4V and most MOV files: an "ftyp" box first.</summary>
    private static bool IsIsoMedia(byte[] b) => b.Length > 12 && b[4] == 'f' && b[5] == 't' && b[6] == 'y' && b[7] == 'p';
    /// <summary>Older MOV files start with another QuickTime box.</summary>
    private static bool IsQuickTime(byte[] b) => b.Length > 12 && (Box(b, "moov") || Box(b, "mdat") || Box(b, "wide") || Box(b, "free") || Box(b, "skip"));
    private static bool Box(byte[] b, string name) => b[4] == name[0] && b[5] == name[1] && b[6] == name[2] && b[7] == name[3];
    /// <summary>WebM and MKV: the EBML header.</summary>
    private static bool IsEbml(byte[] b) => b.Length > 4 && b[0] == 0x1A && b[1] == 0x45 && b[2] == 0xDF && b[3] == 0xA3;

    public const long DefaultMaxMediaBytes = 100L * 1024 * 1024;
    /// <summary>
    /// How long a picture or video no design uses is kept. An upload belongs to a design only once
    /// the design is saved, so a file uploaded in an editing session still open is kept this long.
    /// </summary>
    public static readonly TimeSpan MediaGracePeriod = TimeSpan.FromHours(24);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    private readonly string designsDir;
    private readonly string mediaDir;
    private readonly long maxMediaBytes;
    private readonly SemaphoreSlim gate = new(1, 1);

    /// <summary>Tests only: runs inside a delete, under the gate, after the media in use are listed and before any is deleted.</summary>
    internal Func<Task>? AfterPruneScan { get; set; }

    /// <summary>Tests only: runs in FileAsync after the media files are opened and the gate is released, before they are read.</summary>
    internal Func<Task>? BeforeFileRead { get; set; }

    /// <summary>Tests only: runs in a save, rename or duplicate, under the gate, after the design is read and before the write.</summary>
    internal Func<Task>? AfterChangeRead { get; set; }
    private readonly ILogger logger;

    /// <param name="root">The folder that holds designs/ and media/.</param>
    /// <param name="maxMediaBytes">The largest picture or video kept (100 MB; smaller in tests).</param>
    /// <param name="logger">Where a file that could not be deleted is reported (none in tests that do not ask).</param>
    public DesignStore(string root, long maxMediaBytes = DefaultMaxMediaBytes, ILogger<DesignStore>? logger = null)
    {
        this.maxMediaBytes = maxMediaBytes;
        this.logger = logger ?? (ILogger)NullLogger.Instance;
        designsDir = Path.Combine(root, "designs");
        mediaDir = Path.Combine(root, "media");
        Directory.CreateDirectory(designsDir);
        Directory.CreateDirectory(mediaDir);
    }

    // ── Designs ──

    public async Task<List<DesignRow>> RowsAsync()
    {
        var rows = new List<DesignRow>();
        foreach (var f in Directory.EnumerateFiles(designsDir, "*.json"))
        {
            var d = await ReadAsync(f);
            if (d is null) continue;
            var colors = new[] { "primary", "secondary", "accent", "background" }
                .Select(k => Get(d.Draft, $"branding.colors.{k}") is JsonValue v && v.TryGetValue<string>(out var s) ? s : "")
                .ToArray();
            rows.Add(new DesignRow(d.Id, d.Name, d.Description, d.BasePreset, d.UpdatedAtUtc, colors));
        }
        return rows.OrderByDescending(r => r.UpdatedAtUtc).ToList();
    }

    public async Task<Design> GetAsync(Guid id) => await ReadAsync(DesignPath(id)) ?? throw NoSuchDesign();

    private static StoreException NoSuchDesign() => new("This design does not exist.", 404);

    public async Task<Guid> CreateAsync(string? name, string? description, string? preset, JsonObject? draft)
    {
        var d = new Design(Guid.NewGuid(), CleanName(name), CleanDescription(description), CleanPreset(preset),
            DateTime.UtcNow, DateTime.UtcNow, draft ?? throw new StoreException("The design's settings are missing."));
        await WriteAsync(d);
        return d.Id;
    }

    public async Task<DateTime> SaveAsync(Guid id, JsonObject? draft)
    {
        var next = await ChangeAsync(id, d =>
            d with { Draft = draft ?? throw new StoreException("The design's settings are missing."), UpdatedAtUtc = DateTime.UtcNow });
        return next.UpdatedAtUtc;
    }

    public async Task RenameAsync(Guid id, string? name, string? description) =>
        await ChangeAsync(id, d => d with { Name = CleanName(name), Description = CleanDescription(description), UpdatedAtUtc = DateTime.UtcNow });

    public async Task<Guid> DuplicateAsync(Guid id, string? name)
    {
        var copy = await ChangeAsync(id, d => d with
        {
            Id = Guid.NewGuid(),
            Name = CleanName(name),
            CreatedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = DateTime.UtcNow,
            Draft = (JsonObject)d.Draft.DeepClone()
        });
        return copy.Id;
    }

    /// <summary>
    /// Reads a design, makes the next version with <paramref name="change"/> and writes it (over the
    /// design, or as a new file for a copy) under one hold of the gate, so no save, rename or delete
    /// lands between the read and the write: a rename cannot put back the draft a save just replaced,
    /// a save cannot bring back a design deleted meanwhile, and a delete cannot remove the media of a
    /// copy being made. A design already deleted is the usual 404. Inside, only the unlocked reader
    /// and writer are called (the gate is not re-entrant).
    /// </summary>
    private async Task<Design> ChangeAsync(Guid id, Func<Design, Design> change)
    {
        await gate.WaitAsync();
        try
        {
            var d = await ReadUnlockedAsync(DesignPath(id)) ?? throw NoSuchDesign();
            if (AfterChangeRead is { } afterRead) await afterRead();
            var next = change(d);
            await WriteUnlockedAsync(next);
            return next;
        }
        finally { gate.Release(); }
    }

    /// <summary>Deletes a design, and the media no other design uses (once older than the grace period).</summary>
    public async Task DeleteAsync(Guid id)
    {
        await GetAsync(id);
        // One hold of the gate for the design's delete, the list of the media still in use and their
        // deletes: a save cannot land between "nobody uses this file" and its delete. Inside, only the
        // unlocked readers are called (the gate is not re-entrant).
        await gate.WaitAsync();
        try
        {
            File.Delete(DesignPath(id));
            var used = new HashSet<Guid>();
            foreach (var f in Directory.EnumerateFiles(designsDir, "*.json"))
                if (await ReadUnlockedAsync(f) is { } other) MediaIds(other.Draft, used);
            if (AfterPruneScan is { } afterScan) await afterScan();
            PruneUnlocked(used);
        }
        finally { gate.Release(); }
    }

    /// <summary>Deletes the media nobody in <paramref name="used"/> needs and older than the grace period; call it inside the gate.</summary>
    private void PruneUnlocked(HashSet<Guid> used)
    {
        foreach (var f in Directory.EnumerateFiles(mediaDir, "*.json"))
            if (Guid.TryParse(Path.GetFileNameWithoutExtension(f), out var m) && !used.Contains(m)
                && DateTime.UtcNow - File.GetLastWriteTimeUtc(f) > MediaGracePeriod)
            {
                // The bytes first and the details last: the details are how a file is found, so a file
                // whose bytes could not go keeps them and is tried again at the next delete. Windows
                // cannot delete a file a kiosk is playing; that is no reason to fail the design's delete.
                try
                {
                    File.Delete(MediaPath(m));
                    File.Delete(f);
                }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException)
                {
                    logger.LogWarning(e, "Media {MediaId} is in use; it will be deleted at the next delete.", m);
                }
            }
    }

    // ── One file per design: settings and media together ──

    /// <summary>The design as one file, its media inside it (data: addresses).</summary>
    public async Task<JsonObject> FileAsync(Guid id)
    {
        var d = await GetAsync(id);
        // The media files are opened under the gate (so a delete never takes a file between its
        // details and its bytes) and read after it is released (a file can be hundreds of MB, and
        // kiosks and saves should not wait for it). A delete that comes meanwhile cannot remove a file
        // open for reading on Windows and tries again at the next delete; elsewhere the open file
        // reads to its end. A file whose details are kept but whose bytes are gone is a 404.
        var opened = new List<(Guid Id, MediaInfo Info, FileStream Stream)>();
        try
        {
            await gate.WaitAsync();
            try
            {
                foreach (var m in MediaIds(d.Draft, []))
                {
                    var info = await ReadMediaInfoAsync(m);
                    if (info is null) continue;
                    try
                    {
                        opened.Add((m, info, new FileStream(MediaPath(m), FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true)));
                    }
                    catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
                    {
                        throw new StoreException("A picture or video in this design is missing; open the design and upload it again.", 404);
                    }
                }
            }
            finally { gate.Release(); }

            if (BeforeFileRead is { } beforeRead) await beforeRead();
            var media = new JsonObject();
            foreach (var (m, info, stream) in opened)
            {
                using var bytes = new MemoryStream();
                await stream.CopyToAsync(bytes);
                media[m.ToString()] = new JsonObject
                {
                    ["fileName"] = info.FileName,
                    ["contentType"] = info.ContentType,
                    ["data"] = $"data:{info.ContentType};base64,{Convert.ToBase64String(bytes.GetBuffer(), 0, (int)bytes.Length)}",
                };
            }
            return FileOf(d, media);
        }
        finally
        {
            // Every file opened so far is closed, also when a later one was missing (the 404) or a read failed.
            foreach (var o in opened) await o.Stream.DisposeAsync();
        }
    }

    private static JsonObject FileOf(Design d, JsonObject media)
    {
        return new JsonObject
        {
            ["format"] = "kiosk-design",
            ["version"] = 1,
            ["name"] = d.Name,
            ["description"] = d.Description,
            ["basePreset"] = d.BasePreset,
            ["config"] = d.Draft.DeepClone(),
            ["media"] = media,
        };
    }

    /// <summary>Adds a design from a downloaded file; returns its id.</summary>
    public async Task<Guid> ImportAsync(JsonObject? file)
    {
        if (file is null || Str(file["format"]) != "kiosk-design" || file["config"] is not JsonObject config)
            throw new StoreException("This file is not a kiosk design.");
        if (file["media"] is JsonObject media)
            foreach (var (key, value) in media)
            {
                if (!Guid.TryParse(key, out var mid) || value is not JsonObject m || Str(m["data"]) is not { } data) continue;
                var comma = data.IndexOf(',');
                if (!data.StartsWith("data:") || comma < 0 || !data[..comma].EndsWith(";base64")) continue;
                byte[] bytes;
                try { bytes = Convert.FromBase64String(data[(comma + 1)..]); } catch (FormatException) { continue; }
                var type = data[5..data.IndexOf(';')];
                await PutMediaAsync(mid, Str(m["fileName"]) ?? "file", type, bytes, null, null, null);
            }
        return await CreateAsync(Str(file["name"]), Str(file["description"]), Str(file["basePreset"]), (JsonObject)config.DeepClone());
    }

    // ── Media ──

    public async Task<MediaInfo> UploadAsync(IFormFile file, int? width, int? height, double? duration)
    {
        if (file.Length > maxMediaBytes) throw new StoreException($"The file is over {maxMediaBytes / 1024 / 1024} MB.");
        using var ms = new MemoryStream();
        await file.CopyToAsync(ms);
        return await PutMediaAsync(Guid.NewGuid(), file.FileName, file.ContentType, ms.ToArray(), width, height, duration);
    }

    public async Task<MediaInfo?> MediaInfoAsync(Guid id)
    {
        await gate.WaitAsync();
        try { return await ReadMediaInfoAsync(id); }
        finally { gate.Release(); }
    }

    public string MediaPath(Guid id) => Path.Combine(mediaDir, id.ToString("N"));

    private async Task<MediaInfo> PutMediaAsync(Guid id, string fileName, string contentType, byte[] bytes, int? width, int? height, double? duration)
    {
        contentType = contentType.Split(';')[0].Trim().ToLowerInvariant();
        if (!MediaTypes.TryGetValue(contentType, out var t)) throw new StoreException("Choose a PNG, JPEG, WebP or GIF picture, or an MP4, MOV, M4V, WebM, MKV or AVI video.");
        if (!t.Looks(bytes)) throw new StoreException("The file is not what its type says.");
        if (bytes.Length > maxMediaBytes) throw new StoreException($"The file is over {maxMediaBytes / 1024 / 1024} MB.");
        var info = new MediaInfo(id, $"media/{id:N}", Path.GetFileName(fileName).Trim() is { Length: > 0 } n ? n[..Math.Min(n.Length, 200)] : "file",
            contentType, bytes.Length, t.Kind, Positive(width), Positive(height), duration is > 0 and < 86400 ? duration : null);
        await gate.WaitAsync();
        try
        {
            // A design file opened again brings media this server already keeps under the same id (ids
            // are GUIDs: the same id is the same file). It is kept as it is, so a kiosk that is playing
            // it meanwhile is not in the way of a replace (Windows cannot replace an open file).
            if (File.Exists(MediaPath(id)) && await ReadMediaInfoAsync(id) is { } kept) return kept;
            await WriteAtomicAsync(MediaPath(id), bytes);
            await WriteAtomicAsync(MediaPath(id) + ".json", JsonSerializer.SerializeToUtf8Bytes(info, Json));
        }
        finally { gate.Release(); }
        return info;
    }

    /// <summary>
    /// A file's details as kept, or null when they are missing or not readable JSON: corrupt details
    /// count as missing (a 404, a design file without that file, an upload that writes it again), not a 500.
    /// Call it inside the gate.
    /// </summary>
    private async Task<MediaInfo?> ReadMediaInfoAsync(Guid id)
    {
        var p = MediaPath(id) + ".json";
        try
        {
            if (!File.Exists(p)) return null;
            return JsonSerializer.Deserialize<MediaInfo>(await File.ReadAllTextAsync(p), Json);
        }
        catch (JsonException) { return null; }
    }

    // ── Helpers ──

    /// <summary>A JSON value as text, or null when it is missing or not text (a number, an object…), so a wrongly typed field is a refusal, not a crash.</summary>
    private static string? Str(JsonNode? n) => n is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;

    private string DesignPath(Guid id) => Path.Combine(designsDir, id.ToString("N") + ".json");

    /// <summary>
    /// One design file, read inside the gate: a save replaces the file by moving a new one over it,
    /// and Windows refuses that move while the file is open, so a read and a save must not overlap.
    /// The gate is held for this one file only (a few milliseconds), not for a whole list.
    /// </summary>
    private async Task<Design?> ReadAsync(string path)
    {
        await gate.WaitAsync();
        try { return await ReadUnlockedAsync(path); }
        finally { gate.Release(); }
    }

    /// <summary>One design file, read without taking the gate; call it inside the gate.</summary>
    private static async Task<Design?> ReadUnlockedAsync(string path)
    {
        try
        {
            if (!File.Exists(path)) return null;
            return JsonSerializer.Deserialize<Design>(await File.ReadAllTextAsync(path), Json);
        }
        catch (JsonException) { return null; }
    }

    private async Task WriteAsync(Design d)
    {
        await gate.WaitAsync();
        try { await WriteUnlockedAsync(d); }
        finally { gate.Release(); }
    }

    /// <summary>One design file, written without taking the gate; call it inside the gate.</summary>
    private Task WriteUnlockedAsync(Design d) => WriteAtomicAsync(DesignPath(d.Id), JsonSerializer.SerializeToUtf8Bytes(d, Json));

    private static async Task WriteAtomicAsync(string path, byte[] bytes)
    {
        var tmp = path + ".tmp";
        await File.WriteAllBytesAsync(tmp, bytes);
        File.Move(tmp, path, overwrite: true);
    }

    /// <summary>The value at "a.b.c", or null.</summary>
    private static JsonNode? Get(JsonObject root, string path)
    {
        JsonNode? n = root;
        foreach (var part in path.Split('.')) n = n is JsonObject o ? o[part] : null;
        return n;
    }

    /// <summary>Every mediaId a configuration uses.</summary>
    public static HashSet<Guid> MediaIds(JsonNode? node, HashSet<Guid> into)
    {
        switch (node)
        {
            case JsonObject o:
                if (o["mediaId"] is JsonValue v && v.TryGetValue<string>(out var s) && Guid.TryParse(s, out var g)) into.Add(g);
                foreach (var (_, child) in o) MediaIds(child, into);
                break;
            case JsonArray a:
                foreach (var child in a) MediaIds(child, into);
                break;
        }
        return into;
    }

    private static string CleanName(string? name)
    {
        var n = (name ?? "").Trim();
        if (n.Length == 0) throw new StoreException("The name is required.");
        return n.Length > 120 ? n[..120] : n;
    }

    private static string? CleanDescription(string? d) => string.IsNullOrWhiteSpace(d) ? null : d.Trim() is var t && t.Length > 1000 ? t[..1000] : d.Trim();
    private static string CleanPreset(string? p) => Presets.Contains(p) ? p! : "neutral";
    private static int? Positive(int? v) => v is > 0 and < 100_000 ? v : null;
}
