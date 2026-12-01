<div align="center">

<img src="docs/images/logo.svg" alt="Levaí" width="270">

# Levaí

**Frete sob demanda, open source: o cliente pede, o motorista mais próximo com o veículo certo recebe o chamado.**

O Levaí nasceu do FleetTrack, um painel de frota, e virou um marketplace de fretes ([ADR-0022](docs/adr/0022-pivotar-para-o-levai-frete-sob-demanda.md)). O código da frota saiu do projeto; o estado do FleetTrack antes do pivot está na tag `v0-fleettrack`.

[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)
![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

</div>

> [!WARNING]
> **Em desenvolvimento. Não use com dados reais.**
> Pagamento e SMS ainda não têm provedor real: em `LEVAI_AMBIENTE=prod` o pedido e a confirmação do celular respondem "indisponível" até um provedor ser configurado. Rode só em ambiente local ou de teste.

### Mapa de fundo e privacidade

Por padrão, o navegador de quem abre o Levaí baixa o mapa de fundo vetorial do OpenFreeMap (Hyperknot Software Kft., Hungria), passando pela Cloudflare.

- **O que o provedor recebe a cada pedido:** o endereço IP, os dados do navegador, o endereço desta instalação (`Origin`) e os blocos de mapa pedidos, que revelam a área e o zoom consultados. Quando alguém confere o ponto de coleta no mapa, a área pedida fica perto dele.
- **O que NÃO recebe:** nomes, endereços digitados, fretes e quaisquer dados da API do Levaí.
- **Declarações e termos do provedor:** registros de acesso sem IP; registros de erro com IP e URL, apagados em 7 dias; registro de IP por até 30 dias em incidente de segurança. A Cloudflare tem política própria. O serviço é oferecido "no estado em que se encontra" (AS-IS), sem garantia ou SLA, e pode acabar sem aviso prévio. Os termos exigem ao menos 18 anos e adotam a lei húngara, com arbitragem em Budapeste.
- **Sua responsabilidade:** como controlador, avalie a base legal, informe clientes e motoristas e avalie a transferência internacional (LGPD, art. 33).
- **Como desligar (para não enviar nada):** deixe `MAP_TILEJSON_URL` e `MAP_CSP_ORIGINS` vazias nas variáveis de ambiente. Sem fundo, a etapa de endereços segue com o ponto achado pelo endereço e a espera do motorista mostra uma animação no lugar do mapa. Para apontar para outro serviço no esquema OpenMapTiles, utilize as variáveis `MAP_*`.

> Este resumo não é aconselhamento jurídico.

## O que o Levaí faz

- **Cliente (pessoa ou loja):** pede o frete sem conta até o fim. Endereços com CEP e pino no mapa, carga pelo catálogo (ou "outro" com medidas e fotos), o menor veículo que serve, preço fechado e a conta só no fim, com confirmação do celular. Paga no cartão (reservado até a entrega) ou no Pix (copia e cola) e acompanha a busca do motorista num mapa da coleta com o raio crescendo.
- **Motorista:** cadastro em 6 etapas (conta, dados pessoais, CNH com EAR, veículo com CRLV, Pix no próprio CPF e envio), conferido pela equipe antes de liberar os fretes. A mesma conta pode ser de cliente e de motorista.
- **Operação:** painel com a visão geral do dia, fretes com filtro, a fila de cadastros de motorista (com as fotos dos documentos e a decisão) e a lista de clientes. Tema claro, com o escuro como opção.

## Fases do Levaí

| Fase | O que entrega | Situação |
|---|---|---|
| 0 | Marca Levaí, contas com três papéis, catálogo de itens, categorias de veículo e tarifas | **feita** |
| 1a | Frente de loja (pedido sem login até o fim, cotação, pagamento), cadastro do motorista, painel de operação | **feita** |
| 1b | Despacho: motorista online, oferta ao mais próximo com H3, aceite, coleta e entrega com código | próxima |
| 2 | Distância pela rua (OSRM), provedores reais de pagamento e SMS, preço dinâmico e mapa de calor | planejada |
| 3 | Observabilidade, testes de carga e ponta a ponta, agendamento, releases | planejada |

### Ambiente de dev e contas de exemplo

`LEVAI_AMBIENTE=dev` liga os simuladores de SMS e pagamento e uma barra **Dev** no canto do site: entrar com as contas de teste, preencher um cartão aprovado ou recusado, ver o código do SMS e pagar um Pix pendente na hora. Em `prod` (o padrão) nada disso existe.

Com `FLEET_DEMO_MODE=true` (que só sobe junto com `LEVAI_AMBIENTE=dev`), a API cria as contas abaixo, quatro motoristas aprovados (um por categoria de veículo) e um cadastro esperando análise. A senha é `levai-demo-2026` (ou o valor de `LEVAI_DEMO_PASSWORD`).

| Conta | Papel | Abre em |
|---|---|---|
| `cliente@demo.levai` | cliente (celular já confirmado) | `/cliente` |
| `motorista@demo.levai` | motorista (cadastro aprovado) | `/motorista` |
| `operacao@demo.levai` | operação | `/operacao` |

Cliente e motorista também podem criar a própria conta no site. A conta de operação nunca é criada pelo site: vem de `LEVAI_ADMIN_EMAIL` e `LEVAI_ADMIN_PASSWORD` ou da demo.

## Como rodar

Você só precisa do [Docker](https://docs.docker.com/get-docker/) com o Docker Compose.

```bash
git clone https://github.com/gabrielgomeslira/Fleet-Track.git
cd Fleet-Track
cp .env.example .env      # no Windows (PowerShell): Copy-Item .env.example .env
```

Abra o `.env` e **troque a senha do banco** (`POSTGRES_PASSWORD` e a mesma senha dentro de `CONNECTION_STRING`). O `.env.example` já vem com `LEVAI_AMBIENTE=dev` e `FLEET_DEMO_MODE=true`, para testar localmente. Depois:

```bash
docker compose up --build
```

Acesse **http://localhost:3000**. Na primeira subida, o banco é criado e, no modo demo, recebe as contas e os motoristas de exemplo.

Para parar, use `docker compose down`. Para apagar também os dados, use `docker compose down -v`.

### Variáveis de ambiente

| Variável | Para que serve | Exemplo |
|---|---|---|
| `POSTGRES_USER` | Usuário do banco | `admin` |
| `POSTGRES_PASSWORD` | Senha do banco. **Troque.** | — |
| `POSTGRES_DB` | Nome do banco | `fleetdb` |
| `POSTGRES_PORT` | Porta do banco no seu computador | `5432` |
| `BACKEND_PORT` | Porta da API no seu computador | `5000` |
| `FRONTEND_PORT` | Porta do site no seu computador | `3000` |
| `CONNECTION_STRING` | Conexão da API com o banco (usa as variáveis acima) | `Host=db;Port=5432;Database=fleetdb;Username=admin;Password=...` |
| `LEVAI_AMBIENTE` | `dev` = simuladores de SMS e pagamento e barra de dev; `prod` (padrão) = provedores reais | `dev` |
| `FLEET_DEMO_MODE` | `true` cria as contas e os motoristas de exemplo. Só com `LEVAI_AMBIENTE=dev` | `true` |
| `LEVAI_ADMIN_EMAIL`, `LEVAI_ADMIN_PASSWORD` | Criam na subida a conta de operação (senha com 12+ caracteres) | — |
| `LEVAI_DEMO_PASSWORD` | Senha das contas de exemplo. Vazia = `levai-demo-2026` | — |

#### Mapa

O fundo do mapa vem de um provedor externo (padrão: OpenFreeMap). **O navegador de quem usa o site** pede os tiles direto a ele, e o provedor vê o IP e a região visualizada. Para não enviar nada a terceiros, deixe `MAP_TILEJSON_URL` e `MAP_CSP_ORIGINS` vazias. Não recompila nada; basta reiniciar o container `frontend`.

| Variável | Padrão | Para que serve |
|---|---|---|
| `MAP_TILEJSON_URL` | `https://tiles.openfreemap.org/planet` | TileJSON no esquema OpenMapTiles. **Vazia, desliga o fundo.** |
| `MAP_GLYPHS_URL` | `https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf` | Glifos (precisa de `Noto Sans Regular` e `Noto Sans Bold`) |
| `MAP_STYLE_URL` | vazia | Estilo completo próprio; substitui as duas acima |
| `MAP_CSP_ORIGINS` | `https://tiles.openfreemap.org` | Origens em `connect-src`, separadas por espaço. Vazia se o fundo estiver desligado |
| `MAP_CREDIT` | `OpenFreeMap\|https://openfreemap.org;© OpenMapTiles\|https://www.openmaptiles.org/` | Crédito do provedor, em pares `texto\|link` |

O site lê esses valores de `/config/mapa.json`, gerado na subida do container. Só aceita URLs `https`; se o arquivo faltar ou for inválido, o fundo fica desligado.

Se a porta 5432 já estiver ocupada por outro PostgreSQL, mude `POSTGRES_PORT` (por exemplo, `55432`). A API continua falando com o banco pela rede interna do Compose.

## Como funciona

```mermaid
flowchart LR
    U[Navegador] -->|:3000| F[Frontend<br/>React + Nginx]
    F -->|/api| B[API<br/>ASP.NET Core]
    B --> D[(PostgreSQL)]
    B -.->|CEP e endereço| G[ViaCEP e Photon]
    F -.->|tiles vetoriais| M[OpenFreeMap]
```

- O **frontend** é um app React servido pelo Nginx, que também encaminha `/api` para o backend.
- O **backend** é uma API ASP.NET Core com Entity Framework Core e Identity (cookie HttpOnly). CEP e endereço passam pela API (ViaCEP e Photon), com cache.
- O **banco** é um PostgreSQL 16. A API cria e atualiza o esquema na subida, com as [migrações do EF Core](backend/Migrations). Para migrar sem subir a API, use `dotnet FleetApi.dll migrate`.
- O **mapa** usa MapLibre GL carregado sob demanda, com tiles vetoriais do OpenFreeMap em estilo próprio. Para desativar ou trocar o provedor, consulte a seção [Mapa de fundo e privacidade](#mapa-de-fundo-e-privacidade).

### Tecnologias

| Camada | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite, React Router, MapLibre GL, Lucide |
| Backend | .NET 10, ASP.NET Core, Identity, Entity Framework Core, Npgsql |
| Banco | PostgreSQL 16 |
| Infra | Docker Compose, Nginx |
| Qualidade | ESLint, Prettier, `tsc --noEmit`, Vitest, xUnit |

## API

Todas as rotas respondem JSON, em `/api/v1`. Escritas exigem o cabeçalho `X-Requested-With: levai`, e a sessão é um cookie HttpOnly.

| Método | Rota | Quem | O que faz |
|---|---|---|---|
| GET | `/config` | todos | Ambiente (`dev` ou `prod`) e, em dev, as contas de teste |
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | todos | Conta de `cliente` (pessoa ou loja) ou `motorista`; login bloqueia por 15 min após 5 erros |
| GET | `/auth/me` | com sessão | Quem está logado, os papéis e se o celular foi confirmado |
| POST | `/auth/phone/send`, `/auth/phone/verify` | com sessão | Código de 6 dígitos por SMS |
| POST | `/customer/profile`, `/driver/profile` | com sessão | Soma o perfil de cliente ou de motorista à mesma conta |
| GET | `/catalog` | todos | Categorias de veículo, itens e tarifas (dinheiro em centavos) |
| GET | `/geo/cep/{cep}`, `/geo/search?q=` | todos | Endereço pelo CEP e coordenada pelo endereço |
| POST | `/quotes` | todos | Cotação: veículo mínimo, ajudante e preço, válida por 10 min |
| POST | `/freights` | cliente | Pedido a partir da cotação, com cartão ou Pix (multipart, fotos do item "outro") |
| GET | `/freights`, `/freights/{id}` | cliente | Os fretes do cliente e a situação de cada um |
| POST | `/freights/{id}/cancel` | cliente | Cancela sem custo antes do aceite (desfaz a reserva ou devolve o Pix) |
| GET, PUT, POST | `/driver/onboarding/...` | motorista | Etapas do cadastro, fotos dos documentos e envio para análise |
| GET | `/operations/overview` | operação | Números do dia, fretes em aberto e cadastros em análise |
| GET | `/operations/freights`, `/operations/customers` | operação | Listas do painel |
| GET, POST | `/operations/drivers/...` | operação | Fila de cadastros, documentos e decisão (aprovar, pedir correção, recusar) |

As decisões estão em [`docs/adr`](docs/adr).

## Estrutura do repositório

```
backend/     API ASP.NET Core (controllers, modelos, regras do frete e migrações)
frontend/    Site, áreas de cliente e motorista e painel de operação (React + Vite, servido pelo Nginx)
docs/        Documentação, decisões de arquitetura (adr/) e imagens
tests/       Testes da API (xUnit, contra um PostgreSQL de teste)
.github/     Templates de issue e PR e CODEOWNERS
```

## Desenvolvimento

Frontend:

```bash
cd frontend
npm ci
npm run dev         # servidor de desenvolvimento
npm test            # Vitest
npm run lint        # ESLint
npm run typecheck   # checagem de tipos
npm run build       # build de produção
```

Backend:

```bash
dotnet restore --locked-mode
dotnet build
dotnet test         # precisa de um PostgreSQL de teste; veja tests/README.md
```

Commits seguem o [Conventional Commits](https://www.conventionalcommits.org/pt-br/) em português. O passo a passo para contribuir está no [CONTRIBUTING.md](CONTRIBUTING.md).

## Rumo à v1.0

- [x] Licença, guia de contribuição, código de conduta e política de segurança
- [x] Padrões de código (EditorConfig, ESLint, Prettier) e checagem de tipos
- [x] Decisões de arquitetura documentadas em `docs/adr`
- [ ] CI com build, testes e varredura de segredos
- [x] Autenticação de pessoas (Identity, cookie HttpOnly, papéis)
- [x] Ambiente de dev fiel a prod, com simuladores só em dev
- [ ] Provedores reais de pagamento e SMS
- [ ] API pública documentada com OpenAPI
- [ ] Imagens publicadas por release

## Contribuindo

Contribuições são bem-vindas. Leia o [CONTRIBUTING.md](CONTRIBUTING.md) e o [Código de Conduta](CODE_OF_CONDUCT.md) antes de abrir um PR.

Achou uma vulnerabilidade? Não abra issue pública: siga o [SECURITY.md](SECURITY.md).

## Licença

[MIT](LICENSE) © Gabriel Gomes

Créditos de fotos, ilustrações, ícones e mapas na página `/creditos` do site: fotos do Unsplash, ilustrações do [unDraw](https://undraw.co), ícones do [Lucide](https://lucide.dev) (ISC), fonte [Manrope](https://fonts.google.com/specimen/Manrope) (OFL-1.1) e mapas com dados do OpenStreetMap, servidos pelo OpenFreeMap (© OpenMapTiles).
