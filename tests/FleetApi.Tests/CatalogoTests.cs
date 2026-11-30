using System.Text.Json;
using FleetApi.Data;
using FleetApi.Tests.Infra;
using Xunit;

namespace FleetApi.Tests;

/// <summary>Tabelas de referência da frente de loja (plano do Levaí, revisão 2), vindas da migração.</summary>
public sealed class CatalogoTests(DbFixture banco) : TesteComBanco(banco)
{
    private async Task<JsonElement> LerCatalogo()
    {
        using var cliente = Banco.Factory.CreateClient();
        var texto = await cliente.GetStringAsync("/api/v1/catalog");
        return JsonDocument.Parse(texto).RootElement.Clone();
    }

    [Fact]
    public async Task Catalogo_e_publico_e_traz_as_quatro_categorias_da_menor_para_a_maior()
    {
        var catalogo = await LerCatalogo();

        var categorias = catalogo.GetProperty("categories").EnumerateArray().ToList();
        Assert.Equal(["carro", "utilitario", "van", "caminhao_3_4"], categorias.Select(c => c.GetProperty("slug").GetString()));
        // Cada categoria comporta mais que a anterior em tudo: o veículo mínimo é a primeira que cabe.
        for (var i = 1; i < categorias.Count; i++)
        {
            foreach (var limite in new[] { "maxItemLengthCm", "maxWeightKg", "maxVolumeLiters", "baseFareCents", "perKmCents" })
            {
                Assert.True(categorias[i].GetProperty(limite).GetInt32() > categorias[i - 1].GetProperty(limite).GetInt32(), limite);
            }
        }
    }

    [Fact]
    public async Task Itens_trazem_as_exigencias_e_o_outro_pede_medidas()
    {
        var itens = (await LerCatalogo()).GetProperty("items").EnumerateArray()
            .ToDictionary(i => i.GetProperty("slug").GetString()!);

        Assert.Equal(Referencia.Itens.Length, itens.Count);
        Assert.Equal("van", itens["geladeira_duplex"].GetProperty("minCategorySlug").GetString());
        Assert.True(itens["geladeira_duplex"].GetProperty("mustStayUpright").GetBoolean());
        Assert.True(itens["maquina_lavar"].GetProperty("requiresHelper").GetBoolean());
        Assert.True(itens["outro"].GetProperty("isCustom").GetBoolean());
        Assert.Equal(JsonValueKind.Null, itens["caixa_p"].GetProperty("minCategorySlug").ValueKind);
    }

    [Fact]
    public async Task Item_acima_do_limite_de_peso_sem_ajudante_marcado_seria_incoerente()
    {
        var catalogo = await LerCatalogo();
        var limite = catalogo.GetProperty("pricing").GetProperty("helperRequiredAboveKg").GetInt32();

        // Todo item do catálogo acima do peso que exige ajudante já vem marcado com ajudante.
        Assert.All(catalogo.GetProperty("items").EnumerateArray().Where(i => i.GetProperty("weightKg").GetInt32() > limite),
            i => Assert.True(i.GetProperty("requiresHelper").GetBoolean(), i.GetProperty("slug").GetString()));
    }

    [Fact]
    public async Task Tarifas_saem_em_centavos_e_o_multiplicador_vai_de_1_a_2()
    {
        var tarifas = (await LerCatalogo()).GetProperty("pricing");

        Assert.Equal(5000, tarifas.GetProperty("helperCents").GetInt32());
        Assert.Equal(10, tarifas.GetProperty("surgeMinTenths").GetInt32());
        Assert.Equal(20, tarifas.GetProperty("surgeMaxTenths").GetInt32());
        Assert.Equal(10, tarifas.GetProperty("quoteValidityMinutes").GetInt32());
    }
}
