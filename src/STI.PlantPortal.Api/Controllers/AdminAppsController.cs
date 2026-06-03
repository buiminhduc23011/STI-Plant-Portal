using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using STI.PlantPortal.Api.Data;
using STI.PlantPortal.Api.Dtos;
using STI.PlantPortal.Api.Models;

namespace STI.PlantPortal.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/admin/apps")]
public sealed partial class AdminAppsController(
    PlantPortalDbContext db,
    IWebHostEnvironment environment) : ControllerBase
{
    private const long MaxLogoBytes = 2 * 1024 * 1024;

    private static readonly HashSet<string> AllowedLogoExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".png",
        ".jpg",
        ".jpeg",
        ".webp"
    };

    private static readonly HashSet<string> AllowedLogoContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/png",
        "image/jpeg",
        "image/webp"
    };

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<AdminApplicationDto>>> GetApps()
    {
        var apps = await db.Applications
            .AsNoTracking()
            .OrderBy(app => app.SortOrder)
            .ThenBy(app => app.Name)
            .Select(app => app.ToAdminDto())
            .ToListAsync();

        return Ok(apps);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<AdminApplicationDto>> GetApp(int id)
    {
        var app = await db.Applications.AsNoTracking().FirstOrDefaultAsync(item => item.Id == id);
        return app is null ? NotFound(new ApiMessage("Application was not found.")) : Ok(app.ToAdminDto());
    }

    [HttpPost]
    public async Task<ActionResult<AdminApplicationDto>> CreateApp(AdminApplicationRequest request)
    {
        Normalize(request);
        var validationErrors = ValidateRequest(request);
        if (validationErrors.Count > 0)
        {
            return BadRequest(new ValidationProblemDetails(validationErrors));
        }

        if (await db.Applications.AnyAsync(app => app.Slug == request.Slug))
        {
            return Conflict(new ApiMessage("Slug already exists."));
        }

        var app = new PortalApplication();
        Apply(request, app);

        db.Applications.Add(app);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetApp), new { id = app.Id }, app.ToAdminDto());
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<AdminApplicationDto>> UpdateApp(int id, AdminApplicationRequest request)
    {
        Normalize(request);
        var validationErrors = ValidateRequest(request);
        if (validationErrors.Count > 0)
        {
            return BadRequest(new ValidationProblemDetails(validationErrors));
        }

        var app = await db.Applications.SingleOrDefaultAsync(item => item.Id == id);
        if (app is null)
        {
            return NotFound(new ApiMessage("Application was not found."));
        }

        if (await db.Applications.AnyAsync(item => item.Id != id && item.Slug == request.Slug))
        {
            return Conflict(new ApiMessage("Slug already exists."));
        }

        Apply(request, app);
        await db.SaveChangesAsync();

        return Ok(app.ToAdminDto());
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiMessage>> DeleteApp(int id)
    {
        var app = await db.Applications.SingleOrDefaultAsync(item => item.Id == id);
        if (app is null)
        {
            return NotFound(new ApiMessage("Application was not found."));
        }

        db.Applications.Remove(app);
        await db.SaveChangesAsync();

        return Ok(new ApiMessage("Application deleted."));
    }

    [HttpPost("reorder")]
    public async Task<ActionResult> ReorderApps([FromBody] IReadOnlyList<int> ids)
    {
        if (ids is null || ids.Count == 0)
        {
            return BadRequest(new ApiMessage("List of IDs cannot be empty."));
        }

        var apps = await db.Applications.ToListAsync();
        for (int i = 0; i < ids.Count; i++)
        {
            var app = apps.FirstOrDefault(a => a.Id == ids[i]);
            if (app is not null)
            {
                app.SortOrder = (i + 1) * 10;
            }
        }

        await db.SaveChangesAsync();
        return Ok(new ApiMessage("Reordered successfully."));
    }

    [HttpPost("{id:int}/upload-logo")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxLogoBytes)]
    public async Task<ActionResult<AdminApplicationDto>> UploadLogo(int id, [FromForm] IFormFile file)
    {
        var app = await db.Applications.SingleOrDefaultAsync(item => item.Id == id);
        if (app is null)
        {
            return NotFound(new ApiMessage("Application was not found."));
        }

        var logoError = ValidateLogo(file);
        if (logoError is not null)
        {
            return BadRequest(new ApiMessage(logoError));
        }

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var webRoot = environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot");
        var uploadRoot = Path.Combine(webRoot, "uploads");
        Directory.CreateDirectory(uploadRoot);

        var fileName = $"{app.Slug}-{Guid.NewGuid():N}{extension}";
        var physicalPath = Path.Combine(uploadRoot, fileName);

        await using (var stream = System.IO.File.Create(physicalPath))
        {
            await file.CopyToAsync(stream);
        }

        app.LogoPath = $"/uploads/{fileName}";
        await db.SaveChangesAsync();

        return Ok(app.ToAdminDto());
    }

    private static void Normalize(AdminApplicationRequest request)
    {
        request.Name = request.Name.Trim();
        request.Slug = request.Slug.Trim().ToLowerInvariant();
        request.Url = request.Url.Trim();
        request.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        request.LogoPath = string.IsNullOrWhiteSpace(request.LogoPath) ? null : request.LogoPath.Trim();
        request.Category = request.Category.Trim();
    }

    private static Dictionary<string, string[]> ValidateRequest(AdminApplicationRequest request)
    {
        var errors = new Dictionary<string, string[]>();

        AddIf(errors, nameof(request.Name), request.Name.Length is < 2 or > 120,
            "Name must be between 2 and 120 characters.");
        AddIf(errors, nameof(request.Slug), !SlugRegex().IsMatch(request.Slug),
            "Slug must use lowercase letters, numbers, and hyphens only.");
        AddIf(errors, nameof(request.Url), !IsValidHttpUrl(request.Url),
            "Url must be a valid http or https URL.");
        AddIf(errors, nameof(request.Description), request.Description?.Length > 500,
            "Description must be 500 characters or less.");
        AddIf(errors, nameof(request.LogoPath), request.LogoPath?.Length > 512,
            "LogoPath must be 512 characters or less.");
        AddIf(errors, nameof(request.Category), !ApplicationCategories.Values.Contains(request.Category),
            "Category must be SCADA, AGV, MES, Camera, PLC, Report, or Other.");

        return errors;
    }

    private static void AddIf(Dictionary<string, string[]> errors, string key, bool condition, string message)
    {
        if (condition)
        {
            errors[key] = new[] { message };
        }
    }

    private static bool IsValidHttpUrl(string value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
        (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

    private static void Apply(AdminApplicationRequest request, PortalApplication app)
    {
        app.Name = request.Name;
        app.Slug = request.Slug;
        app.Url = request.Url;
        app.Description = request.Description;
        app.LogoPath = request.LogoPath;
        app.Category = request.Category;
        app.SortOrder = request.SortOrder;
        app.IsEnabled = request.IsEnabled;
        app.OpenInNewTab = request.OpenInNewTab;
    }

    private static string? ValidateLogo(IFormFile file)
    {
        if (file is null)
        {
            return "Logo file is required.";
        }

        if (file.Length == 0)
        {
            return "Logo file is empty.";
        }

        if (file.Length > MaxLogoBytes)
        {
            return "Logo file must be 2MB or smaller.";
        }

        var extension = Path.GetExtension(file.FileName);
        if (!AllowedLogoExtensions.Contains(extension))
        {
            return "Logo must be png, jpg, jpeg, or webp.";
        }

        if (!AllowedLogoContentTypes.Contains(file.ContentType))
        {
            return "Logo content type is not allowed.";
        }

        return null;
    }

    [GeneratedRegex("^[a-z0-9]+(?:-[a-z0-9]+)*$")]
    private static partial Regex SlugRegex();
}
