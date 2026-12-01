# ADR-0022: Pivotar o FleetTrack para o Levaí, um app de frete sob demanda
Status: aceito (2026-11-29: decisão do humano, depois da revisão 2 do plano)
Data: 2026-11-29
Histórias: novas; substitui o escopo de "frota de uma empresa só" do PRD original
Altera: o escopo do produto em todos os ADRs; não revoga nenhuma decisão técnica vigente

## Contexto
- O FleetTrack acompanha a frota de uma única empresa. O dono decidiu transformar o projeto num "Uber de fretes": um cliente pede um frete e o motorista livre mais próximo, com o veículo adequado, recebe o chamado.
- O plano completo (nome, fluxo, regras, preço, H3, fases) foi validado pelo humano num documento à parte, em duas revisões. A revisão 2 trouxe a frente de loja e cinco ajustes à ideia original, todos aceitos:
  1. o pagamento é só reservado no checkout e cobrado na entrega; no Pix, que não tem reserva, o estorno é automático se ninguém aceitar;
  2. o endereço começa pelo CEP, mas o último passo é sempre confirmar o pino no mapa;
  3. a carga é descrita por um catálogo de itens; medidas só no item "outro";
  4. a foto é obrigatória só no item "outro" e na coleta (tirada pelo motorista);
  5. o preço é fechado antes da viagem, então a distância pela rua (OSRM) entra na fase 2, não na 3.
- A base técnica atual serve quase toda: .NET 10, EF Core com migrações, PostgreSQL, jobs com advisory lock, telemetria com retenção, mapa MapLibre, modo demo, design system próprio (ADR-0021), testes com Postgres real.

## Alternativas
| Opção | Prós | Contras | Custo de reverter |
|---|---|---|---|
| A. Repositório novo para o Levaí | Começa limpo | Perde histórico, CI, ADRs e o código que serve | Alto |
| **B. Evoluir este repositório por fases, com a tag `v0-fleettrack`** | **Mantém o que funciona; cada fase entrega algo que roda** | Por um tempo convivem o painel da frota e o marketplace | **Baixo: a tag guarda o estado anterior** |
| C. Reescrever tudo de uma vez | Modelo de dados coerente desde o início | Semanas sem nada rodando | Médio |

## Decisão
Opção B, em quatro fases:

| Fase | Entrega | Pronto quando |
|---|---|---|
| 0 | Rebrand, este ADR, contas com três papéis (cliente, motorista, operação), tabelas de referência (categorias de veículo, catálogo de itens, tarifas), motoristas e veículos | cliente, motorista e operação entram e cada um vê a sua área |
| 1 | Frente de loja (endereço em etapas, catálogo, regras da carga, cotação), despacho com H3, máquina de estados, rastreamento, avaliação, robôs na demo | um pedido feito no site chega ao motorista mais próximo e é acompanhado até a entrega |
| 2 | OSRM, pré-autorização e estorno, cancelamento e espera, fotos, preço dinâmico e mapa de calor H3, Web Push | com mais pedidos que motoristas numa região, o preço sobe sozinho |
| 3 | OpenTelemetry com Aspire, k6, Playwright, Testcontainers, agendamento, releases | tempos de oferta e aceite medidos sob carga no README |

Na fase 0:
- **Autenticação** segue o ADR-0003 e o ADR-0004: ASP.NET Core Identity, sessão em cookie HttpOnly e SameSite=Strict, chaves de proteção guardadas no banco, senha com pelo menos 12 caracteres, bloqueio de 5 tentativas por 15 minutos e o cabeçalho `X-Requested-With` obrigatório nas escritas.
- **Papéis** são valores do contrato em português: `cliente`, `motorista`, `operacao`. Cliente e motorista se cadastram sozinhos; a conta de operação nasce da configuração (`LEVAI_ADMIN_EMAIL` e `LEVAI_ADMIN_PASSWORD`) ou, na demo, junto com as contas de exemplo. O wizard do ADR-0011 continua planejado.
- **Rotas novas** ficam em `/api/v1`. As rotas do painel da frota (`/api/vehicles`, `/api/deliveries`, `/api/telemetry`, `/api/dashboard`) continuam abertas, como hoje, até a fase 1 trocá-las pelo modelo do marketplace. Na interface, o painel passa para `/operacao` e só abre com o papel de operação.
- **Dinheiro** é guardado em centavos (`integer`), nunca em ponto flutuante.
- **Nomes técnicos:** tabelas, colunas, rotas e JSON em inglês, como manda o CONTRIBUTING. O projeto .NET continua `FleetApi` e as variáveis antigas continuam `FLEET_*` por enquanto; renomear tudo de uma vez quebraria instalações e não muda o comportamento. Variáveis novas usam o prefixo `LEVAI_`.

## Consequências
- Positivas:
  - O produto ganha um domínio com regras reais (despacho, preço, carga) sem jogar fora a base testada.
  - Autenticação, que bloqueava a v1.0 do FleetTrack, entra logo na fase 0.
- Negativas:
  - Até a fase 1, as rotas da frota seguem sem autenticação. O aviso do README continua valendo.
  - Convivem dois vocabulários por um tempo: veículo da frota (`vehicles`) e veículo do motorista (`driver_vehicles`).
- Decisões pendentes:
  - Renomear o repositório no GitHub (ação do dono).
  - Renomear o projeto `FleetApi` e as variáveis `FLEET_*`.
  - Cor de marca nova para o Levaí ou o azul Signal do ADR-0021.
