namespace FleetApi.Models;

/// <summary>Situação do cadastro do motorista (revisão 3 do plano).</summary>
public static class DriverStatus
{
    public const string Draft = "rascunho";
    public const string InReview = "em_analise";
    public const string NeedsFix = "precisa_corrigir";
    public const string Approved = "aprovado";
    public const string Rejected = "recusado";

    /// <summary>Situações em que o motorista ainda pode editar o cadastro.</summary>
    public static readonly string[] Editable = [Draft, NeedsFix];
}

/// <summary>Tipos de documento do cadastro do motorista.</summary>
public static class DriverDocumentKind
{
    public const string CnhFront = "cnh_frente";
    public const string CnhBack = "cnh_verso";
    public const string Crlv = "crlv";
    public const string VehiclePhoto = "veiculo";

    public static readonly string[] All = [CnhFront, CnhBack, Crlv, VehiclePhoto];
}

/// <summary>Perfil de motorista de uma conta com o papel "motorista".</summary>
public class Driver
{
    public Guid UserId { get; set; }
    public string Status { get; set; } = DriverStatus.Draft;

    // Dados pessoais
    public string? Cpf { get; set; }
    public DateOnly? BirthDate { get; set; }
    public string? City { get; set; }

    // CNH
    /// <summary>Número da CNH.</summary>
    public string? LicenseNumber { get; set; }
    public string? LicenseCategory { get; set; }
    public DateOnly? LicenseExpiresOn { get; set; }
    /// <summary>EAR: "exerce atividade remunerada", exigido para frete pago.</summary>
    public bool LicenseHasEar { get; set; }

    // Repasse
    public string? PixKey { get; set; }

    // Análise
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public Guid? ReviewedBy { get; set; }
    /// <summary>Motivo dado pela operação quando pede correção ou recusa.</summary>
    public string? ReviewNote { get; set; }

    // Operação
    public bool Online { get; set; }
    public bool Available { get; set; }
    /// <summary>Célula H3 (resolução 9) da última posição, preenchida a partir da fase 1.</summary>
    public long? H3Cell { get; set; }
    public DateTime UpdatedAt { get; set; }

    public User User { get; set; } = null!;
    public List<DriverVehicle> Vehicles { get; set; } = new();
    public List<DriverDocument> Documents { get; set; } = new();
}

/// <summary>Veículo de um motorista do marketplace (não confundir com <see cref="Vehicle"/>, da frota antiga).</summary>
public class DriverVehicle
{
    public Guid Id { get; set; }
    public Guid DriverId { get; set; }
    public string CategorySlug { get; set; } = string.Empty;
    public string Plate { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public int? Year { get; set; }
    public DateTime CreatedAt { get; set; }

    public Driver Driver { get; set; } = null!;
    public VehicleCategory Category { get; set; } = null!;
}

/// <summary>Foto de documento enviada no cadastro do motorista. O arquivo fica fora do banco.</summary>
public class DriverDocument
{
    public Guid Id { get; set; }
    public Guid DriverId { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string StoragePath { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public DateTime CreatedAt { get; set; }

    public Driver Driver { get; set; } = null!;
}
