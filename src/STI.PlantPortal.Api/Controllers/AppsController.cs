using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using STI.PlantPortal.Api.Data;
using STI.PlantPortal.Api.Dtos;

namespace STI.PlantPortal.Api.Controllers;

[ApiController]
[Route("api/apps")]
public sealed class AppsController(PlantPortalDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PublicApplicationDto>>> GetApps()
    {
        var apps = await db.Applications
            .AsNoTracking()
            .Where(app => app.IsEnabled)
            .OrderBy(app => app.SortOrder)
            .ThenBy(app => app.Name)
            .Select(app => app.ToPublicDto())
            .ToListAsync();

        return Ok(apps);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PublicApplicationDto>> GetApp(int id)
    {
        var app = await db.Applications
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == id && item.IsEnabled);

        return app is null ? NotFound(new ApiMessage("Application was not found.")) : Ok(app.ToPublicDto());
    }

    [HttpGet("portal-info")]
    [HttpGet("/api/portal-info")]
    public ActionResult<PortalInfoDto> GetPortalInfo([FromServices] IConfiguration config)
    {
        var section = config.GetSection("PortalInfo");
        var info = new PortalInfoDto(
            Version: section["Version"] ?? "v1.0.2",
            ReleaseDate: section["ReleaseDate"] ?? "02/06/2026",
            Designer: section["Designer"] ?? "STI.Automation",
            DesignerUrl: section["DesignerUrl"] ?? "https://stivietnam.com/",
            CompanyName: section["CompanyName"] ?? "CÔNG TY TNHH DV&TM GIẢI PHÁP KỸ THUẬT CÔNG NGHIỆP VIỆT NAM",
            Title: section["Title"] ?? "Truy cập ứng dụng nhà máy",
            Subtitle: section["Subtitle"] ?? "Mở nhanh các phần mềm sản xuất, giám sát và báo cáo vận hành."
        );
        return Ok(info);
    }
}
