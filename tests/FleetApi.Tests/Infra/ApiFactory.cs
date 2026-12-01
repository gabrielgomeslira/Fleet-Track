using FleetApi.Jobs;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace FleetApi.Tests.Infra;

/// <summary>
/// Sobe a API em memoria contra o Postgres real indicado em ConnectionStrings__Default.
/// </summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    /// <summary>Chave so dos testes: com "true", o <see cref="ExpurgoJob"/> continua registrado.</summary>
    public const string MantemExpurgo = "TESTE_MANTER_EXPURGO";

    public const string PadraoConexao = "Host=localhost;Port=5432;Database=fleet_test;Username=postgres";

    /// <summary>Pasta das fotos enviadas nos testes, uma por execução.</summary>
    public static readonly string PastaDeArquivos = Path.Combine(Path.GetTempPath(), "levai-testes", Guid.NewGuid().ToString("N"));

    public static string ConexaoDeTeste =>
        Environment.GetEnvironmentVariable("ConnectionStrings__Default") is { Length: > 0 } valor
            ? valor
            : PadraoConexao;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:Default", ConexaoDeTeste);
        // Os testes criam os proprios dados; o seed e o job da subida so entram nos testes que ligam o
        // modo demo. Fixar "false" evita que um FLEET_DEMO_MODE do ambiente de quem roda interfira.
        builder.UseSetting("FLEET_DEMO_MODE", "false");

        // Levaí: sem limite apertado nas rotas públicas (os testes fazem muitas cotações do mesmo "IP"),
        // fotos numa pasta temporária e CEP/endereço respondidos sem sair para a internet.
        builder.UseSetting("LEVAI_RATE_LIMIT_PER_MINUTE", "100000");
        // Dev: SMS e pagamento simulados. Os testes de prod trocam para "prod".
        builder.UseSetting("LEVAI_AMBIENTE", "dev");
        builder.UseSetting("LEVAI_UPLOADS_PATH", PastaDeArquivos);
        builder.ConfigureServices(servicos =>
        {
            servicos.AddHttpClient(FleetApi.Controllers.GeoController.ClienteViaCep).ConfigurePrimaryHttpMessageHandler(() => new ServicosDeEnderecoFalsos());
            servicos.AddHttpClient(FleetApi.Controllers.GeoController.ClientePhoton).ConfigurePrimaryHttpMessageHandler(() => new ServicosDeEnderecoFalsos());
        });

        // O expurgo roda na subida e apagaria a telemetria que os testes datam de proposito no passado.
        // Fica de fora, salvo no teste que pede (MantemExpurgo) para provar a ligacao na subida.
        builder.ConfigureServices((contexto, servicos) =>
        {
            if (contexto.Configuration[MantemExpurgo] == "true")
            {
                return;
            }

            foreach (var servico in servicos
                         .Where(d => d.ServiceType == typeof(IHostedService) && d.ImplementationType == typeof(ExpurgoJob))
                         .ToList())
            {
                servicos.Remove(servico);
            }
        });
    }
}
