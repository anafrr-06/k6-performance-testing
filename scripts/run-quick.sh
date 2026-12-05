#!/bin/bash
# Quick performance smoke test (30 s, 5 VUs) against the baseline script.
# Exits non-zero if any threshold (quality gate) fails.
# Usage: ./scripts/run-quick.sh [base_url]

BASE_URL=${1:-"http://localhost:3000"}

echo "Running quick performance smoke test against $BASE_URL ..."

k6 run -e BASE_URL="$BASE_URL" \
  --vus 5 \
  --duration 30s \
  --summary-trend-stats "avg,med,p(95),p(99),max" \
  tests/load/baseline.js
STATUS=$?

if [ $STATUS -eq 0 ]; then
  echo "Smoke test passed: all thresholds met."
else
  echo "Smoke test FAILED (k6 exit code $STATUS)."
fi
exit $STATUS
