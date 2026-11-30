using FleetApi.Controllers;
using FleetApi.Marketplace;
using Xunit;

namespace FleetApi.Tests;

/// <summary>Validações de formato usadas nos cadastros e no pagamento simulado.</summary>
public sealed class ValidacoesTests
{
    [Theory]
    [InlineData("529.982.247-25", true)]
    [InlineData("52998224725", true)]
    [InlineData("529.982.247-26", false)]
    [InlineData("111.111.111-11", false)]
    [InlineData("123", false)]
    public void Cpf(string cpf, bool valido) => Assert.Equal(valido, Validacoes.CpfValido(cpf));

    [Theory]
    [InlineData("11.222.333/0001-81", true)]
    [InlineData("11.222.333/0001-80", false)]
    [InlineData("00.000.000/0000-00", false)]
    public void Cnpj(string cnpj, bool valido) => Assert.Equal(valido, Validacoes.CnpjValido(cnpj));

    [Theory]
    [InlineData("(11) 91234-5678", "11912345678")]
    [InlineData("+55 11 91234-5678", "11912345678")]
    [InlineData("(11) 3123-4567", null)]
    [InlineData("91234-5678", null)]
    public void Celular(string entrada, string? esperado) => Assert.Equal(esperado, Validacoes.CelularNormalizado(entrada));

    [Theory]
    [InlineData("abc-1234", "ABC1234")]
    [InlineData("ABC1D23", "ABC1D23")]
    [InlineData("AB12345", null)]
    public void Placa(string entrada, string? esperado) => Assert.Equal(esperado, Validacoes.PlacaNormalizada(entrada));

    [Theory]
    [InlineData("4111 1111 1111 1111", true, "Visa")]
    [InlineData("5555555555554444", true, "Mastercard")]
    [InlineData("378282246310005", true, "American Express")]
    [InlineData("4111111111111112", false, "Visa")]
    public void Cartao(string numero, bool valido, string bandeira)
    {
        Assert.Equal(valido, Validacoes.CartaoValido(numero));
        Assert.Equal(bandeira, Validacoes.BandeiraDoCartao(numero));
    }

    [Theory]
    [InlineData("B", "van", true)]
    [InlineData("A", "carro", false)]
    [InlineData("B", "caminhao_3_4", false)]
    [InlineData("C", "caminhao_3_4", true)]
    [InlineData("AE", "caminhao_3_4", true)]
    public void Cnh_compativel_com_o_veiculo(string cnh, string veiculo, bool serve) =>
        Assert.Equal(serve, MotoristasController.CnhServe(cnh, veiculo));

    [Fact]
    public void Token_aleatorio_nao_repete_e_hash_compara_em_tempo_constante()
    {
        var a = Validacoes.TokenAleatorio();
        var b = Validacoes.TokenAleatorio();

        Assert.NotEqual(a, b);
        Assert.True(Validacoes.MesmoHash(Validacoes.Hash(a), Validacoes.Hash(a)));
        Assert.False(Validacoes.MesmoHash(Validacoes.Hash(a), Validacoes.Hash(b)));
    }
}
