namespace KioskDesigner.Server;

/// <summary>The server's log messages, generated at build time (no formatting work when the level is off).</summary>
internal static partial class Log
{
    [LoggerMessage(Level = LogLevel.Information, Message = "Designs are kept in {Path}")]
    public static partial void DataPath(ILogger logger, string path);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Media {MediaId} is in use; it will be deleted at the next delete.")]
    public static partial void MediaInUse(ILogger logger, Exception exception, Guid mediaId);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Design file {File} cannot be read; no media were deleted, as it may use them.")]
    public static partial void UnreadableDesign(ILogger logger, string file);
}
