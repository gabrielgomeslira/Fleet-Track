using FleetApi.Data;
using FleetApi.Models;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;

namespace FleetApi.Infra;

/// <summary>
/// Autenticação de pessoas (ADR-0003, ADR-0004, ADR-0022): Identity com sessão em cookie HttpOnly e
/// SameSite=Strict, chaves de proteção no banco, senha de 12+ caracteres e bloqueio por tentativas.
/// </summary>
public static class Autenticacao
{
    public const string NomeDoCookie = "levai_sessao";

    /// <summary>Cabeçalho exigido em toda escrita da v1 (defesa extra contra CSRF, ADR-0004).</summary>
    public const string CabecalhoAntiCsrf = "X-Requested-With";
    public const string ValorAntiCsrf = "levai";

    public static IServiceCollection AdicionarAutenticacao(this IServiceCollection servicos)
    {
        servicos.AddIdentityCore<User>(o =>
            {
                // Comprimento vale mais que regra de símbolo (NIST SP 800-63B); 12 é a premissa do ADR-0003.
                o.Password.RequiredLength = 12;
                o.Password.RequireDigit = false;
                o.Password.RequireLowercase = false;
                o.Password.RequireUppercase = false;
                o.Password.RequireNonAlphanumeric = false;
                o.User.RequireUniqueEmail = true;
                o.Lockout.AllowedForNewUsers = true;
                o.Lockout.MaxFailedAccessAttempts = 5;
                o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<AppDbContext>()
            .AddSignInManager();

        servicos.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies();
        servicos.ConfigureApplicationCookie(o =>
        {
            o.Cookie.Name = NomeDoCookie;
            o.Cookie.HttpOnly = true;
            o.Cookie.SameSite = SameSiteMode.Strict;
            o.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
            o.ExpireTimeSpan = TimeSpan.FromHours(8);
            o.SlidingExpiration = true;
            // API: sem redirecionar para página de login; 401 e 403 puros.
            o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; };
            o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; };
        });
        // Senha trocada ou conta bloqueada derruba a sessão em até 5 minutos (README dos ADRs).
        servicos.Configure<SecurityStampValidatorOptions>(o => o.ValidationInterval = TimeSpan.FromMinutes(5));

        servicos.AddDataProtection().PersistKeysToDbContext<AppDbContext>().SetApplicationName("levai");
        servicos.AddAuthorization();
        return servicos;
    }

    /// <summary>
    /// Escritas em <c>/api/v1</c> só com <c>X-Requested-With: levai</c>. Um formulário de outro site não
    /// consegue mandar esse cabeçalho sem passar pelo CORS, que não libera este domínio para terceiros.
    /// </summary>
    public static IApplicationBuilder ExigirCabecalhoNasEscritas(this IApplicationBuilder app) =>
        app.Use(async (contexto, proximo) =>
        {
            var escrita = !HttpMethods.IsGet(contexto.Request.Method) && !HttpMethods.IsHead(contexto.Request.Method)
                          && !HttpMethods.IsOptions(contexto.Request.Method);
            if (escrita && contexto.Request.Path.StartsWithSegments("/api/v1")
                        && contexto.Request.Headers[CabecalhoAntiCsrf] != ValorAntiCsrf)
            {
                await Results.Problem(
                        statusCode: StatusCodes.Status403Forbidden,
                        detail: $"Escritas exigem o cabecalho {CabecalhoAntiCsrf}: {ValorAntiCsrf}.")
                    .ExecuteAsync(contexto);
                return;
            }

            await proximo(contexto);
        });
}
