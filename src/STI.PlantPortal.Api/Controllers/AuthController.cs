using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using STI.PlantPortal.Api.Data;
using STI.PlantPortal.Api.Dtos;
using STI.PlantPortal.Api.Models;
using STI.PlantPortal.Api.Services;

namespace STI.PlantPortal.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    PlantPortalDbContext db,
    PasswordHashService passwordHashService,
    JwtTokenService jwtTokenService) : ControllerBase
{
    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest request)
    {
        var username = request.Username.Trim();
        var user = await db.Users.SingleOrDefaultAsync(item => item.Username == username);

        if (user is null || !user.IsActive || user.Role != UserRoles.Admin ||
            !passwordHashService.Verify(request.Password, user.PasswordHash))
        {
            return Unauthorized(new ApiMessage("Invalid username or password."));
        }

        return Ok(new LoginResponse(
            jwtTokenService.CreateToken(user),
            user.Username,
            user.Role,
            user.MustChangePassword));
    }

    [Authorize]
    [HttpPost("logout")]
    public ActionResult<ApiMessage> Logout() => Ok(new ApiMessage("Logged out."));
}
