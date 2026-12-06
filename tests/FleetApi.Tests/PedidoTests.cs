using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FleetApi.Infra;
using FleetApi.Models;
using FleetApi.Tests.Infra;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FleetApi.Tests;

/// <summary>Cotação sem conta, conta com celular confirmado e pedido com pagamento simulado (revisão 3).</summary>
public sealed class PedidoTests(DbFixture banco) : TesteComBanco(banco)
{
    private const string Senha = "uma-senha-bem-longa";
    private const string CartaoVisa = "4111111111111111";

    private HttpClient Cliente(WebApplicationFactory<Program>? fabrica = null)
    {
        var c = (fabrica ?? Banco.Factory).CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        c.DefaultRequestHeaders.Add(Autenticacao.CabecalhoAntiCsrf, Autenticacao.ValorAntiCsrf);
        return c;
    }

    private static object Endereco(double lat, double lon, string tipo = "casa", int andar = 0, bool elevador = false) => new
    {
        cep = "01001000", street = "Praça da Sé", number = "100", city = "São Paulo", state = "SP",
        latitude = lat, longitude = lon, placeType = tipo, floor = andar, hasElevator = elevador,
    };

    private static object PedidoDeCotacao(object[]? itens = null, string? categoria = null) => new
    {
        pickup = Endereco(-23.5505, -46.6340, "predio", 2),
        dropoff = Endereco(-23.5577, -46.6609),
        items = itens ?? [new { slug = "maquina_lavar", quantity = 1 }, new { slug = "caixa_m", quantity = 3 }],
        category = categoria,
        helper = false,
        fragile = false,
        declaredValueCents = 100_000,
    };

    private static async Task<JsonElement> Json(HttpResponseMessage r) =>
        JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement.Clone();

    private static async Task<(Guid Id, string Token, JsonElement Corpo)> Cotar(HttpClient c, object? pedido = null)
    {
        var r = await c.PostAsJsonAsync("/api/v1/quotes", pedido ?? PedidoDeCotacao());
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var corpo = await Json(r);
        return (corpo.GetProperty("id").GetGuid(), corpo.GetProperty("token").GetString()!, corpo);
    }

    /// <summary>Cria conta de cliente e confirma o celular pelo SMS simulado.</summary>
    private static async Task ClienteComCelular(HttpClient c, string email)
    {
        var cadastro = await c.PostAsJsonAsync("/api/v1/auth/register", new { name = "Ana", email, password = Senha, role = Roles.Customer });
        Assert.Equal(HttpStatusCode.Created, cadastro.StatusCode);
        var envio = await Json(await c.PostAsJsonAsync("/api/v1/auth/phone/send", new { phone = "(11) 91234-5678" }));
        var confirmacao = await c.PostAsJsonAsync("/api/v1/auth/phone/verify", new { code = envio.GetProperty("demoCode").GetString() });
        Assert.Equal(HttpStatusCode.OK, confirmacao.StatusCode);
    }

    private static Task<HttpResponseMessage> Pedir(HttpClient c, Guid cotacao, string token, object pagamento, params byte[][] fotos)
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent(JsonSerializer.Serialize(new { quoteId = cotacao, quoteToken = token, payment = pagamento })), "data" },
        };
        foreach (var foto in fotos)
        {
            var arquivo = new ByteArrayContent(foto);
            arquivo.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
            form.Add(arquivo, "photos", "foto.jpg");
        }
        return c.PostAsync("/api/v1/freights", form);
    }

    private static object Cartao(string numero = CartaoVisa) => new
    {
        method = "cartao",
        card = new { number = numero, holderName = "ANA TESTE", holderCpf = "52998224725", expMonth = 12, expYear = 2035, cvv = "123" },
    };

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, 0, 0];

    [Fact]
    public async Task Cotacao_sai_sem_conta_com_token_validade_e_o_veiculo_minimo()
    {
        using var anonimo = Cliente();

        var (id, token, corpo) = await Cotar(anonimo);

        Assert.NotEqual(Guid.Empty, id);
        Assert.True(token.Length >= 40);
        var resultado = corpo.GetProperty("result");
        Assert.True(resultado.GetProperty("accepted").GetBoolean());
        Assert.Equal("utilitario", resultado.GetProperty("categorySlug").GetString());
        Assert.Equal(2, resultado.GetProperty("floorsWithoutElevator").GetInt32());
        Assert.True(corpo.GetProperty("expiresAt").GetDateTime() > DateTime.UtcNow.AddMinutes(9));

        await using var db = DbFixture.CriarContexto();
        var guardada = await db.Quotes.SingleAsync(q => q.Id == id);
        Assert.NotEqual(token, guardada.TokenHash); // só o hash do token fica no banco
        Assert.Null(guardada.CustomerId);
    }

    [Fact]
    public async Task Cotacao_valida_endereco_item_e_valor_declarado()
    {
        using var anonimo = Cliente();
        var pedido = new
        {
            pickup = Endereco(10, 10),
            dropoff = Endereco(-23.5577, -46.6609, "barco"),
            items = new object[] { new { slug = "piano", quantity = 1 }, new { slug = "outro", quantity = 1 } },
            helper = false, fragile = false, declaredValueCents = 999_999_999,
        };

        var r = await anonimo.PostAsJsonAsync("/api/v1/quotes", pedido);

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        var erros = (await Json(r)).GetProperty("errors");
        foreach (var campo in new[] { "pickup.latitude", "dropoff.placeType", "items[0].slug", "items[1]", "declaredValueCents" })
        {
            Assert.True(erros.TryGetProperty(campo, out _), campo);
        }
    }

    [Fact]
    public async Task Pedido_exige_conta_de_cliente_e_celular_confirmado()
    {
        using var c = Cliente();
        var (id, token, _) = await Cotar(c);

        Assert.Equal(HttpStatusCode.Unauthorized, (await Pedir(c, id, token, Cartao())).StatusCode);

        await c.PostAsJsonAsync("/api/v1/auth/register", new { name = "Ana", email = "sem-celular@teste.levai", password = Senha, role = Roles.Customer });
        var semCelular = await Pedir(c, id, token, Cartao());

        Assert.Equal(HttpStatusCode.Forbidden, semCelular.StatusCode);
        Assert.Contains("phone-not-verified", (await Json(semCelular)).GetProperty("type").GetString());
    }

    [Fact]
    public async Task Pedido_com_cartao_reserva_o_valor_guarda_so_os_4_digitos_e_a_cotacao_nao_se_repete()
    {
        using var c = Cliente();
        var (id, token, cotacao) = await Cotar(c);
        await ClienteComCelular(c, "cartao@teste.levai");

        var r = await Pedir(c, id, token, Cartao());
        var repetido = await Pedir(c, id, token, Cartao());

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var frete = await Json(r);
        Assert.Equal(FreightStatus.SearchingDriver, frete.GetProperty("status").GetString());
        Assert.Equal(cotacao.GetProperty("result").GetProperty("price").GetProperty("totalCents").GetInt32(), frete.GetProperty("totalCents").GetInt32());
        Assert.Equal(PaymentStatus.Authorized, frete.GetProperty("payment").GetProperty("status").GetString());
        Assert.Equal("1111", frete.GetProperty("payment").GetProperty("cardLast4").GetString());
        Assert.Equal("Visa", frete.GetProperty("payment").GetProperty("cardBrand").GetString());
        Assert.Matches("^[0-9]{4}$", frete.GetProperty("deliveryCode").GetString());
        Assert.Equal(HttpStatusCode.Conflict, repetido.StatusCode);

        await using var db = DbFixture.CriarContexto();
        Assert.DoesNotContain(CartaoVisa, string.Join("|", await db.Payments.Select(p => p.CardBrand + p.CardLast4).ToListAsync()));
    }

    [Fact]
    public async Task Cotacao_vencida_e_recusada_e_pede_para_recalcular()
    {
        using var c = Cliente();
        var (id, token, _) = await Cotar(c);
        await ClienteComCelular(c, "vencida@teste.levai");
        await using (var db = DbFixture.CriarContexto())
        {
            await db.Quotes.Where(q => q.Id == id).ExecuteUpdateAsync(s => s.SetProperty(q => q.ExpiresAt, DateTime.UtcNow.AddMinutes(-1)));
        }

        var r = await Pedir(c, id, token, Cartao());

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
        Assert.Contains("quote-expired", (await Json(r)).GetProperty("type").GetString());
    }

    [Fact]
    public async Task Token_errado_nao_encontra_a_cotacao_e_cartao_0002_simula_recusa()
    {
        using var c = Cliente();
        var (id, token, _) = await Cotar(c);
        await ClienteComCelular(c, "recusa@teste.levai");

        Assert.Equal(HttpStatusCode.NotFound, (await Pedir(c, id, "token-de-outra-pessoa", Cartao())).StatusCode);
        Assert.Equal(HttpStatusCode.PaymentRequired, (await Pedir(c, id, token, Cartao("4000000000000002"))).StatusCode);
    }

    [Fact]
    public async Task Pix_fica_pendente_ate_pagar_e_cancelar_depois_do_pagamento_estorna()
    {
        var relogio = new RelogioManual(DateTimeOffset.UtcNow);
        await using var fabrica = Banco.Factory.WithWebHostBuilder(b =>
            b.ConfigureTestServices(servicos => servicos.AddSingleton<TimeProvider>(relogio)));
        using var c = Cliente(fabrica);
        var (id, token, _) = await Cotar(c);
        await ClienteComCelular(c, "pix@teste.levai");

        var frete = await Json(await Pedir(c, id, token, new { method = "pix" }));
        var freteId = frete.GetProperty("id").GetGuid();
        relogio.Avancar(TimeSpan.FromSeconds(PagamentoSimulado.SegundosAtePagarPix + 1));
        var depois = await Json(await c.GetAsync($"/api/v1/freights/{freteId}"));
        var cancelado = await Json(await c.PostAsync($"/api/v1/freights/{freteId}/cancel", null));
        var deNovo = await c.PostAsync($"/api/v1/freights/{freteId}/cancel", null);

        Assert.Equal(FreightStatus.AwaitingPayment, frete.GetProperty("status").GetString());
        Assert.Equal(PaymentStatus.Pending, frete.GetProperty("payment").GetProperty("status").GetString());
        Assert.StartsWith("000201", frete.GetProperty("payment").GetProperty("pixCode").GetString());
        Assert.Equal(FreightStatus.SearchingDriver, depois.GetProperty("status").GetString());
        Assert.Equal(PaymentStatus.Paid, depois.GetProperty("payment").GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, depois.GetProperty("payment").GetProperty("pixCode").ValueKind);
        Assert.Equal(FreightStatus.CancelledByCustomer, cancelado.GetProperty("status").GetString());
        Assert.Equal(PaymentStatus.Refunded, cancelado.GetProperty("payment").GetProperty("status").GetString());
        Assert.Equal(HttpStatusCode.Conflict, deNovo.StatusCode);
    }

    [Fact]
    public async Task Item_outro_exige_foto_e_o_frete_e_visivel_so_para_o_dono()
    {
        using var c = Cliente();
        var outro = PedidoDeCotacao([new { slug = "outro", quantity = 1, description = "Aquário", lengthCm = 80, widthCm = 40, heightCm = 50, weightKg = 30 }]);
        var (id, token, _) = await Cotar(c, outro);
        await ClienteComCelular(c, "outro@teste.levai");

        var semFoto = await Pedir(c, id, token, Cartao());
        var comFoto = await Pedir(c, id, token, Cartao(), Jpeg);
        var freteId = (await Json(comFoto)).GetProperty("id").GetGuid();

        using var intruso = Cliente();
        await ClienteComCelular(intruso, "intruso@teste.levai");

        Assert.Equal(HttpStatusCode.BadRequest, semFoto.StatusCode);
        Assert.Equal(HttpStatusCode.Created, comFoto.StatusCode);
        Assert.Equal(1, (await Json(comFoto)).GetProperty("photoCount").GetInt32());
        Assert.Equal(HttpStatusCode.NotFound, (await intruso.GetAsync($"/api/v1/freights/{freteId}")).StatusCode);
        Assert.Equal(1, (await Json(await c.GetAsync("/api/v1/freights"))).GetArrayLength());
    }

    [Fact]
    public async Task Codigo_do_celular_errado_tres_vezes_invalida_o_codigo()
    {
        using var c = Cliente();
        await c.PostAsJsonAsync("/api/v1/auth/register", new { name = "Ana", email = "codigo@teste.levai", password = Senha, role = Roles.Customer });
        await c.PostAsJsonAsync("/api/v1/auth/phone/send", new { phone = "11912345678" });

        for (var i = 0; i < 3; i++)
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/v1/auth/phone/verify", new { code = "000000x" })).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Gone, (await c.PostAsJsonAsync("/api/v1/auth/phone/verify", new { code = "000000" })).StatusCode);
    }

    [Fact]
    public async Task Loja_precisa_de_cnpj_valido_e_razao_social()
    {
        using var c = Cliente();

        var invalida = await c.PostAsJsonAsync("/api/v1/auth/register", new
        {
            name = "Bia", email = "loja@teste.levai", password = Senha, role = Roles.Customer, customerKind = "loja", cnpj = "11.222.333/0001-80",
        });
        var valida = await c.PostAsJsonAsync("/api/v1/auth/register", new
        {
            name = "Bia", email = "loja@teste.levai", password = Senha, role = Roles.Customer,
            customerKind = "loja", cnpj = "11.222.333/0001-81", companyName = "Bia Móveis Ltda",
        });

        Assert.Equal(HttpStatusCode.BadRequest, invalida.StatusCode);
        Assert.True((await Json(invalida)).GetProperty("errors").TryGetProperty("companyName", out _));
        Assert.Equal("loja", (await Json(valida)).GetProperty("customerKind").GetString());
    }

    [Fact]
    public async Task Exemplos_da_home_saem_da_mesma_regra_de_preco()
    {
        using var anonimo = Cliente();

        var exemplos = await Json(await anonimo.GetAsync("/api/v1/catalog/examples"));

        Assert.Equal("van", exemplos.GetProperty("customer").GetProperty("category").GetString());
        Assert.Equal("utilitario", exemplos.GetProperty("store").GetProperty("category").GetString());
        Assert.True(exemplos.GetProperty("driver").GetProperty("price").GetProperty("driverNetCents").GetInt32() > 0);
    }

    [Fact]
    public async Task Rotas_publicas_tem_limite_por_minuto()
    {
        await using var fabrica = Banco.Factory.WithWebHostBuilder(b => b.UseSetting(Limites.Variavel, "2"));
        using var c = Cliente(fabrica);

        var codigos = new List<HttpStatusCode>();
        for (var i = 0; i < 3; i++)
        {
            codigos.Add((await c.PostAsJsonAsync("/api/v1/quotes", PedidoDeCotacao())).StatusCode);
        }

        Assert.Equal([HttpStatusCode.Created, HttpStatusCode.Created, HttpStatusCode.TooManyRequests], codigos);
    }

    [Fact]
    public async Task Cep_e_endereco_passam_pela_api()
    {
        using var c = Cliente();

        var cep = await Json(await c.GetAsync("/api/v1/geo/cep/01001-000"));
        var semCep = await c.GetAsync("/api/v1/geo/cep/99999999");
        var busca = await Json(await c.GetAsync("/api/v1/geo/search?q=Praça da Sé 100 São Paulo"));
        var semBusca = await c.GetAsync("/api/v1/geo/search?q=naoexiste");

        Assert.Equal("Praça da Sé", cep.GetProperty("street").GetString());
        Assert.Equal("SP", cep.GetProperty("state").GetString());
        Assert.Equal(HttpStatusCode.NotFound, semCep.StatusCode);
        Assert.Equal(-23.5505, busca.GetProperty("latitude").GetDouble(), 3);
        Assert.Equal(HttpStatusCode.NotFound, semBusca.StatusCode);
    }

    [Fact]
    public async Task Motorista_soma_o_perfil_de_cliente_na_mesma_conta()
    {
        using var c = Cliente();
        await c.PostAsJsonAsync("/api/v1/auth/register", new { name = "Rui", email = "rui@teste.levai", password = Senha, role = Roles.Driver });

        var r = await c.PostAsJsonAsync("/api/v1/customer/profile", new { customerKind = "pessoa" });
        var eu = await Json(await c.GetAsync("/api/v1/auth/me"));

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal([Roles.Customer, Roles.Driver], eu.GetProperty("roles").EnumerateArray().Select(x => x.GetString()).Order());
        Assert.Equal(HttpStatusCode.OK, (await c.GetAsync("/api/v1/customer/overview")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.GetAsync("/api/v1/driver/overview")).StatusCode);
    }
}
