import http from 'k6/http';
import { check } from 'k6';
import { url, params } from './client.js';
import { loginDuration } from '../metrics.js';

export function register(user) {
  const res = http.post(url('/auth/register'), JSON.stringify(user), params(null, 'POST /auth/register'));
  check(res, {
    'register: status 201': (r) => r.status === 201,
    'register: retorna e-mail cadastrado': (r) => r.json('user.email') === user.email.toLowerCase(),
  });
  return res;
}

// Retorna o token JWT, reaproveitado nas requests seguintes.
export function login(email, password) {
  const res = http.post(url('/auth/login'), JSON.stringify({ email, password }), params(null, 'POST /auth/login'));
  loginDuration.add(res.timings.duration);
  const ok = check(res, {
    'login: status 200': (r) => r.status === 200,
    'login: retorna token': (r) => !!r.json('token'),
  });
  return ok ? res.json('token') : null;
}
