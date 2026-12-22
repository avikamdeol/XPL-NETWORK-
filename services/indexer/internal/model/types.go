package model

import "time"

// Block represents a committed block indexed from CometBFT.
type Block struct {
	Height    int64     `json:"height"`
	Hash      string    `json:"block_hash"`
	PrevHash  string    `json:"prev_hash"`
	BlockTime time.Time `json:"block_time"`
	Proposer  string    `json:"proposer"`
	TxCount   int       `json:"tx_count"`
}

// Transaction represents a committed transaction parsed from the chain REST/RPC layer.
type Transaction struct {
	TxHash     string    `json:"tx_hash"`
	Height     int64     `json:"height"`
	TxIndex    int       `json:"tx_index"`
	Code       int       `json:"code"`
	RawLog     string    `json:"raw_log"`
	GasWanted  int64     `json:"gas_wanted"`
	GasUsed    int64     `json:"gas_used"`
	FeeUxpl    string    `json:"fee_uxpl"`
	MsgType    string    `json:"msg_type"`
	Sender     string    `json:"sender,omitempty"`
	Recipient  string    `json:"recipient,omitempty"`
	AmountUxpl string    `json:"amount_uxpl,omitempty"`
	Denom      string    `json:"denom,omitempty"`
	Memo       string    `json:"memo,omitempty"`
	BlockTime  time.Time `json:"block_time"`
}

// Validator represents a snapshot of an on-chain validator.
type Validator struct {
	OperatorAddress string    `json:"operator_address"`
	Moniker         string    `json:"moniker"`
	Status          string    `json:"status"`
	Jailed          bool      `json:"jailed"`
	TokensUxpl      string    `json:"tokens_uxpl"`
	CommissionRate  string    `json:"commission_rate"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// ReconcileReport compares PostgreSQL state against the authoritative blockchain RPC.
type ReconcileReport struct {
	ChainID            string  `json:"chain_id"`
	ChainLatestHeight  int64   `json:"chain_latest_height"`
	IndexedLastHeight  int64   `json:"indexed_last_height"`
	SyncLag            int64   `json:"sync_lag"`
	MissingHeights     []int64 `json:"missing_heights"`
	TotalIndexedBlocks int64   `json:"total_indexed_blocks"`
	TotalIndexedTxs    int64   `json:"total_indexed_txs"`
	Healthy            bool    `json:"healthy"`
}
