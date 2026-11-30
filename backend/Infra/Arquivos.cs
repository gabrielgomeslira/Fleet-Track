namespace FleetApi.Infra;

/// <summary>Imagem aceita: tipo confirmado pelo conteúdo, não pela extensão.</summary>
public sealed record ImagemSalva(string Caminho, string ContentType, long Tamanho);

/// <summary>
/// Fotos enviadas por pessoas (documentos do motorista, carga do pedido). Ficam num volume, fora do banco,
/// com nome aleatório; o banco guarda só o caminho relativo. Aceita JPEG, PNG e WebP de até 5 MB.
/// </summary>
public sealed class Arquivos(IConfiguration configuracao, IWebHostEnvironment ambiente)
{
    public const string Variavel = "LEVAI_UPLOADS_PATH";
    public const long TamanhoMaximo = 5 * 1024 * 1024;

    public string Raiz { get; } = configuracao[Variavel] is { Length: > 0 } caminho
        ? caminho
        : Path.Combine(ambiente.ContentRootPath, "uploads");

    /// <summary>Salva a imagem ou devolve nulo se o arquivo não for uma imagem aceita.</summary>
    public async Task<ImagemSalva?> SalvarImagemAsync(IFormFile arquivo, string pasta, CancellationToken ct = default)
    {
        if (arquivo.Length is <= 0 or > TamanhoMaximo)
        {
            return null;
        }

        var cabecalho = new byte[12];
        await using (var leitura = arquivo.OpenReadStream())
        {
            var lidos = await leitura.ReadAsync(cabecalho, ct);
            if (lidos < 12) return null;
        }

        var tipo = TipoPeloConteudo(cabecalho);
        if (tipo is null)
        {
            return null;
        }

        var extensao = tipo switch { "image/png" => ".png", "image/webp" => ".webp", _ => ".jpg" };
        var relativo = Path.Combine(pasta, $"{Guid.NewGuid():N}{extensao}");
        var absoluto = Path.Combine(Raiz, relativo);
        Directory.CreateDirectory(Path.GetDirectoryName(absoluto)!);

        await using (var destino = File.Create(absoluto))
        await using (var origem = arquivo.OpenReadStream())
        {
            await origem.CopyToAsync(destino, ct);
        }

        return new ImagemSalva(relativo.Replace('\\', '/'), tipo, arquivo.Length);
    }

    /// <summary>Abre um arquivo salvo, só dentro da raiz (o caminho vem do banco, mas não se confia nele).</summary>
    public FileStream? Abrir(string relativo)
    {
        var absoluto = Path.GetFullPath(Path.Combine(Raiz, relativo));
        var raiz = Path.GetFullPath(Raiz) + Path.DirectorySeparatorChar;
        return absoluto.StartsWith(raiz, StringComparison.Ordinal) && File.Exists(absoluto) ? File.OpenRead(absoluto) : null;
    }

    public void Apagar(string relativo)
    {
        var absoluto = Path.GetFullPath(Path.Combine(Raiz, relativo));
        if (absoluto.StartsWith(Path.GetFullPath(Raiz), StringComparison.Ordinal) && File.Exists(absoluto))
        {
            File.Delete(absoluto);
        }
    }

    private static string? TipoPeloConteudo(byte[] c)
    {
        if (c[0] == 0xFF && c[1] == 0xD8 && c[2] == 0xFF) return "image/jpeg";
        if (c[0] == 0x89 && c[1] == 0x50 && c[2] == 0x4E && c[3] == 0x47) return "image/png";
        if (c[0] == 0x52 && c[1] == 0x49 && c[2] == 0x46 && c[3] == 0x46 && c[8] == 0x57 && c[9] == 0x45 && c[10] == 0x42 && c[11] == 0x50) return "image/webp";
        return null;
    }
}
