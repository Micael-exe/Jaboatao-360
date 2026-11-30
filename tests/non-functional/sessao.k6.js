import http from 'k6/http'
import { check } from 'k6'

export const options = {
  scenarios: { sessao: { executor: 'shared-iterations', vus: 4, iterations: 100, maxDuration: '60s' } },
  thresholds: { checks: ['rate==1'], http_req_failed: ['rate==0'], http_req_duration: ['p(95)<250'], iterations: ['count==100'] },
}

export default function () {
  const base = __ENV.BASE_URL
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base)) throw new Error('Use a API isolada em loopback.')
  const r = http.get(base + '/api/sessao')
  check(r, { 'sessão anônima retorna HTTP 200 com null': res => res.status === 200 && res.body === 'null' })
}
