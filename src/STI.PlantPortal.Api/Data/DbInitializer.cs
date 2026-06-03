using Microsoft.EntityFrameworkCore;
using STI.PlantPortal.Api.Models;
using STI.PlantPortal.Api.Services;

namespace STI.PlantPortal.Api.Data;

public static class DbInitializer
{
    public static async Task InitializeAsync(IServiceProvider services)
    {
        var db = services.GetRequiredService<PlantPortalDbContext>();
        var passwordHashService = services.GetRequiredService<PasswordHashService>();

        await db.Database.EnsureCreatedAsync();

        var adminUser = await db.Users.FirstOrDefaultAsync(u => u.Username == "admin");
        if (adminUser is null)
        {
            db.Users.Add(new User
            {
                Username = "admin",
                PasswordHash = passwordHashService.Hash("09052016"),
                Role = UserRoles.Admin,
                IsActive = true,
                MustChangePassword = true
            });
        }
        else if (adminUser.PasswordHash == passwordHashService.Hash("admin123"))
        {
            adminUser.PasswordHash = passwordHashService.Hash("09052016");
        }

        if (!await db.Applications.AnyAsync())
        {
            db.Applications.AddRange(
                new PortalApplication
                {
                    Name = "SCADA Line A",
                    Slug = "scada-line-a",
                    Url = "http://localhost:9001",
                    Description = "Monitor line status, alarms, and production signals.",
                    Category = ApplicationCategories.Scada,
                    SortOrder = 10,
                    IsEnabled = true,
                    OpenInNewTab = true
                },
                new PortalApplication
                {
                    Name = "AGV Fleet Management",
                    Slug = "agv-fleet",
                    Url = "http://localhost:9002",
                    Description = "Track AGV routes, fleet status, and charging availability.",
                    Category = ApplicationCategories.Agv,
                    SortOrder = 20,
                    IsEnabled = true,
                    OpenInNewTab = true
                },
                new PortalApplication
                {
                    Name = "MES Dashboard",
                    Slug = "mes-dashboard",
                    Url = "http://localhost:9003",
                    Description = "Production orders, WIP overview, and line performance.",
                    Category = ApplicationCategories.Mes,
                    SortOrder = 30,
                    IsEnabled = true,
                    OpenInNewTab = true
                },
                new PortalApplication
                {
                    Name = "Camera System",
                    Slug = "camera-system",
                    Url = "http://localhost:9004",
                    Description = "Open live camera views for critical production zones.",
                    Category = ApplicationCategories.Camera,
                    SortOrder = 40,
                    IsEnabled = true,
                    OpenInNewTab = true
                },
                new PortalApplication
                {
                    Name = "PLC Monitor",
                    Slug = "plc-monitor",
                    Url = "http://localhost:9005",
                    Description = "Inspect PLC connectivity, tags, and diagnostics.",
                    Category = ApplicationCategories.Plc,
                    SortOrder = 50,
                    IsEnabled = true,
                    OpenInNewTab = true
                },
                new PortalApplication
                {
                    Name = "Energy Report",
                    Slug = "energy-report",
                    Url = "http://localhost:9006",
                    Description = "Daily and monthly energy consumption reports.",
                    Category = ApplicationCategories.Report,
                    SortOrder = 60,
                    IsEnabled = true,
                    OpenInNewTab = true
                });
        }

        await db.SaveChangesAsync();
    }
}
