# ADR-0021: Retematizar o Carbon com a identidade visual ORRERY (Midnight, Platinum e Signal) e servir a Manrope localmente
Status: proposto (teste visual pedido pelo humano em 2026-11-29; aguarda revisão antes do merge)
Data: 2026-11-29
Histórias: DS / H-21, H-22
Altera: ADR-0015 (paleta teal g10/g100, raio 0, IBM Plex Sans e Tag retangular) e ADR-0006 (a fonte local passa a ser a Manrope; a IBM Plex Mono continua)

## Contexto
- O humano pediu para trocar o visual do projeto inteiro tomando como referência o case "ORRERY – Cross-border Payments Platform UX/UI & Brand" (Behance, galeria 258251091), como teste.
- O que a referência define, lido nas 32 imagens do case:
  - **Paleta da marca**, com os hex publicados no próprio case: Midnight `#0A1020`, Navy ink `#1B2540`, Platinum `#E9ECF2`, Steel `#B7C0D6` e Signal `#4A5BE0`. A regra do case é "Signal é usado uma vez por tela: a única ação que importa".
  - **Status**, amostrados dos pixels do quadro "One system, every state": sucesso verde (~`#1E9A6A`), aviso âmbar (~`#C67C18`), perigo vermelho (~`#D6414E`) e info igual ao Signal. Os chips são pílula com ponto. A regra do case: "âmbar quer dizer que uma pessoa precisa agir; azul, que o sistema está trabalhando".
  - **Tipografia**: Manrope, com a escala título 32/120 %, subtítulo 18/140 % e corpo 14/150 %.
  - **Raio e espaçamento**: o raio cresce com a superfície (chip 8, campo 12, botão 16, card ~24, pílula), sobre uma grade de 4 pt.
  - **Telas do produto**: só no tema claro. Fundo Platinum, cards brancos, trilho lateral estreito com ícone sobre rótulo e item ativo em bloco Midnight, tabelas densas com divisórias de 1 px.
  - **Quadros escuros do case**: fundo Midnight, cards Navy com borda fina e brilho Signal no destaque. Servem de base para o tema escuro, que o produto do case não mostra.
- Em uso no frontend hoje: do Carbon, só `Tag`, `SkeletonText`, `InlineNotification` e `ActionableNotification`. O resto é CSS próprio.
- Restrições:
  - A CSP do ADR-0006 proíbe fonte de terceiros em tempo de execução.
  - O contraste segue a WCAG 2.2 AA.
  - Os marcadores do mapa mantêm forma por status (R-COR, ADR-0016).
  - O tema segue em `data-theme` no `<html>`.

## Alternativas
| Opção | Prós | Contras | Custo de reverter |
|---|---|---|---|
| A. Manter o Carbon como base e retematizar (mapas Sass sobre g10/g100 + tokens `--ft-*`) | Troca só tokens e CSS; `Tag`, `Notification` e `Skeleton` seguem com acessibilidade pronta; os testes de componente não mudam | Os componentes do Carbon têm forma própria (altura, foco), e cada um que entrar pede ajuste de raio | Baixo: voltar os mapas e os tokens |
| B. Trocar o Carbon por outra biblioteca (Radix, shadcn) ou só CSS | Liberdade total de forma | Reescreve os 4 componentes em uso e os testes, e perde a decisão do ADR-0015 sem ganho funcional | Alto |
| C. Fonte: Manrope via `@fontsource-variable/manrope`, local | É a fonte da referência, com licença SIL OFL 1.1; um WOFF2 variável cobre 200 a 800 (latin 24,8 KB e latin-ext 15,1 KB) | Uma dependência nova | Baixo |
| D. Fonte: manter a IBM Plex Sans | Nenhuma dependência nova | Não é a referência | Nenhum |

## Decisão
Opções A e C.

### Tema
- `ft-tokens.scss` define `$ft-orrery-dark` e `$ft-orrery-light`. `carbon.scss` faz o merge desses mapas sobre `themes.$g100` e `themes.$g10`.
- Saem do Carbon com a paleta nova: `background`, `layer-*`, `border-*`, `text-*`, `icon-*`, `interactive`, `focus`, `link-*`, `support-*`, `skeleton-*` e `button-primary*`.
- **Claro**:
  - fundo `#EEF1F6`, cards `#FFFFFF`, blocos internos `#F4F6FA`, borda `#E2E6EE`;
  - texto `#0A1020` e `#4A5468`;
  - interação `#4A5BE0`.
- **Escuro**:
  - fundo Midnight `#0A1020`, cards `#131B30`, blocos Navy `#1B2540`, borda `#26304D`;
  - texto Platinum `#E9ECF2` e Steel `#B7C0D6`;
  - interação e foco `#7D8BFF` e `#8A97FF`, o Signal clareado para o fundo escuro;
  - brilho radial Signal no topo da página.
- **Botão primário**: Signal `#4A5BE0` com texto branco nos dois temas.

### Tokens próprios (`--ft-*`)
- **Fontes**: `--ft-font-sans` (Manrope) e `--ft-font-mono` (IBM Plex Mono, só placas e coordenadas).
- **Raios**: `--ft-radius-sm` 8, `md` 12, `lg` 20 e `pill`.
- **Sombras**: `--ft-shadow-card`, suave no claro e só um realce interno no escuro, e `--ft-shadow-pop`.
- **Navegação**: `--ft-nav-*`.
- **Chips**: `--ft-chip-{info,warning,danger,success,neutral}-{bg,text}`.
- **Gráficos e mapa**: os mesmos nomes `--ft-chart-*` e `--ft-map-*` de antes, com valores novos, mais `--ft-map-marker-stroke` e `--ft-map-marker-on-*`.

### Status
- Cada status ganha um tom (`tone` em `status.ts`):
  - em rota e em trânsito: **info**, Signal;
  - parado: **warning**, âmbar;
  - manutenção e cancelado: **danger**;
  - entregue: **success**;
  - pendente e desconhecido: **neutral**.
- `StatusBadge` continua sendo o `Tag` do Carbon, com as classes `ft-chip ft-chip--{tom}`. Isso substitui as cores de Tag do DS 3.3 e a classe `.ft-tag--parado`.
- A cor nunca é o único sinal:
  - o chip tem rótulo e ícone;
  - o marcador mantém ▲ (em rota), ■ com "P" (parado) e ◆ com "!" (manutenção);
  - a legenda escreve a forma.
- A velocidade passa a Navy ink no claro e Steel no escuro, para não repetir a cor de "em rota" (R-COR). Entregas por dia usam o verde do chip "Entregue".

### Layout
- **Trilho lateral**: 96 px, com ícone sobre rótulo, como na referência. O item ativo é um bloco Midnight no claro e Navy no escuro.
- **Abaixo de 768 px**: o trilho vira barra superior. Antes, a navegação sumia.
- **Cards e tabelas**:
  - card com raio 20, borda de 1 px e sombra suave;
  - cabeçalho da tabela num bloco cinza arredondado;
  - números tabulares.
- **Filtros**: pílula, e o ativo usa o bloco escuro da navegação.
- **Um ponto de Signal por tela**: no dashboard, só o primeiro card de indicador.

### Fonte
- `fonts.scss` declara a Manrope Variable (latin e latin-ext) a partir de `@fontsource-variable/manrope` 5.3.0, empacotada pelo Vite.
- `@ibm/plex-sans` sai, e o preload do `index.html` sai junto: o caminho `/node_modules/...` não existe no build.
- A licença fica em `public/licenses/OFL-Manrope.txt`.

### Movimento e foco
- `:focus-visible` com contorno de 2 px na cor de foco do tema.
- `prefers-reduced-motion: reduce` zera transições e a animação do esqueleto.

## Consequências
- Positivas:
  - **Contraste verificado no teste** (`orrery.test.ts`), nos dois temas:
    - branco sobre Signal e seus estados: ≥ 5,4:1;
    - texto primário, secundário e de ajuda sobre fundo e cards: ≥ 4,5:1;
    - texto de cada chip sobre o próprio fundo: ≥ 5,3:1;
    - foco ≥ 3:1 contra card e fundo;
    - status de gráfico e de marcador ≥ 3:1 contra o card e o terreno do mapa.
  - Nenhuma origem externa nova: a fonte é servida pelo próprio Nginx, e a CSP do ADR-0006 não muda.
  - O tamanho fica no orçamento do ADR-0015. Medido em `frontend/dist` em 2026-11-29: JS inicial com 226,9 KiB gzip (232.294 bytes) e CSS inicial com 12,5 KiB gzip (12.764 bytes).
- Negativas:
  - Conflito previsível de merge com a branch da tela de Telemetria (`feat/trajeto-pelas-ruas`). Esta mudança mexe em `global.css` (o arquivo inteiro), em `TelemetryPage.tsx` (fonte dos eixos e grade dos gráficos) e nos tokens do mapa que o trajeto lê. `RouteMap.tsx` e `mapa/trajeto.ts` não foram tocados.
  - O DS 3.3 (cores de Tag e regra "Teal é marca") fica desatualizado até ser reescrito sobre este ADR.
  - O favicon e o `docs/images/logo.svg` foram recoloridos (Signal, raio 8). As capturas do README continuam com o visual antigo até rodar `npm run capturas`.
- Decisões pendentes:
  - Se o teste agradar, aceitar este ADR e marcar o ADR-0015 como alterado nos itens de paleta, raio, fonte e Tag.
  - Reescrever o DS sobre os tokens novos.
