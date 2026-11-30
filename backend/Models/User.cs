using Microsoft.AspNetCore.Identity;

namespace FleetApi.Models;

/// <summary>Conta de uma pessoa no Levaí (ADR-0022). O papel fica nas tabelas de papéis do Identity.</summary>
public class User : IdentityUser<Guid>
{
    public string Name { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

/// <summary>Papéis do contrato, em português (CONTRIBUTING §5.1): valores, não chaves.</summary>
public static class Roles
{
    public const string Customer = "cliente";
    public const string Driver = "motorista";
    public const string Operations = "operacao";

    public static readonly string[] All = [Customer, Driver, Operations];

    /// <summary>Papéis que a própria pessoa escolhe no cadastro. Operação nasce da configuração.</summary>
    public static readonly string[] SelfService = [Customer, Driver];
}
