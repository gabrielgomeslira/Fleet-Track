using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FleetApi.Infra;
using FleetApi.Models;
using FleetApi.Tests.Infra;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace FleetApi.Tests;

/// <summary>Contas, sessão em cookie e papéis da fase 0 do Levaí (ADR-0003, ADR-0004, ADR-0022).</summary>
public sealed class AutenticacaoTests(DbFixture banco) : TesteComBanco(banco)
{
    private const string SenhaBoa = "uma-senha-bem-longa";

    private HttpClient NovoCliente(WebApplicationFactory<Program>? fabrica = null)
    {
        var cliente = (fabrica ?? Banco.Factory).CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        cliente.DefaultRequestHeaders.Add(Autenticacao.CabecalhoAntiCsrf, Autenticacao.ValorAntiCsrf);
        return cliente;
    }

    private static Task<HttpResponseMessage> Cadastrar(HttpClient cliente, string email, string papel, string senha = SenhaBoa) =>
        cliente.PostAsJsonAsync("/api/v1/auth/register", new { name = "Pessoa Teste", email, password = senha, role = papel });

    private static Task<HttpResponseMessage> Entrar(HttpClient cliente, string email, string senha = SenhaBoa) =>
        cliente.PostAsJsonAsync("/api/v1/auth/login", new { email, password = senha });

    private static async Task<JsonElement> Json(HttpResponseMessage resposta) =>
        JsonDocument.Parse(await resposta.Content.ReadAsStringAsync()).RootElement.Clone();

    [Theory]
    [InlineData(Roles.Customer)]
    [InlineData(Roles.Driver)]
    public async Task Cadastro_de_cliente_ou_motorista_abre_a_sessao_com_o_papel(string papel)
    {
        using var cliente = NovoCliente();

        var cadastro = await Cadastrar(cliente, $"{papel}@teste.levai", papel);
        var eu = await cliente.GetAsync("/api/v1/auth/me");

        Assert.Equal(HttpStatusCode.Created, cadastro.StatusCode);
        Assert.Equal(HttpStatusCode.OK, eu.StatusCode);
        var corpo = await Json(eu);
        Assert.Equal(papel, corpo.GetProperty("role").GetString());
        Assert.Equal($"{papel}@teste.levai", corpo.GetProperty("email").GetString());
    }

    [Fact]
    public async Task Cookie_de_sessao_e_HttpOnly_e_SameSite_Strict()
    {
        using var cliente = NovoCliente();

        var cadastro = await Cadastrar(cliente, "cookie@teste.levai", Roles.Customer);

        var cookie = cadastro.Headers.GetValues("Set-Cookie").Single(c => c.StartsWith(Autenticacao.NomeDoCookie));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Ninguem_se_cadastra_sozinho_como_operacao()
    {
        using var cliente = NovoCliente();

        var resposta = await Cadastrar(cliente, "intruso@teste.levai", Roles.Operations);

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.True((await Json(resposta)).GetProperty("errors").TryGetProperty("role", out _));
    }

    [Fact]
    public async Task Senha_com_menos_de_12_caracteres_e_recusada_sem_ecoar_o_valor()
    {
        using var cliente = NovoCliente();

        var resposta = await Cadastrar(cliente, "curta@teste.levai", Roles.Customer, senha: "segredo-11c");

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        var texto = await resposta.Content.ReadAsStringAsync();
        Assert.Contains("\"password\"", texto);
        Assert.DoesNotContain("segredo-11c", texto);
    }

    [Fact]
    public async Task Email_repetido_responde_409()
    {
        using var cliente = NovoCliente();
        await Cadastrar(cliente, "repetido@teste.levai", Roles.Customer);

        using var outro = NovoCliente();
        var resposta = await Cadastrar(outro, "repetido@teste.levai", Roles.Driver);

        Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
    }

    [Fact]
    public async Task Escrita_sem_o_cabecalho_anti_csrf_e_recusada()
    {
        using var cliente = Banco.Factory.CreateClient();

        var resposta = await Cadastrar(cliente, "sem-cabecalho@teste.levai", Roles.Customer);

        Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
    }

    [Fact]
    public async Task Login_com_senha_errada_responde_401_generico_e_bloqueia_depois_de_5_tentativas()
    {
        using (var cadastro = NovoCliente())
        {
            await Cadastrar(cadastro, "bloqueio@teste.levai", Roles.Customer);
        }

        using var cliente = NovoCliente();
        var inexistente = await Entrar(cliente, "ninguem@teste.levai");
        for (var i = 0; i < 5; i++)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await Entrar(cliente, "bloqueio@teste.levai", "senha-errada-123")).StatusCode);
        }
        var certaDepoisDoBloqueio = await Entrar(cliente, "bloqueio@teste.levai");

        Assert.Equal(HttpStatusCode.Unauthorized, inexistente.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, certaDepoisDoBloqueio.StatusCode);
        // A mesma mensagem para quem não existe e para quem está bloqueado: não revela contas.
        Assert.Equal((await Json(inexistente)).GetProperty("detail").GetString(),
            (await Json(certaDepoisDoBloqueio)).GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Sem_sessao_me_responde_401_e_logout_encerra_a_sessao()
    {
        using var cliente = NovoCliente();
        Assert.Equal(HttpStatusCode.Unauthorized, (await cliente.GetAsync("/api/v1/auth/me")).StatusCode);

        await Cadastrar(cliente, "sai@teste.levai", Roles.Customer);
        Assert.Equal(HttpStatusCode.NoContent, (await cliente.PostAsync("/api/v1/auth/logout", null)).StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await cliente.GetAsync("/api/v1/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Cada_papel_ve_so_a_propria_area()
    {
        using var cliente = NovoCliente();
        await Cadastrar(cliente, "area-cliente@teste.levai", Roles.Customer);
        using var motorista = NovoCliente();
        await Cadastrar(motorista, "area-motorista@teste.levai", Roles.Driver);
        using var anonimo = NovoCliente();

        Assert.Equal(HttpStatusCode.OK, (await cliente.GetAsync("/api/v1/customer/overview")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await cliente.GetAsync("/api/v1/driver/overview")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await cliente.GetAsync("/api/v1/operations/overview")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await motorista.GetAsync("/api/v1/customer/overview")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync("/api/v1/customer/overview")).StatusCode);

        var areaMotorista = await Json(await motorista.GetAsync("/api/v1/driver/overview"));
        Assert.Equal(DriverStatus.Draft, areaMotorista.GetProperty("status").GetString());
        Assert.False(areaMotorista.GetProperty("online").GetBoolean());
        Assert.Equal(0, areaMotorista.GetProperty("vehicles").GetArrayLength());
    }

    [Fact]
    public async Task Conta_de_operacao_nasce_da_configuracao_e_ve_os_totais()
    {
        await using var fabrica = Banco.Factory.WithWebHostBuilder(b =>
        {
            b.UseSetting(ContasIniciais.VariavelEmailAdmin, "admin@teste.levai");
            b.UseSetting(ContasIniciais.VariavelSenhaAdmin, SenhaBoa);
        });
        using var cliente = NovoCliente(fabrica);
        using (var motorista = NovoCliente(fabrica))
        {
            await Cadastrar(motorista, "conta-motorista@teste.levai", Roles.Driver);
        }

        Assert.Equal(HttpStatusCode.OK, (await Entrar(cliente, "admin@teste.levai")).StatusCode);
        var totais = await Json(await cliente.GetAsync("/api/v1/operations/overview"));

        Assert.Equal(1, totais.GetProperty("operators").GetInt32());
        Assert.Equal(1, totais.GetProperty("drivers").GetInt32());
        // "Em análise" conta só quem enviou o cadastro; recém-criado fica em rascunho.
        Assert.Equal(0, totais.GetProperty("driversPending").GetInt32());
    }

    [Fact]
    public async Task Modo_demo_cria_uma_conta_de_cada_papel_com_motorista_aprovado()
    {
        await using var fabrica = Banco.Factory.WithWebHostBuilder(b => b.UseSetting("FLEET_DEMO_MODE", "true"));
        using var cliente = NovoCliente(fabrica);

        foreach (var (email, _, papel) in ContasIniciais.ContasDemo)
        {
            var resposta = await Entrar(cliente, email, ContasIniciais.SenhaDemoPadrao);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(papel, (await Json(resposta)).GetProperty("role").GetString());
        }

        // O último login do laço foi o da operação; a área do motorista pede a sessão do motorista.
        await Entrar(cliente, "motorista@demo.levai", ContasIniciais.SenhaDemoPadrao);
        var motorista = await Json(await cliente.GetAsync("/api/v1/driver/overview"));
        Assert.Equal(DriverStatus.Approved, motorista.GetProperty("status").GetString());
    }
}
