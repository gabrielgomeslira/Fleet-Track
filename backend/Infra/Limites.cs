using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace FleetApi.Infra;

/// <summary>
/// Limite de requisições das rotas públicas (cotação, CEP, endereço): ninguém usa o Levaí como
/// calculadora de rota grátis. Janela fixa de 1 minuto por IP, com o teto em
/// <c>LEVAI_RATE_LIMIT_PER_MINUTE</c> (padrão 60).
/// </summary>
public static class Limites
{
    public const string Publico = "publico";
    public const string Variavel = "LEVAI_RATE_LIMIT_PER_MINUTE";

    public static IServiceCollection AdicionarLimites(this IServiceCollection servicos, IConfiguration configuracao)
    {
        var porMinuto = int.TryParse(configuracao[Variavel], out var valor) && valor > 0 ? valor : 60;
        servicos.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.AddPolicy(Publico, contexto => RateLimitPartition.GetFixedWindowLimiter(
                contexto.Connection.RemoteIpAddress?.ToString() ?? "sem-ip",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = porMinuto, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
        });
        return servicos;
    }
}
