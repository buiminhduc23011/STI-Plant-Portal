using STI.PlantPortal.Api.Models;

namespace STI.PlantPortal.Api.Dtos;

public sealed record PublicApplicationDto(
    int Id,
    string Name,
    string Slug,
    string Url,
    string? Description,
    string? LogoPath,
    string Category,
    int SortOrder,
    bool OpenInNewTab);

public sealed record PortalInfoDto(
    string Version,
    string ReleaseDate,
    string Designer,
    string DesignerUrl,
    string CompanyName,
    string Title,
    string Subtitle);

public sealed record AdminApplicationDto(
    int Id,
    string Name,
    string Slug,
    string Url,
    string? Description,
    string? LogoPath,
    string Category,
    int SortOrder,
    bool IsEnabled,
    bool OpenInNewTab,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public sealed class AdminApplicationRequest
{
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? LogoPath { get; set; }
    public string Category { get; set; } = ApplicationCategories.Other;
    public int SortOrder { get; set; }
    public bool IsEnabled { get; set; } = true;
    public bool OpenInNewTab { get; set; } = true;
}

public static class ApplicationDtoMapper
{
    public static PublicApplicationDto ToPublicDto(this PortalApplication app) =>
        new(
            app.Id,
            app.Name,
            app.Slug,
            app.Url,
            app.Description,
            app.LogoPath,
            app.Category,
            app.SortOrder,
            app.OpenInNewTab);

    public static AdminApplicationDto ToAdminDto(this PortalApplication app) =>
        new(
            app.Id,
            app.Name,
            app.Slug,
            app.Url,
            app.Description,
            app.LogoPath,
            app.Category,
            app.SortOrder,
            app.IsEnabled,
            app.OpenInNewTab,
            app.CreatedAt,
            app.UpdatedAt);
}
