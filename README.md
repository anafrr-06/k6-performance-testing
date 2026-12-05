# k6 Performance Testing

Performance test suite written with [k6](https://k6.io) against a small Express e-commerce API included in the repo. It covers load, stress, spike, soak and mixed-workload tests, with thresholds used as quality gates (SLOs) and a provisioned Grafana dashboard fed by k6's InfluxDB output.

![Grafana dashboard fed by a k6 run](docs/img/grafana-dashboard.png)

*Screenshot of the provisioned dashboard after a short local baseline run (ramp to 24 VUs, about 45 s, then stopped). It is a smoke test of the monitoring stack, not a benchmark.*

## What is in the repo

| Area | Implementation |
|------|----------------|
| Load tests | `baseline.js`, `purchase-flow.js`, `api-crud.js`, `auth-stress.js` |
| Stress / spike / soak | `breaking-point.js`, `sudden-traffic.js`, `endurance.js` |
| Mixed traffic | `mixed-workload.js`: three user types in parallel k6 scenarios |
| Quality gates | Thresholds shared in `tests/config.js`, mapped to SLOs in [docs/SLO.md](docs/SLO.md) |
| Custom metrics | Business metrics such as `purchase_success`, `checkout_duration`, `crud_success_rate` |
| Observability | InfluxDB 1.8 + Grafana with a provisioned datasource and dashboard |
| Reporting | JSON summary per script and an HTML report generator |
| CI | Example GitHub Actions workflow (`.github/workflows/performance.yml`) |

## Project structure

```
k6-performance-testing/
├── api/                          # System under test: Express API with simulated latency
│   └── src/server.js
├── tests/
│   ├── config.js                 # BASE_URL, shared thresholds (quality gates), headers
│   ├── helpers.js                # Request helpers; tags requests by type (auth/read/write/search)
│   ├── load/
│   │   ├── baseline.js           # Normal traffic
│   │   ├── purchase-flow.js      # Login -> browse -> cart -> checkout
│   │   ├── api-crud.js           # Create / read / update / delete timings per operation
│   │   └── auth-stress.js        # Normal logins, login bursts, token validation (3 scenarios)
│   ├── scenarios/
│   │   └── mixed-workload.js     # Browsers, shoppers and buyers at the same time
│   ├── stress/
│   │   └── breaking-point.js     # Ramp to 300 VUs
│   ├── spike/
│   │   └── sudden-traffic.js     # 10 -> 200 VUs in 10 s, twice
│   └── soak/
│       └── endurance.js          # Constant load to detect degradation over time
├── grafana/
│   ├── provisioning/             # Datasource (InfluxDB) and dashboard provider
│   └── dashboards/k6-load-test.json
├── scripts/
│   ├── run-quick.sh              # 30 s smoke test, exits non-zero if a gate fails
│   ├── run-all.sh                # Baseline, purchase flow, spike and stress in sequence
│   └── generate-report.js        # HTML report from a JSON summary
├── docs/SLO.md                   # SLIs, SLO targets and how thresholds map to them
├── reports/                      # Run output (git-ignored)
└── docker-compose.yml
```

## Quick start

Prerequisites: Node.js 20+, [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/), Docker (optional).

```bash
# 1. Start the API (http://localhost:3000)
cd api && npm install && npm start

# 2. In another terminal, from the repo root: 30 s smoke test
./scripts/run-quick.sh
```

### Running each script

```bash
k6 run tests/load/baseline.js            # 5 min, up to 10 VUs
k6 run tests/load/purchase-flow.js       # 9.5 min, up to 50 VUs
k6 run tests/load/api-crud.js            # 4 min, up to 25 VUs
k6 run tests/load/auth-stress.js         # 2 min 40 s, 3 overlapping scenarios
k6 run tests/scenarios/mixed-workload.js # 5 min, up to 50 VUs across 3 scenarios
k6 run tests/stress/breaking-point.js    # 15 min, up to 300 VUs
k6 run tests/spike/sudden-traffic.js     # about 4 min, spikes to 200 and 150 VUs
k6 run tests/soak/endurance.js           # 14 min at 30 VUs (raise the soak stage for a real soak)

./scripts/run-all.sh                     # baseline, purchase flow, spike, stress

# Target another environment
k6 run -e BASE_URL=https://staging.example.com tests/load/baseline.js
```

Every script writes `reports/<name>-summary.json` and prints the standard k6 summary. To turn a summary into HTML:

```bash
node scripts/generate-report.js reports/baseline-summary.json   # -> reports/baseline-summary.html
```

### Sample output

Real output of `./scripts/run-quick.sh` on a laptop (5 VUs, 30 s, API running locally; ASCII logo and progress lines removed):

```
     execution: local
        script: tests/load/baseline.js
        output: -
     scenarios: (100.00%) 1 scenario, 5 max VUs, 1m0s max duration (incl. graceful stop):
              * default: 5 looping VUs for 30s (gracefulStop: 30s)
     ✓ products fetched
     ✓ has data
     ✓ search successful
     ✓ product fetched
     █ setup
       ✓ login successful
       ✓ token received
   ✓ checks.........................: 100.00% ✓ 117      ✗ 0
     data_received..................: 195 kB  5.9 kB/s
     data_sent......................: 12 kB   365 B/s
   ✓ http_req_duration..............: avg=17.8ms  med=14.35ms p(95)=34.73ms  p(99)=35.42ms  max=36.75ms
       { expected_response:true }...: avg=17.8ms  med=14.35ms p(95)=34.73ms  p(99)=35.42ms  max=36.75ms
     ✓ { type:auth }................: avg=25.11ms med=25.11ms p(95)=25.11ms  p(99)=25.11ms  max=25.11ms
     ✓ { type:read }................: avg=13.47ms med=13.34ms p(95)=15.66ms  p(99)=15.86ms  max=16.13ms
     ✓ { type:search }..............: avg=33.84ms med=33.89ms p(95)=35.45ms  p(99)=36.49ms  max=36.75ms
     ✓ { type:write }...............: avg=0s      med=0s      p(95)=0s       p(99)=0s       max=0s
   ✓ http_req_failed................: 0.00%   ✓ 0        ✗ 78
     http_reqs......................: 78      2.340428/s
     iteration_duration.............: avg=2.87s   med=3.01s   p(95)=4.38s    p(99)=5.03s    max=5.03s
     iterations.....................: 54      1.620296/s
     vus............................: 1       min=1      max=5
     vus_max........................: 5       min=5      max=5
Smoke test passed: all thresholds met.
```

The baseline script sends no write requests, so the `{ type:write }` row is empty.

## Docker and Grafana

```bash
# API + baseline test
docker compose up --build

# Any other script
docker compose run --rm k6 run /tests/stress/breaking-point.js

# Monitoring stack: API + InfluxDB 1.8 + Grafana (http://localhost:3001)
docker compose --profile monitoring up -d --build api influxdb grafana
docker compose --profile monitoring run --rm k6 run \
  -o influxdb=http://influxdb:8086/k6 /tests/load/baseline.js

docker compose --profile monitoring down -v
```

Grafana starts with the `k6-influxdb` datasource and the **k6 Load Test** dashboard already provisioned (anonymous read-only access, local use only). Panels: requests, requests per second, virtual users, p95/p99/median latency, p95 by endpoint type, error rate and check pass rate. The latency, error-rate and checks panels draw the SLO limits as dashed lines. A `Test type` variable filters by the `testType` tag each script sets.

To send a locally run k6 test to the same InfluxDB: `k6 run -o influxdb=http://localhost:8086/k6 tests/load/baseline.js`.

## Thresholds as quality gates

Thresholds are the pass/fail criteria for a run. If one fails, k6 exits with code 99, so a script or CI job stops there. Shared gates (`tests/config.js`):

```javascript
http_req_duration: ['p(95)<500', 'p(99)<1000'],                  // SLO-1 latency
http_req_failed: [
  'rate<0.01',                                                    // SLO-2 availability
  { threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '30s' },
],
checks: ['rate>0.99'],                                            // SLO-3 correctness
'http_req_duration{type:auth}': ['p(95)<300'],                    // SLO-4 per endpoint type
'http_req_duration{type:read}': ['p(95)<200'],
'http_req_duration{type:write}': ['p(95)<500'],
'http_req_duration{type:search}': ['p(95)<400'],
```

Stress and spike tests use wider, explicitly documented limits. See [docs/SLO.md](docs/SLO.md) for the SLIs, the targets and the reasoning.

## API under test

| Endpoint | Description |
|----------|-------------|
| `GET /health` | Health check |
| `GET /metrics` | Request and error counters, current RPS |
| `POST /api/auth/login` / `POST /api/auth/register` | Authentication (JWT) |
| `GET /api/products`, `GET /api/products/:id` | Catalogue (paginated) |
| `GET /api/search?q=` | Product search |
| `GET /api/cart`, `POST /api/cart/items`, `DELETE /api/cart/items/:productId` | Cart |
| `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id` | Orders |
| `GET /api/reports/sales` | Slow reporting endpoint |

The API simulates database latency (`DB_LATENCY_MS`, default 10 ms), slows down as requests per second rise past `DEGRADATION_THRESHOLD`, and rate-limits each IP to `RATE_LIMIT` requests per minute (default 1000). Test users are `user1@test.com` ... with password `password123`.

## CI

`.github/workflows/performance.yml` is an example pipeline: it starts the API, installs k6, runs the baseline test (or the type chosen in a manual `workflow_dispatch`) and uploads `reports/` as an artifact. Because thresholds set the exit code, a broken SLO fails the job.

## Author

**Ana Flavia Roca Rojas** — SDET · AI & Data Quality
[github.com/anafrr-06](https://github.com/anafrr-06)

## License

[MIT](LICENSE)
