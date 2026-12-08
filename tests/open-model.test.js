// Modelo ABERTO: a carga é definida por throughput (iterações iniciadas por segundo),
// independente de quanto tempo cada iteração leva. O k6 aloca VUs conforme necessário.
import { RATE } from '../config/env.js';
import { thresholds } from '../lib/thresholds.js';
import { setup as setupFn, shoppingJourney } from '../lib/flow.js';

export const options = {
  scenarios: {
    open_model: {
      executor: 'ramping-arrival-rate',
      startRate: 0,
      timeUnit: '1s',
      preAllocatedVUs: 10,
      maxVUs: 50,
      stages: [
        { duration: '30s', target: RATE }, // ramp-up do throughput
        { duration: '1m', target: RATE },  // throughput sustentado
        { duration: '20s', target: 0 },    // ramp-down
      ],
    },
  },
  thresholds,
};

export const setup = setupFn;

export default function (data) {
  shoppingJourney(data);
}
