using System.Text.Json;
using System.Text.Json.Nodes;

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

    public const long MaxMediaBytes = 100L * 1024 * 1024;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    private readonly string designsDir;
    private readonly string mediaDir;
    private readonly SemaphoreSlim gate = new(1, 1);

    public DesignStore(string root)
    {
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

    public async Task<Design> GetAsync(Guid id) =>
        await ReadAsync(DesignPath(id)) ?? throw new StoreException("This design does not exist.", 404);

    public async Task<Guid> CreateAsync(string? name, string? description, string? preset, JsonObject? draft)
    {
        var d = new Design(Guid.NewGuid(), CleanName(name), CleanDescription(description), CleanPreset(preset),
            DateTime.UtcNow, DateTime.UtcNow, draft ?? throw new StoreException("The design's settings are missing."));
        await WriteAsync(d);
        return d.Id;
    }

    public async Task<DateTime> SaveAsync(Guid id, JsonObject? draft)
    {
        var d = await GetAsync(id);
        var next = d with { Draft = draft ?? throw new StoreException("The design's settings are missing."), UpdatedAtUtc = DateTime.UtcNow };
        await WriteAsync(next);
        return next.UpdatedAtUtc;
    }

    public async Task RenameAsync(Guid id, string? name, string? description)
    {
        var d = await GetAsync(id);
        await WriteAsync(d with { Name = CleanName(name), Description = CleanDescription(description), UpdatedAtUtc = DateTime.UtcNow });
    }

    public async Task<Guid> DuplicateAsync(Guid id, string? name)
    {
        var d = await GetAsync(id);
        var copy = d with { Id = Guid.NewGuid(), Name = CleanName(name), CreatedAtUtc = DateTime.UtcNow, UpdatedAtUtc = DateTime.UtcNow,
            Draft = (JsonObject)d.Draft.DeepClone() };
        await WriteAsync(copy);
        return copy.Id;
    }

    /// <summary>Deletes a design, and the media no other design uses.</summary>
    public async Task DeleteAsync(Guid id)
    {
        await GetAsync(id);
        await gate.WaitAsync();
        try { File.Delete(DesignPath(id)); }
        finally { gate.Release(); }
        var used = new HashSet<Guid>();
        foreach (var f in Directory.EnumerateFiles(designsDir, "*.json"))
            if (await ReadAsync(f) is { } other) MediaIds(other.Draft, used);
        foreach (var f in Directory.EnumerateFiles(mediaDir, "*.json"))
            if (Guid.TryParse(Path.GetFileNameWithoutExtension(f), out var m) && !used.Contains(m))
            {
                File.Delete(f);
                File.Delete(MediaPath(m));
            }
    }

    // ── One file per design: settings and media together ──

    /// <summary>The design as one file, its media inside it (data: addresses).</summary>
    public async Task<JsonObject> FileAsync(Guid id)
    {
        var d = await GetAsync(id);
        var media = new JsonObject();
        foreach (var m in MediaIds(d.Draft, []))
        {
            var info = await MediaInfoAsync(m);
            if (info is null) continue;
            var bytes = await File.ReadAllBytesAsync(MediaPath(m));
            media[m.ToString()] = new JsonObject
            {
                ["fileName"] = info.FileName,
                ["contentType"] = info.ContentType,
                ["data"] = $"data:{info.ContentType};base64,{Convert.ToBase64String(bytes)}",
            };
        }
        return new JsonObject
        {
            ["format"] = "kiosk-design", ["version"] = 1, ["name"] = d.Name, ["description"] = d.Description,
            ["basePreset"] = d.BasePreset, ["config"] = d.Draft.DeepClone(), ["media"] = media,
        };
    }

    /// <summary>Adds a design from a downloaded file; returns its id.</summary>
    public async Task<Guid> ImportAsync(JsonObject? file)
    {
        if (file is null || file["format"]?.GetValue<string>() != "kiosk-design" || file["config"] is not JsonObject config)
            throw new StoreException("This file is not a kiosk design.");
        if (file["media"] is JsonObject media)
            foreach (var (key, value) in media)
            {
                if (!Guid.TryParse(key, out var mid) || value is not JsonObject m || m["data"]?.GetValue<string>() is not { } data) continue;
                var comma = data.IndexOf(',');
                if (!data.StartsWith("data:") || comma < 0 || !data[..comma].EndsWith(";base64")) continue;
                byte[] bytes;
                try { bytes = Convert.FromBase64String(data[(comma + 1)..]); } catch (FormatException) { continue; }
                var type = data[5..data.IndexOf(';')];
                await PutMediaAsync(mid, m["fileName"]?.GetValue<string>() ?? "file", type, bytes, null, null, null);
            }
        return await CreateAsync(file["name"]?.GetValue<string>(), file["description"]?.GetValue<string>(),
            file["basePreset"]?.GetValue<string>(), (JsonObject)config.DeepClone());
    }

    // ── Media ──

    public async Task<MediaInfo> UploadAsync(IFormFile file, int? width, int? height, double? duration)
    {
        if (file.Length > MaxMediaBytes) throw new StoreException($"The file is over {MaxMediaBytes / 1024 / 1024} MB.");
        using var ms = new MemoryStream();
        await file.CopyToAsync(ms);
        return await PutMediaAsync(Guid.NewGuid(), file.FileName, file.ContentType, ms.ToArray(), width, height, duration);
    }

    public async Task<MediaInfo?> MediaInfoAsync(Guid id)
    {
        var p = MediaPath(id) + ".json";
        if (!File.Exists(p)) return null;
        return JsonSerializer.Deserialize<MediaInfo>(await File.ReadAllTextAsync(p), Json);
    }

    public string MediaPath(Guid id) => Path.Combine(mediaDir, id.ToString("N"));

    private async Task<MediaInfo> PutMediaAsync(Guid id, string fileName, string contentType, byte[] bytes, int? width, int? height, double? duration)
    {
        contentType = contentType.Split(';')[0].Trim().ToLowerInvariant();
        if (!MediaTypes.TryGetValue(contentType, out var t)) throw new StoreException("Choose a PNG, JPEG, WebP or GIF picture, or an MP4, MOV, M4V, WebM, MKV or AVI video.");
        if (!t.Looks(bytes)) throw new StoreException("The file is not what its type says.");
        if (bytes.Length > MaxMediaBytes) throw new StoreException($"The file is over {MaxMediaBytes / 1024 / 1024} MB.");
        var info = new MediaInfo(id, $"media/{id:N}", Path.GetFileName(fileName).Trim() is { Length: > 0 } n ? n[..Math.Min(n.Length, 200)] : "file",
            contentType, bytes.Length, t.Kind, Positive(width), Positive(height), duration is > 0 and < 86400 ? duration : null);
        await gate.WaitAsync();
        try
        {
            await WriteAtomicAsync(MediaPath(id), bytes);
            await WriteAtomicAsync(MediaPath(id) + ".json", JsonSerializer.SerializeToUtf8Bytes(info, Json));
        }
        finally { gate.Release(); }
        return info;
    }

    // ── Helpers ──

    private string DesignPath(Guid id) => Path.Combine(designsDir, id.ToString("N") + ".json");

    private static async Task<Design?> ReadAsync(string path)
    {
        if (!File.Exists(path)) return null;
        try { return JsonSerializer.Deserialize<Design>(await File.ReadAllTextAsync(path), Json); }
        catch (JsonException) { return null; }
    }

    private async Task WriteAsync(Design d)
    {
        await gate.WaitAsync();
        try { await WriteAtomicAsync(DesignPath(d.Id), JsonSerializer.SerializeToUtf8Bytes(d, Json)); }
        finally { gate.Release(); }
    }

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
