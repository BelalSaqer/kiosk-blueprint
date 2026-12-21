namespace KioskDesigner.Server;

/// <summary>
/// The kinds of file a design may use, and how each one starts: an upload is kept only when its
/// first bytes are what its content type says.
/// </summary>
internal static class MediaTypes
{
    private static readonly Dictionary<string, (string Kind, Func<byte[], bool> Looks)> Types = new()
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

    /// <summary>The kind ("image" or "video") and the start check for a content type, or false when it is not allowed.</summary>
    public static bool TryGet(string contentType, out (string Kind, Func<byte[], bool> Looks) type) => Types.TryGetValue(contentType, out type);

    /// <summary>Every allowed content type with its kind, for the test that checks it against test-fixtures/media-types.json.</summary>
    internal static IEnumerable<(string Type, string Kind)> All => Types.Select(t => (t.Key, t.Value.Kind));

    /// <summary>MP4, M4V and most MOV files: an "ftyp" box first.</summary>
    private static bool IsIsoMedia(byte[] b) => b.Length > 12 && b[4] == 'f' && b[5] == 't' && b[6] == 'y' && b[7] == 'p';
    /// <summary>Older MOV files start with another QuickTime box.</summary>
    private static bool IsQuickTime(byte[] b) => b.Length > 12 && (Box(b, "moov") || Box(b, "mdat") || Box(b, "wide") || Box(b, "free") || Box(b, "skip"));
    private static bool Box(byte[] b, string name) => b[4] == name[0] && b[5] == name[1] && b[6] == name[2] && b[7] == name[3];
    /// <summary>WebM and MKV: the EBML header.</summary>
    private static bool IsEbml(byte[] b) => b.Length > 4 && b[0] == 0x1A && b[1] == 0x45 && b[2] == 0xDF && b[3] == 0xA3;
}
