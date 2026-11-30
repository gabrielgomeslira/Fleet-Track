using FleetApi.Models;

namespace FleetApi.Data;

/// <summary>
/// Valores iniciais das tabelas de referência do marketplace (plano do Levaí, revisão 2): limites e
/// tarifas por categoria, catálogo de itens e regras numéricas. Entram pela migração e podem ser
/// ajustados depois direto nas tabelas. São um ponto de partida aproximado, não um estudo de mercado.
/// </summary>
public static class Referencia
{
    public static readonly VehicleCategory[] Categorias =
    [
        new() { Slug = "carro", Name = "Carro", SortOrder = 1, MaxItemLengthCm = 100, MaxWeightKg = 200, MaxVolumeLiters = 400, BaseFareCents = 1500, PerKmCents = 180 },
        new() { Slug = "utilitario", Name = "Utilitário", SortOrder = 2, MaxItemLengthCm = 180, MaxWeightKg = 650, MaxVolumeLiters = 3000, BaseFareCents = 3000, PerKmCents = 250 },
        new() { Slug = "van", Name = "Van", SortOrder = 3, MaxItemLengthCm = 300, MaxWeightKg = 1500, MaxVolumeLiters = 10000, BaseFareCents = 6000, PerKmCents = 350 },
        new() { Slug = "caminhao_3_4", Name = "Caminhão 3/4", SortOrder = 4, MaxItemLengthCm = 450, MaxWeightKg = 3500, MaxVolumeLiters = 20000, BaseFareCents = 12000, PerKmCents = 500 },
    ];

    public static readonly CatalogItem[] Itens =
    [
        new() { Slug = "caixa_p", Name = "Caixa P (40 × 30 × 30 cm)", SortOrder = 1, VolumeLiters = 40, WeightKg = 10, MaxLengthCm = 40 },
        new() { Slug = "caixa_m", Name = "Caixa M (50 × 40 × 40 cm)", SortOrder = 2, VolumeLiters = 80, WeightKg = 20, MaxLengthCm = 50 },
        new() { Slug = "caixa_g", Name = "Caixa G (60 × 50 × 50 cm)", SortOrder = 3, VolumeLiters = 150, WeightKg = 30, MaxLengthCm = 60 },
        new() { Slug = "tv_55", Name = "TV até 55 polegadas", SortOrder = 4, VolumeLiters = 150, WeightKg = 20, MaxLengthCm = 130, Fragile = true, MustStayUpright = true },
        new() { Slug = "fogao_4_bocas", Name = "Fogão 4 bocas", SortOrder = 5, VolumeLiters = 250, WeightKg = 35, MaxLengthCm = 90 },
        new() { Slug = "maquina_lavar", Name = "Máquina de lavar", SortOrder = 6, VolumeLiters = 350, WeightKg = 70, MaxLengthCm = 100, RequiresHelper = true },
        new() { Slug = "geladeira_duplex", Name = "Geladeira duplex", SortOrder = 7, VolumeLiters = 700, WeightKg = 80, MaxLengthCm = 190, MinCategorySlug = "van", RequiresHelper = true, MustStayUpright = true },
        new() { Slug = "sofa_3_lugares", Name = "Sofá de 3 lugares", SortOrder = 8, VolumeLiters = 1500, WeightKg = 60, MaxLengthCm = 210, MinCategorySlug = "van", RequiresHelper = true },
        new() { Slug = "colchao_casal", Name = "Colchão de casal", SortOrder = 9, VolumeLiters = 500, WeightKg = 25, MaxLengthCm = 190, MinCategorySlug = "van" },
        new() { Slug = "outro", Name = "Outro (informe medidas, peso e foto)", SortOrder = 99, IsCustom = true },
    ];

    public static readonly Pricing Tarifas = new()
    {
        Id = 1,
        HelperCents = 5000,
        PerFloorCents = 1500,
        PlatformFeePercent = 20,
        WaitPerMinuteCents = 100,
        WaitToleranceMinutes = 15,
        QuoteValidityMinutes = 10,
        SurgeMinTenths = 10,
        SurgeMaxTenths = 20,
        DeclaredValueMaxCents = 500_000,
        CancellationFeePercent = 20,
        CancellationFeeMinCents = 1000,
        FreeCancelMinutesAfterAccept = 2,
        HelperRequiredAboveKg = 50,
        VolumeSlackPercent = 30,
    };
}
