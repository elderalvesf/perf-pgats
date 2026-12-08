import { SharedArray } from 'k6/data';

// Massa de dados lida uma única vez e compartilhada (somente leitura) entre todos os VUs.
// Caminho relativo a este arquivo.
export const searches = new SharedArray('searches', () => JSON.parse(open('../data/searches.json')));

export function randomSearch() {
  return searches[Math.floor(Math.random() * searches.length)];
}

// Contador por VU (cada VU tem sua cópia do módulo). Funciona também no setup(), onde __ITER não existe.
let seq = 0;

// Dados únicos: VU + contador + timestamp + sufixo aleatório nunca se repetem.
const uniqueId = () => `${__VU}-${seq++}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function uniqueUser() {
  const id = uniqueId();
  return { name: `Cliente K6 ${id}`, email: `k6-${id}@perf.test`, password: 'k6pass123' };
}

export function uniqueProduct(categoryId) {
  const id = uniqueId();
  return {
    name: `Produto K6 ${id}`,
    description: 'Criado pelo teste de performance',
    categoryId,
    price: Number((Math.random() * 1000 + 10).toFixed(2)),
    stock: 100,
  };
}
