using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using FleetApi.Data;
using FleetApi.Marketplace;
using FleetApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FleetApi.Controllers;

/// <summary>
/// Contas, sessão, perfis e celular (ADR-0003, ADR-0004, ADR-0022, revisão 3 do plano). Uma conta pode
/// somar os perfis de cliente e de motorista.
/// </summary>
[ApiController]
[Route("api/v1")]
public class AuthController(
    UserManager<User> usuarios, SignInManager<User> sessoes, RoleManager<IdentityRole<Guid>> papeis, AppDbContext db,
    IConfiguration configuracao, TimeProvider relogio)
    : ControllerBase
{
    public const int ValidadeDoCodigoMinutos = 10;
    public const int TentativasDoCodigo = 3;

    public sealed record RegisterRequest(
        [Required, StringLength(150, MinimumLength = 1)] string Name,
        [Required, EmailAddress, StringLength(254)] string Email,
        [Required] string Password,
        [Required] string Role,
        string? CustomerKind = null,
        string? Cnpj = null,
        [StringLength(150)] string? CompanyName = null);

    public sealed record LoginRequest([Required] string Email, [Required] string Password);

    public sealed record CustomerProfileRequest(string? CustomerKind, string? Cnpj, [StringLength(150)] string? CompanyName);

    public sealed record PhoneRequest([Required] string Phone);

    public sealed record CodeRequest([Required] string Code);

    public sealed record MeResponse(
        Guid Id, string Name, string Email, string Role, IReadOnlyList<string> Roles,
        string? Phone, bool PhoneVerified, string? CustomerKind);

    /// <summary>Cria uma conta de cliente ou de motorista e já abre a sessão.</summary>
    [HttpPost("auth/register")]
    public async Task<IActionResult> Register(RegisterRequest pedido)
    {
        if (!Roles.SelfService.Contains(pedido.Role))
        {
            ModelState.AddModelError("role", $"Valores aceitos: {string.Join(", ", Roles.SelfService)}.");
            return ValidationProblem(ModelState);
        }
        if (pedido.Role == Roles.Customer && !ValidarPerfilDeCliente(pedido.CustomerKind, pedido.Cnpj, pedido.CompanyName))
        {
            return ValidationProblem(ModelState);
        }

        var usuario = new User
        {
            UserName = pedido.Email.Trim(),
            Email = pedido.Email.Trim(),
            Name = pedido.Name.Trim(),
            CreatedAt = relogio.GetUtcNow().UtcDateTime,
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

        await SomarPerfilAsync(usuario, pedido.Role, pedido.CustomerKind, pedido.Cnpj, pedido.CompanyName);
        await sessoes.SignInAsync(usuario, isPersistent: false);
        return StatusCode(StatusCodes.Status201Created, await MontarMeAsync(usuario));
    }

    /// <summary>Abre a sessão. Erro de e-mail, senha ou bloqueio responde a mesma mensagem genérica.</summary>
    [HttpPost("auth/login")]
    public async Task<IActionResult> Login(LoginRequest pedido)
    {
        var usuario = await usuarios.FindByEmailAsync(pedido.Email.Trim());
        if (usuario is null)
        {
            return Falhou();
        }

        var resultado = await sessoes.PasswordSignInAsync(usuario, pedido.Password, isPersistent: false, lockoutOnFailure: true);
        return resultado.Succeeded ? Ok(await MontarMeAsync(usuario)) : Falhou();

        IActionResult Falhou() =>
            Problem(statusCode: StatusCodes.Status401Unauthorized, detail: "E-mail ou senha incorretos, ou conta bloqueada por alguns minutos.");
    }

    [Authorize]
    [HttpPost("auth/logout")]
    public async Task<IActionResult> Logout()
    {
        await sessoes.SignOutAsync();
        return NoContent();
    }

    [Authorize]
    [HttpGet("auth/me")]
    public async Task<IActionResult> Me()
    {
        var usuario = await usuarios.GetUserAsync(User);
        return usuario is null ? Unauthorized() : Ok(await MontarMeAsync(usuario));
    }

    /// <summary>Soma o perfil de cliente à conta logada (motorista que também quer pedir frete).</summary>
    [Authorize]
    [HttpPost("customer/profile")]
    public async Task<IActionResult> AddCustomerProfile(CustomerProfileRequest pedido)
    {
        var usuario = (await usuarios.GetUserAsync(User))!;
        if (!ValidarPerfilDeCliente(pedido.CustomerKind, pedido.Cnpj, pedido.CompanyName))
        {
            return ValidationProblem(ModelState);
        }
        await SomarPerfilAsync(usuario, Roles.Customer, pedido.CustomerKind, pedido.Cnpj, pedido.CompanyName);
        await sessoes.RefreshSignInAsync(usuario);
        return Ok(await MontarMeAsync(usuario));
    }

    /// <summary>Soma o perfil de motorista à conta logada (cliente que quer dirigir). Nasce em rascunho.</summary>
    [Authorize]
    [HttpPost("driver/profile")]
    public async Task<IActionResult> AddDriverProfile()
    {
        var usuario = (await usuarios.GetUserAsync(User))!;
        await SomarPerfilAsync(usuario, Roles.Driver, null, null, null);
        await sessoes.RefreshSignInAsync(usuario);
        return Ok(await MontarMeAsync(usuario));
    }

    /// <summary>
    /// Manda um código de 6 dígitos para o celular. Sem provedor de SMS no estudo: com o SMS simulado (modo
    /// demo ou LEVAI_SMS_SIMULATED=true) o código volta na resposta; sem ele, o envio não está configurado.
    /// </summary>
    [Authorize]
    [HttpPost("auth/phone/send")]
    public async Task<IActionResult> SendPhoneCode(PhoneRequest pedido)
    {
        var celular = Validacoes.CelularNormalizado(pedido.Phone);
        if (celular is null)
        {
            ModelState.AddModelError("phone", "Informe um celular com DDD, por exemplo (11) 91234-5678.");
            return ValidationProblem(ModelState);
        }
        if (!SmsSimulado(configuracao))
        {
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, detail: "Envio de SMS nao configurado nesta instalacao.");
        }

        var usuario = (await usuarios.GetUserAsync(User))!;
        var agora = relogio.GetUtcNow().UtcDateTime;
        var codigo = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        db.PhoneVerifications.Add(new PhoneVerification
        {
            UserId = usuario.Id,
            Phone = celular,
            CodeHash = Validacoes.Hash($"{usuario.Id}:{codigo}"),
            ExpiresAt = agora.AddMinutes(ValidadeDoCodigoMinutos),
            CreatedAt = agora,
        });
        await db.SaveChangesAsync();

        return Ok(new { SentTo = $"(**) *****-{celular[^4..]}", ExpiresInMinutes = ValidadeDoCodigoMinutos, DemoCode = codigo });
    }

    /// <summary>Confere o código do último envio. Três erros ou 10 minutos invalidam o código.</summary>
    [Authorize]
    [HttpPost("auth/phone/verify")]
    public async Task<IActionResult> VerifyPhoneCode(CodeRequest pedido)
    {
        var usuario = (await usuarios.GetUserAsync(User))!;
        var agora = relogio.GetUtcNow().UtcDateTime;
        var ultimo = await db.PhoneVerifications
            .Where(p => p.UserId == usuario.Id && p.ConsumedAt == null)
            .OrderByDescending(p => p.CreatedAt)
            .FirstOrDefaultAsync();

        if (ultimo is null || ultimo.ExpiresAt <= agora || ultimo.Attempts >= TentativasDoCodigo)
        {
            return Problem(statusCode: StatusCodes.Status410Gone, detail: "Codigo expirado ou tentativas esgotadas. Peca um novo.");
        }

        if (!Validacoes.MesmoHash(ultimo.CodeHash, Validacoes.Hash($"{usuario.Id}:{pedido.Code.Trim()}")))
        {
            ultimo.Attempts++;
            await db.SaveChangesAsync();
            ModelState.AddModelError("code", $"Codigo incorreto. Restam {TentativasDoCodigo - ultimo.Attempts} tentativa(s).");
            return ValidationProblem(ModelState);
        }

        ultimo.ConsumedAt = agora;
        usuario.PhoneNumber = ultimo.Phone;
        usuario.PhoneNumberConfirmed = true;
        await usuarios.UpdateAsync(usuario);
        await db.SaveChangesAsync();
        return Ok(await MontarMeAsync(usuario));
    }

    /// <summary>Variável que liga o SMS simulado fora do modo demo (testes e estudo).</summary>
    public const string VariavelSmsSimulado = "LEVAI_SMS_SIMULATED";

    public static bool SmsSimulado(IConfiguration configuracao) =>
        SeedDemonstracao.Habilitado(configuracao)
        || (bool.TryParse(configuracao[VariavelSmsSimulado], out var ligado) && ligado);

    private bool ValidarPerfilDeCliente(string? tipo, string? cnpj, string? razaoSocial)
    {
        var kind = tipo ?? CustomerKind.Person;
        if (!CustomerKind.All.Contains(kind))
        {
            ModelState.AddModelError("customerKind", $"Valores aceitos: {string.Join(", ", CustomerKind.All)}.");
            return false;
        }
        if (kind == CustomerKind.Store)
        {
            if (!Validacoes.CnpjValido(cnpj)) ModelState.AddModelError("cnpj", "CNPJ invalido.");
            if (string.IsNullOrWhiteSpace(razaoSocial)) ModelState.AddModelError("companyName", "Informe a razao social.");
        }
        return ModelState.IsValid;
    }

    private async Task SomarPerfilAsync(User usuario, string papel, string? tipo, string? cnpj, string? razaoSocial)
    {
        // O papel nasce na subida (ContasIniciais), mas um banco restaurado ou recriado pode chegar sem ele.
        if (!await papeis.RoleExistsAsync(papel))
        {
            await papeis.CreateAsync(new IdentityRole<Guid>(papel));
        }
        if (!await usuarios.IsInRoleAsync(usuario, papel))
        {
            await usuarios.AddToRoleAsync(usuario, papel);
        }

        var agora = relogio.GetUtcNow().UtcDateTime;
        if (papel == Roles.Driver && !await db.Drivers.AnyAsync(d => d.UserId == usuario.Id))
        {
            db.Drivers.Add(new Driver { UserId = usuario.Id, Status = DriverStatus.Draft, UpdatedAt = agora });
        }
        if (papel == Roles.Customer && !await db.CustomerProfiles.AnyAsync(c => c.UserId == usuario.Id))
        {
            var loja = tipo == CustomerKind.Store;
            db.CustomerProfiles.Add(new CustomerProfile
            {
                UserId = usuario.Id,
                Kind = loja ? CustomerKind.Store : CustomerKind.Person,
                Cnpj = loja ? Validacoes.SoDigitos(cnpj) : null,
                CompanyName = loja ? razaoSocial!.Trim() : null,
                CreatedAt = agora,
            });
        }
        await db.SaveChangesAsync();
    }

    private async Task<MeResponse> MontarMeAsync(User usuario)
    {
        var papeis = (await usuarios.GetRolesAsync(usuario)).OrderBy(p => Array.IndexOf(Roles.All, p)).ToList();
        var principal = papeis.Contains(Roles.Operations) ? Roles.Operations
            : papeis.Contains(Roles.Customer) ? Roles.Customer
            : papeis.FirstOrDefault() ?? string.Empty;
        var tipo = await db.CustomerProfiles.Where(c => c.UserId == usuario.Id).Select(c => c.Kind).FirstOrDefaultAsync();
        var celular = usuario.PhoneNumber is { Length: 11 } c ? $"(**) *****-{c[^4..]}" : null;
        return new MeResponse(usuario.Id, usuario.Name, usuario.Email!, principal, papeis, celular, usuario.PhoneNumberConfirmed, tipo);
    }
}
