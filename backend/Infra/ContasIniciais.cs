using FleetApi.Data;
using FleetApi.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace FleetApi.Infra;

/// <summary>
/// Papéis e contas que existem desde a subida (ADR-0022):
/// <list type="bullet">
/// <item>os três papéis, sempre;</item>
/// <item>a conta de operação de <c>LEVAI_ADMIN_EMAIL</c> e <c>LEVAI_ADMIN_PASSWORD</c>, se as duas vierem;</item>
/// <item>no modo demo, uma conta de cada papel com a senha de <c>LEVAI_DEMO_PASSWORD</c>.</item>
/// </list>
/// Nada é recriado se já existir, e nenhuma senha vai para o log.
/// </summary>
public static class ContasIniciais
{
    public const string VariavelEmailAdmin = "LEVAI_ADMIN_EMAIL";
    public const string VariavelSenhaAdmin = "LEVAI_ADMIN_PASSWORD";
    public const string VariavelSenhaDemo = "LEVAI_DEMO_PASSWORD";

    /// <summary>Senha das contas da demo quando a variável não vem. Só vale com o modo demo ligado.</summary>
    public const string SenhaDemoPadrao = "levai-demo-2026";

    public static readonly (string Email, string Nome, string Papel)[] ContasDemo =
    [
        ("cliente@demo.levai", "Cliente da Demo", Roles.Customer),
        ("motorista@demo.levai", "Motorista da Demo", Roles.Driver),
        ("operacao@demo.levai", "Operação da Demo", Roles.Operations),
    ];

    public static string SenhaDemo(IConfiguration configuracao) =>
        configuracao[VariavelSenhaDemo] is { Length: > 0 } s ? s : SenhaDemoPadrao;

    public static async Task GarantirAsync(IServiceProvider servicos, IConfiguration configuracao, bool modoDemo, ILogger log)
    {
        var papeis = servicos.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        foreach (var papel in Roles.All)
        {
            if (!await papeis.RoleExistsAsync(papel))
            {
                Garantir(await papeis.CreateAsync(new IdentityRole<Guid>(papel)), $"papel {papel}");
            }
        }

        var usuarios = servicos.GetRequiredService<UserManager<User>>();
        var db = servicos.GetRequiredService<AppDbContext>();

        if (configuracao[VariavelEmailAdmin] is { Length: > 0 } email && configuracao[VariavelSenhaAdmin] is { Length: > 0 } senha)
        {
            if (await CriarSeFaltarAsync(usuarios, db, email, "Operação", Roles.Operations, senha))
            {
                log.LogInformation("Conta de operacao criada a partir de {Variavel}.", VariavelEmailAdmin);
            }
        }

        if (modoDemo)
        {
            var senhaDemo = SenhaDemo(configuracao);
            var criadas = 0;
            foreach (var (emailDemo, nome, papel) in ContasDemo)
            {
                if (await CriarSeFaltarAsync(usuarios, db, emailDemo, nome, papel, senhaDemo, motoristaAprovado: true))
                {
                    criadas++;
                }
            }
            if (criadas > 0)
            {
                log.LogInformation("Modo demo: {Criadas} conta(s) de exemplo criada(s).", criadas);
            }
        }
    }

    private static async Task<bool> CriarSeFaltarAsync(
        UserManager<User> usuarios, AppDbContext db, string email, string nome, string papel, string senha,
        bool motoristaAprovado = false)
    {
        if (await usuarios.FindByEmailAsync(email) is not null)
        {
            return false;
        }

        var usuario = new User { UserName = email, Email = email, Name = nome, CreatedAt = DateTime.UtcNow, EmailConfirmed = true };
        Garantir(await usuarios.CreateAsync(usuario, senha), $"conta {papel}");
        Garantir(await usuarios.AddToRoleAsync(usuario, papel), $"papel da conta {papel}");

        if (papel == Roles.Customer)
        {
            // Na demo o celular já vem confirmado, para pedir frete sem o passo do código.
            usuario.PhoneNumber = "11900000000";
            usuario.PhoneNumberConfirmed = true;
            await usuarios.UpdateAsync(usuario);
            db.CustomerProfiles.Add(new CustomerProfile { UserId = usuario.Id, Kind = CustomerKind.Person, CreatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }

        if (papel == Roles.Driver)
        {
            db.Drivers.Add(new Driver
            {
                UserId = usuario.Id,
                Status = motoristaAprovado ? DriverStatus.Approved : DriverStatus.Draft,
                UpdatedAt = DateTime.UtcNow,
            });
            await db.SaveChangesAsync();
        }

        return true;
    }

    /// <summary>Falha cedo com o código do erro, sem ecoar senha nem e-mail.</summary>
    private static void Garantir(IdentityResult resultado, string oQue)
    {
        if (!resultado.Succeeded)
        {
            throw new ConfiguracaoInvalidaException(
                $"Nao foi possivel criar {oQue}: {string.Join(", ", resultado.Errors.Select(e => e.Code))}");
        }
    }
}
