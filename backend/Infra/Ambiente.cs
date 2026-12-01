using FleetApi.Data;

namespace FleetApi.Infra;

/// <summary>
/// Em que ambiente a API roda. O código e as telas são os mesmos nos dois; o que muda é quem está do
/// outro lado (SMS e pagamento simulados em dev, provedores reais em prod) e as facilidades de teste
/// (endpoints de dev, código do SMS na resposta, barra de dev no site). Padrão: prod.
/// </summary>
public static class Ambiente
{
    public const string Variavel = "LEVAI_AMBIENTE";
    public const string Dev = "dev";
    public const string Prod = "prod";

    public static string Atual(IConfiguration configuracao) =>
        string.Equals(configuracao[Variavel], Dev, StringComparison.OrdinalIgnoreCase) ? Dev : Prod;

    public static bool EhDev(IConfiguration configuracao) => Atual(configuracao) == Dev;

    /// <summary>
    /// Dados de exemplo (FLEET_DEMO_MODE) só em dev: contas com senha conhecida nunca podem subir num
    /// ambiente que não se declarou de desenvolvimento.
    /// </summary>
    public static void Conferir(IConfiguration configuracao)
    {
        if (SeedDemonstracao.Habilitado(configuracao) && !EhDev(configuracao))
        {
            throw new ConfiguracaoInvalidaException(
                $"FLEET_DEMO_MODE=true exige {Variavel}=dev: os dados de exemplo criam contas com senha conhecida.");
        }
    }

    /// <summary>Registra os provedores de cada ambiente.</summary>
    public static IServiceCollection AdicionarProvedores(this IServiceCollection servicos, IConfiguration configuracao)
    {
        if (EhDev(configuracao))
        {
            servicos.AddSingleton<IEnvioDeSms, SmsSimulado>();
            servicos.AddSingleton<IPagamentos, PagamentoSimulado>();
        }
        else
        {
            servicos.AddSingleton<IEnvioDeSms, SmsNaoConfigurado>();
            servicos.AddSingleton<IPagamentos, PagamentoNaoConfigurado>();
        }
        return servicos;
    }
}
