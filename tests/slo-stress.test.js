// Teste de stress para validar o SLO de CADA endpoint (bônus):
//   - duração média das requests <= 400ms
//   - taxa de erros da aplicação (5xx) <= 1%
// Modelo aberto com throughput crescente. Os thresholds por endpoint (tag "name") apontam quem viola o SLO.
import http from 'k6/http';
import { sleep } from 'k6';
import { SLO_RATE } from '../config/env.js';
import { register, login } from '../lib/api/auth.js';
import { listProducts, searchProducts, getProduct } from '../lib/api/products.js';
import { addToCart } from '../lib/api/cart.js';
import { createOrder, listOrders } from '../lib/api/orders.js';
import { randomSearch, uniqueUser } from '../lib/data.js';

// Só 5xx conta como falha em http_req_failed: 4xx seria erro do teste, não da aplicação.
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 499 }));

const ENDPOINTS = ['GET /products', 'GET /search/products', 'GET /products/:id', 'POST /cart/items', 'POST /orders', 'GET /orders'];
const MAX_VUS = 200;

const thresholds = {};
for (const name of ENDPOINTS) {
  thresholds[`http_req_duration{name:${name}}`] = ['avg<=400'];
  thresholds[`http_req_failed{name:${name}}`] = ['rate<=0.01'];
}

export const options = {
  scenarios: {
    slo_stress: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: MAX_VUS,
      stages: [
        { duration: '30s', target: SLO_RATE }, // ramp-up até ~6 req por iteração x SLO_RATE
        { duration: '1m', target: SLO_RATE },
        { duration: '15s', target: 0 },        // ramp-down
      ],
    },
  },
  thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'max'],
};

// Um usuário por VU, criado antes da carga: cada VU tem carrinho próprio e o cadastro não entra na medição.
export function setup() {
  const tokens = [];
  for (let i = 0; i < MAX_VUS; i++) {
    const user = uniqueUser();
    register(user);
    tokens.push(login(user.email, user.password));
  }
  return { tokens };
}

export default function (data) {
  const token = data.tokens[(__VU - 1) % data.tokens.length];

  listProducts(1 + Math.floor(Math.random() * 50));
  const products = searchProducts(randomSearch());
  const productId = products.length ? products[Math.floor(Math.random() * products.length)].id : 1 + Math.floor(Math.random() * 5000);
  getProduct(productId);
  addToCart(token, productId, 1);
  createOrder(token);
  listOrders(token);
  sleep(1);
}
