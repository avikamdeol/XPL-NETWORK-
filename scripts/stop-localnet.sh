#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE_DIR="${ROOT_DIR}/.localnet"

if [[ ! -d "${BASE_DIR}/pids" ]]; then
  echo "No localnet PIDs found."
  exit 0
fi

for pidfile in "${BASE_DIR}/pids/"*.pid; do
  [[ -e "${pidfile}" ]] || continue
  NAME="$(basename "${pidfile}" .pid)"
  PID="$(cat "${pidfile}")"
  if kill -0 "${PID}" 2>/dev/null; then
    echo "Stopping ${NAME} (PID ${PID})..."
    kill "${PID}" 2>/dev/null || true
    for _ in {1..10}; do
      if ! kill -0 "${PID}" 2>/dev/null; then
        break
      fi
      sleep 0.5
    done
    kill -9 "${PID}" 2>/dev/null || true
  fi
  rm -f "${pidfile}"
done

echo "==> Localnet stopped."
