#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE_DIR="${ROOT_DIR}/.localnet"

"${ROOT_DIR}/scripts/stop-localnet.sh"
rm -rf "${BASE_DIR}"
echo "==> Disposable localnet data removed (${BASE_DIR})."
