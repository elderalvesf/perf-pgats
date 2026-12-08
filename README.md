# Testes de Performance com K6 — API de eCommerce

Projeto de testes de performance com [k6](https://k6.io) sobre a
[E-commerce Performance Lab API](https://github.com/tiagotaq/ecommerce_performance_lab_api).

A jornada testada simula um cliente novo comprando na loja e um administrador cadastrando produtos:

1. **Cadastro** de um usuário com dados únicos (`POST /auth/register`)
2. **Login** desse usuário, gerando um JWT (`POST /auth/login`)
3. **Busca** de produtos com filtros vindos de arquivo externo (`GET /search/products`)
4. **Detalhe** de um produto retornado na busca (`GET /products/:id`)
5. **Carrinho**: adiciona o produto (`POST /cart/items`)
6. **Pedido**: fecha o pedido (`POST /orders`) e consulta o pedido criado (`GET /orders/:id`)
7. **Backoffice**: o admin cadastra um produto único (`POST /products`) com o token gerado no `setup()`

A mesma jornada é executada em dois modelos de carga: **fechado** (por VUs) e **aberto** (por throughput).

## Estrutura

```
k6-ecommerce-performance/
├── config/
│   └── env.js                  # variáveis de ambiente com valores padrão
├── data/
│   └── searches.json           # massa de dados para a busca (Data Driven)
├── lib/
│   ├── api/
│   │   ├── client.js           # BASE_URL, headers e tag "name"
│   │   ├── auth.js             # register / login
│   │   ├── products.js         # busca, listagem, detalhe, cadastro
│   │   ├── cart.js             # carrinho
│   │   └── orders.js           # pedidos
│   ├── data.js                 # SharedArray + geradores de dados únicos
│   ├── metrics.js              # métricas customizadas
│   ├── thresholds.js           # critérios de aceite
│   └── flow.js                 # setup() e jornada de compra (com think time)
├── tests/
│   ├── closed-model.test.js    # modelo fechado: ramping-vus
│   ├── open-model.test.js      # modelo aberto: ramping-arrival-rate
│   └── slo-stress.test.js      # bônus: stress com SLO por endpoint
├── reports/                    # web dashboards (HTML) e saídas das execuções
└── docs/
    └── bonus-slo.md            # bônus: evidências dos endpoints fora do SLO
```

## Entregáveis

- **Web dashboard (HTML):** [`reports/closed-model-dashboard.html`](reports/closed-model-dashboard.html)
  (teste de carga, modelo fechado) e [`reports/slo-stress-dashboard.html`](reports/slo-stress-dashboard.html)
  (teste de stress do bônus). Baixe e abra no navegador.
- **Bônus:** [`docs/bonus-slo.md`](docs/bonus-slo.md) — 4 endpoints fora do SLO (`GET /search/products` e
  `GET /products` por latência; `POST /orders` e `GET /orders` por erros).

## Como executar

Pré-requisitos: [k6 instalado](https://grafana.com/docs/k6/latest/set-up/install-k6/) e Node.js 18+.

1. Subir a API (em outro terminal):

   ```bash
   git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
   cd ecommerce_performance_lab_api
   npm install
   npm start
   ```

2. Rodar os testes (a partir da pasta deste projeto):

   ```bash
   # Modelo fechado (5 VUs por padrão)
   k6 run tests/closed-model.test.js

   # Modelo aberto (1 iteração/s por padrão)
   k6 run tests/open-model.test.js

   # Sobrescrevendo variáveis de ambiente
   k6 run -e BASE_URL=http://localhost:3000 -e VUS=8 -e THINK_TIME=2 tests/closed-model.test.js
   k6 run -e RATE=2 tests/open-model.test.js

   # Bônus: stress com SLO por endpoint (termina com código 99 de propósito: thresholds violados)
   k6 run tests/slo-stress.test.js
   ```

3. Gerar o web dashboard em HTML ao fim da execução:

   ```bash
   # Linux/macOS/Git Bash
   K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=reports/closed-model-dashboard.html k6 run tests/closed-model.test.js
   ```

   ```powershell
   # PowerShell
   $env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_EXPORT="reports/closed-model-dashboard.html"
   k6 run tests/closed-model.test.js
   ```

   Durante a execução, o dashboard também fica disponível ao vivo em http://localhost:5665.

### Variáveis de ambiente

| Variável         | Padrão                  | Uso                                         |
|------------------|-------------------------|---------------------------------------------|
| `BASE_URL`       | `http://localhost:3000` | Endereço da API                             |
| `ADMIN_EMAIL`    | `admin@ecommerce.local` | Usuário admin usado no `setup()`            |
| `ADMIN_PASSWORD` | `123456`                | Senha do admin                              |
| `THINK_TIME`     | `1`                     | Pausa base (segundos) entre ações           |
| `VUS`            | `5`                     | Pico de VUs no modelo fechado               |
| `RATE`           | `1`                     | Iterações por segundo no modelo aberto      |
| `SLO_RATE`       | `20`                    | Iterações por segundo no teste de stress (6 requests cada) |

> **Atenção à carga:** a API foi feita para degradar de propósito. `POST /orders` passa a falhar
> (503 em 90% das chamadas) quando a API recebe mais de **10 requisições/s**, e `GET /orders`,
> `/products` e `/search/products` ficam lentos acima de 30–60 req/s. Os valores padrão ficam abaixo
> desses limites para que os thresholds passem; aumente `VUS`/`RATE` para ver os thresholds falharem.

---

## Onde cada conceito foi aplicado

### 1. Ramp-up e Ramp-down (stages)

- **`tests/closed-model.test.js`** — `options.scenarios.closed_model.stages`: sobe de 0 a `VUS` em 30s
  (ramp-up), mantém por 1min e desce a 0 em 20s (ramp-down). `gracefulRampDown` dá 10s para os VUs
  terminarem a iteração em andamento.
- **`tests/open-model.test.js`** — `options.scenarios.open_model.stages`: mesma ideia, mas o que sobe e desce
  é a **taxa de chegada** (iterações/s), de 0 a `RATE` e de volta a 0.

### 2. Think Time (sleep)

- **`lib/flow.js`** — função `think()`: chama `sleep()` com tempo aleatório entre 0,5× e 1,5× de `THINK_TIME`,
  simulando o tempo que um usuário real leva lendo a tela. É chamada após cada etapa da jornada em
  `shoppingJourney()` (após login, busca, detalhe, checkout e cadastro de produto).

### 3. Checks

- Cada módulo em **`lib/api/`** valida as respostas com `check()`, por exemplo:
  - `auth.js`: `register: status 201`, `login: status 200`, `login: retorna token`
  - `products.js`: `search: status 200`, `search: retorna lista`, `create product: nome confere`
  - `cart.js`: `cart: contém o produto`
  - `orders.js`: `order: status PENDING`, `get order: id confere`
- **`lib/flow.js`** — `setup()` usa `check` para validar `GET /status` antes da carga.
- O resultado dos checks alimenta o threshold `checks: rate>0.95`.

### 4. Thresholds

- **`lib/thresholds.js`** — objeto `thresholds`, importado em `options.thresholds` dos dois testes:
  - `http_req_failed: rate<0.05` — menos de 5% de requisições com erro
  - `http_req_duration: p(95)<1000, p(99)<2000` — latência geral
  - `http_req_duration{name:GET /search/products}: p(95)<500` — threshold de um endpoint específico,
    usando a tag `name` definida em `lib/api/client.js`
  - `checks: rate>0.95` — 95% dos checks devem passar
  - `login_duration`, `checkout_duration`, `order_success` — thresholds sobre as **métricas customizadas**.
    `order_success` exige > 85% (e não 100%) porque a API, de propósito, devolve 503 em `POST /orders`
    quando recebe mais de 10 req/s numa janela de 1s, o que acontece em picos curtos mesmo com carga baixa.

### 5. Geração dinâmica de dados únicos

- **`lib/data.js`**:
  - `uniqueUser()` — gera nome, e-mail e senha com `uniqueId()`, que combina `__VU` (id do VU), um contador
    local que cresce a cada chamada (cada VU tem sua cópia), `Date.now()` e um sufixo aleatório. O e-mail nunca se repete, então `POST /auth/register` não recebe
    `409 E-mail já cadastrado`.
  - `uniqueProduct(categoryId)` — gera um produto com nome único e preço aleatório.
- Uso: `shoppingJourney()` em **`lib/flow.js`** (etapas 1 e 4).

### 6. Reaproveitamento de dados de outra request

Em **`lib/flow.js`** → `shoppingJourney()`:

- O **token JWT** retornado por `login()` (`lib/api/auth.js`, `res.json('token')`) é passado para
  `addToCart()`, `createOrder()` e `getOrder()` no header `Authorization: Bearer`.
- O **`product.id`** é extraído da resposta da busca e reutilizado em `getProduct()` e `addToCart()`;
  o `product.categoryId` é reutilizado no cadastro do novo produto.
- O **`id` do pedido** retornado por `createOrder()` é usado em `getOrder()`.
- O **token do admin** gerado no `setup()` é reaproveitado em todas as iterações via `data.adminToken`.

### 7. Variáveis de ambiente

- **`config/env.js`** — lê `__ENV.BASE_URL`, `__ENV.ADMIN_EMAIL`, `__ENV.ADMIN_PASSWORD`, `__ENV.THINK_TIME`,
  `__ENV.VUS` e `__ENV.RATE`, cada uma com valor padrão. Passadas com `k6 run -e NOME=valor`
  (veja a tabela em [Variáveis de ambiente](#variáveis-de-ambiente)).
- Usadas em `lib/api/client.js` (`BASE_URL`), `lib/flow.js` (credenciais e think time) e nos testes (`VUS`, `RATE`).

### 8. Leitura de massa de dados de arquivo externo com SharedArray (Data Driven Test)

- **`data/searches.json`** — 10 combinações de termo de busca, categoria e faixa de preço.
- **`lib/data.js`** — `new SharedArray('searches', () => JSON.parse(open('../data/searches.json')))`.
  O arquivo é lido **uma vez** e compartilhado em memória por todos os VUs (sem uma cópia por VU).
  `randomSearch()` sorteia uma linha a cada iteração.
- Uso: `searchProducts(randomSearch())` em `lib/flow.js`; os campos viram query string em `lib/api/products.js`.

### 9. Uso da função setup

- **`lib/flow.js`** — `export function setup()`: executa **uma única vez** antes da carga. Verifica se a API
  está no ar (`GET /status`, aborta com `fail()` se não estiver) e faz login do admin. Retorna
  `{ adminToken }`, que o k6 entrega como parâmetro `data` para cada iteração.
- Os testes reexportam essa função: `export const setup = setupFn;` em `tests/closed-model.test.js` e
  `tests/open-model.test.js`.

### 10. Métricas customizadas

- **`lib/metrics.js`**:
  - `login_duration` (**Trend**) — tempo do login; alimentado em `login()` (`lib/api/auth.js`).
  - `checkout_duration` (**Trend**) — tempo total carrinho + pedido + consulta; medido em `shoppingJourney()`
    (`lib/flow.js`).
  - `orders_created` (**Counter**) — total de pedidos criados com sucesso; em `createOrder()` (`lib/api/orders.js`).
  - `order_success` (**Rate**) — % de pedidos criados com sucesso; em `createOrder()`.
- Todas aparecem no resumo do `k6 run` e três delas têm thresholds em `lib/thresholds.js`.

### 11. Carga com modelo fechado (quantidade de VUs)

- **`tests/closed-model.test.js`** — executor **`ramping-vus`**. A carga é controlada pelo número de usuários
  virtuais simultâneos (`VUS`). Cada VU só inicia uma nova iteração quando a anterior termina, então se a API
  ficar lenta o throughput cai junto (o sistema "segura" a chegada de novos usuários).

### 12. Carga com modelo aberto (throughput)

- **`tests/open-model.test.js`** — executor **`ramping-arrival-rate`** com `timeUnit: '1s'`. A carga é controlada
  pela **taxa de iterações iniciadas por segundo** (`RATE`), independente do tempo de resposta. Se a API ficar
  lenta, o k6 aloca mais VUs (de `preAllocatedVUs: 10` até `maxVUs: 50`) para manter a taxa — como clientes
  reais que continuam chegando.

### 13. Modularização

- **`config/`** — configuração/variáveis de ambiente isoladas.
- **`lib/api/`** — um módulo por recurso da API (`auth`, `products`, `cart`, `orders`), cada um com suas
  requests e checks; `client.js` centraliza URL base e headers.
- **`lib/data.js`**, **`lib/metrics.js`**, **`lib/thresholds.js`** — dados, métricas e critérios reutilizáveis.
- **`lib/flow.js`** — `setup()` e a jornada, compartilhados pelos dois testes.
- **`tests/`** — cada arquivo só define o modelo de carga (`options`) e chama a jornada; nenhuma lógica de
  request duplicada.
