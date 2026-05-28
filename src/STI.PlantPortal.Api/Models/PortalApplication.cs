namespace STI.PlantPortal.Api.Models;

public sealed class PortalApplication
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? LogoPath { get; set; }
    public string Category { get; set; } = ApplicationCategories.Other;
    public int SortOrder { get; set; }
    public bool IsEnabled { get; set; } = true;
    public bool OpenInNewTab { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
