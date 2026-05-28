namespace STI.PlantPortal.Api.Dtos;

public sealed class LoginRequest
{
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
}

public sealed record LoginResponse(
    string Token,
    string Username,
    string Role,
    bool MustChangePassword);

public sealed class ChangePasswordRequest
{
    public string CurrentPassword { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

public sealed record ApiMessage(string Message);
