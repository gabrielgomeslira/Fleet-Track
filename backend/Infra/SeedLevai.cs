using System.IO.Compression;
using FleetApi.Data;
using FleetApi.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace FleetApi.Infra;

/// <summary>
/// Dados de exemplo do Levaí para o dev local (só com FLEET_DEMO_MODE, que exige LEVAI_AMBIENTE=dev):
/// motoristas aprovados com veículo de cada categoria e um cadastro esperando análise, com fotos de
/// documento geradas na hora. Nomes, CPFs e placas são fictícios. Roda uma vez (confere o primeiro e-mail).
/// </summary>
public static class SeedLevai
{
    public const string Marcador = "rafael.motorista@demo.levai";

    private static readonly (string Email, string Nome, string Categoria, string Placa, string Modelo, string Cnh, bool Online)[] Aprovados =
    [
        (Marcador, "Rafael Moura", "carro", "DMO1A11", "Fiat Mobi", "B", true),
        ("bruna.motorista@demo.levai", "Bruna Teles", "utilitario", "DMO2B22", "Fiat Fiorino", "B", true),
        ("caio.motorista@demo.levai", "Caio Ramos", "van", "DMO3C33", "Renault Master", "B", false),
        ("diego.motorista@demo.levai", "Diego Prado", "caminhao_3_4", "DMO4D44", "VW Delivery 9.170", "C", true),
    ];

    public static async Task GarantirAsync(UserManager<User> usuarios, AppDbContext db, Arquivos arquivos, string senha, ILogger log)
    {
        if (await usuarios.FindByEmailAsync(Marcador) is not null)
        {
            return;
        }

        var agora = DateTime.UtcNow;
        var hoje = DateOnly.FromDateTime(agora);
        var indice = 0;
        foreach (var (email, nome, categoria, placa, modelo, cnh, online) in Aprovados)
        {
            var usuario = await CriarAsync(usuarios, email, nome, senha);
            db.Drivers.Add(new Driver
            {
                UserId = usuario.Id, Status = DriverStatus.Approved, Cpf = CpfFicticio(100 + indice), BirthDate = hoje.AddYears(-30 - indice),
                City = "São Paulo - SP", LicenseNumber = $"9000000000{indice}", LicenseCategory = cnh, LicenseExpiresOn = hoje.AddYears(3),
                LicenseHasEar = true, PixKey = CpfFicticio(100 + indice), SubmittedAt = agora.AddDays(-10), ReviewedAt = agora.AddDays(-9),
                Online = online, Available = online, UpdatedAt = agora,
                Vehicles = [new DriverVehicle { Id = Guid.NewGuid(), CategorySlug = categoria, Plate = placa, Model = modelo, Year = hoje.Year - 3, CreatedAt = agora }],
            });
            indice++;
        }

        // Um cadastro completo esperando a operação, com as quatro fotos.
        var emAnalise = await CriarAsync(usuarios, "elisa.motorista@demo.levai", "Elisa Nunes", senha);
        var motorista = new Driver
        {
            UserId = emAnalise.Id, Status = DriverStatus.InReview, Cpf = CpfFicticio(200), BirthDate = hoje.AddYears(-27),
            City = "São Paulo - SP", LicenseNumber = "90000000099", LicenseCategory = "B", LicenseExpiresOn = hoje.AddYears(2),
            LicenseHasEar = true, PixKey = CpfFicticio(200), SubmittedAt = agora.AddHours(-3), UpdatedAt = agora,
            Vehicles = [new DriverVehicle { Id = Guid.NewGuid(), CategorySlug = "utilitario", Plate = "DMO5E55", Model = "Peugeot Partner", Year = hoje.Year - 5, CreatedAt = agora }],
        };
        var png = PngLiso(320, 200, 0xE3, 0xE7, 0xF1);
        foreach (var tipo in DriverDocumentKind.All)
        {
            var relativo = $"motoristas/{emAnalise.Id:N}/{tipo}-exemplo.png";
            var absoluto = Path.Combine(arquivos.Raiz, relativo);
            Directory.CreateDirectory(Path.GetDirectoryName(absoluto)!);
            await File.WriteAllBytesAsync(absoluto, png);
            motorista.Documents.Add(new DriverDocument { Id = Guid.NewGuid(), Kind = tipo, StoragePath = relativo, ContentType = "image/png", SizeBytes = png.Length, CreatedAt = agora });
        }
        db.Drivers.Add(motorista);
        await db.SaveChangesAsync();
        log.LogInformation("Modo demo: motoristas de exemplo do Levai criados.");
    }

    private static async Task<User> CriarAsync(UserManager<User> usuarios, string email, string nome, string senha)
    {
        var usuario = new User { UserName = email, Email = email, Name = nome, CreatedAt = DateTime.UtcNow, EmailConfirmed = true };
        var criado = await usuarios.CreateAsync(usuario, senha);
        var papel = criado.Succeeded ? await usuarios.AddToRoleAsync(usuario, Roles.Driver) : criado;
        if (!papel.Succeeded)
        {
            throw new ConfiguracaoInvalidaException($"Nao foi possivel criar o motorista de exemplo: {string.Join(", ", papel.Errors.Select(e => e.Code))}");
        }
        return usuario;
    }

    /// <summary>CPF com dígitos verificadores válidos a partir de uma base de 9 dígitos (fictício).</summary>
    public static string CpfFicticio(int semente)
    {
        var baseNove = (900_000_000 + semente).ToString("D9");
        int Digito(string parte)
        {
            var soma = 0;
            for (var i = 0; i < parte.Length; i++) soma += (parte[i] - '0') * (parte.Length + 1 - i);
            var resto = soma * 10 % 11;
            return resto == 10 ? 0 : resto;
        }
        var d1 = Digito(baseNove);
        var d2 = Digito(baseNove + d1);
        return $"{baseNove}{d1}{d2}";
    }

    /// <summary>PNG de uma cor só, montado à mão (assinatura, IHDR, IDAT com zlib, IEND).</summary>
    public static byte[] PngLiso(int largura, int altura, byte r, byte g, byte b)
    {
        var linhas = new byte[altura * (1 + largura * 3)];
        for (var y = 0; y < altura; y++)
        {
            var inicio = y * (1 + largura * 3);
            for (var x = 0; x < largura; x++)
            {
                linhas[inicio + 1 + x * 3] = r;
                linhas[inicio + 2 + x * 3] = g;
                linhas[inicio + 3 + x * 3] = b;
            }
        }
        using var comprimido = new MemoryStream();
        using (var zlib = new ZLibStream(comprimido, CompressionLevel.Optimal, leaveOpen: true))
        {
            zlib.Write(linhas);
        }

        using var png = new MemoryStream();
        png.Write([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
        var ihdr = new byte[13];
        EscreverInt(ihdr, 0, largura);
        EscreverInt(ihdr, 4, altura);
        ihdr[8] = 8; // bits por canal
        ihdr[9] = 2; // RGB
        Bloco(png, "IHDR", ihdr);
        Bloco(png, "IDAT", comprimido.ToArray());
        Bloco(png, "IEND", []);
        return png.ToArray();
    }

    private static void Bloco(Stream saida, string tipo, byte[] dados)
    {
        var tamanho = new byte[4];
        EscreverInt(tamanho, 0, dados.Length);
        saida.Write(tamanho);
        var corpo = new byte[4 + dados.Length];
        System.Text.Encoding.ASCII.GetBytes(tipo).CopyTo(corpo, 0);
        dados.CopyTo(corpo, 4);
        saida.Write(corpo);
        var crc = new byte[4];
        EscreverInt(crc, 0, unchecked((int)Crc32(corpo)));
        saida.Write(crc);
    }

    /// <summary>CRC-32 (o mesmo do zlib/PNG), sem pacote extra.</summary>
    private static uint Crc32(byte[] dados)
    {
        var crc = 0xFFFFFFFFu;
        foreach (var b in dados)
        {
            crc ^= b;
            for (var k = 0; k < 8; k++) crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320u : crc >> 1;
        }
        return ~crc;
    }

    private static void EscreverInt(byte[] destino, int posicao, int valor)
    {
        destino[posicao] = (byte)(valor >> 24);
        destino[posicao + 1] = (byte)(valor >> 16);
        destino[posicao + 2] = (byte)(valor >> 8);
        destino[posicao + 3] = (byte)valor;
    }
}
