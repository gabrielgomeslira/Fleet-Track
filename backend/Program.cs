using FleetApi.Controllers;
using FleetApi.Data;
using FleetApi.Infra;
using FleetApi.Jobs;
using FleetApi.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(o =>
    {
        o.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    });

builder.Services.AddProblemDetails();

// Retry só de falha transitória de conexão na subida (banco ainda iniciando).
builder.Services.AddDbContext<AppDbContext>((sp, options) =>
    options.UseNpgsql(
        ConexaoBanco.Resolver(sp.GetRequiredService<IConfiguration>()),
        npgsql => npgsql.EnableRetryOnFailure(maxRetryCount: 3)));

// Simulação da frota e seed: só no modo demo (FLEET_DEMO_MODE=true; padrão false). Fora dele o job
// nem é registrado, então nenhuma posição é alterada, e nada é semeado (ADR-0007).
builder.Services.AddSingleton(TimeProvider.System);
if (SimulacaoJob.Habilitado(builder.Configuration))
{
    builder.Services.AddHostedService<SimulacaoJob>();
}

// Expurgo da telemetria (H-12): roda em qualquer modo. No demo preserva o último registro de cada veículo.
builder.Services.AddSingleton(sp => Retencao.Resolver(sp.GetRequiredService<IConfiguration>()));
builder.Services.AddHostedService<ExpurgoJob>();

// Contas de pessoas e papéis do Levaí (ADR-0022).
builder.Services.AdicionarAutenticacao();
builder.Services.AdicionarLimites(builder.Configuration);
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<Arquivos>();
// SMS e pagamento: simuladores em dev, provedores reais em prod (LEVAI_AMBIENTE).
builder.Services.AdicionarProvedores(builder.Configuration);
// Endereço da frente de loja: ViaCEP (CEP) e Photon/OpenStreetMap (coordenada inicial), pela API.
builder.Services.AddHttpClient(GeoController.ClienteViaCep, c =>
{
    c.BaseAddress = new Uri("https://viacep.com.br/");
    c.Timeout = TimeSpan.FromSeconds(5);
});
builder.Services.AddHttpClient(GeoController.ClientePhoton, c =>
{
    c.BaseAddress = new Uri("https://photon.komoot.io/");
    c.Timeout = TimeSpan.FromSeconds(5);
    c.DefaultRequestHeaders.UserAgent.ParseAdd("Levai/0.1 (projeto de estudo open source)");
});

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

var app = builder.Build();

// Falha cedo: sem a configuração do banco ou com a retenção inválida a API nem começa a escutar.
try
{
    ConexaoBanco.Resolver(app.Configuration);
    var retencao = Retencao.Resolver(app.Configuration);
    Ambiente.Conferir(app.Configuration);
    if (retencao.AbaixoDoPiso)
    {
        app.Logger.LogWarning(
            "{Variavel} abaixo do piso de {Piso} h: a janela de 2 h da pagina do veiculo ficara sem dados.",
            Retencao.Variavel, Retencao.Piso.TotalHours);
    }
}
catch (ConfiguracaoInvalidaException erro)
{
    Console.Error.WriteLine(erro.Message);
    return 1;
}

// "dotnet FleetApi.dll migrate" aplica as migrações e sai, para quem prefere migrar no deploy (ADR-0002).
var somenteMigrar = args.Contains("migrate", StringComparer.OrdinalIgnoreCase);

// Migra na subida. MigrateAsync fica fora de transação própria: o lock do EF 9+ depende disso.
try
{
    using var escopo = app.Services.CreateScope();
    var db = escopo.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();

    if (!somenteMigrar && SeedDemonstracao.Habilitado(app.Configuration))
    {
        await SeedDemonstracao.ExecutarAsync(db);
    }

    if (!somenteMigrar)
    {
        await ContasIniciais.GarantirAsync(
            escopo.ServiceProvider, app.Configuration, SeedDemonstracao.Habilitado(app.Configuration), app.Logger);
        if (SeedDemonstracao.Habilitado(app.Configuration))
        {
            await SeedLevai.GarantirAsync(
                escopo.ServiceProvider.GetRequiredService<UserManager<User>>(), db,
                escopo.ServiceProvider.GetRequiredService<Arquivos>(),
                ContasIniciais.SenhaDemo(app.Configuration), app.Logger);
        }
    }
}
catch (ConfiguracaoInvalidaException erro)
{
    Console.Error.WriteLine(erro.Message);
    return 1;
}
catch (Exception erro)
{
    // Banco inalcançável ou migração quebrada: não faz sentido servir a API.
    app.Logger.LogCritical(erro, "Falha ao preparar o banco de dados; a API nao vai subir.");
    return 1;
}

if (somenteMigrar)
{
    app.Logger.LogInformation("Migracoes aplicadas.");
    return 0;
}

app.UseCors();
app.ExigirCabecalhoNasEscritas();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapControllers();
app.Run();
return 0;

public partial class Program { }
