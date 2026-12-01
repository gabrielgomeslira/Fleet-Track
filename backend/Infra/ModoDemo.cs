namespace FleetApi.Infra;

/// <summary>
/// Dados de exemplo no dev local (FLEET_DEMO_MODE=true): contas de teste e motoristas do Levaí. Só
/// liga com "true" (sem diferenciar maiúsculas); ausente ou outro valor = desligado. O nome da variável
/// ficou do FleetTrack para não quebrar os .env existentes.
/// </summary>
public static class ModoDemo
{
    public const string Variavel = "FLEET_DEMO_MODE";

    public static bool Habilitado(IConfiguration configuracao) =>
        string.Equals(configuracao[Variavel]?.Trim(), "true", StringComparison.OrdinalIgnoreCase);
}
