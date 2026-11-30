# Changelog

Todas as mudanças relevantes deste projeto são registradas aqui.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto adota [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Adicionado

- Licença MIT.
- Documentação de comunidade: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` e `SECURITY.md`.
- Trajeto do dia na tela de Telemetria: o caminho percorrido no mapa, com distância, duração e velocidades.
- `GET /api/telemetry/{vehicleId}/route?from=&to=`: trajeto de um veículo num período de até 7 dias.
- Trajeto à prova de dado real: salto isolado de GPS é descartado e perda de sinal acima de 5 min interrompe a linha (o trecho desconhecido aparece tracejado).
- Demo pelas estradas reais: geometria das rodovias de cada corredor (OSRM sobre o OpenStreetMap, ODbL), histórico de algumas horas já na subida e pontos extras nas curvas, como um rastreador com envio por ângulo.

- Levaí, fase 0 (ADR-0022): contas com os papéis cliente, motorista e operação (Identity, cookie HttpOnly e SameSite=Strict, senha de 12+ caracteres, bloqueio por tentativas, cabeçalho anti-CSRF), catálogo de itens, categorias de veículo e tarifas em tabelas, perfil de motorista e veículos do motorista.
- Site público do Levaí, login, cadastro e áreas de cliente e motorista; contas de exemplo no modo demo.

### Alterado

- O painel da frota passou para `/operacao` e só abre com o papel de operação.
- Marca: FleetTrack virou Levaí. O estado anterior está na tag `v0-fleettrack`.

- Retenção padrão da telemetria passa de 24 h para 90 dias, para o gestor poder rever trajetos antigos.
