# SLIs, SLOs and quality gates

The mock API in `api/` is the system under test. The targets below are the
service level objectives a run has to meet. Each one is written as a k6
threshold, so a run that breaks an SLO exits with code 99 and fails the job
that started it (local script or CI). No one has to read a report to see that
the gate failed.

## SLIs (what is measured)

| SLI | k6 metric | Definition |
|-----|-----------|------------|
| Latency | `http_req_duration` | Time from sending the request to receiving the last byte of the response |
| Latency per endpoint type | `http_req_duration{type:auth\|read\|write\|search}` | Same, filtered by the `type` tag set in `tests/helpers.js` |
| Availability | `http_req_failed` | Share of requests k6 marks as failed (status >= 400 or network error) |
| Correctness | `checks` | Share of functional `check()` assertions that pass (status codes, response body content) |
| Business flow | `purchase_success`, `checkout_duration`, `crud_success_rate`, `auth_error_rate`, ... | Custom metrics defined in each script |

## SLO targets for normal load

These apply to the baseline, purchase-flow, api-crud, auth-stress and soak
scripts. They are defined once in `tests/config.js` (`THRESHOLDS`) and imported
by each script.

| ID | SLO | Threshold |
|----|-----|-----------|
| SLO-1 | 95% of requests under 500 ms, 99% under 1 s | `http_req_duration: ['p(95)<500', 'p(99)<1000']` |
| SLO-2 | Fewer than 1% failed requests | `http_req_failed: ['rate<0.01']` |
| SLO-2 (early abort) | Stop the run if more than 5% fail after a 30 s warm-up | `{ threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '30s' }` |
| SLO-3 | More than 99% of checks pass | `checks: ['rate>0.99']` |
| SLO-4 | p95 per endpoint type: auth < 300 ms, read < 200 ms, search < 400 ms, write < 500 ms | `http_req_duration{type:...}` thresholds |

Script-specific gates add to these, for example `checkout_duration: ['p(95)<1000']`
and `purchase_success: ['count>0']` in `purchase-flow.js`, and per-operation
p95 limits in `api-crud.js`. `mixed-workload.js` defines SLO-1 (p95 only),
SLO-2 and SLO-3 inline.

## Relaxed gates for stress and spike

Stress and spike tests push the system past normal load on purpose, so holding
them to the normal SLOs would only show that they fail. They use wider limits
that answer a different question: does the system degrade in a controlled way
and recover?

| Script | Gate | Meaning |
|--------|------|---------|
| `stress/breaking-point.js` | `error_rate < 10%`, `http_req_duration p(95) < 2000`, `degraded_responses < 1000` | Degrades but keeps serving most requests up to 300 VUs |
| `spike/sudden-traffic.js` | `http_req_failed < 15%`, `spike_response_time p(95) < 3000` | Survives a jump from 10 to 200 VUs in 10 s |

## Where to see them

- Terminal: the end-of-test summary marks every threshold with a pass or fail sign.
- `reports/<script>-summary.json`: the full summary, written by `handleSummary`.
- Grafana (`docker compose --profile monitoring up`): the stat panels and the
  dashed threshold lines on the latency, error-rate and checks panels use the
  same SLO values as `THRESHOLDS`.

If an SLO value changes, update `tests/config.js` and the dashboard
(`grafana/dashboards/k6-load-test.json`) together.
