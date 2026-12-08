import { sleep, check, fail } from 'k6';
import http from 'k6/http';
import { THINK_TIME, ADMIN_EMAIL, ADMIN_PASSWORD } from '../config/env.js';
import { url } from './api/client.js';
import { register, login } from './api/auth.js';
import { searchProducts, getProduct, createProduct } from './api/products.js';
import { addToCart } from './api/cart.js';
import { createOrder, getOrder } from './api/orders.js';
import { randomSearch, uniqueUser, uniqueProduct } from './data.js';
import { checkoutDuration } from './metrics.js';

// Think time: pausa aleatória entre 0.5x e 1.5x de THINK_TIME, simulando o usuário lendo a tela.
const think = () => sleep(THINK_TIME * (0.5 + Math.random()));

// Roda uma única vez antes da carga. O retorno é entregue a cada iteração (parâmetro "data").
export function setup() {
  const status = http.get(url('/status'));
  if (!check(status, { 'setup: API disponível': (r) => r.status === 200 })) fail(`API fora do ar em ${url('/status')}`);

  const adminToken = login(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!adminToken) fail('setup: login do admin falhou');
  return { adminToken };
}

// Jornada de compra completa de um cliente novo.
export function shoppingJourney(data) {
  // 1. Cadastro com dados únicos + login: o token gerado é reaproveitado nas próximas requests
  const user = uniqueUser();
  register(user);
  const token = login(user.email, user.password);
  if (!token) return;
  think();

  // 2. Busca data-driven (massa do SharedArray) e reaproveita um productId da resposta
  const products = searchProducts(randomSearch());
  if (!products.length) return;
  const product = products[Math.floor(Math.random() * products.length)];
  think();

  getProduct(product.id);
  think();

  // 3. Checkout: carrinho -> pedido -> consulta do pedido criado (id reaproveitado)
  const start = Date.now();
  addToCart(token, product.id, 1);
  const orderId = createOrder(token);
  if (orderId) getOrder(token, orderId);
  checkoutDuration.add(Date.now() - start);
  think();

  // 4. Backoffice: admin cadastra produto único usando o token gerado no setup()
  createProduct(data.adminToken, uniqueProduct(product.categoryId));
  think();
}
