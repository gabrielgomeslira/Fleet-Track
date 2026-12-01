using System.Text.Json;
using FleetApi.Data;
using FleetApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FleetApi.Controllers;

/// <summary>Listas do painel de operação do Levaí: fretes e clientes (revisão 4).</summary>
[ApiController]
[Route("api/v1/operations")]
[Authorize(Roles = Roles.Operations)]
public class OperacaoController(AppDbContext db, UserManager<User> usuarios) : ControllerBase
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    /// <summary>Fretes mais recentes, com filtro opcional pela situação.</summary>
    [HttpGet("freights")]
    public async Task<IActionResult> Freights([FromQuery] string? status = null)
    {
        var consulta = db.Freights.AsNoTracking().Include(f => f.Payment).AsQueryable();
        if (!string.IsNullOrWhiteSpace(status))
        {
            consulta = consulta.Where(f => f.Status == status);
        }
        var fretes = await consulta.OrderByDescending(f => f.CreatedAt).Take(100).ToListAsync();
        var ids = fretes.Select(f => f.CustomerId).Distinct().ToList();
        var nomes = await db.Users.AsNoTracking().Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Name);

        return Ok(fretes.Select(f => new
        {
            f.Id,
            f.Status,
            f.CreatedAt,
            f.CategorySlug,
            f.Helper,
            f.TotalCents,
            f.DistanceMeters,
            Customer = nomes.GetValueOrDefault(f.CustomerId, "—"),
            Pickup = Rua(f.PickupJson),
            Dropoff = Rua(f.DropoffJson),
            Payment = f.Payment is null ? null : new { f.Payment.Method, f.Payment.Status },
        }));
    }

    /// <summary>Clientes (pessoas e lojas), com o celular confirmado ou não e quantos fretes pediram.</summary>
    [HttpGet("customers")]
    public async Task<IActionResult> Customers()
    {
        var clientes = await usuarios.GetUsersInRoleAsync(Roles.Customer);
        var ids = clientes.Select(c => c.Id).ToList();
        var perfis = await db.CustomerProfiles.AsNoTracking().Where(p => ids.Contains(p.UserId)).ToDictionaryAsync(p => p.UserId);
        var pedidos = await db.Freights.AsNoTracking().Where(f => ids.Contains(f.CustomerId))
            .GroupBy(f => f.CustomerId).Select(g => new { Id = g.Key, Total = g.Count() }).ToDictionaryAsync(g => g.Id, g => g.Total);

        return Ok(clientes.OrderByDescending(c => c.CreatedAt).Take(200).Select(c => new
        {
            c.Id,
            c.Name,
            c.Email,
            c.CreatedAt,
            PhoneVerified = c.PhoneNumberConfirmed,
            Kind = perfis.GetValueOrDefault(c.Id)?.Kind ?? CustomerKind.Person,
            CompanyName = perfis.GetValueOrDefault(c.Id)?.CompanyName,
            Freights = pedidos.GetValueOrDefault(c.Id),
        }));
    }

    /// <summary>"Rua, número" do endereço guardado no frete.</summary>
    private static string Rua(string json)
    {
        var e = JsonSerializer.Deserialize<JsonElement>(json, Json);
        var rua = e.TryGetProperty("street", out var r) ? r.GetString() : null;
        var numero = e.TryGetProperty("number", out var n) ? n.GetString() : null;
        return string.Join(", ", new[] { rua, numero }.Where(x => !string.IsNullOrWhiteSpace(x)));
    }
}
