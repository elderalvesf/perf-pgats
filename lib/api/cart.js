import http from 'k6/http';
import { check } from 'k6';
import { url, params } from './client.js';

export function addToCart(token, productId, quantity = 1) {
  const res = http.post(url('/cart/items'), JSON.stringify({ productId, quantity }), params(token, 'POST /cart/items'));
  check(res, {
    'cart: status 201': (r) => r.status === 201,
    'cart: contém o produto': (r) => (r.json('items') || []).some((i) => i.productId === productId),
  });
  return res;
}
