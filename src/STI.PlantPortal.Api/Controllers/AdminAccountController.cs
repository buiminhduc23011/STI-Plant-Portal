using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using STI.PlantPortal.Api.Data;
using STI.PlantPortal.Api.Dtos;
using STI.PlantPortal.Api.Services;

namespace STI.PlantPortal.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/admin")]
public sealed class AdminAccountController(
    PlantPortalDbContext db,
    PasswordHashService passwordHashService) : ControllerBase
{
    [HttpPost("change-password")]
    public async Task<ActionResult<ApiMessage>> ChangePassword(ChangePasswordRequest request)
    {
        var userIdValue = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdValue, out var userId))
        {
            return Unauthorized(new ApiMessage("Invalid admin token."));
        }

        var user = await db.Users.SingleOrDefaultAsync(item => item.Id == userId && item.IsActive);
        if (user is null)
        {
            return Unauthorized(new ApiMessage("Admin account is inactive or missing."));
        }

        if (!passwordHashService.Verify(request.CurrentPassword, user.PasswordHash))
        {
            return BadRequest(new ApiMessage("Current password is incorrect."));
        }

        if (request.NewPassword.Length < 8)
        {
            return BadRequest(new ApiMessage("New password must be at least 8 characters."));
        }

        user.PasswordHash = passwordHashService.Hash(request.NewPassword);
        user.MustChangePassword = false;
        await db.SaveChangesAsync();

        return Ok(new ApiMessage("Password changed."));
    }
}
