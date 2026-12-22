package api

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/xpl-network/indexer/internal/model"
	"github.com/xpl-network/indexer/internal/rpc"
	"github.com/xpl-network/indexer/internal/store"
)

type Server struct {
	store          store.Store
	rpc            *rpc.Client
	allowedOrigins map[string]bool
	mux            *http.ServeMux
}

func NewServer(st store.Store, rpcClient *rpc.Client, allowedOrigins []string) *Server {
	origins := make(map[string]bool, len(allowedOrigins))
	for _, o := range allowedOrigins {
		o = strings.TrimSpace(o)
		if o != "" {
			origins[o] = true
		}
	}
	s := &Server{
		store:          st,
		rpc:            rpcClient,
		allowedOrigins: origins,
		mux:            http.NewServeMux(),
	}
	s.routes()
	return s
}

func (s *Server) routes() {
	s.mux.HandleFunc("GET /health", s.handleHealth)
	s.mux.HandleFunc("GET /ready", s.handleReady)
	s.mux.HandleFunc("GET /api/v1/status", s.handleStatus)
	s.mux.HandleFunc("GET /api/v1/blocks", s.handleListBlocks)
	s.mux.HandleFunc("GET /api/v1/blocks/{height}", s.handleGetBlock)
	s.mux.HandleFunc("GET /api/v1/txs", s.handleListTxs)
	s.mux.HandleFunc("GET /api/v1/txs/{hash}", s.handleGetTx)
	s.mux.HandleFunc("GET /api/v1/addresses/{address}/txs", s.handleAddressTxs)
	s.mux.HandleFunc("GET /api/v1/validators", s.handleValidators)
	s.mux.HandleFunc("GET /api/v1/reconcile", s.handleReconcile)
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Hardened security headers
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("Referrer-Policy", "no-referrer")

	origin := r.Header.Get("Origin")
	if origin != "" && s.allowedOrigins[origin] {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Vary", "Origin")
		w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	}
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	s.mux.ServeHTTP(w, r)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func parsePage(r *http.Request) (limit, offset int) {
	limit = 20
	if l, err := strconv.Atoi(r.URL.Query().Get("limit")); err == nil && l > 0 && l <= 100 {
		limit = l
	}
	if o, err := strconv.Atoi(r.URL.Query().Get("offset")); err == nil && o >= 0 && o <= 100_000 {
		offset = o
	}
	return limit, offset
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"status": "ok", "time": time.Now().UTC()})
}

func (s *Server) handleReady(w http.ResponseWriter, r *http.Request) {
	h, err := s.store.GetLastIndexedHeight(r.Context())
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]any{"status": "error", "error": "database unavailable"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"status": "ready", "last_indexed_height": h})
}

func (s *Server) handleStatus(w http.ResponseWriter, r *http.Request) {
	lastIndexed, err := s.store.GetLastIndexedHeight(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "failed to query indexer state"})
		return
	}
	blocks, txs, err := s.store.Counts(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "failed to query counts"})
		return
	}
	chainID, chainHeight, rpcErr := s.rpc.Status(r.Context())
	writeJSON(w, http.StatusOK, map[string]any{
		"chain_id":             chainID,
		"chain_latest_height":  chainHeight,
		"last_indexed_height":  lastIndexed,
		"sync_lag":             max(int64(0), chainHeight-lastIndexed),
		"total_indexed_blocks": blocks,
		"total_indexed_txs":    txs,
		"rpc_reachable":        rpcErr == nil,
	})
}

func (s *Server) handleListBlocks(w http.ResponseWriter, r *http.Request) {
	limit, offset := parsePage(r)
	items, total, err := s.store.ListBlocks(r.Context(), limit, offset)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "failed to list blocks"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "total": total, "limit": limit, "offset": offset})
}

func (s *Server) handleGetBlock(w http.ResponseWriter, r *http.Request) {
	h, err := strconv.ParseInt(r.PathValue("height"), 10, 64)
	if err != nil || h <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid block height"})
		return
	}
	blk, err := s.store.GetBlock(r.Context(), h)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "database error"})
		return
	}
	if blk == nil {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "block not indexed"})
		return
	}
	writeJSON(w, http.StatusOK, blk)
}

func (s *Server) handleListTxs(w http.ResponseWriter, r *http.Request) {
	limit, offset := parsePage(r)
	items, total, err := s.store.ListTxs(r.Context(), limit, offset)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "failed to list transactions"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "total": total, "limit": limit, "offset": offset})
}

func (s *Server) handleGetTx(w http.ResponseWriter, r *http.Request) {
	hash := strings.ToUpper(strings.TrimSpace(r.PathValue("hash")))
	if len(hash) != 64 {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid tx hash"})
		return
	}
	tx, err := s.store.GetTx(r.Context(), hash)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "database error"})
		return
	}
	if tx == nil {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "transaction not found"})
		return
	}
	writeJSON(w, http.StatusOK, tx)
}

func (s *Server) handleAddressTxs(w http.ResponseWriter, r *http.Request) {
	addr := strings.TrimSpace(r.PathValue("address"))
	if !strings.HasPrefix(addr, "xpl1") || len(addr) < 30 || len(addr) > 64 {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid xpl address"})
		return
	}
	limit, offset := parsePage(r)
	items, total, err := s.store.ListAddressTxs(r.Context(), addr, limit, offset)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "failed to list address transactions"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "total": total, "limit": limit, "offset": offset})
}

func (s *Server) handleValidators(w http.ResponseWriter, r *http.Request) {
	items, err := s.store.ListValidators(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "failed to list validators"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "total": len(items)})
}

func (s *Server) handleReconcile(w http.ResponseWriter, r *http.Request) {
	chainID, chainH, err := s.rpc.Status(r.Context())
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]any{"error": "authoritative chain RPC unreachable"})
		return
	}
	lastH, err := s.store.GetLastIndexedHeight(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "database error"})
		return
	}
	missing, err := s.store.FindMissingHeights(r.Context(), lastH, 50)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "gap check failed"})
		return
	}
	blocks, txs, err := s.store.Counts(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "count error"})
		return
	}
	lag := max(int64(0), chainH-lastH)
	writeJSON(w, http.StatusOK, model.ReconcileReport{
		ChainID:            chainID,
		ChainLatestHeight:  chainH,
		IndexedLastHeight:  lastH,
		SyncLag:            lag,
		MissingHeights:     missing,
		TotalIndexedBlocks: blocks,
		TotalIndexedTxs:    txs,
		Healthy:            len(missing) == 0 && lag <= 5,
	})
}
