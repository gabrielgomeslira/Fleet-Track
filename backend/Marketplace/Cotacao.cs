using FleetApi.Models;

namespace FleetApi.Marketplace;

/// <summary>Uma linha da carga: item do catálogo (com quantidade) ou "outro" com medidas e peso.</summary>
public sealed record ItemDaCarga(
    string Slug, int Quantity, int? LengthCm = null, int? WidthCm = null, int? HeightCm = null, int? WeightKg = null);

/// <summary>Parcelas do preço, em centavos. O total é o que o cliente vê e paga.</summary>
public sealed record Parcelas(
    int BaseCents, int DistanceCents, int SubtotalCents, int SurgeTenths, int SurgedCents,
    int HelperCents, int FloorsCents, int TotalCents, int PlatformFeeCents, int DriverNetCents);

/// <summary>Resultado da cotação: o que a carga exige, o veículo escolhido e o preço.</summary>
public sealed record ResultadoDaCotacao(
    bool Accepted,
    string? RefusalReason,
    string? MinCategorySlug,
    string? CategorySlug,
    bool HelperRequired,
    bool Helper,
    int TotalWeightKg,
    int TotalVolumeLiters,
    int MaxItemLengthCm,
    double DistanceKm,
    int FloorsWithoutElevator,
    Parcelas? Price);

/// <summary>
/// Regras da carga e do preço do Levaí (plano, revisão 2): função pura, sem banco nem relógio. Os
/// limites e tarifas vêm das tabelas de referência; quem chama só passa o que foi lido delas.
/// </summary>
public static class Cotacao
{
    public const int MaxLinhas = 30;
    public const int MaxQuantidadePorLinha = 50;

    public static ResultadoDaCotacao Calcular(
        IReadOnlyList<ItemDaCarga> carga,
        IReadOnlyList<CatalogItem> catalogo,
        IReadOnlyList<VehicleCategory> categorias,
        Pricing tarifas,
        double distanciaKm,
        int andaresSemElevador,
        string? categoriaPedida,
        bool ajudantePedido,
        int multiplicadorDecimos = 10)
    {
        var porSlug = catalogo.ToDictionary(i => i.Slug);
        var ordenadas = categorias.OrderBy(c => c.SortOrder).ToList();

        int peso = 0, volume = 0, maiorDimensao = 0, ordemExigida = 0;
        var ajudanteObrigatorio = false;

        foreach (var linha in carga)
        {
            var item = porSlug[linha.Slug];
            int pesoUnit, volumeUnit, dimensao;
            if (item.IsCustom)
            {
                pesoUnit = linha.WeightKg ?? 0;
                dimensao = new[] { linha.LengthCm ?? 0, linha.WidthCm ?? 0, linha.HeightCm ?? 0 }.Max();
                volumeUnit = (int)Math.Ceiling((linha.LengthCm ?? 0) * (double)(linha.WidthCm ?? 0) * (linha.HeightCm ?? 0) / 1000);
            }
            else
            {
                pesoUnit = item.WeightKg;
                dimensao = item.MaxLengthCm;
                volumeUnit = item.VolumeLiters;
            }

            peso += pesoUnit * linha.Quantity;
            volume += volumeUnit * linha.Quantity;
            maiorDimensao = Math.Max(maiorDimensao, dimensao);
            if (item.RequiresHelper || pesoUnit > tarifas.HelperRequiredAboveKg)
            {
                ajudanteObrigatorio = true;
            }
            if (item.MinCategorySlug is { } exigida && ordenadas.FirstOrDefault(c => c.Slug == exigida) is { } cat)
            {
                ordemExigida = Math.Max(ordemExigida, cat.SortOrder);
            }
        }

        // Carga não encaixa perfeita: o volume ganha a folga configurada antes de comparar.
        var volumeComFolga = (int)Math.Ceiling(volume * (1 + tarifas.VolumeSlackPercent / 100.0));
        var minima = ordenadas.FirstOrDefault(c =>
            c.SortOrder >= ordemExigida
            && c.MaxWeightKg >= peso
            && c.MaxVolumeLiters >= volumeComFolga
            && c.MaxItemLengthCm >= maiorDimensao);

        ResultadoDaCotacao Recusa(string motivo) => new(false, motivo, minima?.Slug, null, ajudanteObrigatorio,
            ajudanteObrigatorio || ajudantePedido, peso, volumeComFolga, maiorDimensao, distanciaKm, andaresSemElevador, null);

        if (minima is null)
        {
            return Recusa("A carga passa do maior veículo do Levaí. É caso de mudança completa.");
        }

        var escolhida = categoriaPedida is null ? minima : ordenadas.FirstOrDefault(c => c.Slug == categoriaPedida);
        if (escolhida is null)
        {
            return Recusa("Categoria de veículo desconhecida.");
        }
        if (escolhida.SortOrder < minima.SortOrder)
        {
            return Recusa($"Esta carga precisa de {minima.Name} ou maior.");
        }

        var ajudante = ajudanteObrigatorio || ajudantePedido;
        var multiplicador = Math.Clamp(multiplicadorDecimos, tarifas.SurgeMinTenths, tarifas.SurgeMaxTenths);

        var distanciaCentavos = (int)Math.Round(distanciaKm * escolhida.PerKmCents, MidpointRounding.AwayFromZero);
        var subtotal = escolhida.BaseFareCents + distanciaCentavos;
        var comMultiplicador = (int)Math.Round(subtotal * multiplicador / 10.0, MidpointRounding.AwayFromZero);
        var ajudanteCentavos = ajudante ? tarifas.HelperCents : 0;
        var andaresCentavos = andaresSemElevador * tarifas.PerFloorCents;
        var total = comMultiplicador + ajudanteCentavos + andaresCentavos;
        var taxa = (int)Math.Round(total * tarifas.PlatformFeePercent / 100.0, MidpointRounding.AwayFromZero);

        return new ResultadoDaCotacao(true, null, minima.Slug, escolhida.Slug, ajudanteObrigatorio, ajudante,
            peso, volumeComFolga, maiorDimensao, distanciaKm, andaresSemElevador,
            new Parcelas(escolhida.BaseFareCents, distanciaCentavos, subtotal, multiplicador, comMultiplicador,
                ajudanteCentavos, andaresCentavos, total, taxa, total - taxa));
    }
}
