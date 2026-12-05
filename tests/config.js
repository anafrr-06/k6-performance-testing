export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Quality gates. Each threshold maps to an SLO in docs/SLO.md.
// If any threshold fails, k6 exits with code 99 and the run (or CI job) fails.
export const THRESHOLDS = {
  // SLO-1 latency: p95 < 500 ms, p99 < 1 s across all requests
  http_req_duration: ['p(95)<500', 'p(99)<1000'],
  // SLO-2 availability: < 1% failed requests. Abort early if the error rate
  // passes 5% after a 30 s warm-up: no point finishing a run that is already lost.
  http_req_failed: [
    'rate<0.01',
    { threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '30s' },
  ],
  // SLO-3 correctness: > 99% of functional checks pass
  checks: ['rate>0.99'],
  // Per endpoint type (requests are tagged in helpers.js)
  'http_req_duration{type:auth}': ['p(95)<300'],
  'http_req_duration{type:read}': ['p(95)<200'],
  'http_req_duration{type:write}': ['p(95)<500'],
  'http_req_duration{type:search}': ['p(95)<400'],
};

export const HEADERS = {
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

export function getAuthHeaders(token) {
  return {
    ...HEADERS,
    Authorization: `Bearer ${token}`,
  };
}
