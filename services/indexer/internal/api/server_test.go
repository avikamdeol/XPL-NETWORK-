package api_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/xpl-network/indexer/internal/api"
	"github.com/xpl-network/indexer/internal/model"
	"github.com/xpl-network/indexer/internal/rpc"
)

type memStore struct {
	blocks []model.Block
	txs    []model.Transaction
}

func (m *memStore) Migrate(context.Context, string) error { return nil }
func (m *memStore) GetLastIndexedHeight(context.Context) (int64, error) {
	if len(m.blocks) == 0 {
		return 0, nil
	}
	return m.blocks[0].Height, nil
}
func (m *memStore) SaveBlockAtomic(context.Context, string, model.Block, []model.Transaction) error {
	return nil
}
func (m *memStore) UpsertValidators(context.Context, []model.Validator) error { return nil }
func (m *memStore) ListBlocks(context.Context, int, int) ([]model.Block, int64, error) {
	return m.blocks, int64(len(m.blocks)), nil
}
func (m *memStore) GetBlock(_ context.Context, h int64) (*model.Block, error) {
	for i := range m.blocks {
		if m.blocks[i].Height == h {
			return &m.blocks[i], nil
		}
	}
	return nil, nil
}
func (m *memStore) ListTxs(context.Context, int, int) ([]model.Transaction, int64, error) {
	return m.txs, int64(len(m.txs)), nil
}
func (m *memStore) GetTx(_ context.Context, hash string) (*model.Transaction, error) {
	for i := range m.txs {
		if m.txs[i].TxHash == hash {
			return &m.txs[i], nil
		}
	}
	return nil, nil
}
func (m *memStore) ListAddressTxs(_ context.Context, addr string, _, _ int) ([]model.Transaction, int64, error) {
	var out []model.Transaction
	for _, t := range m.txs {
		if t.Sender == addr || t.Recipient == addr {
			out = append(out, t)
		}
	}
	return out, int64(len(out)), nil
}
func (m *memStore) ListValidators(context.Context) ([]model.Validator, error) { return nil, nil }
func (m *memStore) FindMissingHeights(context.Context, int64, int) ([]int64, error) {
	return []int64{}, nil
}
func (m *memStore) Counts(context.Context) (int64, int64, error) {
	return int64(len(m.blocks)), int64(len(m.txs)), nil
}

func TestIndexerAPIEndpointsAndValidation(t *testing.T) {
	mockRPC := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]any{
			"result": map[string]any{
				"node_info": map[string]any{"network": "xpl-local-1"},
				"sync_info": map[string]any{"latest_block_height": "100"},
			},
		})
	}))
	defer mockRPC.Close()

	st := &memStore{
		blocks: []model.Block{{Height: 100, Hash: "ABCD", BlockTime: time.Now().UTC(), TxCount: 1}},
		txs: []model.Transaction{{
			TxHash:     "0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF",
			Height:     100,
			Sender:     "xpl13lx64wy3pg26nnywymnaqvr870qa50semqmn20",
			Recipient:  "xpl1g68cpe5vaxj3erdrf7ej7cktch73lr2y2hj3lc",
			AmountUxpl: "1000000",
			FeeUxpl:    "1000",
		}},
	}
	srv := api.NewServer(st, rpc.NewClient(mockRPC.URL, mockRPC.URL), []string{"http://127.0.0.1:5173"})

	// Health check
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if rec.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatal("missing security header")
	}

	// Reconcile endpoint reports healthy sync
	rec = httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/reconcile", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("reconcile expected 200, got %d", rec.Code)
	}
	var report model.ReconcileReport
	if err := json.Unmarshal(rec.Body.Bytes(), &report); err != nil {
		t.Fatal(err)
	}
	if !report.Healthy || report.SyncLag != 0 {
		t.Fatalf("expected healthy lag=0, got %+v", report)
	}

	// Invalid address rejected
	rec = httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/addresses/invalid1addr/txs", nil))
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid address, got %d", rec.Code)
	}

	// Invalid tx hash rejected
	rec = httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/txs/short", nil))
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for short hash, got %d", rec.Code)
	}
}
