using System.Globalization;
using System.Text.Json;
using FleetApi.Infra;
using FleetApi.Marketplace;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Caching.Memory;

namespace FleetApi.Controllers;

/// <summary>
/// Endereço da frente de loja: CEP pelo ViaCEP e coordenada inicial pelo Photon (OpenStreetMap). O
/// navegador fala só com a API, que guarda as respostas por um dia e aplica o limite das rotas públicas.
/// A coordenada é só o ponto de partida: o cliente confirma o pino no mapa (revisão 2 do plano).
/// </summary>
[ApiController]
[Route("api/v1/geo")]
[EnableRateLimiting(Limites.Publico)]
public class GeoController(IHttpClientFactory clientes, IMemoryCache cache, ILogger<GeoController> log) : ControllerBase
{
    public const string ClienteViaCep = "viacep";
    public const string ClientePhoton = "photon";

    [HttpGet("cep/{cep}")]
    public async Task<IActionResult> Cep(string cep, CancellationToken ct)
    {
        var digitos = Validacoes.SoDigitos(cep);
        if (digitos.Length != 8)
        {
            ModelState.AddModelError("cep", "CEP tem 8 digitos.");
            return ValidationProblem(ModelState);
        }

        var resposta = await ComCacheAsync($"cep:{digitos}", () => Buscar(ClienteViaCep, $"ws/{digitos}/json/", ct));
        if (resposta is not { } json || json.TryGetProperty("erro", out _))
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, detail: "CEP nao encontrado.");
        }

        return Ok(new
        {
            Cep = digitos,
            Street = Texto(json, "logradouro"),
            District = Texto(json, "bairro"),
            City = Texto(json, "localidade"),
            State = Texto(json, "uf"),
        });
    }

    [HttpGet("search")]
    public async Task<IActionResult> Search([FromQuery] string q, CancellationToken ct)
    {
        var consulta = (q ?? string.Empty).Trim();
        if (consulta.Length is < 3 or > 200)
        {
            ModelState.AddModelError("q", "Escreva o endereco com 3 a 200 caracteres.");
            return ValidationProblem(ModelState);
        }

        var caminho = $"api/?q={Uri.EscapeDataString(consulta + ", Brasil")}&limit=1";
        var resposta = await ComCacheAsync($"geo:{consulta.ToLowerInvariant()}", () => Buscar(ClientePhoton, caminho, ct));

        if (resposta is not { } json || !json.TryGetProperty("features", out var lugares) || lugares.GetArrayLength() == 0)
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, detail: "Endereco nao encontrado. Marque o ponto no mapa.");
        }

        var lugar = lugares[0];
        var coordenadas = lugar.GetProperty("geometry").GetProperty("coordinates");
        var propriedades = lugar.GetProperty("properties");
        return Ok(new
        {
            Latitude = coordenadas[1].GetDouble(),
            Longitude = coordenadas[0].GetDouble(),
            Label = string.Join(", ", new[] { Texto(propriedades, "name"), Texto(propriedades, "city"), Texto(propriedades, "state") }
                .Where(t => !string.IsNullOrWhiteSpace(t))),
        });
    }

    /// <summary>Guarda só respostas boas: uma falha do serviço não fica presa no cache por um dia.</summary>
    private async Task<JsonElement?> ComCacheAsync(string chave, Func<Task<JsonElement?>> buscar)
    {
        if (cache.TryGetValue(chave, out JsonElement guardado))
        {
            return guardado;
        }
        var resposta = await buscar();
        if (resposta is { } json)
        {
            cache.Set(chave, json, TimeSpan.FromDays(1));
        }
        return resposta;
    }

    private async Task<JsonElement?> Buscar(string cliente, string caminho, CancellationToken ct)
    {
        try
        {
            using var http = clientes.CreateClient(cliente);
            using var resposta = await http.GetAsync(caminho, ct);
            if (!resposta.IsSuccessStatusCode)
            {
                return null;
            }
            await using var corpo = await resposta.Content.ReadAsStreamAsync(ct);
            return (await JsonDocument.ParseAsync(corpo, cancellationToken: ct)).RootElement.Clone();
        }
        catch (Exception erro) when (erro is HttpRequestException or TaskCanceledException or JsonException)
        {
            // Sem o endereço consultado no log (privacidade): só o serviço e o tipo do erro.
            log.LogWarning("Servico de endereco {Servico} indisponivel: {Erro}", cliente, erro.GetType().Name);
            return null;
        }
    }

    private static string Texto(JsonElement json, string campo) =>
        json.TryGetProperty(campo, out var valor) && valor.ValueKind == JsonValueKind.String
            ? valor.GetString()!.ToString(CultureInfo.InvariantCulture)
            : string.Empty;
}
