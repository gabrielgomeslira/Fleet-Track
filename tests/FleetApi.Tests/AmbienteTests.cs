using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FleetApi.Infra;
using FleetApi.Models;
using FleetApi.Tests.Infra;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace FleetApi.Tests;

/// <summary>Dev fiel a prod (revisão 4): mesmo código, provedores diferentes, facilidades só em dev.</summary>
public sealed class AmbienteTests(DbFixture banco) : TesteComBanco(banco)
{
    private const string Senha = "uma-senha-bem-longa";

    private static HttpClient Cliente(WebApplicationFactory<Program> fabrica)
    {
        var c = fabrica.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        c.DefaultRequestHeaders.Add(Autenticacao.CabecalhoAntiCsrf, Autenticacao.ValorAntiCsrf);
        return c;
    }

    private static async Task<JsonElement> Json(HttpResponseMessage r) =>
        JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement.Clone();

    private WebApplicationFactory<Program> Prod() =>
        Banco.Factory.WithWebHostBuilder(b => b.UseSetting(Ambiente.Variavel, Ambiente.Prod));

    private static object Endereco(double lat, double lon) => new
    {
        street = "Praça da Sé", number = "100", city = "São Paulo", state = "SP", latitude = lat, longitude = lon, placeType = "casa",
    };

    private static object Cotacao() => new
    {
        pickup = Endereco(-23.5505, -46.6340), dropoff = Endereco(-23.5577, -46.6609),
        items = new[] { new { slug = "caixa_m", quantity = 2 } }, category = (string?)null, helper = false, fragile = false, declaredValueCents = 0,
    };

    [Fact]
    public async Task Config_diz_o_ambiente_e_so_dev_lista_as_contas_de_teste()
    {
        await using var prod = Prod();
        await using var devComDemo = Banco.Factory.WithWebHostBuilder(b => b.UseSetting("FLEET_DEMO_MODE", "true"));

        var deProd = await Json(await Cliente(prod).GetAsync("/api/v1/config"));
        var deDev = await Json(await Cliente(devComDemo).GetAsync("/api/v1/config"));

        Assert.Equal("prod", deProd.GetProperty("ambiente").GetString());
        Assert.False(deProd.TryGetProperty("senha", out _));
        Assert.Equal("dev", deDev.GetProperty("ambiente").GetString());
        Assert.Equal(3, deDev.GetProperty("contas").GetArrayLength());
    }

    [Fact]
    public async Task Em_prod_sem_provedores_o_sms_e_o_pedido_falham_as_claras_e_o_codigo_nunca_volta()
    {
        await using var prod = Prod();
        using var c = Cliente(prod);
        await c.PostAsJsonAsync("/api/v1/auth/register", new { name = "Ana", email = "prod@teste.levai", password = Senha, role = Roles.Customer });

        var sms = await c.PostAsJsonAsync("/api/v1/auth/phone/send", new { phone = "(11) 91234-5678" });
        var atalhoDev = await c.PostAsync($"/api/v1/dev/freights/{Guid.NewGuid()}/pix-paid", null);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, sms.StatusCode);
        Assert.DoesNotContain("demoCode\":\"", await sms.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.NotFound, atalhoDev.StatusCode);
    }

    [Fact]
    public async Task Pedido_em_prod_sem_gateway_responde_503()
    {
        // Celular confirmado em dev (onde há SMS) e o pedido feito numa instância de prod do mesmo banco.
        using var dev = Cliente(Banco.Factory);
        await dev.PostAsJsonAsync("/api/v1/auth/register", new { name = "Ana", email = "gateway@teste.levai", password = Senha, role = Roles.Customer });
        var envio = await Json(await dev.PostAsJsonAsync("/api/v1/auth/phone/send", new { phone = "(11) 91234-5678" }));
        await dev.PostAsJsonAsync("/api/v1/auth/phone/verify", new { code = envio.GetProperty("demoCode").GetString() });

        await using var prod = Prod();
        using var c = Cliente(prod);
        await c.PostAsJsonAsync("/api/v1/auth/login", new { email = "gateway@teste.levai", password = Senha });
        var cotacao = await Json(await c.PostAsJsonAsync("/api/v1/quotes", Cotacao()));
        var form = new MultipartFormDataContent
        {
            { new StringContent(JsonSerializer.Serialize(new { quoteId = cotacao.GetProperty("id").GetGuid(), quoteToken = cotacao.GetProperty("token").GetString(), payment = new { method = "pix" } })), "data" },
        };

        var pedido = await c.PostAsync("/api/v1/freights", form);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, pedido.StatusCode);
    }

    [Fact]
    public void Dados_de_exemplo_nao_sobem_fora_de_dev()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection([new("FLEET_DEMO_MODE", "true"), new(Ambiente.Variavel, "prod")])
            .Build();

        var erro = Assert.Throws<ConfiguracaoInvalidaException>(() => Ambiente.Conferir(config));

        Assert.Contains("LEVAI_AMBIENTE=dev", erro.Message);
        Ambiente.Conferir(new ConfigurationBuilder().AddInMemoryCollection([new(Ambiente.Variavel, "prod")]).Build());
    }

    [Fact]
    public async Task No_simulador_o_pix_entra_sozinho_depois_de_alguns_segundos()
    {
        var relogio = new RelogioManual(DateTimeOffset.UtcNow);
        await using var fabrica = Banco.Factory.WithWebHostBuilder(b =>
            b.ConfigureTestServices(s => s.AddSingleton<TimeProvider>(relogio)));
        using var c = Cliente(fabrica);
        await c.PostAsJsonAsync("/api/v1/auth/register", new { name = "Ana", email = "pixsozinho@teste.levai", password = Senha, role = Roles.Customer });
        var envio = await Json(await c.PostAsJsonAsync("/api/v1/auth/phone/send", new { phone = "(11) 91234-5678" }));
        await c.PostAsJsonAsync("/api/v1/auth/phone/verify", new { code = envio.GetProperty("demoCode").GetString() });
        var cotacao = await Json(await c.PostAsJsonAsync("/api/v1/quotes", Cotacao()));
        var form = new MultipartFormDataContent
        {
            { new StringContent(JsonSerializer.Serialize(new { quoteId = cotacao.GetProperty("id").GetGuid(), quoteToken = cotacao.GetProperty("token").GetString(), payment = new { method = "pix" } })), "data" },
        };
        var id = (await Json(await c.PostAsync("/api/v1/freights", form))).GetProperty("id").GetGuid();

        var antes = await Json(await c.GetAsync($"/api/v1/freights/{id}"));
        relogio.Avancar(TimeSpan.FromSeconds(PagamentoSimulado.SegundosAtePagarPix + 1));
        var depois = await Json(await c.GetAsync($"/api/v1/freights/{id}"));

        Assert.Equal(FreightStatus.AwaitingPayment, antes.GetProperty("status").GetString());
        Assert.Equal(FreightStatus.SearchingDriver, depois.GetProperty("status").GetString());
    }

    [Fact]
    public void Seed_gera_cpf_valido_e_png_de_verdade()
    {
        var cpf = SeedLevai.CpfFicticio(123);
        var png = SeedLevai.PngLiso(4, 3, 1, 2, 3);

        Assert.True(FleetApi.Marketplace.Validacoes.CpfValido(cpf));
        Assert.Equal([0x89, 0x50, 0x4E, 0x47], png[..4]);
    }
}
