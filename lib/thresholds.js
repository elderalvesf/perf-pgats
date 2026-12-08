// Critérios de aceite compartilhados pelos dois modelos de carga. Se algum falhar, o k6 sai com código != 0.
export const thresholds = {
  http_req_failed: ['rate<0.05'],
  http_req_duration: ['p(95)<1000', 'p(99)<2000'],
  'http_req_duration{name:GET /search/products}': ['p(95)<500'],
  checks: ['rate>0.95'],
  login_duration: ['p(95)<800'],
  checkout_duration: ['p(95)<1500'],
  // API devolve 503 em POST /orders quando passa de 10 req/s numa janela de 1s; picos curtos são esperados.
  order_success: ['rate>0.85'],
};
