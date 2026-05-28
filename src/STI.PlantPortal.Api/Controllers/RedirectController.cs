using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using STI.PlantPortal.Api.Data;

namespace STI.PlantPortal.Api.Controllers;

[ApiController]
public sealed class RedirectController(PlantPortalDbContext db) : ControllerBase
{
    [HttpGet("/go/{slug}")]
    public async Task<IActionResult> Go(string slug)
    {
        var normalizedSlug = slug.Trim().ToLowerInvariant();
        var app = await db.Applications
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Slug == normalizedSlug && item.IsEnabled);

        if (app is null)
        {
            return FriendlyError(
                "Khong tim thay ung dung",
                "Lien ket nay khong ton tai hoac dang bi tat. Vui long lien he admin.",
                StatusCodes.Status404NotFound);
        }

        return Redirect(app.Url);
    }

    private ContentResult FriendlyError(string title, string message, int statusCode)
    {
        Response.StatusCode = statusCode;
        var html = $$"""
            <!doctype html>
            <html lang="vi">
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>{{title}}</title>
                <style>
                    body { margin: 0; font-family: Segoe UI, sans-serif; background: #eef3f8; color: #162033; }
                    main { min-height: 100vh; display: grid; place-items: center; padding: 24px; }
                    section { max-width: 520px; background: #fff; border: 1px solid #d9e2ec; border-radius: 8px; padding: 32px; box-shadow: 0 20px 50px rgba(22, 32, 51, .12); }
                    h1 { margin: 0 0 12px; font-size: 28px; }
                    p { margin: 0 0 24px; color: #526173; line-height: 1.6; }
                    a { display: inline-flex; align-items: center; min-height: 42px; padding: 0 16px; border-radius: 6px; background: #0b7285; color: white; text-decoration: none; font-weight: 700; }
                </style>
            </head>
            <body>
                <main>
                    <section>
                        <h1>{{title}}</h1>
                        <p>{{message}}</p>
                        <a href="/">Quay ve cong portal</a>
                    </section>
                </main>
            </body>
            </html>
            """;

        return Content(html, "text/html");
    }
}
