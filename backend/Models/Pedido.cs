namespace FleetApi.Models;

/// <summary>Cliente pessoa ou loja (revisão 3: loja é cliente com CNPJ, não um papel à parte).</summary>
public static class CustomerKind
{
    public const string Person = "pessoa";
    public const string Store = "loja";

    public static readonly string[] All = [Person, Store];
}

/// <summary>Perfil de cliente de uma conta com o papel "cliente".</summary>
public class CustomerProfile
{
    public Guid UserId { get; set; }
    public string Kind { get; set; } = CustomerKind.Person;
    public string? Cnpj { get; set; }
    public string? CompanyName { get; set; }
    public DateTime CreatedAt { get; set; }

    public User User { get; set; } = null!;
}

/// <summary>Código de confirmação de celular. Guarda só o hash do código.</summary>
public class PhoneVerification
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Phone { get; set; } = string.Empty;
    public string CodeHash { get; set; } = string.Empty;
    public int Attempts { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? ConsumedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>
/// Cotação de frete. Nasce sem conta (revisão 3), presa a um token anônimo cujo hash fica aqui, e é
/// usada uma vez só para criar o frete. Pedido e resultado ficam em JSON: são uma foto do momento.
/// </summary>
public class Quote
{
    public Guid Id { get; set; }
    public string TokenHash { get; set; } = string.Empty;
    public Guid? CustomerId { get; set; }
    public string RequestJson { get; set; } = "{}";
    public string ResultJson { get; set; } = "{}";
    public int TotalCents { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UsedAt { get; set; }
}

/// <summary>Situações do frete. A fase 1 completa as do despacho e da entrega.</summary>
public static class FreightStatus
{
    /// <summary>Pix gerado, esperando o pagamento; a busca só começa depois dele.</summary>
    public const string AwaitingPayment = "aguardando_pagamento";
    public const string SearchingDriver = "buscando_motorista";
    public const string NoDriver = "sem_motorista";
    public const string CancelledByCustomer = "cancelado_cliente";
}

/// <summary>Frete pedido por um cliente a partir de uma cotação.</summary>
public class Freight
{
    public Guid Id { get; set; }
    public Guid CustomerId { get; set; }
    public Guid QuoteId { get; set; }
    public string PickupJson { get; set; } = "{}";
    public string DropoffJson { get; set; } = "{}";
    public string ItemsJson { get; set; } = "[]";
    public string BreakdownJson { get; set; } = "{}";
    public string CategorySlug { get; set; } = string.Empty;
    public bool Helper { get; set; }
    public bool Fragile { get; set; }
    public int DeclaredValueCents { get; set; }
    public int DistanceMeters { get; set; }
    public int TotalCents { get; set; }
    public string Status { get; set; } = FreightStatus.SearchingDriver;
    /// <summary>Código de 4 dígitos que o cliente passa ao motorista na entrega.</summary>
    public string DeliveryCode { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? CancelledAt { get; set; }

    public User Customer { get; set; } = null!;
    public Payment? Payment { get; set; }
    public List<FreightPhoto> Photos { get; set; } = new();
}

/// <summary>Foto do frete (no pedido, para o item "outro"; na coleta e na entrega, na fase 1).</summary>
public class FreightPhoto
{
    public Guid Id { get; set; }
    public Guid FreightId { get; set; }
    public string Moment { get; set; } = "pedido";
    public string StoragePath { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public DateTime CreatedAt { get; set; }

    public Freight Freight { get; set; } = null!;
}

public static class PaymentMethod
{
    public const string Card = "cartao";
    public const string Pix = "pix";

    public static readonly string[] All = [Card, Pix];
}

public static class PaymentStatus
{
    /// <summary>Cartão: valor reservado, cobrado na entrega.</summary>
    public const string Authorized = "reservado";
    /// <summary>Pix: cobrança gerada, ainda não paga.</summary>
    public const string Pending = "pendente";
    /// <summary>Pix: pago.</summary>
    public const string Paid = "pago";
    /// <summary>Pix: cobrança cancelada antes de ser paga.</summary>
    public const string Cancelled = "cancelado";
    /// <summary>Cartão: reserva liberada sem cobrança.</summary>
    public const string Voided = "liberado";
    /// <summary>Pix: valor devolvido.</summary>
    public const string Refunded = "estornado";
}

/// <summary>Pagamento do frete. Do cartão, guarda só a bandeira e os 4 últimos dígitos.</summary>
public class Payment
{
    public Guid Id { get; set; }
    public Guid FreightId { get; set; }
    public string Method { get; set; } = PaymentMethod.Card;
    public string Status { get; set; } = PaymentStatus.Authorized;
    public int AmountCents { get; set; }
    public string? CardBrand { get; set; }
    public string? CardLast4 { get; set; }
    /// <summary>Pix: código copia e cola e até quando vale.</summary>
    public string? PixCode { get; set; }
    public DateTime? PixExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Freight Freight { get; set; } = null!;
}
