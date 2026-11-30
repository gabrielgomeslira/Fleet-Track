using FleetApi.Data;
using FleetApi.Marketplace;
using Xunit;

namespace FleetApi.Tests;

/// <summary>Regras da carga e do preço (plano do Levaí, revisões 2 e 3), sem banco.</summary>
public sealed class CotacaoTests
{
    private static ResultadoDaCotacao Cotar(ItemDaCarga[] carga, double km = 10, int andares = 0, string? categoria = null,
        bool ajudante = false, int multiplicador = 10) =>
        Cotacao.Calcular(carga, Referencia.Itens, Referencia.Categorias, Referencia.Tarifas, km, andares, categoria, ajudante, multiplicador);

    [Fact]
    public void Exemplo_do_plano_da_152_reais_e_o_motorista_recebe_121_60()
    {
        // Máquina de lavar e 3 caixas M, 12 km, 2 andares sem elevador, multiplicador 1,2x.
        var r = Cotar([new("maquina_lavar", 1), new("caixa_m", 3)], km: 12, andares: 2, multiplicador: 12);

        Assert.True(r.Accepted);
        Assert.Equal("utilitario", r.CategorySlug);
        Assert.True(r.HelperRequired);
        Assert.Equal(7200, r.Price!.SurgedCents);
        Assert.Equal(15200, r.Price.TotalCents);
        Assert.Equal(12160, r.Price.DriverNetCents);
        Assert.Equal(3040, r.Price.PlatformFeeCents);
    }

    [Fact]
    public void Geladeira_exige_van_mesmo_cabendo_no_peso_de_um_utilitario()
    {
        var r = Cotar([new("geladeira_duplex", 1)]);

        Assert.Equal("van", r.MinCategorySlug);
        Assert.Equal("van", r.CategorySlug);
        Assert.True(r.Helper);
    }

    [Fact]
    public void Caixas_pequenas_cabem_no_carro_e_dez_caixas_m_pedem_utilitario_pelo_volume_com_folga()
    {
        Assert.Equal("carro", Cotar([new("caixa_p", 3)]).CategorySlug);
        // 10 × 80 L = 800 L; com 30% de folga, 1.040 L: passa dos 400 L do carro.
        var r = Cotar([new("caixa_m", 10)]);
        Assert.Equal(1040, r.TotalVolumeLiters);
        Assert.Equal("utilitario", r.CategorySlug);
    }

    [Fact]
    public void Cliente_pode_subir_de_categoria_mas_nunca_descer()
    {
        var acima = Cotar([new("caixa_p", 1)], categoria: "van");
        var abaixo = Cotar([new("geladeira_duplex", 1)], categoria: "utilitario");

        Assert.True(acima.Accepted);
        Assert.Equal("van", acima.CategorySlug);
        Assert.False(abaixo.Accepted);
        Assert.Contains("Van", abaixo.RefusalReason);
    }

    [Fact]
    public void Carga_maior_que_o_caminhao_e_recusada_com_explicacao()
    {
        var r = Cotar([new("outro", 1, LengthCm: 600, WidthCm: 100, HeightCm: 100, WeightKg: 200)]);

        Assert.False(r.Accepted);
        Assert.Null(r.MinCategorySlug);
        Assert.Contains("maior veículo", r.RefusalReason);
        Assert.Null(r.Price);
    }

    [Fact]
    public void Item_outro_usa_as_medidas_informadas_e_pede_ajudante_acima_de_50_kg()
    {
        var leve = Cotar([new("outro", 1, LengthCm: 80, WidthCm: 50, HeightCm: 40, WeightKg: 30)]);
        var pesado = Cotar([new("outro", 1, LengthCm: 80, WidthCm: 50, HeightCm: 40, WeightKg: 60)]);

        // 80 × 50 × 40 cm = 160 L; com 30% de folga, 208 L.
        Assert.Equal(208, leve.TotalVolumeLiters);
        Assert.Equal(80, leve.MaxItemLengthCm);
        Assert.False(leve.HelperRequired);
        Assert.True(pesado.HelperRequired);
    }

    [Fact]
    public void Ajudante_pedido_soma_a_tarifa_e_o_multiplicador_fica_entre_1_e_2()
    {
        var sem = Cotar([new("caixa_p", 1)]);
        var com = Cotar([new("caixa_p", 1)], ajudante: true);
        var exagerado = Cotar([new("caixa_p", 1)], multiplicador: 35);

        Assert.Equal(sem.Price!.TotalCents + Referencia.Tarifas.HelperCents, com.Price!.TotalCents);
        Assert.Equal(20, exagerado.Price!.SurgeTenths);
    }

    [Fact]
    public void Distancia_pela_rua_e_a_reta_vezes_1_4_arredondada_a_100_m()
    {
        // Praça da Sé até a Av. Paulista com a Consolação: cerca de 2,5 km em linha reta.
        var km = Distancia.EstimadaKm(-23.5505, -46.6340, -23.5577, -46.6609);

        Assert.InRange(km, 3.5, 4.5);
        Assert.Equal(Math.Round(km, 1), km);
    }
}
