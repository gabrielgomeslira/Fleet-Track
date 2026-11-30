using System.Net;
using System.Text;

namespace FleetApi.Tests.Infra;

/// <summary>
/// Respostas falsas do ViaCEP e do Photon: os testes nunca saem para a internet. O CEP 01001000 existe
/// (Praça da Sé); qualquer outro devolve o "erro" do ViaCEP. A busca de endereço sempre acha a Sé.
/// </summary>
public sealed class ServicosDeEnderecoFalsos : HttpMessageHandler
{
    public int Chamadas { get; private set; }

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage pedido, CancellationToken ct)
    {
        Chamadas++;
        var caminho = pedido.RequestUri!.PathAndQuery;
        var corpo = caminho switch
        {
            _ when caminho.Contains("/ws/01001000/") =>
                """{"cep":"01001-000","logradouro":"Praça da Sé","bairro":"Sé","localidade":"São Paulo","uf":"SP"}""",
            _ when caminho.Contains("/ws/") => """{"erro":"true"}""",
            _ when caminho.Contains("naoexiste") => """{"type":"FeatureCollection","features":[]}""",
            _ => """{"type":"FeatureCollection","features":[{"geometry":{"type":"Point","coordinates":[-46.6340,-23.5505]},"properties":{"name":"Praça da Sé","city":"São Paulo","state":"São Paulo"}}]}""",
        };
        return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(corpo, Encoding.UTF8, "application/json"),
        });
    }
}
