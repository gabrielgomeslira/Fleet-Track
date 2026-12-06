using FleetApi.Marketplace;
using FleetApi.Models;

namespace FleetApi.Infra;

/// <summary>Envio do código de confirmação por SMS.</summary>
public interface IEnvioDeSms
{
    /// <summary>false = nenhum provedor configurado; a API responde 503.</summary>
    bool Disponivel { get; }

    Task EnviarAsync(string celular, string mensagem, CancellationToken ct = default);
}

/// <summary>Dev: não envia nada; a mensagem (com o código) sai no log da API.</summary>
public sealed class SmsSimulado(ILogger<SmsSimulado> log) : IEnvioDeSms
{
    public bool Disponivel => true;

    public Task EnviarAsync(string celular, string mensagem, CancellationToken ct = default)
    {
        log.LogInformation("SMS simulado para (**) *****-{Final}: {Mensagem}", celular[^4..], mensagem);
        return Task.CompletedTask;
    }
}

/// <summary>Prod sem provedor: falha às claras em vez de fingir que mandou.</summary>
public sealed class SmsNaoConfigurado : IEnvioDeSms
{
    public bool Disponivel => false;

    public Task EnviarAsync(string celular, string mensagem, CancellationToken ct = default) =>
        throw new InvalidOperationException("Nenhum provedor de SMS configurado.");
}

public sealed record DadosDoCartao(string Numero, string Bandeira);

public enum Desfecho { Aprovado, Recusado, Indisponivel }

public sealed record ResultadoDoPagamento(Desfecho Desfecho, Payment? Pagamento = null);

/// <summary>Gateway de pagamento: reserva no cartão, cobrança Pix e a confirmação do Pix.</summary>
public interface IPagamentos
{
    bool Disponivel { get; }

    ResultadoDoPagamento ReservarNoCartao(DadosDoCartao cartao, int valorCents, DateTime agora);

    ResultadoDoPagamento CobrarPix(int valorCents, DateTime agora);

    /// <summary>O Pix pendente já foi pago? (No simulador, sozinho depois de alguns segundos.)</summary>
    bool PixFoiPago(Payment pagamento, DateTime agora);
}

/// <summary>
/// Dev: cartão final 0002 é recusado, os demais aprovados; o Pix gera um copia e cola fictício e é
/// dado como pago <see cref="SegundosAtePagarPix"/> segundos depois.
/// </summary>
public sealed class PagamentoSimulado : IPagamentos
{
    public const int SegundosAtePagarPix = 8;
    public const int MinutosDeValidadeDoPix = 15;

    public bool Disponivel => true;

    public ResultadoDoPagamento ReservarNoCartao(DadosDoCartao cartao, int valorCents, DateTime agora)
    {
        if (cartao.Numero.EndsWith("0002"))
        {
            return new(Desfecho.Recusado);
        }
        return new(Desfecho.Aprovado, new Payment
        {
            Method = PaymentMethod.Card, Status = PaymentStatus.Authorized, AmountCents = valorCents,
            CardBrand = cartao.Bandeira, CardLast4 = cartao.Numero[^4..], CreatedAt = agora, UpdatedAt = agora,
        });
    }

    public ResultadoDoPagamento CobrarPix(int valorCents, DateTime agora) =>
        new(Desfecho.Aprovado, new Payment
        {
            Method = PaymentMethod.Pix, Status = PaymentStatus.Pending, AmountCents = valorCents,
            PixCode = $"00020126580014br.gov.bcb.pix0136levai-simulado-{Validacoes.TokenAleatorio()[..12]}5204000053039865802BR6009SAO PAULO",
            PixExpiresAt = agora.AddMinutes(MinutosDeValidadeDoPix), CreatedAt = agora, UpdatedAt = agora,
        });

    public bool PixFoiPago(Payment pagamento, DateTime agora) =>
        agora >= pagamento.CreatedAt.AddSeconds(SegundosAtePagarPix);
}

/// <summary>Prod sem gateway: nenhum pedido é aceito até um gateway real ser configurado.</summary>
public sealed class PagamentoNaoConfigurado : IPagamentos
{
    public bool Disponivel => false;

    public ResultadoDoPagamento ReservarNoCartao(DadosDoCartao cartao, int valorCents, DateTime agora) => new(Desfecho.Indisponivel);

    public ResultadoDoPagamento CobrarPix(int valorCents, DateTime agora) => new(Desfecho.Indisponivel);

    public bool PixFoiPago(Payment pagamento, DateTime agora) => false;
}
