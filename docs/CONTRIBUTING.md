# Contributing (`docs/CONTRIBUTING.md`)

Thank you for contributing to XPL Network.

## Workflow

1. Fork or branch from `main`.
2. Keep changes focused and well-tested.
3. Run locally before opening a pull request:
   ```bash
   go vet ./...
   make build
   make test
   ```
4. Never commit private keys, `.localnet/`, mnemonics, `.env` files, or compiled binaries.
5. Update `TODO.md`, `DEVELOPMENT_LOG.md`, and relevant ADRs in `docs/ADR/` for architectural or consensus-critical changes.
6. Report security issues privately per [SECURITY.md](../SECURITY.md).
