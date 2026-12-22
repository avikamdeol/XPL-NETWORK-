#!/usr/bin/env bash
set -euo pipefail

# Validates a downloaded genesis.json against an expected SHA-256 hash and checks
# key security invariants (no private keys adjacent, uxpl denom, 0% inflation, chain_id).
# Usage: ./scripts/verify-genesis.sh <genesis.json> <expected-sha256> [expected-chain-id]

GENESIS="${1:?Usage: $0 <genesis.json> <expected-sha256> [expected-chain-id]}"
EXPECTED_SHA="${2:?Usage: $0 <genesis.json> <expected-sha256> [expected-chain-id]}"
EXPECTED_CHAIN_ID="${3:-xpl-testnet-1}"

if [[ ! -f "${GENESIS}" ]]; then
  echo "FAIL: genesis file not found: ${GENESIS}" >&2
  exit 1
fi

ACTUAL_SHA="$(shasum -a 256 "${GENESIS}" | awk '{print $1}')"
if [[ "${ACTUAL_SHA}" != "${EXPECTED_SHA}" ]]; then
  echo "FAIL: SHA-256 mismatch!" >&2
  echo "  expected: ${EXPECTED_SHA}" >&2
  echo "  actual:   ${ACTUAL_SHA}" >&2
  exit 1
fi

GEN_DIR="$(dirname "${GENESIS}")"
if [[ -f "${GEN_DIR}/priv_validator_key.json" || -f "${GEN_DIR}/node_key.json" ]]; then
  echo "FAIL: private key files found alongside distributed genesis package!" >&2
  exit 1
fi

CHAIN_ID="$(jq -r '.chain_id' "${GENESIS}")"
BOND_DENOM="$(jq -r '.app_state.staking.params.bond_denom' "${GENESIS}")"
MINT_DENOM="$(jq -r '.app_state.mint.params.mint_denom' "${GENESIS}")"
INF_MAX="$(jq -r '.app_state.mint.params.inflation_max' "${GENESIS}")"
GOV_DENOM="$(jq -r '.app_state.gov.params.min_deposit[0].denom' "${GENESIS}")"

if [[ "${CHAIN_ID}" != "${EXPECTED_CHAIN_ID}" ]]; then
  echo "FAIL: chain_id mismatch: got=${CHAIN_ID} expected=${EXPECTED_CHAIN_ID}" >&2
  exit 1
fi
if [[ "${BOND_DENOM}" != "uxpl" || "${MINT_DENOM}" != "uxpl" || "${GOV_DENOM}" != "uxpl" ]]; then
  echo "FAIL: denomination mismatch (bond=${BOND_DENOM}, mint=${MINT_DENOM}, gov=${GOV_DENOM})" >&2
  exit 1
fi
if [[ "${INF_MAX}" != "0.000000000000000000" ]]; then
  echo "FAIL: expected inflation_max=0.000000000000000000, got ${INF_MAX}" >&2
  exit 1
fi

echo "PASS: genesis verified"
echo "  file:       ${GENESIS}"
echo "  sha256:     ${ACTUAL_SHA}"
echo "  chain_id:   ${CHAIN_ID}"
echo "  denoms:     bond=${BOND_DENOM} mint=${MINT_DENOM} gov=${GOV_DENOM}"
echo "  inflation:  max=${INF_MAX}"
