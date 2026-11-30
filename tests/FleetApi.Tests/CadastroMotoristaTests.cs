using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FleetApi.Infra;
using FleetApi.Models;
using FleetApi.Tests.Infra;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace FleetApi.Tests;

/// <summary>Cadastro do motorista em etapas e análise pela operação (revisão 3 do plano).</summary>
public sealed class CadastroMotoristaTests(DbFixture banco) : TesteComBanco(banco)
{
    private const string Senha = "uma-senha-bem-longa";
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, 0, 0];
    private static readonly int Ano = DateTime.UtcNow.Year;

    private HttpClient Cliente(WebApplicationFactory<Program>? fabrica = null)
    {
        var c = (fabrica ?? Banco.Factory).CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        c.DefaultRequestHeaders.Add(Autenticacao.CabecalhoAntiCsrf, Autenticacao.ValorAntiCsrf);
        return c;
    }

    private static async Task<JsonElement> Json(HttpResponseMessage r) =>
        JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement.Clone();

    private static async Task<HttpClient> Motorista(HttpClient c, string email)
    {
        var r = await c.PostAsJsonAsync("/api/v1/auth/register", new { name = "Rui Motorista", email, password = Senha, role = Roles.Driver });
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return c;
    }

    private static Task<HttpResponseMessage> Documento(HttpClient c, string tipo, byte[]? conteudo = null)
    {
        var arquivo = new ByteArrayContent(conteudo ?? Jpeg);
        arquivo.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        return c.PostAsync($"/api/v1/driver/onboarding/documents/{tipo}", new MultipartFormDataContent { { arquivo, "file", "foto.jpg" } });
    }

    /// <summary>Preenche todas as etapas com dados válidos.</summary>
    private static async Task Completo(HttpClient c, string cnh = "B", string veiculo = "van", string placa = "ABC1D23")
    {
        Assert.Equal(HttpStatusCode.OK, (await c.PutAsJsonAsync("/api/v1/driver/onboarding/personal",
            new { cpf = "529.982.247-25", birthDate = $"{Ano - 30}-05-10", city = "São Paulo - SP" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.PutAsJsonAsync("/api/v1/driver/onboarding/license",
            new { number = "12345678901", category = cnh, expiresOn = $"{Ano + 3}-01-01", hasEar = true })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.PutAsJsonAsync("/api/v1/driver/onboarding/vehicle",
            new { category = veiculo, plate = placa, model = "Fiat Ducato", year = Ano - 4 })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.PutAsJsonAsync("/api/v1/driver/onboarding/payout", new { pixKey = "52998224725" })).StatusCode);
        foreach (var tipo in DriverDocumentKind.All)
        {
            Assert.Equal(HttpStatusCode.OK, (await Documento(c, tipo)).StatusCode);
        }
    }

    [Fact]
    public async Task Cadastro_comeca_em_rascunho_e_lista_o_que_falta()
    {
        using var c = await Motorista(Cliente(), "rascunho@teste.levai");

        var cadastro = await Json(await c.GetAsync("/api/v1/driver/onboarding"));
        var envio = await c.PostAsync("/api/v1/driver/onboarding/submit", null);

        Assert.Equal(DriverStatus.Draft, cadastro.GetProperty("status").GetString());
        var falta = cadastro.GetProperty("missing").EnumerateArray().Select(x => x.GetString()).ToList();
        Assert.Contains("personal", falta);
        Assert.Contains("documents.crlv", falta);
        Assert.Equal(HttpStatusCode.BadRequest, envio.StatusCode);
    }

    [Fact]
    public async Task Regras_de_idade_cnh_veiculo_e_pix()
    {
        using var c = await Motorista(Cliente(), "regras@teste.levai");

        var jovem = await c.PutAsJsonAsync("/api/v1/driver/onboarding/personal", new { cpf = "52998224725", birthDate = $"{Ano - 19}-01-01", city = "São Paulo - SP" });
        var cidade = await c.PutAsJsonAsync("/api/v1/driver/onboarding/personal", new { cpf = "52998224725", birthDate = $"{Ano - 30}-01-01", city = "Recife - PE" });
        var semEar = await c.PutAsJsonAsync("/api/v1/driver/onboarding/license", new { number = "12345678901", category = "B", expiresOn = $"{Ano + 1}-01-01", hasEar = false });
        var vencida = await c.PutAsJsonAsync("/api/v1/driver/onboarding/license", new { number = "12345678901", category = "B", expiresOn = $"{Ano - 1}-01-01", hasEar = true });
        var velho = await c.PutAsJsonAsync("/api/v1/driver/onboarding/vehicle", new { category = "van", plate = "ABC1234", model = "Kombi", year = Ano - 20 });
        var placa = await c.PutAsJsonAsync("/api/v1/driver/onboarding/vehicle", new { category = "van", plate = "AB-12", model = "Van", year = Ano - 2 });
        await c.PutAsJsonAsync("/api/v1/driver/onboarding/personal", new { cpf = "52998224725", birthDate = $"{Ano - 30}-01-01", city = "São Paulo - SP" });
        var pixDeOutro = await c.PutAsJsonAsync("/api/v1/driver/onboarding/payout", new { pixKey = "11144477735" });
        var naoImagem = await Documento(c, DriverDocumentKind.Crlv, "%PDF-1.4 nao e imagem"u8.ToArray());

        foreach (var r in new[] { jovem, cidade, semEar, vencida, velho, placa, pixDeOutro, naoImagem })
        {
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        }
    }

    [Fact]
    public async Task Cnh_b_nao_serve_para_caminhao_e_o_envio_e_recusado()
    {
        using var c = await Motorista(Cliente(), "caminhao@teste.levai");
        await Completo(c, cnh: "B", veiculo: "caminhao_3_4");

        var envio = await c.PostAsync("/api/v1/driver/onboarding/submit", null);

        Assert.Equal(HttpStatusCode.BadRequest, envio.StatusCode);
        Assert.True((await Json(envio)).GetProperty("errors").TryGetProperty("license.category", out _));
    }

    [Fact]
    public async Task Cpf_vem_mascarado_e_em_analise_nao_se_edita()
    {
        using var c = await Motorista(Cliente(), "analise@teste.levai");
        await Completo(c);

        var enviado = await Json(await c.PostAsync("/api/v1/driver/onboarding/submit", null));
        var edicao = await c.PutAsJsonAsync("/api/v1/driver/onboarding/payout", new { pixKey = "52998224725" });

        Assert.Equal(DriverStatus.InReview, enviado.GetProperty("status").GetString());
        Assert.Equal("***.***.247-25", enviado.GetProperty("personal").GetProperty("cpf").GetString());
        Assert.DoesNotContain("52998224725", enviado.ToString());
        Assert.Equal(HttpStatusCode.Conflict, edicao.StatusCode);
    }

    [Fact]
    public async Task Operacao_ve_a_fila_os_documentos_e_decide()
    {
        await using var fabrica = Banco.Factory.WithWebHostBuilder(b =>
        {
            b.UseSetting(ContasIniciais.VariavelEmailAdmin, "op@teste.levai");
            b.UseSetting(ContasIniciais.VariavelSenhaAdmin, Senha);
        });
        using var motorista = await Motorista(Cliente(fabrica), "fila@teste.levai");
        await Completo(motorista);
        await motorista.PostAsync("/api/v1/driver/onboarding/submit", null);
        using var op = Cliente(fabrica);
        await op.PostAsJsonAsync("/api/v1/auth/login", new { email = "op@teste.levai", password = Senha });

        var fila = await Json(await op.GetAsync("/api/v1/operations/drivers"));
        var item = fila[0];
        var userId = item.GetProperty("userId").GetGuid();
        var docId = item.GetProperty("onboarding").GetProperty("documents")[0].GetProperty("id").GetGuid();
        var arquivo = await op.GetAsync($"/api/v1/operations/drivers/{userId}/documents/{docId}");
        var semMotivo = await op.PostAsJsonAsync($"/api/v1/operations/drivers/{userId}/review", new { decision = "corrigir" });
        var corrigir = await Json(await op.PostAsJsonAsync($"/api/v1/operations/drivers/{userId}/review", new { decision = "corrigir", note = "A foto do CRLV está cortada." }));
        var paraMotorista = await Json(await motorista.GetAsync("/api/v1/driver/onboarding"));
        var motoristaNaFila = await motorista.GetAsync("/api/v1/operations/drivers");

        Assert.Equal(1, fila.GetArrayLength());
        Assert.Equal(HttpStatusCode.OK, arquivo.StatusCode);
        Assert.Equal("image/jpeg", arquivo.Content.Headers.ContentType!.MediaType);
        Assert.Equal(HttpStatusCode.BadRequest, semMotivo.StatusCode);
        Assert.Equal(DriverStatus.NeedsFix, corrigir.GetProperty("status").GetString());
        Assert.Equal("A foto do CRLV está cortada.", paraMotorista.GetProperty("reviewNote").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, motoristaNaFila.StatusCode);

        // Corrigido e reenviado, a operação aprova.
        Assert.Equal(HttpStatusCode.OK, (await Documento(motorista, DriverDocumentKind.Crlv)).StatusCode);
        await motorista.PostAsync("/api/v1/driver/onboarding/submit", null);
        var aprovado = await Json(await op.PostAsJsonAsync($"/api/v1/operations/drivers/{userId}/review", new { decision = "aprovar" }));
        Assert.Equal(DriverStatus.Approved, aprovado.GetProperty("status").GetString());
    }

    [Fact]
    public async Task Cliente_soma_o_perfil_de_motorista_sem_criar_outra_conta()
    {
        using var c = Cliente();
        await c.PostAsJsonAsync("/api/v1/auth/register", new { name = "Ana", email = "ana@teste.levai", password = Senha, role = Roles.Customer });

        var r = await c.PostAsync("/api/v1/driver/profile", null);
        var cadastro = await c.GetAsync("/api/v1/driver/onboarding");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Contains(Roles.Driver, (await Json(r)).GetProperty("roles").EnumerateArray().Select(x => x.GetString()));
        Assert.Equal(HttpStatusCode.OK, cadastro.StatusCode);
    }
}
