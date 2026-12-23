# Release Integrity Report (`docs/RELEASE_INTEGRITY_REPORT.md`)

**Date:** 2026-12-23 · **Inspected Tag:** `v0.1.0-beta.1` (`19caa16a69581bb5d33ff1a726dce2e04617fd60`) · **Environment:** macOS arm64, Go `1.27.5`

| Check | Status | Actual Evidence |
| :--- | :---: | :--- |
| Tag `v0.1.0-beta.1` points to intended commit | **PASS** | `git rev-list -n 1 v0.1.0-beta.1` → `19caa16a69581bb5d33ff1a726dce2e04617fd60` |
| `cmd/xpld/` tracked in tagged source | **PASS** | Verified via `git ls-tree -r --name-only v0.1.0-beta.1 -- cmd/xpld` (`commands.go`, `root.go`, `root_test.go`, `main.go`) |
| `SHA256SUMS` matches release binaries | **PASS** | 5/5 `OK` in `release/v0.1.0-beta.1/` |
| Binary embedded metadata (`version --long`) | **PASS** | `name: xpl`, `server_name: xpld`, `version: v0.1.0-beta.1`, `commit: 19caa16`, `cosmos_sdk_version: v0.55.2` |
| Clean-clone 3-platform reproducibility (`-buildvcs=false -trimpath -mod=readonly -ldflags="-s -w -buildid="`) | **PASS** | **Exact byte-for-byte SHA-256 match** across `darwin/arm64` (`94338107…`), `linux/amd64` (`45a06173…`), and `linux/arm64` (`885049f1…`) |
| Binary formats (`file`) | **PASS** | `darwin/arm64`: Mach-O 64-bit arm64; `linux/amd64`: statically linked stripped ELF x86-64; `linux/arm64`: statically linked stripped ELF aarch64 |
| `scripts/build-release.sh` flags aligned for indexer & faucet | **PASS (Fixed)** | Added `-buildvcs=false` to `xpl-indexer` and `xpl-faucet` build commands (will take effect on next tag `v0.1.0-beta.2`) |
| `gofmt` across all Go packages | **PASS (Fixed)** | Caught & formatted `app/app.go`, `app/fuzz_test.go`, `services/faucet/main.go` |
| Tag immutability | **PASS** | `v0.1.0-beta.1` was **not** moved or overwritten during this audit |
