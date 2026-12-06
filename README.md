<div align="center">

<img src="docs/images/logo.svg" alt="Levaí" width="220">

**Frete sob demanda: o cliente pede, o motorista mais próximo com o veículo certo leva.**

</div>

## Telas

![Página inicial](docs/images/home.png)

| Pedido | Procurando motorista |
|---|---|
| ![Escolha do veículo e preço](docs/images/pedido.png) | ![Mapa da coleta com a área de busca](docs/images/espera.png) |

| Seja motorista | Painel de operação |
|---|---|
| ![Página para motoristas](docs/images/motoristas.png) | ![Visão geral da operação](docs/images/painel.png) |

| Fila de cadastros | No celular |
|---|---|
| ![Cadastro de motorista em análise](docs/images/painel-motoristas.png) | <img src="docs/images/espera-celular.png" alt="Procurando motorista no celular" width="260"> |

## Tecnologias

- **Frontend:** React 19, TypeScript, Vite, React Router, MapLibre GL
- **Backend:** .NET 10, ASP.NET Core, Identity, Entity Framework Core
- **Banco:** PostgreSQL 16
- **Infra:** Docker Compose, Nginx
- **Testes:** Vitest e xUnit

## Como subir

Precisa do [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/gabrielgomeslira/Fleet-Track.git
cd Fleet-Track
cp .env.example .env
docker compose up --build
```

Troque a senha do banco no `.env` antes de subir. O site fica em **http://localhost:3000**.

Para parar: `docker compose down` (com `-v` apaga os dados).

### Contas de teste

Com `LEVAI_AMBIENTE=dev` e `FLEET_DEMO_MODE=true` (já vêm assim no `.env.example`), a senha de todas é `levai-demo-2026`:

| Conta | Papel |
|---|---|
| `cliente@demo.levai` | cliente |
| `motorista@demo.levai` | motorista |
| `operacao@demo.levai` | operação (painel em `/operacao`) |

Em dev, SMS e pagamento são simulados:

- **Código do SMS:** sai no log da API (`docker compose logs backend`).
- **Cartão aprovado:** `4111 1111 1111 1111`. Um cartão terminado em `0002` é recusado.
- **Pix:** é confirmado sozinho em alguns segundos.

### Variáveis principais

| Variável | Para que serve |
|---|---|
| `POSTGRES_PASSWORD` | Senha do banco |
| `LEVAI_AMBIENTE` | `dev` usa os simuladores; `prod` (padrão) exige provedores reais |
| `FLEET_DEMO_MODE` | `true` cria as contas de teste (só em `dev`) |
| `LEVAI_ADMIN_EMAIL`, `LEVAI_ADMIN_PASSWORD` | Criam a conta de operação |
| `MAP_TILEJSON_URL` | Fundo do mapa. Vazia, desliga |

O resto está comentado no `.env.example`.

## Como testar

Frontend:

```bash
cd frontend
npm ci
npm test
npm run lint
npm run typecheck
```

Backend (precisa de um PostgreSQL com um banco terminado em `_test`; veja [tests/README.md](tests/README.md)):

```bash
dotnet test
```

## Capturas de tela

Com o sistema rodando localmente (modo demo), as imagens acima são geradas por:

```bash
cd frontend
npm run capturas
```

## Desenvolvimento

Com a API rodando no Docker (porta 5000), o site sobe com recarga automática em http://localhost:5173:

```bash
cd frontend
npm run dev
```
