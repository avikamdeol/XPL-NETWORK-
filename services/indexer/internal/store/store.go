package store

import (
	"context"
	"database/sql"
	"fmt"
	"os"

	"github.com/xpl-network/indexer/internal/model"
)

// Store defines the persistence contract for the non-authoritative XPL index.
type Store interface {
	Migrate(ctx context.Context, sqlPath string) error
	GetLastIndexedHeight(ctx context.Context) (int64, error)
	SaveBlockAtomic(ctx context.Context, chainID string, blk model.Block, txs []model.Transaction) error
	UpsertValidators(ctx context.Context, vals []model.Validator) error
	ListBlocks(ctx context.Context, limit, offset int) ([]model.Block, int64, error)
	GetBlock(ctx context.Context, height int64) (*model.Block, error)
	ListTxs(ctx context.Context, limit, offset int) ([]model.Transaction, int64, error)
	GetTx(ctx context.Context, hash string) (*model.Transaction, error)
	ListAddressTxs(ctx context.Context, addr string, limit, offset int) ([]model.Transaction, int64, error)
	ListValidators(ctx context.Context) ([]model.Validator, error)
	FindMissingHeights(ctx context.Context, upTo int64, limit int) ([]int64, error)
	Counts(ctx context.Context) (blocks int64, txs int64, err error)
}

// SQLStore implements Store against PostgreSQL using strictly parameterized queries.
type SQLStore struct {
	db *sql.DB
}

func NewSQLStore(db *sql.DB) *SQLStore {
	return &SQLStore{db: db}
}

func (s *SQLStore) Migrate(ctx context.Context, sqlPath string) error {
	raw, err := os.ReadFile(sqlPath)
	if err != nil {
		return fmt.Errorf("read migration %s: %w", sqlPath, err)
	}
	_, err = s.db.ExecContext(ctx, string(raw))
	if err != nil {
		return fmt.Errorf("apply migration %s: %w", sqlPath, err)
	}
	return nil
}

func (s *SQLStore) GetLastIndexedHeight(ctx context.Context) (int64, error) {
	var h int64
	err := s.db.QueryRowContext(ctx, `SELECT last_indexed_height FROM indexer_state WHERE id = 1`).Scan(&h)
	if err == sql.ErrNoRows {
		return 0, nil
	}
	return h, err
}

func (s *SQLStore) SaveBlockAtomic(ctx context.Context, chainID string, blk model.Block, txs []model.Transaction) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	_, err = tx.ExecContext(ctx, `
		INSERT INTO blocks (height, block_hash, prev_hash, block_time, proposer, tx_count)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (height) DO UPDATE SET
			block_hash = EXCLUDED.block_hash,
			prev_hash  = EXCLUDED.prev_hash,
			block_time = EXCLUDED.block_time,
			proposer   = EXCLUDED.proposer,
			tx_count   = EXCLUDED.tx_count
	`, blk.Height, blk.Hash, blk.PrevHash, blk.BlockTime, blk.Proposer, blk.TxCount)
	if err != nil {
		return fmt.Errorf("upsert block %d: %w", blk.Height, err)
	}

	for _, t := range txs {
		var sender, recipient, amount, denom sql.NullString
		if t.Sender != "" {
			sender = sql.NullString{String: t.Sender, Valid: true}
		}
		if t.Recipient != "" {
			recipient = sql.NullString{String: t.Recipient, Valid: true}
		}
		if t.AmountUxpl != "" {
			amount = sql.NullString{String: t.AmountUxpl, Valid: true}
		}
		if t.Denom != "" {
			denom = sql.NullString{String: t.Denom, Valid: true}
		}

		_, err = tx.ExecContext(ctx, `
			INSERT INTO transactions (
				tx_hash, height, tx_index, code, raw_log, gas_wanted, gas_used,
				fee_uxpl, msg_type, sender, recipient, amount_uxpl, denom, memo, block_time
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
			ON CONFLICT (tx_hash) DO NOTHING
		`, t.TxHash, t.Height, t.TxIndex, t.Code, t.RawLog, t.GasWanted, t.GasUsed,
			t.FeeUxpl, t.MsgType, sender, recipient, amount, denom, t.Memo, t.BlockTime)
		if err != nil {
			return fmt.Errorf("upsert tx %s: %w", t.TxHash, err)
		}

		if t.Sender != "" {
			_, err = tx.ExecContext(ctx, `
				INSERT INTO address_txs (address, tx_hash, height, direction)
				VALUES ($1, $2, $3, 'sent')
				ON CONFLICT DO NOTHING
			`, t.Sender, t.TxHash, t.Height)
			if err != nil {
				return err
			}
		}
		if t.Recipient != "" {
			_, err = tx.ExecContext(ctx, `
				INSERT INTO address_txs (address, tx_hash, height, direction)
				VALUES ($1, $2, $3, 'received')
				ON CONFLICT DO NOTHING
			`, t.Recipient, t.TxHash, t.Height)
			if err != nil {
				return err
			}
		}
	}

	_, err = tx.ExecContext(ctx, `
		INSERT INTO indexer_state (id, chain_id, last_indexed_height, updated_at)
		VALUES (1, $1, $2, NOW())
		ON CONFLICT (id) DO UPDATE SET
			chain_id = EXCLUDED.chain_id,
			last_indexed_height = GREATEST(indexer_state.last_indexed_height, EXCLUDED.last_indexed_height),
			updated_at = NOW()
	`, chainID, blk.Height)
	if err != nil {
		return fmt.Errorf("update indexer_state: %w", err)
	}

	return tx.Commit()
}

func (s *SQLStore) UpsertValidators(ctx context.Context, vals []model.Validator) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	for _, v := range vals {
		_, err = tx.ExecContext(ctx, `
			INSERT INTO validators (operator_address, moniker, status, jailed, tokens_uxpl, commission_rate, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, NOW())
			ON CONFLICT (operator_address) DO UPDATE SET
				moniker = EXCLUDED.moniker,
				status = EXCLUDED.status,
				jailed = EXCLUDED.jailed,
				tokens_uxpl = EXCLUDED.tokens_uxpl,
				commission_rate = EXCLUDED.commission_rate,
				updated_at = NOW()
		`, v.OperatorAddress, v.Moniker, v.Status, v.Jailed, v.TokensUxpl, v.CommissionRate)
		if err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (s *SQLStore) ListBlocks(ctx context.Context, limit, offset int) ([]model.Block, int64, error) {
	var total int64
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM blocks`).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.db.QueryContext(ctx, `
		SELECT height, block_hash, prev_hash, block_time, proposer, tx_count
		FROM blocks ORDER BY height DESC LIMIT $1 OFFSET $2
	`, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := make([]model.Block, 0)
	for rows.Next() {
		var b model.Block
		if err := rows.Scan(&b.Height, &b.Hash, &b.PrevHash, &b.BlockTime, &b.Proposer, &b.TxCount); err != nil {
			return nil, 0, err
		}
		out = append(out, b)
	}
	return out, total, rows.Err()
}

func (s *SQLStore) GetBlock(ctx context.Context, height int64) (*model.Block, error) {
	var b model.Block
	err := s.db.QueryRowContext(ctx, `
		SELECT height, block_hash, prev_hash, block_time, proposer, tx_count
		FROM blocks WHERE height = $1
	`, height).Scan(&b.Height, &b.Hash, &b.PrevHash, &b.BlockTime, &b.Proposer, &b.TxCount)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &b, nil
}

func scanTxRow(scanner interface{ Scan(...any) error }) (model.Transaction, error) {
	var t model.Transaction
	var sender, recipient, amount, denom sql.NullString
	err := scanner.Scan(
		&t.TxHash, &t.Height, &t.TxIndex, &t.Code, &t.RawLog, &t.GasWanted, &t.GasUsed,
		&t.FeeUxpl, &t.MsgType, &sender, &recipient, &amount, &denom, &t.Memo, &t.BlockTime,
	)
	t.Sender = sender.String
	t.Recipient = recipient.String
	t.AmountUxpl = amount.String
	t.Denom = denom.String
	return t, err
}

func (s *SQLStore) ListTxs(ctx context.Context, limit, offset int) ([]model.Transaction, int64, error) {
	var total int64
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM transactions`).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.db.QueryContext(ctx, `
		SELECT tx_hash, height, tx_index, code, raw_log, gas_wanted, gas_used,
		       fee_uxpl::text, msg_type, sender, recipient, amount_uxpl::text, denom, memo, block_time
		FROM transactions ORDER BY height DESC, tx_index ASC LIMIT $1 OFFSET $2
	`, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := make([]model.Transaction, 0)
	for rows.Next() {
		t, err := scanTxRow(rows)
		if err != nil {
			return nil, 0, err
		}
		out = append(out, t)
	}
	return out, total, rows.Err()
}

func (s *SQLStore) GetTx(ctx context.Context, hash string) (*model.Transaction, error) {
	row := s.db.QueryRowContext(ctx, `
		SELECT tx_hash, height, tx_index, code, raw_log, gas_wanted, gas_used,
		       fee_uxpl::text, msg_type, sender, recipient, amount_uxpl::text, denom, memo, block_time
		FROM transactions WHERE tx_hash = $1
	`, hash)
	t, err := scanTxRow(row)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &t, nil
}

func (s *SQLStore) ListAddressTxs(ctx context.Context, addr string, limit, offset int) ([]model.Transaction, int64, error) {
	var total int64
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(DISTINCT tx_hash) FROM address_txs WHERE address = $1`, addr).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.db.QueryContext(ctx, `
		SELECT DISTINCT t.tx_hash, t.height, t.tx_index, t.code, t.raw_log, t.gas_wanted, t.gas_used,
		       t.fee_uxpl::text, t.msg_type, t.sender, t.recipient, t.amount_uxpl::text, t.denom, t.memo, t.block_time
		FROM address_txs a
		JOIN transactions t ON t.tx_hash = a.tx_hash
		WHERE a.address = $1
		ORDER BY t.height DESC, t.tx_index ASC
		LIMIT $2 OFFSET $3
	`, addr, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := make([]model.Transaction, 0)
	for rows.Next() {
		t, err := scanTxRow(rows)
		if err != nil {
			return nil, 0, err
		}
		out = append(out, t)
	}
	return out, total, rows.Err()
}

func (s *SQLStore) ListValidators(ctx context.Context) ([]model.Validator, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT operator_address, moniker, status, jailed, tokens_uxpl::text, commission_rate, updated_at
		FROM validators ORDER BY tokens_uxpl DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]model.Validator, 0)
	for rows.Next() {
		var v model.Validator
		if err := rows.Scan(&v.OperatorAddress, &v.Moniker, &v.Status, &v.Jailed, &v.TokensUxpl, &v.CommissionRate, &v.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s *SQLStore) FindMissingHeights(ctx context.Context, upTo int64, limit int) ([]int64, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT g.h
		FROM generate_series(1, $1::bigint) AS g(h)
		LEFT JOIN blocks b ON b.height = g.h
		WHERE b.height IS NULL
		ORDER BY g.h ASC
		LIMIT $2
	`, upTo, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]int64, 0)
	for rows.Next() {
		var h int64
		if err := rows.Scan(&h); err != nil {
			return nil, err
		}
		out = append(out, h)
	}
	return out, rows.Err()
}

func (s *SQLStore) Counts(ctx context.Context) (int64, int64, error) {
	var b, t int64
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM blocks`).Scan(&b); err != nil {
		return 0, 0, err
	}
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM transactions`).Scan(&t); err != nil {
		return 0, 0, err
	}
	return b, t, nil
}
