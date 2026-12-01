using FleetApi.Data;
using FleetApi.Infra;
using FleetApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FleetApi.Controllers;

/// <summary>
/// O que o site precisa saber do ambiente, sem um build diferente para dev e prod, e os atalhos da
/// barra de dev. Os atalhos respondem 404 fora de dev, como se não existissem.
/// </summary>
[ApiController]
[Route("api/v1")]
public class ConfigController(IConfiguration configuracao, AppDbContext db, UserManager<User> usuarios, TimeProvider relogio) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("config")]
    public IActionResult Config()
    {
        if (!Ambiente.EhDev(configuracao))
        {
            return Ok(new { Ambiente = Ambiente.Prod });
        }

        // Em dev a barra lista as contas de teste; com o modo demo desligado, elas nem existem.
        var demo = SeedDemonstracao.Habilitado(configuracao);
        return Ok(new
        {
            Ambiente = Ambiente.Dev,
            Contas = demo
                ? ContasIniciais.ContasDemo.Select(c => new { c.Email, c.Papel }).ToArray()
                : [],
            Senha = demo ? ContasIniciais.SenhaDemo(configuracao) : null,
        });
    }

    /// <summary>Dev: paga na hora o Pix pendente de um frete do próprio cliente.</summary>
    [Authorize(Roles = Roles.Customer)]
    [HttpPost("dev/freights/{id:guid}/pix-paid")]
    public async Task<IActionResult> PayPix(Guid id)
    {
        if (!Ambiente.EhDev(configuracao))
        {
            return NotFound();
        }
        var cliente = Guid.Parse(usuarios.GetUserId(User)!);
        var frete = await db.Freights.Include(f => f.Payment).SingleOrDefaultAsync(f => f.Id == id && f.CustomerId == cliente);
        if (frete is null)
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, detail: "Frete nao encontrado.");
        }
        if (frete.Status != FreightStatus.AwaitingPayment || frete.Payment?.Status != PaymentStatus.Pending)
        {
            return Problem(statusCode: StatusCodes.Status409Conflict, detail: "Este frete nao tem Pix pendente.");
        }
        PedidosController.MarcarPixPago(frete, relogio.GetUtcNow().UtcDateTime);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
