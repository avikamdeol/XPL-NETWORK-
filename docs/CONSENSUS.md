# Consensus (`docs/CONSENSUS.md`)

## Consensus Engine

XPL Network uses **CometBFT `v0.40.x`**, a Byzantine Fault Tolerant (BFT) Proof-of-Stake consensus engine producing deterministic instant-finality blocks once committed by a supermajority of voting power.

## BFT Safety & Liveness Assumptions

Let $n$ be total validator voting power and $f$ be Byzantine (faulty or malicious) voting power:

- **Safety (no conflicting commits):** Requires $f < n / 3$ (strictly more than $2/3$ honest voting power).
- **Liveness (continued block production):** Requires strictly more than $2/3$ online, responsive voting power and bounded message delivery after partial synchrony (GST).
- **Equivocation / Double-Signing:** Detected via CometBFT evidence and forwarded to `x/evidence` + `x/slashing` to slash stake and tombstone/jail misbehaving validators.
- **Downtime:** Monitored per signed-block window in `x/slashing`; excessive missed blocks result in temporary jailing.

## Decentralization Disclaimer

Running 3 or 4 validator processes on **one laptop or one Docker host** tests consensus messaging, peer discovery, and block synchronization—it does **NOT** provide real decentralization or fault isolation. Meaningful decentralization requires:

- Independently operated validator entities.
- Geographically and provider-diverse infrastructure.
- Separate signing infrastructure (HSM / remote signer / KMS).
- Broad voting-power distribution (no single entity controlling ≥ 1/3 or > 2/3 stake).

## Block Execution & Determinism

- All state transitions execute deterministically via `XPLApp` over ABCI 2.0.
- Floating-point arithmetic is prohibited in consensus-critical state logic.
- Transaction ordering, nonce/sequence checks, signature checks (`secp256k1` / `ed25519` consensus keys), and fee deductions run in the SDK `AnteHandler` and `BaseApp`.
