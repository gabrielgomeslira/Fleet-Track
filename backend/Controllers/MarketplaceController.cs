using FleetApi.Data;
using FleetApi.Marketplace;
using FleetApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FleetApi.Controllers;

/// <summary>
/// Catálogo público da frente de loja e a visão inicial de cada papel (fase 0 do ADR-0022). As áreas
/// devolvem só dados que já existem: nada é inventado para parecer cheio.
/// </summary>
[ApiController]
[Route("api/v1")]
public class MarketplaceController(AppDbContext db, UserManager<User> usuarios) : ControllerBase
{
    /// <summary>Categorias de veículo, itens do catálogo e regras de preço: o que a frente de loja precisa para cotar.</summary>
    [HttpGet("catalog")]
    public async Task<IActionResult> Catalog()
    {
        var categorias = await db.VehicleCategories.AsNoTracking().OrderBy(c => c.SortOrder)
            .Select(c => new
            {
                c.Slug, c.Name, c.MaxItemLengthCm, c.MaxWeightKg, c.MaxVolumeLiters, c.BaseFareCents, c.PerKmCents,
            })
            .ToListAsync();
        var itens = await db.CatalogItems.AsNoTracking().OrderBy(i => i.SortOrder)
            .Select(i => new
            {
                i.Slug, i.Name, i.VolumeLiters, i.WeightKg, i.MaxLengthCm, i.MinCategorySlug,
                i.RequiresHelper, i.Fragile, i.MustStayUpright, i.IsCustom,
            })
            .ToListAsync();
        var tarifas = await db.Pricing.AsNoTracking().SingleAsync();

        return Ok(new
        {
            Categories = categorias,
            Items = itens,
            Pricing = new
            {
                tarifas.HelperCents, tarifas.PerFloorCents, tarifas.PlatformFeePercent, tarifas.WaitPerMinuteCents,
                tarifas.WaitToleranceMinutes, tarifas.QuoteValidityMinutes, tarifas.SurgeMinTenths, tarifas.SurgeMaxTenths,
                tarifas.DeclaredValueMaxCents, tarifas.HelperRequiredAboveKg, tarifas.VolumeSlackPercent,
            },
        });
    }

    /// <summary>
    /// Exemplos dos cartões da home, calculados pela mesma regra da cotação com as tarifas atuais
    /// (sem multiplicador). Nunca um número escrito à mão.
    /// </summary>
    [HttpGet("catalog/examples")]
    public async Task<IActionResult> Examples()
    {
        var tarifas = await db.Pricing.AsNoTracking().SingleAsync();
        var catalogo = await db.CatalogItems.AsNoTracking().ToListAsync();
        var categorias = await db.VehicleCategories.AsNoTracking().ToListAsync();

        object Exemplo(string descricao, ItemDaCarga[] carga, double km)
        {
            var r = Cotacao.Calcular(carga, catalogo, categorias, tarifas, km, 0, null, false);
            return new { Description = descricao, DistanceKm = km, Category = r.CategorySlug, r.Helper, Price = r.Price };
        }

        return Ok(new
        {
            Customer = Exemplo("Geladeira duplex", [new ItemDaCarga("geladeira_duplex", 1)], 12),
            Store = Exemplo("10 caixas M", [new ItemDaCarga("caixa_m", 10)], 8),
            Driver = Exemplo("Máquina de lavar e 3 caixas M", [new ItemDaCarga("maquina_lavar", 1), new ItemDaCarga("caixa_m", 3)], 10),
        });
    }

    [Authorize(Roles = Roles.Customer)]
    [HttpGet("customer/overview")]
    public async Task<IActionResult> CustomerOverview()
    {
        var usuario = await usuarios.GetUserAsync(User);
        return Ok(new { usuario!.Name });
    }

    [Authorize(Roles = Roles.Driver)]
    [HttpGet("driver/overview")]
    public async Task<IActionResult> DriverOverview()
    {
        var id = Guid.Parse(usuarios.GetUserId(User)!);
        var motorista = await db.Drivers.AsNoTracking()
            .Where(d => d.UserId == id)
            .Select(d => new
            {
                d.User.Name,
                d.Status,
                d.Online,
                Vehicles = d.Vehicles.OrderBy(v => v.CreatedAt)
                    .Select(v => new { v.Id, Category = v.CategorySlug, v.Plate, v.Model }).ToList(),
            })
            .SingleOrDefaultAsync();

        return motorista is null
            ? Problem(statusCode: StatusCodes.Status404NotFound, detail: "Perfil de motorista nao encontrado.")
            : Ok(motorista);
    }

    [Authorize(Roles = Roles.Operations)]
    [HttpGet("operations/overview")]
    public async Task<IActionResult> OperationsOverview()
    {
        async Task<int> Contar(string papel) => (await usuarios.GetUsersInRoleAsync(papel)).Count;

        return Ok(new
        {
            Customers = await Contar(Roles.Customer),
            Drivers = await Contar(Roles.Driver),
            DriversPending = await db.Drivers.CountAsync(d => d.Status == DriverStatus.InReview),
            DriversOnline = await db.Drivers.CountAsync(d => d.Status == DriverStatus.Approved && d.Online),
            Operators = await Contar(Roles.Operations),
            Freights = await ResumoDosFretesAsync(),
        });
    }

    /// <summary>Fretes de hoje (UTC-3, o fuso da cidade atendida) e os que estão em aberto agora.</summary>
    private async Task<object> ResumoDosFretesAsync()
    {
        var fuso = TimeSpan.FromHours(-3);
        var agora = DateTimeOffset.UtcNow.ToOffset(fuso);
        var inicioDoDia = new DateTimeOffset(agora.Date, fuso).UtcDateTime;
        var deHoje = db.Freights.AsNoTracking().Where(f => f.CreatedAt >= inicioDoDia);
        return new
        {
            Today = await deHoje.CountAsync(),
            TodayValueCents = await deHoje.Where(f => f.Status != FreightStatus.CancelledByCustomer).SumAsync(f => (long)f.TotalCents),
            CancelledToday = await deHoje.CountAsync(f => f.Status == FreightStatus.CancelledByCustomer),
            Searching = await db.Freights.CountAsync(f => f.Status == FreightStatus.SearchingDriver),
            AwaitingPayment = await db.Freights.CountAsync(f => f.Status == FreightStatus.AwaitingPayment),
            NoDriver = await db.Freights.CountAsync(f => f.Status == FreightStatus.NoDriver && f.CreatedAt >= inicioDoDia),
        };
    }
}
