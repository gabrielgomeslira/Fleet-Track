using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FleetApi.Infra;
using FleetApi.Models;
using FleetApi.Tests.Infra;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace FleetApi.Tests;

/// <summary>Painel de operação do Levaí (revisão 4): resumo, fretes, motoristas e clientes.</summary>
public sealed class OperacaoTests(DbFixture banco) : TesteComBanco(banco)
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

    private static object Endereco(string rua, double lat, double lon) => new
    {
        street = rua, number = "10", city = "São Paulo", state = "SP", latitude = lat, longitude = lon, placeType = "casa",
    };

    [Fact]
    public async Task Operacao_ve_resumo_fretes_e_clientes_e_ninguem_mais_ve()
    {
        await using var fabrica = Banco.Factory.WithWebHostBuilder(b =>
        {
            b.UseSetting(ContasIniciais.VariavelEmailAdmin, "op-painel@teste.levai");
            b.UseSetting(ContasIniciais.VariavelSenhaAdmin, Senha);
        });

        // Um cliente pede um frete no cartão.
        using var cliente = Cliente(fabrica);
        await cliente.PostAsJsonAsync("/api/v1/auth/register", new { name = "Bia Loja", email = "bia@teste.levai", password = Senha, role = Roles.Customer });
        var envio = await Json(await cliente.PostAsJsonAsync("/api/v1/auth/phone/send", new { phone = "(11) 91234-5678" }));
        await cliente.PostAsJsonAsync("/api/v1/auth/phone/verify", new { code = envio.GetProperty("demoCode").GetString() });
        var cotacao = await Json(await cliente.PostAsJsonAsync("/api/v1/quotes", new
        {
            pickup = Endereco("Rua da Coleta", -23.5505, -46.6340), dropoff = Endereco("Rua da Entrega", -23.5577, -46.6609),
            items = new[] { new { slug = "caixa_m", quantity = 2 } }, category = (string?)null, helper = false, fragile = false, declaredValueCents = 0,
        }));
        var form = new MultipartFormDataContent
        {
            { new StringContent(JsonSerializer.Serialize(new
            {
                quoteId = cotacao.GetProperty("id").GetGuid(), quoteToken = cotacao.GetProperty("token").GetString(),
                payment = new { method = "cartao", card = new { number = "4111111111111111", holderName = "BIA", holderCpf = "52998224725", expMonth = 12, expYear = DateTime.UtcNow.Year + 2, cvv = "123" } },
            })), "data" },
        };
        Assert.Equal(HttpStatusCode.Created, (await cliente.PostAsync("/api/v1/freights", form)).StatusCode);

        using var op = Cliente(fabrica);
        await op.PostAsJsonAsync("/api/v1/auth/login", new { email = "op-painel@teste.levai", password = Senha });

        var resumo = await Json(await op.GetAsync("/api/v1/operations/overview"));
        var fretes = await Json(await op.GetAsync("/api/v1/operations/freights?status=buscando_motorista"));
        var clientes = await Json(await op.GetAsync("/api/v1/operations/customers"));
        var todos = await op.GetAsync("/api/v1/operations/drivers?status=todos");
        var clienteNoPainel = await cliente.GetAsync("/api/v1/operations/freights");

        Assert.True(resumo.GetProperty("freights").GetProperty("searching").GetInt32() >= 1);
        var frete = fretes.EnumerateArray().Single(f => f.GetProperty("customer").GetString() == "Bia Loja");
        Assert.Equal("Rua da Coleta, 10", frete.GetProperty("pickup").GetString());
        Assert.Equal("reservado", frete.GetProperty("payment").GetProperty("status").GetString());
        var bia = clientes.EnumerateArray().Single(c => c.GetProperty("email").GetString() == "bia@teste.levai");
        Assert.True(bia.GetProperty("phoneVerified").GetBoolean());
        Assert.Equal(1, bia.GetProperty("freights").GetInt32());
        Assert.Equal(HttpStatusCode.OK, todos.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, clienteNoPainel.StatusCode);
    }
}
