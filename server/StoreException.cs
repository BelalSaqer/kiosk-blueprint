namespace KioskDesigner.Server;

/// <summary>Thrown for a request the store refuses; its message is shown to the user.</summary>
public class StoreException(string message, int status = 400) : Exception(message)
{
    public int Status { get; } = status;
}
