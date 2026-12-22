-- XPL Network PostgreSQL Indexer Schema (Migration 001)
-- NOTE: PostgreSQL is strictly a NON-AUTHORITATIVE query index.
-- The CometBFT/Cosmos SDK blockchain ledger is always the sole source of truth.

CREATE TABLE IF NOT EXISTS indexer_state (
    id                  SMALLINT PRIMARY KEY CHECK (id = 1),
    chain_id            TEXT NOT NULL,
    last_indexed_height BIGINT NOT NULL DEFAULT 0,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blocks (
    height          BIGINT PRIMARY KEY,
    block_hash      TEXT NOT NULL UNIQUE,
    prev_hash       TEXT NOT NULL,
    block_time      TIMESTAMPTZ NOT NULL,
    proposer        TEXT NOT NULL,
    tx_count        INTEGER NOT NULL DEFAULT 0,
    indexed_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blocks_time ON blocks (block_time DESC);
CREATE INDEX IF NOT EXISTS idx_blocks_proposer ON blocks (proposer);

CREATE TABLE IF NOT EXISTS transactions (
    tx_hash         TEXT PRIMARY KEY,
    height          BIGINT NOT NULL REFERENCES blocks(height) ON DELETE CASCADE,
    tx_index        INTEGER NOT NULL,
    code            INTEGER NOT NULL DEFAULT 0,
    raw_log         TEXT NOT NULL DEFAULT '',
    gas_wanted      BIGINT NOT NULL DEFAULT 0,
    gas_used        BIGINT NOT NULL DEFAULT 0,
    fee_uxpl        NUMERIC(78, 0) NOT NULL DEFAULT 0,
    msg_type        TEXT NOT NULL DEFAULT 'unknown',
    sender          TEXT,
    recipient       TEXT,
    amount_uxpl     NUMERIC(78, 0),
    denom           TEXT,
    memo            TEXT NOT NULL DEFAULT '',
    block_time      TIMESTAMPTZ NOT NULL,
    indexed_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_txs_height ON transactions (height DESC, tx_index ASC);
CREATE INDEX IF NOT EXISTS idx_txs_sender ON transactions (sender, height DESC) WHERE sender IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_txs_recipient ON transactions (recipient, height DESC) WHERE recipient IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_txs_time ON transactions (block_time DESC);

CREATE TABLE IF NOT EXISTS address_txs (
    address         TEXT NOT NULL,
    tx_hash         TEXT NOT NULL REFERENCES transactions(tx_hash) ON DELETE CASCADE,
    height          BIGINT NOT NULL,
    direction       TEXT NOT NULL CHECK (direction IN ('sent', 'received', 'other')),
    PRIMARY KEY (address, tx_hash, direction)
);

CREATE INDEX IF NOT EXISTS idx_address_txs_lookup ON address_txs (address, height DESC);

CREATE TABLE IF NOT EXISTS tx_events (
    id              BIGSERIAL PRIMARY KEY,
    tx_hash         TEXT NOT NULL REFERENCES transactions(tx_hash) ON DELETE CASCADE,
    event_type      TEXT NOT NULL,
    attributes_json JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tx_events_hash ON tx_events (tx_hash);
CREATE INDEX IF NOT EXISTS idx_tx_events_type ON tx_events (event_type);

CREATE TABLE IF NOT EXISTS validators (
    operator_address TEXT PRIMARY KEY,
    moniker          TEXT NOT NULL,
    status           TEXT NOT NULL,
    jailed           BOOLEAN NOT NULL DEFAULT FALSE,
    tokens_uxpl      NUMERIC(78, 0) NOT NULL DEFAULT 0,
    commission_rate  TEXT NOT NULL,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
