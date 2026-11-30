using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace FleetApi.Marketplace;

/// <summary>Validações de formato de documentos brasileiros e utilidades de segurança, sem consulta externa.</summary>
public static partial class Validacoes
{
    public static string SoDigitos(string? texto) => new((texto ?? string.Empty).Where(char.IsAsciiDigit).ToArray());

    /// <summary>CPF com 11 dígitos, não repetidos, e dígitos verificadores corretos.</summary>
    public static bool CpfValido(string? cpf)
    {
        var d = SoDigitos(cpf);
        if (d.Length != 11 || d.Distinct().Count() == 1) return false;
        return Digito(d, 9, 10) == d[9] - '0' && Digito(d, 10, 11) == d[10] - '0';

        static int Digito(string d, int quantos, int pesoInicial)
        {
            var soma = 0;
            for (var i = 0; i < quantos; i++) soma += (d[i] - '0') * (pesoInicial - i);
            var resto = soma * 10 % 11;
            return resto == 10 ? 0 : resto;
        }
    }

    /// <summary>CNPJ com 14 dígitos, não repetidos, e dígitos verificadores corretos.</summary>
    public static bool CnpjValido(string? cnpj)
    {
        var d = SoDigitos(cnpj);
        if (d.Length != 14 || d.Distinct().Count() == 1) return false;
        int[] p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        int[] p2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        return Digito(d, p1) == d[12] - '0' && Digito(d, p2) == d[13] - '0';

        static int Digito(string d, int[] pesos)
        {
            var soma = 0;
            for (var i = 0; i < pesos.Length; i++) soma += (d[i] - '0') * pesos[i];
            var resto = soma % 11;
            return resto < 2 ? 0 : 11 - resto;
        }
    }

    /// <summary>Celular brasileiro com DDD: 11 dígitos começando o número por 9.</summary>
    public static string? CelularNormalizado(string? telefone)
    {
        var d = SoDigitos(telefone);
        if (d.StartsWith("55") && d.Length == 13) d = d[2..];
        return d.Length == 11 && d[2] == '9' && d[0] != '0' ? d : null;
    }

    /// <summary>Placa antiga (ABC1234) ou Mercosul (ABC1D23), sem espaço nem hífen, em maiúsculas.</summary>
    public static string? PlacaNormalizada(string? placa)
    {
        var p = (placa ?? string.Empty).Replace("-", "").Replace(" ", "").ToUpperInvariant();
        return PadraoPlaca().IsMatch(p) ? p : null;
    }

    [GeneratedRegex("^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$")]
    private static partial Regex PadraoPlaca();

    /// <summary>Número de cartão pelo algoritmo de Luhn (13 a 19 dígitos).</summary>
    public static bool CartaoValido(string? numero)
    {
        var d = SoDigitos(numero);
        if (d.Length is < 13 or > 19) return false;
        var soma = 0;
        var dobrar = false;
        for (var i = d.Length - 1; i >= 0; i--)
        {
            var n = d[i] - '0';
            if (dobrar)
            {
                n *= 2;
                if (n > 9) n -= 9;
            }
            soma += n;
            dobrar = !dobrar;
        }
        return soma % 10 == 0;
    }

    /// <summary>Bandeira pelo início do número. Simplificado: cobre os prefixos mais comuns.</summary>
    public static string? BandeiraDoCartao(string? numero)
    {
        var d = SoDigitos(numero);
        if (d.StartsWith("4")) return "Visa";
        if (d.Length >= 2 && (d[..2] is "34" or "37")) return "American Express";
        if (d.StartsWith("606282") || d.StartsWith("3841")) return "Hipercard";
        if (d.StartsWith("4011") || d.StartsWith("4312") || d.StartsWith("4389") || d.StartsWith("5041")
            || d.StartsWith("5066") || d.StartsWith("5067") || d.StartsWith("509") || d.StartsWith("6277")
            || d.StartsWith("6362") || d.StartsWith("6363") || d.StartsWith("650") || d.StartsWith("6516")
            || d.StartsWith("6550")) return "Elo";
        if (d.Length >= 2 && int.TryParse(d[..2], out var dois) && dois is >= 51 and <= 55) return "Mastercard";
        if (d.Length >= 4 && int.TryParse(d[..4], out var quatro) && quatro is >= 2221 and <= 2720) return "Mastercard";
        return null;
    }

    /// <summary>Token aleatório seguro para URL (base64url, sem preenchimento).</summary>
    public static string TokenAleatorio(int bytes = 32) =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(bytes)).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    public static string Hash(string valor) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(valor))).ToLowerInvariant();

    /// <summary>Compara dois hashes em tempo constante.</summary>
    public static bool MesmoHash(string a, string b) =>
        CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(a), Encoding.ASCII.GetBytes(b));
}

/// <summary>Distância entre dois pontos. Até o OSRM (fase 2), a da rua é a reta vezes um fator.</summary>
public static class Distancia
{
    /// <summary>Fator aproximado entre a linha reta e o caminho pelas ruas numa cidade.</summary>
    public const double FatorDaRua = 1.4;

    public static double RetaKm(double lat1, double lon1, double lat2, double lon2)
    {
        static double Rad(double g) => g * Math.PI / 180;
        var dLat = Rad(lat2 - lat1);
        var dLon = Rad(lon2 - lon1);
        var h = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
                + Math.Cos(Rad(lat1)) * Math.Cos(Rad(lat2)) * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        return 2 * 6371.0088 * Math.Asin(Math.Min(1, Math.Sqrt(h)));
    }

    /// <summary>Distância estimada pela rua, arredondada a 0,1 km.</summary>
    public static double EstimadaKm(double lat1, double lon1, double lat2, double lon2) =>
        Math.Round(RetaKm(lat1, lon1, lat2, lon2) * FatorDaRua, 1, MidpointRounding.AwayFromZero);
}
