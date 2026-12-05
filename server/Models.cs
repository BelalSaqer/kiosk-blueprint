using System.Text.Json.Nodes;

namespace KioskDesigner.Server;

/// <summary>A saved design: its name and its settings (the kiosk's configuration).</summary>
public record Design(Guid Id, string Name, string? Description, string BasePreset, DateTime CreatedAtUtc, DateTime UpdatedAtUtc, JsonObject Draft);

/// <summary>A design in the list: what its card shows.</summary>
public record DesignRow(Guid Id, string Name, string? Description, string BasePreset, DateTime UpdatedAtUtc, string[] Colors);

/// <summary>A picture or video a design uses, as it was uploaded.</summary>
public record MediaInfo(Guid MediaId, string Url, string FileName, string ContentType, long Size, string Kind,
    int? Width, int? Height, double? DurationSeconds);
