using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using System.Text.Json;
using FleetApi.Data;
using FleetApi.Infra;
using FleetApi.Marketplace;
using FleetApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace FleetApi.Controllers;

/// <summary>
/// Cotação e pedido de frete (revisão 3 do plano): a cotação sai sem conta, presa a um token anônimo; o
/// pedido exige conta de cliente com celular confirmado e usa a cotação uma vez só.
/// </summary>
[ApiController]
[Route("api/v1")]
public class PedidosController(AppDbContext db, UserManager<User> usuarios, Arquivos arquivos, TimeProvider relogio, IPagamentos pagamentos) : ControllerBase
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    // Caixa do Brasil continental e insular, como a dos corredores da demo.
    private const double LatMin = -33.75, LatMax = 5.30, LonMin = -73.99, LonMax = -34.79;

    public static readonly string[] TiposDeLocal = ["casa", "predio", "loja", "galpao"];

    public sealed record AddressDto(
        string? Cep,
        [Required, StringLength(150)] string Street,
        [Required, StringLength(20)] string Number,
        [StringLength(80)] string? Complement,
        [StringLength(80)] string? District,
        [Required, StringLength(80)] string City,
        [Required, StringLength(2, MinimumLength = 2)] string State,
        double Latitude,
        double Longitude,
        [Required] string PlaceType,
        [Range(0, 60)] int Floor = 0,
        bool HasElevator = false);

    public sealed record ItemDto(
        [Required] string Slug,
        [Range(1, Cotacao.MaxQuantidadePorLinha)] int Quantity,
        [StringLength(120)] string? Description = null,
        [Range(1, 1000)] int? LengthCm = null,
        [Range(1, 1000)] int? WidthCm = null,
        [Range(1, 1000)] int? HeightCm = null,
        [Range(1, 5000)] int? WeightKg = null);

    public sealed record QuoteRequest(
        [Required] AddressDto Pickup,
        [Required] AddressDto Dropoff,
        [Required, MinLength(1), MaxLength(Cotacao.MaxLinhas)] List<ItemDto> Items,
        string? Category,
        bool Helper,
        bool Fragile,
        [Range(0, int.MaxValue)] int DeclaredValueCents);

    public sealed record CardDto(
        [Required] string Number, [Required, StringLength(80)] string HolderName, [Required] string HolderCpf,
        [Range(1, 12)] int ExpMonth, [Range(2000, 2100)] int ExpYear, [Required, StringLength(4, MinimumLength = 3)] string Cvv);

    public sealed record PaymentDto([Required] string Method, CardDto? Card);

    public sealed record FreightRequest(Guid QuoteId, [Required] string QuoteToken, [Required] PaymentDto Payment);

    /// <summary>Calcula a cotação de um frete. Não precisa de conta; vale 10 minutos.</summary>
    [AllowAnonymous]
    [EnableRateLimiting(Limites.Publico)]
    [HttpPost("quotes")]
    public async Task<IActionResult> CreateQuote(QuoteRequest pedido)
    {
        var tarifas = await db.Pricing.AsNoTracking().SingleAsync();
        var catalogo = await db.CatalogItems.AsNoTracking().ToListAsync();
        var categorias = await db.VehicleCategories.AsNoTracking().ToListAsync();

        ValidarEndereco(pedido.Pickup, "pickup");
        ValidarEndereco(pedido.Dropoff, "dropoff");
        var porSlug = catalogo.ToDictionary(i => i.Slug);
        for (var i = 0; i < pedido.Items.Count; i++)
        {
            var linha = pedido.Items[i];
            if (!porSlug.TryGetValue(linha.Slug, out var item))
            {
                ModelState.AddModelError($"items[{i}].slug", "Item fora do catalogo.");
            }
            else if (item.IsCustom && (linha.LengthCm is null || linha.WidthCm is null || linha.HeightCm is null || linha.WeightKg is null
                                       || string.IsNullOrWhiteSpace(linha.Description)))
            {
                ModelState.AddModelError($"items[{i}]", "Para o item \"outro\", informe descricao, medidas e peso.");
            }
        }
        if (pedido.DeclaredValueCents > tarifas.DeclaredValueMaxCents)
        {
            ModelState.AddModelError("declaredValueCents", $"O valor declarado vai ate {tarifas.DeclaredValueMaxCents / 100} reais.");
        }
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var distancia = Distancia.EstimadaKm(pedido.Pickup.Latitude, pedido.Pickup.Longitude, pedido.Dropoff.Latitude, pedido.Dropoff.Longitude);
        var andares = AndaresSemElevador(pedido.Pickup) + AndaresSemElevador(pedido.Dropoff);
        var resultado = Cotacao.Calcular(
            pedido.Items.Select(i => new ItemDaCarga(i.Slug, i.Quantity, i.LengthCm, i.WidthCm, i.HeightCm, i.WeightKg)).ToList(),
            catalogo, categorias, tarifas, distancia, andares, pedido.Category, pedido.Helper);

        var agora = relogio.GetUtcNow().UtcDateTime;
        var token = Validacoes.TokenAleatorio();
        var cotacao = new Quote
        {
            Id = Guid.NewGuid(),
            TokenHash = Validacoes.Hash(token),
            CustomerId = User.IsInRole(Roles.Customer) ? Guid.Parse(usuarios.GetUserId(User)!) : null,
            RequestJson = JsonSerializer.Serialize(pedido, Json),
            ResultJson = JsonSerializer.Serialize(resultado, Json),
            TotalCents = resultado.Price?.TotalCents ?? 0,
            ExpiresAt = agora.AddMinutes(tarifas.QuoteValidityMinutes),
            CreatedAt = agora,
        };
        db.Quotes.Add(cotacao);
        await db.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, new { cotacao.Id, Token = token, cotacao.ExpiresAt, Result = resultado });
    }

    /// <summary>
    /// Cria o frete a partir de uma cotação válida, com o pagamento pelo gateway do ambiente (cartão reservado ou Pix a pagar).
    /// Multipart: o campo "data" leva o JSON; os arquivos "photos" são as fotos do item "outro".
    /// </summary>
    [Authorize(Roles = Roles.Customer)]
    [HttpPost("freights")]
    [RequestSizeLimit(4 * Arquivos.TamanhoMaximo)]
    public async Task<IActionResult> CreateFreight([FromForm] string data, [FromForm] List<IFormFile>? photos)
    {
        FreightRequest? pedido;
        try
        {
            pedido = JsonSerializer.Deserialize<FreightRequest>(data, Json);
        }
        catch (JsonException)
        {
            pedido = null;
        }
        if (pedido is null || !TryValidateModel(pedido))
        {
            if (pedido is null) ModelState.AddModelError("data", "Pedido em formato invalido.");
            return ValidationProblem(ModelState);
        }

        var usuario = (await usuarios.GetUserAsync(User))!;
        if (!usuario.PhoneNumberConfirmed)
        {
            return Problem(statusCode: StatusCodes.Status403Forbidden, detail: "Confirme o celular antes de pedir o frete.",
                type: "https://levai.dev/errors/phone-not-verified");
        }

        var agora = relogio.GetUtcNow().UtcDateTime;
        var cotacao = await db.Quotes.SingleOrDefaultAsync(q => q.Id == pedido.QuoteId);
        if (cotacao is null || !Validacoes.MesmoHash(cotacao.TokenHash, Validacoes.Hash(pedido.QuoteToken)))
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, detail: "Cotacao nao encontrada.");
        }
        if (cotacao.UsedAt is not null)
        {
            return Problem(statusCode: StatusCodes.Status409Conflict, detail: "Esta cotacao ja virou um frete.", type: "https://levai.dev/errors/quote-used");
        }
        if (cotacao.ExpiresAt <= agora)
        {
            return Problem(statusCode: StatusCodes.Status409Conflict, detail: "A cotacao venceu. Recalcule o preco antes de pedir.",
                type: "https://levai.dev/errors/quote-expired");
        }

        var requisicao = JsonSerializer.Deserialize<QuoteRequest>(cotacao.RequestJson, Json)!;
        var resultado = JsonSerializer.Deserialize<ResultadoDaCotacao>(cotacao.ResultJson, Json)!;
        if (!resultado.Accepted || resultado.Price is null)
        {
            ModelState.AddModelError("quoteId", resultado.RefusalReason ?? "Cotacao recusada.");
            return ValidationProblem(ModelState);
        }

        var temOutro = requisicao.Items.Any(i => i.Slug == "outro");
        var fotos = photos ?? [];
        if (temOutro && fotos.Count == 0)
        {
            ModelState.AddModelError("photos", "Mande pelo menos uma foto do item \"outro\".");
        }
        if (fotos.Count > 3)
        {
            ModelState.AddModelError("photos", "Ate 3 fotos.");
        }

        var cobranca = Cobrar(pedido.Payment, resultado.Price.TotalCents, agora);
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }
        if (cobranca?.Desfecho == Desfecho.Indisponivel)
        {
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, detail: "Pagamento indisponivel no momento. Tente de novo em alguns minutos.");
        }
        if (cobranca?.Pagamento is not { } pagamento)
        {
            return Problem(statusCode: StatusCodes.Status402PaymentRequired, detail: "Pagamento recusado pelo emissor do cartao.");
        }

        var frete = new Freight
        {
            Id = Guid.NewGuid(),
            CustomerId = usuario.Id,
            QuoteId = cotacao.Id,
            PickupJson = JsonSerializer.Serialize(requisicao.Pickup, Json),
            DropoffJson = JsonSerializer.Serialize(requisicao.Dropoff, Json),
            ItemsJson = JsonSerializer.Serialize(requisicao.Items, Json),
            BreakdownJson = JsonSerializer.Serialize(resultado, Json),
            CategorySlug = resultado.CategorySlug!,
            Helper = resultado.Helper,
            Fragile = requisicao.Fragile,
            DeclaredValueCents = requisicao.DeclaredValueCents,
            DistanceMeters = (int)Math.Round(resultado.DistanceKm * 1000),
            TotalCents = resultado.Price.TotalCents,
            // Pix: a busca só começa quando o pagamento entrar.
            Status = pagamento.Status == PaymentStatus.Pending ? FreightStatus.AwaitingPayment : FreightStatus.SearchingDriver,
            DeliveryCode = RandomNumberGenerator.GetInt32(0, 10_000).ToString("D4"),
            CreatedAt = agora,
            Payment = pagamento,
        };

        foreach (var foto in fotos)
        {
            var salva = await arquivos.SalvarImagemAsync(foto, Path.Combine("fretes", frete.Id.ToString("N")));
            if (salva is null)
            {
                ModelState.AddModelError("photos", "Envie fotos em JPEG, PNG ou WebP de ate 5 MB.");
                return ValidationProblem(ModelState);
            }
            frete.Photos.Add(new FreightPhoto { FreightId = frete.Id, Moment = "pedido", StoragePath = salva.Caminho, ContentType = salva.ContentType, SizeBytes = salva.Tamanho, CreatedAt = agora });
        }

        cotacao.UsedAt = agora;
        cotacao.CustomerId = usuario.Id;
        db.Freights.Add(frete);
        await db.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, Visao(frete));
    }

    [Authorize(Roles = Roles.Customer)]
    [HttpGet("freights")]
    public async Task<IActionResult> MyFreights()
    {
        var id = Guid.Parse(usuarios.GetUserId(User)!);
        var fretes = await db.Freights.Include(f => f.Payment)
            .Where(f => f.CustomerId == id).OrderByDescending(f => f.CreatedAt).Take(50).ToListAsync();
        if (fretes.Any(ConferirPix))
        {
            await db.SaveChangesAsync();
        }
        return Ok(fretes.Select(Visao));
    }

    [Authorize(Roles = Roles.Customer)]
    [HttpGet("freights/{id:guid}")]
    public async Task<IActionResult> GetFreight(Guid id)
    {
        var frete = await BuscarDoClienteAsync(id, rastrear: true);
        if (frete is null)
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, detail: "Frete nao encontrado.");
        }
        if (ConferirPix(frete))
        {
            await db.SaveChangesAsync();
        }
        return Ok(Visao(frete));
    }

    /// <summary>Cancela sem custo enquanto ninguém aceitou: libera a reserva do cartão ou estorna o Pix.</summary>
    [Authorize(Roles = Roles.Customer)]
    [HttpPost("freights/{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id)
    {
        var frete = await BuscarDoClienteAsync(id, rastrear: true);
        if (frete is null)
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, detail: "Frete nao encontrado.");
        }
        ConferirPix(frete);
        if (frete.Status is not (FreightStatus.SearchingDriver or FreightStatus.AwaitingPayment))
        {
            return Problem(statusCode: StatusCodes.Status409Conflict, detail: "Este frete nao pode mais ser cancelado sem custo.");
        }

        var agora = relogio.GetUtcNow().UtcDateTime;
        frete.Status = FreightStatus.CancelledByCustomer;
        frete.CancelledAt = agora;
        if (frete.Payment is { } pagamento)
        {
            pagamento.Status = pagamento.Status switch
            {
                PaymentStatus.Pending => PaymentStatus.Cancelled,
                PaymentStatus.Paid => PaymentStatus.Refunded,
                _ => PaymentStatus.Voided,
            };
            pagamento.UpdatedAt = agora;
        }
        await db.SaveChangesAsync();
        return Ok(Visao(frete));
    }

    private async Task<Freight?> BuscarDoClienteAsync(Guid id, bool rastrear = false)
    {
        var cliente = Guid.Parse(usuarios.GetUserId(User)!);
        var consulta = db.Freights.Include(f => f.Payment).Include(f => f.Photos).Where(f => f.Id == id && f.CustomerId == cliente);
        return rastrear ? await consulta.SingleOrDefaultAsync() : await consulta.AsNoTracking().SingleOrDefaultAsync();
    }

    /// <summary>
    /// Confere os dados do pagamento (formato, validade, CPF) e passa a cobrança ao gateway do ambiente:
    /// o simulador em dev, um gateway real em prod.
    /// </summary>
    private ResultadoDoPagamento? Cobrar(PaymentDto pagamento, int valor, DateTime agora)
    {
        if (!PaymentMethod.All.Contains(pagamento.Method))
        {
            ModelState.AddModelError("payment.method", $"Valores aceitos: {string.Join(", ", PaymentMethod.All)}.");
            return null;
        }
        if (!pagamentos.Disponivel)
        {
            return new ResultadoDoPagamento(Desfecho.Indisponivel);
        }
        if (pagamento.Method == PaymentMethod.Pix)
        {
            return pagamentos.CobrarPix(valor, agora);
        }

        var cartao = pagamento.Card;
        if (cartao is null)
        {
            ModelState.AddModelError("payment.card", "Informe os dados do cartao.");
            return null;
        }
        var numero = Validacoes.SoDigitos(cartao.Number);
        var bandeira = Validacoes.BandeiraDoCartao(numero);
        if (!Validacoes.CartaoValido(numero) || bandeira is null) ModelState.AddModelError("payment.card.number", "Numero de cartao invalido.");
        if (!Validacoes.CpfValido(cartao.HolderCpf)) ModelState.AddModelError("payment.card.holderCpf", "CPF do titular invalido.");
        var fimDoMes = new DateTime(cartao.ExpYear, cartao.ExpMonth, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(1);
        if (fimDoMes <= agora) ModelState.AddModelError("payment.card.exp", "Cartao vencido.");
        if (!Validacoes.SoDigitos(cartao.Cvv).Length.Equals(cartao.Cvv.Length)) ModelState.AddModelError("payment.card.cvv", "CVV invalido.");
        if (!ModelState.IsValid)
        {
            return null;
        }
        // Nada do número além dos 4 últimos dígitos fica guardado.
        return pagamentos.ReservarNoCartao(new DadosDoCartao(numero, bandeira!), valor, agora);
    }

    /// <summary>Pix pendente que o gateway já confirmou: marca pago e começa a busca. true se mudou.</summary>
    private bool ConferirPix(Freight frete)
    {
        if (frete.Status != FreightStatus.AwaitingPayment || frete.Payment is not { Status: PaymentStatus.Pending } pagamento)
        {
            return false;
        }
        var agora = relogio.GetUtcNow().UtcDateTime;
        if (!pagamentos.PixFoiPago(pagamento, agora))
        {
            return false;
        }
        MarcarPixPago(frete, agora);
        return true;
    }

    /// <summary>Usado também pela barra de dev, que paga o Pix na hora.</summary>
    internal static void MarcarPixPago(Freight frete, DateTime agora)
    {
        frete.Payment!.Status = PaymentStatus.Paid;
        frete.Payment.UpdatedAt = agora;
        frete.Status = FreightStatus.SearchingDriver;
    }

    private void ValidarEndereco(AddressDto endereco, string campo)
    {
        if (endereco.Latitude is < LatMin or > LatMax || endereco.Longitude is < LonMin or > LonMax)
        {
            ModelState.AddModelError($"{campo}.latitude", "Confirme o ponto no mapa (fora do Brasil ou sem coordenada).");
        }
        if (!TiposDeLocal.Contains(endereco.PlaceType))
        {
            ModelState.AddModelError($"{campo}.placeType", $"Valores aceitos: {string.Join(", ", TiposDeLocal)}.");
        }
    }

    private static int AndaresSemElevador(AddressDto endereco) =>
        endereco.PlaceType == "predio" && !endereco.HasElevator ? endereco.Floor : 0;

    private static object Visao(Freight f) => new
    {
        f.Id,
        f.Status,
        f.CreatedAt,
        f.CancelledAt,
        f.CategorySlug,
        f.Helper,
        f.Fragile,
        f.DeclaredValueCents,
        f.DistanceMeters,
        f.TotalCents,
        f.DeliveryCode,
        Pickup = JsonSerializer.Deserialize<JsonElement>(f.PickupJson),
        Dropoff = JsonSerializer.Deserialize<JsonElement>(f.DropoffJson),
        Items = JsonSerializer.Deserialize<JsonElement>(f.ItemsJson),
        Quote = JsonSerializer.Deserialize<JsonElement>(f.BreakdownJson),
        Payment = f.Payment is null ? null : new
        {
            f.Payment.Method, f.Payment.Status, f.Payment.AmountCents, f.Payment.CardBrand, f.Payment.CardLast4,
            PixCode = f.Payment.Status == PaymentStatus.Pending ? f.Payment.PixCode : null,
            PixExpiresAt = f.Payment.Status == PaymentStatus.Pending ? f.Payment.PixExpiresAt : null,
        },
        PhotoCount = f.Photos.Count,
    };
}
