// Modelo FECHADO: a carga é definida pela quantidade de usuários virtuais (VUs).
// Um VU só começa a próxima iteração quando termina a anterior.
import { VUS } from '../config/env.js';
import { thresholds } from '../lib/thresholds.js';
import { setup as setupFn, shoppingJourney } from '../lib/flow.js';

export const options = {
  scenarios: {
    closed_model: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: VUS }, // ramp-up
        { duration: '1m', target: VUS },  // carga sustentada
        { duration: '20s', target: 0 },   // ramp-down
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds,
};

export const setup = setupFn;

export default function (data) {
  shoppingJourney(data);
}
