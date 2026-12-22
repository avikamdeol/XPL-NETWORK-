#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${ROOT_DIR}/bin/xpld"
BASE_DIR="${ROOT_DIR}/.localnet"

if [[ ! -d "${BASE_DIR}/val0" ]]; then
  echo "ERROR: Localnet not initialized. Run './scripts/init-localnet.sh [single|multi]' first." >&2
  exit 1
fi

MODE="${1:-$(cat "${BASE_DIR}/mode" 2>/dev/null || echo single)}"
if [[ "${MODE}" == "multi" ]]; then
  NODE_COUNT=3
else
  NODE_COUNT=1
fi

mkdir -p "${BASE_DIR}/logs" "${BASE_DIR}/pids"

for ((i=0; i<NODE_COUNT; i++)); do
  HOME_DIR="${BASE_DIR}/val${i}"
  PID_FILE="${BASE_DIR}/pids/val${i}.pid"
  LOG_FILE="${BASE_DIR}/logs/val${i}.log"

  if [[ -f "${PID_FILE}" ]] && kill -0 "$(cat "${PID_FILE}")" 2>/dev/null; then
    echo "val${i} already running (PID $(cat "${PID_FILE}"))"
    continue
  fi

  nohup "${BIN}" start --home "${HOME_DIR}" --log_level info > "${LOG_FILE}" 2>&1 &
  echo $! > "${PID_FILE}"
  echo "Started val${i} (PID $!, log: ${LOG_FILE})"
done

echo "==> Waiting briefly for RPC readiness..."
sleep 3
"${ROOT_DIR}/scripts/status.sh"
