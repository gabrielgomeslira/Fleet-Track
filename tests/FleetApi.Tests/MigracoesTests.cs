using FleetApi.Tests.Infra;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using Xunit;

namespace FleetApi.Tests;

/// <summary>
/// A fixture ja migrou o banco do zero (MigrateAsync). Estes testes conferem que o modelo nao divergiu
/// das migracoes e que a frota do FleetTrack saiu do esquema sem impedir o Down.
/// </summary>
public sealed class MigracoesTests(DbFixture banco) : TesteComBanco(banco)
{
    [Fact]
    public async Task Banco_migrado_do_zero_nao_tem_migracao_pendente()
    {
        await using var db = DbFixture.CriarContexto();

        Assert.Empty(await db.Database.GetPendingMigrationsAsync());
        Assert.Contains(await db.Database.GetAppliedMigrationsAsync(), m => m.EndsWith("_Baseline"));
    }

    [Fact]
    public async Task Modelo_do_EF_nao_diverge_das_migracoes()
    {
        await using var db = DbFixture.CriarContexto();

        // Falha se alguem mudou o modelo sem gerar a migracao correspondente.
        Assert.False(db.Database.HasPendingModelChanges(),
            "O modelo tem mudancas sem migracao. Rode: dotnet ef migrations add <Nome> --project backend");
    }

    [Fact]
    public async Task Migrar_de_novo_com_o_banco_em_dia_nao_altera_nada()
    {
        await using var db = DbFixture.CriarContexto();

        await db.Database.MigrateAsync();

        Assert.Empty(await db.Database.GetPendingMigrationsAsync());
    }

    [Fact]
    public async Task Tabelas_da_frota_do_FleetTrack_nao_existem_mais()
    {
        Assert.Equal(0, await ContarTabelasDaFrota());
    }

    [Fact]
    public async Task Down_da_remocao_da_frota_recria_as_tabelas_e_sobe_de_novo()
    {
        await using var db = DbFixture.CriarContexto();
        var migrador = db.GetService<IMigrator>();
        var anterior = db.Database.GetMigrations().TakeWhile(m => !m.EndsWith("_RemoverFrotaFleetTrack")).Last();

        try
        {
            await migrador.MigrateAsync(anterior);
            Assert.Equal(3, await ContarTabelasDaFrota());
        }
        finally
        {
            await migrador.MigrateAsync();
        }

        Assert.Equal(0, await ContarTabelasDaFrota());
    }

    private static async Task<long> ContarTabelasDaFrota()
    {
        await using var conexao = new NpgsqlConnection(ApiFactory.ConexaoDeTeste);
        await conexao.OpenAsync();
        await using var cmd = new NpgsqlCommand(
            """
            SELECT count(*) FROM information_schema.tables
            WHERE table_schema = current_schema()
              AND table_name IN ('vehicles', 'deliveries', 'telemetry_records')
            """, conexao);
        return (long)(await cmd.ExecuteScalarAsync())!;
    }
}
