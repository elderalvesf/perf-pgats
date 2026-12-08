import http from 'k6/http';
import { check } from 'k6';
import { url, params } from './client.js';

export function searchProducts({ q, category, minPrice, maxPrice }) {
  const qs = `q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}&minPrice=${minPrice}&maxPrice=${maxPrice}&limit=10`;
  const res = http.get(url(`/search/products?${qs}`), params(null, 'GET /search/products'));
  check(res, {
    'search: status 200': (r) => r.status === 200,
    'search: retorna lista': (r) => Array.isArray(r.json('items')),
  });
  return res.status === 200 ? res.json('items') : [];
}

export function listProducts(page = 1) {
  const res = http.get(url(`/products?page=${page}&limit=10`), params(null, 'GET /products'));
  check(res, {
    'products: status 200': (r) => r.status === 200,
    'products: tem itens': (r) => (r.json('items') || []).length > 0,
  });
  return res.status === 200 ? res.json('items') : [];
}

export function getProduct(id) {
  const res = http.get(url(`/products/${id}`), params(null, 'GET /products/:id'));
  check(res, { 'product: status 200': (r) => r.status === 200 });
  return res;
}

export function createProduct(token, product) {
  const res = http.post(url('/products'), JSON.stringify(product), params(token, 'POST /products'));
  check(res, {
    'create product: status 201': (r) => r.status === 201,
    'create product: nome confere': (r) => r.json('name') === product.name,
  });
  return res;
}
