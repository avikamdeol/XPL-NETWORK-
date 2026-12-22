package main

import (
	"context"
	"database/sql"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	_ "github.com/lib/pq"

	"github.com/xpl-network/indexer/internal/api"
	"github.com/xpl-network/indexer/internal/model"
	"github.com/xpl-network/indexer/internal/rpc"
	"github.com/xpl-network/indexer/internal/store"
)

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	slog.SetDefault(logger)

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		logger.Error("DATABASE_URL is required")
		os.Exit(1)
	}
	rpcURL := envOr("XPL_RPC_URL", "http://127.0.0.1:26657")
	restURL := envOr("XPL_REST_URL", "http://127.0.0.1:1317")
	listenAddr := envOr("LISTEN_ADDR", "127.0.0.1:8080")
	migrationPath := envOr("MIGRATION_PATH", "migrations/001_init.sql")
	allowedOrigins := strings.Split(envOr("ALLOWED_ORIGINS", "http://127.0.0.1:5173"), ",")

	db, err := sql.Open("postgres", dsn)
	if err != nil {
		logger.Error("open postgres", "err", err)
		os.Exit(1)
	}
	defer db.Close()
	db.SetMaxOpenConns(16)
	db.SetMaxIdleConns(4)
	db.SetConnMaxLifetime(30 * time.Minute)

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	st := store.NewSQLStore(db)
	if err := st.Migrate(ctx, migrationPath); err != nil {
		logger.Error("run migrations", "err", err)
		os.Exit(1)
	}
	rpcClient := rpc.NewClient(rpcURL, restURL)

	// Background block/tx/validator sync loop (resumes cleanly from last_indexed_height).
	go func() {
		ticker := time.NewTicker(1500 * time.Millisecond)
		defer ticker.Stop()
		var lastValSync time.Time

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				chainID, latestH, err := rpcClient.Status(ctx)
				if err != nil {
					logger.Warn("rpc status error", "err", err)
					continue
				}
				lastH, err := st.GetLastIndexedHeight(ctx)
				if err != nil {
					logger.Error("read last indexed height", "err", err)
					continue
				}
				// Use larger catch-up batch when lagging behind head; small batch at steady state.
				batchSize := int64(25)
				if latestH-lastH > 100 {
					batchSize = 200
				}
				for h := lastH + 1; h <= latestH && h <= lastH+batchSize; h++ {
					blk, err := rpcClient.Block(ctx, h)
					if err != nil {
						logger.Warn("fetch block failed", "height", h, "err", err)
						break
					}
					var txs []model.Transaction
					if blk.TxCount > 0 {
						txs, err = rpcClient.BlockTxs(ctx, h, blk.BlockTime)
						if err != nil {
							logger.Warn("fetch block txs failed", "height", h, "err", err)
							break
						}
					}
					if err := st.SaveBlockAtomic(ctx, chainID, blk, txs); err != nil {
						logger.Error("save block failed", "height", h, "err", err)
						break
					}
					if blk.TxCount > 0 {
						logger.Info("indexed block with txs", "height", h, "txs", blk.TxCount)
					}
				}
				if time.Since(lastValSync) > 15*time.Second {
					if vals, err := rpcClient.Validators(ctx); err == nil {
						if err := st.UpsertValidators(ctx, vals); err != nil {
							logger.Warn("upsert validators failed", "err", err)
						} else {
							lastValSync = time.Now()
						}
					}
				}
			}
		}
	}()

	srv := &http.Server{
		Addr:              listenAddr,
		Handler:           api.NewServer(st, rpcClient, allowedOrigins),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdownCtx)
	}()

	logger.Info("xpl-indexer started", "addr", listenAddr, "rpc", rpcURL)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		logger.Error("http server failed", "err", err)
		os.Exit(1)
	}
}
