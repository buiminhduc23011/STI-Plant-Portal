namespace STI.PlantPortal.Api.Models;

public static class ApplicationCategories
{
    public const string Scada = "SCADA";
    public const string Agv = "AGV";
    public const string Mes = "MES";
    public const string Camera = "Camera";
    public const string Plc = "PLC";
    public const string Report = "Report";
    public const string Other = "Other";

    public static readonly string[] Values =
    {
        Scada,
        Agv,
        Mes,
        Camera,
        Plc,
        Report,
        Other
    };
}
