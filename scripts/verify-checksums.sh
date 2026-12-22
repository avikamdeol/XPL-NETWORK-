#!/usr/bin/env bash
set -euo pipefail

# Verifies SHA256SUMS inside a release directory.
# Usage: ./scripts/verify-checksums.sh release/v0.1.0-rc.2

REL_DIR="${1:?Usage: $0 <release-dir>}"
if [[ ! -f "${REL_DIR}/SHA256SUMS" ]]; then
  echo "FAIL: ${REL_DIR}/SHA256SUMS not found" >&2
  exit 1
fi
(cd "${REL_DIR}" && shasum -a 256 -c SHA256SUMS)
echo "PASS: all checksums verified in ${REL_DIR}"
