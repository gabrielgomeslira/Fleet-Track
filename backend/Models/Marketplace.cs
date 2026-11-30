namespace FleetApi.Models;

/// <summary>
/// Categoria de veículo do marketplace (carro, utilitário, van, caminhão 3/4), com os limites de carga
/// e a tarifa. Os limites decidem o veículo mínimo de um frete; a tarifa entra no cálculo do preço.
/// Valores em centímetros, quilos, litros e centavos: inteiros, sem ponto flutuante.
/// </summary>
public class VehicleCategory
{
    public string Slug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public int MaxItemLengthCm { get; set; }
    public int MaxWeightKg { get; set; }
    public int MaxVolumeLiters { get; set; }
    public int BaseFareCents { get; set; }
    public int PerKmCents { get; set; }
}

/// <summary>Item do catálogo da frente de loja, com medidas e peso típicos e as exigências dele.</summary>
public class CatalogItem
{
    public string Slug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public int VolumeLiters { get; set; }
    public int WeightKg { get; set; }
    public int MaxLengthCm { get; set; }
    /// <summary>Categoria mínima que o item exige por si (geladeira em pé pede van); nula = só os limites.</summary>
    public string? MinCategorySlug { get; set; }
    public bool RequiresHelper { get; set; }
    public bool Fragile { get; set; }
    public bool MustStayUpright { get; set; }
    /// <summary>Item sem medidas conhecidas ("outro"): o cliente informa medidas, peso e foto.</summary>
    public bool IsCustom { get; set; }

    public VehicleCategory? MinCategory { get; set; }
}

/// <summary>
/// Tarifas e regras numéricas do marketplace, numa linha só (id 1). Ficam no banco para mudar sem
/// alterar código (plano do Levaí, revisão 2).
/// </summary>
public class Pricing
{
    public int Id { get; set; }
    public int HelperCents { get; set; }
    public int PerFloorCents { get; set; }
    public int PlatformFeePercent { get; set; }
    public int WaitPerMinuteCents { get; set; }
    public int WaitToleranceMinutes { get; set; }
    public int QuoteValidityMinutes { get; set; }
    /// <summary>Multiplicador dinâmico em décimos: 10 = 1,0x; 20 = 2,0x.</summary>
    public int SurgeMinTenths { get; set; }
    public int SurgeMaxTenths { get; set; }
    public int DeclaredValueMaxCents { get; set; }
    public int CancellationFeePercent { get; set; }
    public int CancellationFeeMinCents { get; set; }
    public int FreeCancelMinutesAfterAccept { get; set; }
    /// <summary>Acima deste peso por item, o ajudante é obrigatório.</summary>
    public int HelperRequiredAboveKg { get; set; }
    /// <summary>Folga somada ao volume da carga, em %, porque carga não encaixa perfeita.</summary>
    public int VolumeSlackPercent { get; set; }
}

/// <summary>Situação do cadastro do motorista.</summary>
public static class DriverStatus
{
    public const string Pending = "pendente";
    public const string Approved = "aprovado";
    public const string Rejected = "recusado";
}

/// <summary>Perfil de motorista de uma conta com o papel "motorista".</summary>
public class Driver
{
    public Guid UserId { get; set; }
    public string? LicenseNumber { get; set; }
    public string Status { get; set; } = DriverStatus.Pending;
    public bool Online { get; set; }
    public bool Available { get; set; }
    /// <summary>Célula H3 (resolução 9) da última posição, preenchida a partir da fase 1.</summary>
    public long? H3Cell { get; set; }
    public DateTime UpdatedAt { get; set; }

    public User User { get; set; } = null!;
    public List<DriverVehicle> Vehicles { get; set; } = new();
}

/// <summary>Veículo de um motorista do marketplace (não confundir com <see cref="Vehicle"/>, da frota antiga).</summary>
public class DriverVehicle
{
    public Guid Id { get; set; }
    public Guid DriverId { get; set; }
    public string CategorySlug { get; set; } = string.Empty;
    public string Plate { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }

    public Driver Driver { get; set; } = null!;
    public VehicleCategory Category { get; set; } = null!;
}
