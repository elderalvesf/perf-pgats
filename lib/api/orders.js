import http from 'k6/http';
import { check } from 'k6';
import { url, params } from './client.js';
import { ordersCreated, orderSuccess } from '../metrics.js';

export function createOrder(token) {
  const res = http.post(url('/orders'), null, params(token, 'POST /orders'));
  const ok = check(res, {
    'order: status 201': (r) => r.status === 201,
    'order: status PENDING': (r) => r.json('status') === 'PENDING',
  });
  orderSuccess.add(ok);
  if (ok) ordersCreated.add(1);
  return ok ? res.json('id') : null;
}

export function listOrders(token) {
  const res = http.get(url('/orders'), params(token, 'GET /orders'));
  check(res, { 'list orders: status 200': (r) => r.status === 200 });
  return res;
}

export function getOrder(token, id) {
  const res = http.get(url(`/orders/${id}`), params(token, 'GET /orders/:id'));
  check(res, {
    'get order: status 200': (r) => r.status === 200,
    'get order: id confere': (r) => r.json('id') === id,
  });
  return res;
}
