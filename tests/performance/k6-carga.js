/**
 * Pruebas de rendimiento con k6 — ACTIVATE Uniempresarial
 *
 * Escenarios:
 *   1. carga_lectura : rampa 0 → 25 → 50 usuarios virtuales consultando la API
 *                      autenticada (panel admin + portal).
 *   2. pico          : ráfaga corta de 100 usuarios virtuales (prueba de estrés).
 *   3. limite_login  : un solo cliente abusivo intenta 15 logins fallidos y se
 *                      comprueba que el rate limiting (10 / 15 min) responde 429.
 *
 * El backend confía en un proxy (TRUST_PROXY=1), así que cada iteración envía su
 * propia cabecera X-Forwarded-For para simular personas distintas; de lo
 * contrario el limitador global (200 peticiones / 15 min por IP) cortaría la
 * prueba a los pocos segundos, que es justo lo que debe pasar en producción.
 *
 * Ejecución (desde la raíz, con el stack de Docker Compose arriba):
 *   docker run --rm --network activateuniempresarial_default \
 *     -v "$PWD/tests/performance:/scripts" grafana/k6 run \
 *     -e BASE_URL=http://backend:3000 -e WEB_URL=http://frontend \
 *     -e ADMIN_EMAIL=... -e ADMIN_PASSWORD=... \
 *     --summary-export=/scripts/results/summary.json /scripts/k6-carga.js
 *
 * Ojo: --summary-export incluye `setup_data` (el JWT del administrador). Bórralo antes de
 * versionar el archivo, por ejemplo:
 *   node -e "const f='tests/performance/results/summary.json',j=require('./'+f);delete j.setup_data;require('fs').writeFileSync(f,JSON.stringify(j,null,2))"
 */
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const WEB_URL = __ENV.WEB_URL || 'http://localhost:8080';

const rateLimited = new Counter('login_429');
const loginRejected = new Counter('login_401');
const apiErrors = new Rate('api_errors');
const readLatency = new Trend('api_lectura_ms', true);

export const options = {
  scenarios: {
    carga_lectura: {
      executor: 'ramping-vus',
      exec: 'lectura',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 25 },
        { duration: '1m', target: 25 },
        { duration: '30s', target: 50 },
        { duration: '1m', target: 50 },
        { duration: '20s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
    pico: {
      executor: 'ramping-vus',
      exec: 'lectura',
      startTime: '3m40s',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 100 },
        { duration: '30s', target: 100 },
        { duration: '10s', target: 0 },
      ],
      tags: { escenario: 'pico' },
    },
    limite_login: {
      executor: 'per-vu-iterations',
      exec: 'abusoLogin',
      vus: 1,
      iterations: 1,
      startTime: '5s',
    },
  },
  thresholds: {
    'http_req_failed{scenario:carga_lectura}': ['rate<0.01'],
    'http_req_duration{scenario:carga_lectura}': ['p(95)<800', 'p(99)<1500'],
    'http_req_duration{scenario:pico}': ['p(95)<2000'],
    api_errors: ['rate<0.01'],
    login_429: ['count>=1'],
    checks: ['rate>0.99'],
  },
};

function fakeIp(prefix) {
  const n = (__VU * 100000 + __ITER) % 16777216;
  return `${prefix}.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
}

export function setup() {
  const res = http.post(
    `${BASE_URL}/api/login`,
    JSON.stringify({ email: __ENV.ADMIN_EMAIL, password: __ENV.ADMIN_PASSWORD }),
    { headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.250.0.1' } },
  );
  check(res, { 'setup: login admin 200': (r) => r.status === 200 });
  return { token: res.json('token') };
}

export function lectura(data) {
  const headers = {
    Authorization: `Bearer ${data.token}`,
    'X-Forwarded-For': fakeIp('10'),
  };
  const endpoints = [
    ['health', `${BASE_URL}/api/health`],
    ['me', `${BASE_URL}/api/me`],
    ['areas', `${BASE_URL}/api/areas`],
    ['routines', `${BASE_URL}/api/routines`],
    ['analytics_summary', `${BASE_URL}/api/analytics/summary`],
    ['schedules', `${BASE_URL}/api/schedules`],
  ];

  group('API autenticada', () => {
    const responses = http.batch(
      endpoints.map(([name, url]) => ({ method: 'GET', url, params: { headers, tags: { name } } })),
    );
    responses.forEach((r, i) => {
      const ok = check(r, { [`${endpoints[i][0]} 200`]: (x) => x.status === 200 });
      apiErrors.add(!ok);
      readLatency.add(r.timings.duration);
    });
  });

  group('Frontend estático (Nginx)', () => {
    const r = http.get(`${WEB_URL}/`, { tags: { name: 'web_index' } });
    check(r, { 'index.html 200': (x) => x.status === 200 });
  });

  sleep(1);
}

export function abusoLogin() {
  const params = { headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.251.0.99' } };
  for (let i = 0; i < 15; i++) {
    const r = http.post(
      `${BASE_URL}/api/login`,
      JSON.stringify({ email: 'atacante@uniempresarial.edu.co', password: 'incorrecta1' }),
      { ...params, tags: { name: 'login_abuso' }, responseCallback: http.expectedStatuses(401, 429) },
    );
    if (r.status === 429) rateLimited.add(1);
    if (r.status === 401) loginRejected.add(1);
  }
}
