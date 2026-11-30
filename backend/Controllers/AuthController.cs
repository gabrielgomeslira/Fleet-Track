using System.ComponentModel.DataAnnotations;
using FleetApi.Data;
using FleetApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace FleetApi.Controllers;

/// <summary>Cadastro, login e sessão de pessoas (ADR-0003, ADR-0004, ADR-0022).</summary>
[ApiController]
[Route("api/v1/auth")]
public class AuthController(UserManager<User> usuarios, SignInManager<User> sessoes, AppDbContext db) : ControllerBase
{
    public sealed record RegisterRequest(
        [Required, StringLength(150, MinimumLength = 1)] string Name,
        [Required, EmailAddress, StringLength(254)] string Email,
        [Required] string Password,
        [Required] string Role);

    public sealed record LoginRequest([Required] string Email, [Required] string Password);

    public sealed record MeResponse(Guid Id, string Name, string Email, string Role);

    /// <summary>Cria uma conta de cliente ou de motorista e já abre a sessão.</summary>
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest pedido)
    {
        if (!Roles.SelfService.Contains(pedido.Role))
        {
            ModelState.AddModelError("role", $"Valores aceitos: {string.Join(", ", Roles.SelfService)}.");
            return ValidationProblem(ModelState);
        }

        var usuario = new User
        {
            UserName = pedido.Email.Trim(),
            Email = pedido.Email.Trim(),
            Name = pedido.Name.Trim(),
            CreatedAt = DateTime.UtcNow,
        };

        var criado = await usuarios.CreateAsync(usuario, pedido.Password);
        if (!criado.Succeeded)
        {
            if (criado.Errors.Any(e => e.Code is "DuplicateUserName" or "DuplicateEmail"))
            {
                return Problem(statusCode: StatusCodes.Status409Conflict, detail: "Ja existe uma conta com este e-mail.");
            }

            // As mensagens do Identity descrevem a regra, nunca o valor digitado.
            foreach (var erro in criado.Errors)
            {
                ModelState.AddModelError(erro.Code.StartsWith("Password") ? "password" : "email", erro.Description);
            }
            return ValidationProblem(ModelState);
        }

        await usuarios.AddToRoleAsync(usuario, pedido.Role);
        if (pedido.Role == Roles.Driver)
        {
            db.Drivers.Add(new Driver { UserId = usuario.Id, Status = DriverStatus.Pending, UpdatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }

        await sessoes.SignInAsync(usuario, isPersistent: false);
        return StatusCode(StatusCodes.Status201Created, new MeResponse(usuario.Id, usuario.Name, usuario.Email!, pedido.Role));
    }

    /// <summary>Abre a sessão. Erro de e-mail, senha ou bloqueio responde a mesma mensagem genérica.</summary>
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest pedido)
    {
        var usuario = await usuarios.FindByEmailAsync(pedido.Email.Trim());
        if (usuario is null)
        {
            return Falhou();
        }

        var resultado = await sessoes.PasswordSignInAsync(usuario, pedido.Password, isPersistent: false, lockoutOnFailure: true);
        if (!resultado.Succeeded)
        {
            return Falhou();
        }

        return Ok(await MontarMeAsync(usuario));

        IActionResult Falhou() =>
            Problem(statusCode: StatusCodes.Status401Unauthorized, detail: "E-mail ou senha incorretos, ou conta bloqueada por alguns minutos.");
    }

    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await sessoes.SignOutAsync();
        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var usuario = await usuarios.GetUserAsync(User);
        return usuario is null ? Unauthorized() : Ok(await MontarMeAsync(usuario));
    }

    private async Task<MeResponse> MontarMeAsync(User usuario)
    {
        var papeis = await usuarios.GetRolesAsync(usuario);
        return new MeResponse(usuario.Id, usuario.Name, usuario.Email!, papeis.FirstOrDefault() ?? string.Empty);
    }
}
