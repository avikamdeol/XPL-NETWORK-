#!/usr/bin/env bash
set -euo pipefail

# Builds reproducible versioned release candidate binaries & SHA256SUMS for XPL Network.
# Usage: ./scripts/build-release.sh v0.1.0-rc.1

VERSION="${1:-v0.1.0-rc.1}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/release/${VERSION}"
COMMIT="$(git -C "${ROOT_DIR}" rev-parse --short HEAD 2>/dev/null || echo "uncommitted")"

LDFLAGS="-s -w -buildid= \
  -X github.com/cosmos/cosmos-sdk/version.Name=xpl \
  -X github.com/cosmos/cosmos-sdk/version.AppName=xpld \
  -X github.com/cosmos/cosmos-sdk/version.Version=${VERSION} \
  -X github.com/cosmos/cosmos-sdk/version.Commit=${COMMIT}"

rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}"

echo "==> Building XPL Network release candidate ${VERSION} (commit=${COMMIT})"

for TARGET in "darwin/arm64" "linux/amd64" "linux/arm64"; do
  GOOS="${TARGET%/*}"
  GOARCH="${TARGET#*/}"
  NAME="xpld-${VERSION}-${GOOS}-${GOARCH}"
  echo "    Building ${NAME}..."
  (cd "${ROOT_DIR}" && CGO_ENABLED=0 GOOS="${GOOS}" GOARCH="${GOARCH}" \
    go build -buildvcs=false -trimpath -mod=readonly -ldflags "${LDFLAGS}" -o "${OUT_DIR}/${NAME}" ./cmd/xpld)
done

echo "==> Building indexer & faucet Linux amd64 binaries..."
(cd "${ROOT_DIR}/services/indexer" && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -buildvcs=false -trimpath -ldflags="-s -w -buildid=" -o "${OUT_DIR}/xpl-indexer-${VERSION}-linux-amd64" .)
(cd "${ROOT_DIR}/services/faucet"  && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -buildvcs=false -trimpath -ldflags="-s -w -buildid=" -o "${OUT_DIR}/xpl-faucet-${VERSION}-linux-amd64" .)

echo "==> Generating SHA256SUMS..."
(cd "${OUT_DIR}" && shasum -a 256 xpl* > SHA256SUMS)
cat "${OUT_DIR}/SHA256SUMS"
echo "==> Release candidate ready in ${OUT_DIR}"
