# Bônus — Endpoints que violam o SLO

## SLO esperado (todos os endpoints)

| Indicador | Meta |
|---|---|
| Duração média das requests | ≤ 400 ms |
| Taxa de erros da aplicação | ≤ 1% |

## Resumo do que foi encontrado

Quatro endpoints violam o SLO quando a API recebe carga de ~90 requisições/s:

| Endpoint | Problema | Medido | SLO |
|---|---|---|---|
| `GET /search/products` | **Latência** | média **1,77 s** (p95 2,01 s) | ≤ 400 ms |
| `GET /products` | **Latência** | média **1,47 s** (p95 2,51 s) | ≤ 400 ms |
| `POST /orders` | **Erros** | **90,52%** de HTTP 503 (1452 de 1604) | ≤ 1% |
| `GET /orders` | **Erros** | **53,61%** de HTTP 503 (860 de 1604) | ≤ 1% |

Os demais endpoints exercitados no mesmo teste ficaram dentro do SLO e servem de grupo de controle:
`GET /products/:id` (média 0,68 ms, 0% de erro) e `POST /cart/items` (média 1,1 ms, 0% de erro).

## Como foi testado

- **Script:** [`tests/slo-stress.test.js`](../tests/slo-stress.test.js)
- **Comando:**

  ```bash
  K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=reports/slo-stress-dashboard.html \
    k6 run --summary-export reports/slo-stress-summary.json tests/slo-stress.test.js
  ```

  No PowerShell:

  ```powershell
  $env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_EXPORT="reports/slo-stress-dashboard.html"
  k6 run --summary-export reports/slo-stress-summary.json tests/slo-stress.test.js
  ```

- **Carga:** modelo aberto (`ramping-arrival-rate`), subindo até 20 iterações/s em 30s, mantendo 1min e
  descendo em 15s. Cada iteração faz 6 requests (uma para cada endpoint), totalizando **10.024 requests**
  a **89,7 req/s** em média, com até 110 VUs.
- **Massa:** o `setup()` cadastra 200 usuários únicos e faz login de cada um, para que cada VU tenha seu
  próprio carrinho e token. O cadastro fica fora da medição.

### Separando erro da aplicação de erro do teste

O SLO fala de erros **da aplicação**, não de requisições inválidas do teste. Por isso o script define:

```js
// Só 5xx conta como falha em http_req_failed: 4xx seria erro do teste, não da aplicação.
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 499 }));
```

Assim, `http_req_failed` só conta respostas 5xx. Todas as falhas registradas foram **HTTP 503
`Falha temporária ao processar a solicitação`**, que a API devolve por conta própria.

### Requests feitas para cada endpoint

Cada request recebe a tag `name`, que permite separar as métricas por endpoint
(`lib/api/client.js`):

```js
return { headers, tags: { name } }; // ex.: name = 'GET /search/products'
```

| Endpoint | Request | Código |
|---|---|---|
| `GET /products` | `GET /products?page=<1..50>&limit=10` | `listProducts()` em `lib/api/products.js` |
| `GET /search/products` | `GET /search/products?q=notebook&category=Electronics&minPrice=0&maxPrice=6000&limit=10` (valores sorteados de `data/searches.json`) | `searchProducts()` em `lib/api/products.js` |
| `POST /orders` | `POST /orders` com `Authorization: Bearer <token>`, após adicionar item ao carrinho | `createOrder()` em `lib/api/orders.js` |
| `GET /orders` | `GET /orders` com `Authorization: Bearer <token>` | `listOrders()` em `lib/api/orders.js` |

### Thresholds que transformam o SLO em critério automático

```js
for (const name of ENDPOINTS) {
  thresholds[`http_req_duration{name:${name}}`] = ['avg<=400'];
  thresholds[`http_req_failed{name:${name}}`] = ['rate<=0.01'];
}
```

O k6 terminou com **código de saída 99** (thresholds violados), indicando exatamente os 4 endpoints:

```
level=error msg="thresholds on metrics 'http_req_duration{name:GET /products},
http_req_duration{name:GET /search/products}, http_req_failed{name:GET /orders},
http_req_failed{name:POST /orders}' have been crossed"
```

## Evidências

### Arquivos da execução

- [`reports/slo-stress-dashboard.html`](../reports/slo-stress-dashboard.html) — web dashboard do k6 (abra no navegador)
- [`reports/slo-stress-output.txt`](../reports/slo-stress-output.txt) — saída completa do terminal
- [`reports/slo-stress-summary.json`](../reports/slo-stress-summary.json) — métricas em JSON

### Thresholds (saída do k6)

```
http_req_duration{name:GET /orders}
✓ 'avg<=400' avg=59.85ms
http_req_duration{name:GET /products}
✗ 'avg<=400' avg=1.47s
http_req_duration{name:GET /products/:id}
✓ 'avg<=400' avg=677.81µs
http_req_duration{name:GET /search/products}
✗ 'avg<=400' avg=1.77s
http_req_duration{name:POST /cart/items}
✓ 'avg<=400' avg=1.1ms
http_req_duration{name:POST /orders}
✓ 'avg<=400' avg=58ms
http_req_failed{name:GET /orders}
✗ 'rate<=0.01' rate=53.61%
http_req_failed{name:GET /products}
✓ 'rate<=0.01' rate=0.00%
http_req_failed{name:GET /products/:id}
✓ 'rate<=0.01' rate=0.00%
http_req_failed{name:GET /search/products}
✓ 'rate<=0.01' rate=0.00%
http_req_failed{name:POST /cart/items}
✓ 'rate<=0.01' rate=0.00%
http_req_failed{name:POST /orders}
✗ 'rate<=0.01' rate=90.52%
```

### Métricas por endpoint (saída do k6)

```
http_req_duration.................: avg=541.02ms min=0s      med=59.85ms  p(90)=2.01s   p(95)=2.5s    max=2.51s
  { name:GET /orders }............: avg=59.85ms  min=49.32ms med=61.34ms  p(90)=62.79ms p(95)=63.2ms  max=70.79ms
  { name:GET /products }..........: avg=1.47s    min=51.64ms med=811.09ms p(90)=2.5s    p(95)=2.51s   max=2.51s
  { name:GET /products/:id }......: avg=677.81µs min=0s      med=562.3µs  p(90)=1.41ms  p(95)=1.68ms  max=4.45ms
  { name:GET /search/products }...: avg=1.77s    min=49.92ms med=2s       p(90)=2.01s   p(95)=2.01s   max=2.01s
  { name:POST /cart/items }.......: avg=1.1ms    min=0s      med=828.6µs  p(90)=2.3ms   p(95)=2.59ms  max=8.56ms
  { name:POST /orders }...........: avg=58ms     min=49.27ms med=59.14ms  p(90)=61.83ms p(95)=62.6ms  max=68.52ms
http_req_failed...................: 23.06% 2312 out of 10024
  { name:GET /orders }............: 53.61% 860 out of 1604
  { name:GET /products }..........: 0.00%  0 out of 1604
  { name:GET /products/:id }......: 0.00%  0 out of 1604
  { name:GET /search/products }...: 0.00%  0 out of 1604
  { name:POST /cart/items }.......: 0.00%  0 out of 1604
  { name:POST /orders }...........: 90.52% 1452 out of 1604
http_reqs.........................: 10024  89.714212/s
iterations........................: 1604   14.355706/s
vus_max...........................: 110    min=50            max=110
```

## Análise de cada endpoint

**`GET /search/products` — degradação abrupta de latência.** A mediana é 2 s e o mínimo é ~50 ms: com
pouca carga (início do ramp-up) ele responde rápido, mas a partir de um certo volume **todas** as
requests passam a levar ~2 s, sem estágio intermediário. No gráfico de duração do dashboard isso aparece
como um degrau.

**`GET /products` — degradação gradual de latência.** Mínimo de ~50 ms, mediana de 811 ms e p95 de
2,5 s: a latência sobe em degraus conforme a vazão aumenta (50 ms → 200 ms → 800 ms → 2,5 s).

**`POST /orders` — erros a partir de carga baixa.** 90,52% de 503 neste teste. Esse endpoint já falha
**no teste de carga leve** (modelo fechado, só ~6 req/s): lá ele teve ~6–12% de falha,
também acima do SLO de 1% (veja o check `order: status 201` em `reports/closed-model-output.txt`).

**`GET /orders` — erros que crescem com a carga.** 53,61% de 503 neste teste, com latência normal
(~60 ms): a requisição não é lenta, ela falha.

### Causa raiz (confirmação no código da API)

O comportamento bate com o arquivo `src/utils/performance.js` da API, em que cada endpoint recebe um
"perfil" que reage às requisições por segundo recebidas:

| Endpoint | Perfil | Comportamento por req/s |
|---|---|---|
| `GET /products` | `gradual-latency` | ≤30: 50 ms · ≤60: 200 ms · ≤100: 800 ms · >100: 2500 ms |
| `GET /search/products` | `abrupt-latency` | ≤60: 50 ms · >60: 2000 ms |
| `GET /orders` | `gradual-errors` | ≤30: 0% · ≤60: 15% · ≤100: 30% · >100: 80% de 503 |
| `POST /orders` | `abrupt-errors` | ≤10: 0% · >10: 90% de 503 |

Os valores medidos (máximos de 2,5 s e 2,0 s, e 90% de erro em `POST /orders`) batem exatamente com esses
perfis, o que confirma que os problemas são da aplicação e não do teste.
