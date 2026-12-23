# Linux Runtime Validation (`docs/LINUX_RUNTIME_VALIDATION.md`)

**Date:** 2026-12-23 · **Local Host:** macOS arm64 (Darwin 27.2.0)

| Check | Status | Notes |
| :--- | :---: | :--- |
| Cross-compiled `linux/amd64` & `linux/arm64` static ELF binaries | **PASS** | Verified with `file` (`statically linked, stripped`) and exact clean-clone SHA-256 match |
| Actual Ubuntu 24.04 **AMD64** runtime execution (`xpld`, RPC, REST, WS, PebbleDB, restart, upgrade) | **BLOCKED** | No Ubuntu 24.04 VM/server or Docker daemon available on this macOS workstation |
| Actual Ubuntu 24.04 **ARM64** runtime execution | **BLOCKED** | No Linux ARM64 host available locally |
| GitHub Actions `ubuntu-latest` execution | **BLOCKED** | No Git remote configured (`git remote -v` is empty); push repo to GitHub to run `.github/workflows/ci.yml` and `release.yml` |

> Cross-compilation proves buildability only — it does **not** prove Linux runtime compatibility. Complete this suite on real Ubuntu 24.04 AMD64 and ARM64 hosts prior to inviting external validators.
