using System.ComponentModel.DataAnnotations;
using FleetApi.Data;
using FleetApi.Infra;
using FleetApi.Marketplace;
using FleetApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FleetApi.Controllers;

/// <summary>
/// Cadastro do motorista em etapas, com rascunho salvo, e a análise pela operação (revisão 3 do plano).
/// A validação é de formato e humana: no estudo não há consulta a órgão oficial.
/// </summary>
[ApiController]
[Route("api/v1")]
public class MotoristasController(AppDbContext db, UserManager<User> usuarios, Arquivos arquivos, TimeProvider relogio) : ControllerBase
{
    public const int IdadeMinima = 21;
    public const int IdadeMaximaDoVeiculo = 15;

    /// <summary>Cidades atendidas no lançamento. Quem quer dirigir em outra fica fora por enquanto.</summary>
    public static readonly string[] CidadesAtendidas = ["São Paulo - SP"];

    public static readonly string[] CategoriasDeCnh = ["A", "B", "AB", "C", "D", "E", "AC", "AD", "AE"];

    public sealed record PersonalRequest([Required] string Cpf, DateOnly BirthDate, [Required] string City);

    public sealed record LicenseRequest([Required, StringLength(20)] string Number, [Required] string Category, DateOnly ExpiresOn, bool HasEar);

    public sealed record VehicleRequest([Required] string Category, [Required] string Plate, [Required, StringLength(100)] string Model, int Year);

    public sealed record PayoutRequest([Required] string PixKey);

    public sealed record ReviewRequest([Required] string Decision, [StringLength(500)] string? Note);

    [HttpGet("driver/onboarding/options")]
    [AllowAnonymous]
    public IActionResult Options() => Ok(new
    {
        Cities = CidadesAtendidas,
        LicenseCategories = CategoriasDeCnh,
        MinimumAge = IdadeMinima,
        MaxVehicleAgeYears = IdadeMaximaDoVeiculo,
        DocumentKinds = DriverDocumentKind.All,
    });

    [Authorize(Roles = Roles.Driver)]
    [HttpGet("driver/onboarding")]
    public async Task<IActionResult> Get()
    {
        var motorista = await CarregarAsync();
        return Ok(Visao(motorista));
    }

    [Authorize(Roles = Roles.Driver)]
    [HttpPut("driver/onboarding/personal")]
    public async Task<IActionResult> Personal(PersonalRequest pedido)
    {
        var motorista = await CarregarAsync(rastrear: true);
        if (Bloqueado(motorista) is { } bloqueio) return bloqueio;

        var hoje = DateOnly.FromDateTime(relogio.GetUtcNow().UtcDateTime);
        if (!Validacoes.CpfValido(pedido.Cpf)) ModelState.AddModelError("cpf", "CPF invalido.");
        if (pedido.BirthDate > hoje.AddYears(-IdadeMinima)) ModelState.AddModelError("birthDate", $"E preciso ter {IdadeMinima} anos ou mais.");
        if (!CidadesAtendidas.Contains(pedido.City)) ModelState.AddModelError("city", "Ainda nao atendemos esta cidade.");
        var cpf = Validacoes.SoDigitos(pedido.Cpf);
        if (ModelState.IsValid && await db.Drivers.AnyAsync(d => d.Cpf == cpf && d.UserId != motorista.UserId))
        {
            ModelState.AddModelError("cpf", "Este CPF ja tem cadastro de motorista.");
        }
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        motorista.Cpf = cpf;
        motorista.BirthDate = pedido.BirthDate;
        motorista.City = pedido.City;
        return await SalvarAsync(motorista);
    }

    [Authorize(Roles = Roles.Driver)]
    [HttpPut("driver/onboarding/license")]
    public async Task<IActionResult> License(LicenseRequest pedido)
    {
        var motorista = await CarregarAsync(rastrear: true);
        if (Bloqueado(motorista) is { } bloqueio) return bloqueio;

        var hoje = DateOnly.FromDateTime(relogio.GetUtcNow().UtcDateTime);
        var numero = Validacoes.SoDigitos(pedido.Number);
        if (numero.Length != 11) ModelState.AddModelError("number", "O numero da CNH tem 11 digitos.");
        if (!CategoriasDeCnh.Contains(pedido.Category)) ModelState.AddModelError("category", "Categoria de CNH invalida.");
        if (pedido.ExpiresOn <= hoje) ModelState.AddModelError("expiresOn", "A CNH esta vencida.");
        if (!pedido.HasEar) ModelState.AddModelError("hasEar", "Frete pago exige CNH com EAR (exerce atividade remunerada).");
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        motorista.LicenseNumber = numero;
        motorista.LicenseCategory = pedido.Category;
        motorista.LicenseExpiresOn = pedido.ExpiresOn;
        motorista.LicenseHasEar = pedido.HasEar;
        return await SalvarAsync(motorista);
    }

    [Authorize(Roles = Roles.Driver)]
    [HttpPut("driver/onboarding/vehicle")]
    public async Task<IActionResult> Vehicle(VehicleRequest pedido)
    {
        var motorista = await CarregarAsync(rastrear: true);
        if (Bloqueado(motorista) is { } bloqueio) return bloqueio;

        var ano = relogio.GetUtcNow().UtcDateTime.Year;
        var placa = Validacoes.PlacaNormalizada(pedido.Plate);
        if (!await db.VehicleCategories.AnyAsync(c => c.Slug == pedido.Category)) ModelState.AddModelError("category", "Categoria de veiculo invalida.");
        if (placa is null) ModelState.AddModelError("plate", "Placa invalida. Use ABC1234 ou ABC1D23.");
        if (pedido.Year < ano - IdadeMaximaDoVeiculo || pedido.Year > ano + 1) ModelState.AddModelError("year", $"O veiculo precisa ter ate {IdadeMaximaDoVeiculo} anos.");
        if (placa is not null && await db.DriverVehicles.AnyAsync(v => v.Plate == placa && v.DriverId != motorista.UserId))
        {
            ModelState.AddModelError("plate", "Esta placa ja esta cadastrada por outro motorista.");
        }
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var veiculo = motorista.Vehicles.FirstOrDefault();
        if (veiculo is null)
        {
            veiculo = new DriverVehicle { DriverId = motorista.UserId, CreatedAt = relogio.GetUtcNow().UtcDateTime };
            motorista.Vehicles.Add(veiculo);
        }
        veiculo.CategorySlug = pedido.Category;
        veiculo.Plate = placa!;
        veiculo.Model = pedido.Model.Trim();
        veiculo.Year = pedido.Year;
        return await SalvarAsync(motorista);
    }

    [Authorize(Roles = Roles.Driver)]
    [HttpPut("driver/onboarding/payout")]
    public async Task<IActionResult> Payout(PayoutRequest pedido)
    {
        var motorista = await CarregarAsync(rastrear: true);
        if (Bloqueado(motorista) is { } bloqueio) return bloqueio;

        var chave = Validacoes.SoDigitos(pedido.PixKey);
        if (motorista.Cpf is null) ModelState.AddModelError("pixKey", "Preencha os dados pessoais antes.");
        else if (chave != motorista.Cpf) ModelState.AddModelError("pixKey", "A chave Pix precisa ser o CPF do proprio motorista.");
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        motorista.PixKey = chave;
        return await SalvarAsync(motorista);
    }

    [Authorize(Roles = Roles.Driver)]
    [HttpPost("driver/onboarding/documents/{kind}")]
    [RequestSizeLimit(Arquivos.TamanhoMaximo + 64 * 1024)]
    public async Task<IActionResult> Document(string kind, IFormFile file)
    {
        if (!DriverDocumentKind.All.Contains(kind))
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, detail: "Tipo de documento desconhecido.");
        }
        var motorista = await CarregarAsync(rastrear: true);
        if (Bloqueado(motorista) is { } bloqueio) return bloqueio;

        var salva = await arquivos.SalvarImagemAsync(file, Path.Combine("motoristas", motorista.UserId.ToString("N")));
        if (salva is null)
        {
            ModelState.AddModelError("file", "Envie uma foto em JPEG, PNG ou WebP de ate 5 MB.");
            return ValidationProblem(ModelState);
        }

        if (motorista.Documents.FirstOrDefault(d => d.Kind == kind) is { } antigo)
        {
            arquivos.Apagar(antigo.StoragePath);
            db.DriverDocuments.Remove(antigo);
        }
        motorista.Documents.Add(new DriverDocument
        {
            DriverId = motorista.UserId, Kind = kind, StoragePath = salva.Caminho, ContentType = salva.ContentType,
            SizeBytes = salva.Tamanho, CreatedAt = relogio.GetUtcNow().UtcDateTime,
        });
        return await SalvarAsync(motorista);
    }

    /// <summary>Envia para análise. Confere de novo todas as regras, inclusive CNH compatível com o veículo.</summary>
    [Authorize(Roles = Roles.Driver)]
    [HttpPost("driver/onboarding/submit")]
    public async Task<IActionResult> Submit()
    {
        var motorista = await CarregarAsync(rastrear: true);
        if (Bloqueado(motorista) is { } bloqueio) return bloqueio;

        foreach (var (campo, mensagem) in Pendencias(motorista))
        {
            ModelState.AddModelError(campo, mensagem);
        }
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var agora = relogio.GetUtcNow().UtcDateTime;
        motorista.Status = DriverStatus.InReview;
        motorista.SubmittedAt = agora;
        motorista.ReviewNote = null;
        return await SalvarAsync(motorista);
    }

    // ---- Operação ----

    /// <summary>Valor de <c>status</c> que lista todos os motoristas, em qualquer situação.</summary>
    public const string Todos = "todos";

    [Authorize(Roles = Roles.Operations)]
    [HttpGet("operations/drivers")]
    public async Task<IActionResult> Queue([FromQuery] string status = DriverStatus.InReview)
    {
        var motoristas = await db.Drivers.AsNoTracking()
            .Include(d => d.User).Include(d => d.Vehicles).Include(d => d.Documents)
            .Where(d => status == Todos || d.Status == status)
            .OrderBy(d => d.SubmittedAt)
            .Take(200)
            .ToListAsync();
        return Ok(motoristas.Select(m => new { m.UserId, m.User.Name, m.User.Email, m.Online, Onboarding = Visao(m) }));
    }

    [Authorize(Roles = Roles.Operations)]
    [HttpGet("operations/drivers/{userId:guid}/documents/{documentId:guid}")]
    public async Task<IActionResult> DocumentFile(Guid userId, Guid documentId)
    {
        var documento = await db.DriverDocuments.AsNoTracking().SingleOrDefaultAsync(d => d.Id == documentId && d.DriverId == userId);
        var fluxo = documento is null ? null : arquivos.Abrir(documento.StoragePath);
        if (fluxo is null)
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, detail: "Documento nao encontrado.");
        }
        Response.Headers.CacheControl = "no-store";
        return File(fluxo, documento!.ContentType);
    }

    /// <summary>Decisão da operação: aprovar, pedir correção ou recusar (estes dois com motivo).</summary>
    [Authorize(Roles = Roles.Operations)]
    [HttpPost("operations/drivers/{userId:guid}/review")]
    public async Task<IActionResult> Review(Guid userId, ReviewRequest pedido)
    {
        var motorista = await db.Drivers.SingleOrDefaultAsync(d => d.UserId == userId);
        if (motorista is null)
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, detail: "Motorista nao encontrado.");
        }
        if (motorista.Status != DriverStatus.InReview)
        {
            return Problem(statusCode: StatusCodes.Status409Conflict, detail: "Este cadastro nao esta em analise.");
        }

        var novo = pedido.Decision switch
        {
            "aprovar" => DriverStatus.Approved,
            "corrigir" => DriverStatus.NeedsFix,
            "recusar" => DriverStatus.Rejected,
            _ => null,
        };
        if (novo is null) ModelState.AddModelError("decision", "Valores aceitos: aprovar, corrigir, recusar.");
        if (novo is DriverStatus.NeedsFix or DriverStatus.Rejected && string.IsNullOrWhiteSpace(pedido.Note))
        {
            ModelState.AddModelError("note", "Explique o motivo ao motorista.");
        }
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var agora = relogio.GetUtcNow().UtcDateTime;
        motorista.Status = novo!;
        motorista.ReviewNote = novo == DriverStatus.Approved ? null : pedido.Note!.Trim();
        motorista.ReviewedAt = agora;
        motorista.ReviewedBy = Guid.Parse(usuarios.GetUserId(User)!);
        motorista.UpdatedAt = agora;
        await db.SaveChangesAsync();
        return Ok(new { motorista.UserId, motorista.Status, motorista.ReviewNote });
    }

    // ---- Apoio ----

    private async Task<Driver> CarregarAsync(bool rastrear = false)
    {
        var id = Guid.Parse(usuarios.GetUserId(User)!);
        var consulta = db.Drivers.Include(d => d.Vehicles).Include(d => d.Documents).Where(d => d.UserId == id);
        return rastrear ? await consulta.SingleAsync() : await consulta.AsNoTracking().SingleAsync();
    }

    private IActionResult? Bloqueado(Driver motorista) =>
        DriverStatus.Editable.Contains(motorista.Status)
            ? null
            : Problem(statusCode: StatusCodes.Status409Conflict, detail: "O cadastro nao pode ser editado nesta situacao.");

    private async Task<IActionResult> SalvarAsync(Driver motorista)
    {
        motorista.UpdatedAt = relogio.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync();
        return Ok(Visao(motorista));
    }

    private IEnumerable<(string Campo, string Mensagem)> Pendencias(Driver m)
    {
        if (m.Cpf is null || m.BirthDate is null || m.City is null) yield return ("personal", "Preencha os dados pessoais.");
        if (m.LicenseNumber is null || m.LicenseCategory is null || m.LicenseExpiresOn is null || !m.LicenseHasEar) yield return ("license", "Preencha os dados da CNH, com EAR.");
        var veiculo = m.Vehicles.FirstOrDefault();
        if (veiculo is null) yield return ("vehicle", "Cadastre o veiculo.");
        if (m.PixKey is null) yield return ("payout", "Informe a chave Pix para o repasse.");
        foreach (var tipo in DriverDocumentKind.All.Where(t => m.Documents.All(d => d.Kind != t)))
        {
            yield return ($"documents.{tipo}", "Falta esta foto.");
        }
        if (veiculo is not null && m.LicenseCategory is not null && !CnhServe(m.LicenseCategory, veiculo.CategorySlug))
        {
            yield return ("license.category", "A categoria da CNH nao permite dirigir este veiculo.");
        }
        var hoje = DateOnly.FromDateTime(relogio.GetUtcNow().UtcDateTime);
        if (m.LicenseExpiresOn is { } validade && validade <= hoje) yield return ("license.expiresOn", "A CNH venceu.");
    }

    /// <summary>Caminhão 3/4 pede CNH C ou acima; os demais veículos, B ou acima (C, D e E incluem B).</summary>
    public static bool CnhServe(string categoriaCnh, string categoriaVeiculo) =>
        categoriaVeiculo == "caminhao_3_4"
            ? categoriaCnh.Contains('C') || categoriaCnh.Contains('D') || categoriaCnh.Contains('E')
            : categoriaCnh is not "A";

    private object Visao(Driver m)
    {
        var veiculo = m.Vehicles.FirstOrDefault();
        return new
        {
            m.Status,
            m.ReviewNote,
            m.SubmittedAt,
            Personal = new { Cpf = m.Cpf is null ? null : $"***.***.{m.Cpf[6..9]}-{m.Cpf[9..]}", m.BirthDate, m.City },
            License = new { Number = m.LicenseNumber is null ? null : $"*******{m.LicenseNumber[7..]}", Category = m.LicenseCategory, ExpiresOn = m.LicenseExpiresOn, HasEar = m.LicenseHasEar },
            Vehicle = veiculo is null ? null : new { Category = veiculo.CategorySlug, veiculo.Plate, veiculo.Model, veiculo.Year },
            Payout = new { HasPixKey = m.PixKey is not null },
            Documents = m.Documents.Select(d => new { d.Id, d.Kind, d.ContentType, d.SizeBytes }).ToList(),
            Missing = Pendencias(m).Select(p => p.Campo).ToList(),
        };
    }
}
