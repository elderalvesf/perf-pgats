// Variáveis de ambiente (k6 run -e NOME=valor). Todas têm valor padrão para rodar local.
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
export const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@ecommerce.local';
export const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || '123456';
export const THINK_TIME = Number(__ENV.THINK_TIME || 1); // segundos

// Carga do modelo fechado (VUs)
export const VUS = Number(__ENV.VUS || 5);

// Carga do modelo aberto (iterações por segundo)
export const RATE = Number(__ENV.RATE || 1);

// Teste de stress do SLO (iterações por segundo; cada iteração faz 6 requests)
export const SLO_RATE = Number(__ENV.SLO_RATE || 20);
