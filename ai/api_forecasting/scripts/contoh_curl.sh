#!/usr/bin/env bash
# Contoh pemanggilan. Atur BASE_URL dan API_KEY sesuai lingkungan.
BASE_URL="${BASE_URL:-http://localhost:8000}"
API_KEY="${API_KEY:-ganti-dengan-key}"

curl -s "$BASE_URL/health"; echo
curl -s -X POST "$BASE_URL/v1/forecast" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY" \
  -d @"$(dirname "$0")/../examples/contoh_request.json"
