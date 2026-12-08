import { BASE_URL } from '../../config/env.js';

export const url = (path) => `${BASE_URL}${path}`;

export function params(token, name) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return { headers, tags: { name } }; // tag "name" agrupa URLs dinâmicas (/orders/123) numa métrica só
}
