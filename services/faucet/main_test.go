package main

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func testCfg() Config {
	return Config{
		NetworkMode:    "testnet",
		ChainID:        "xpl-testnet-1",
		Denom:          "uxpl",
		DripAmountUxpl: 10_000_000,
		FeeUxpl:        1_000,
		AddrCooldown:   time.Hour,
		IPCooldown:     10 * time.Second,
		DailyCapUxpl:   20_000_000,
		AllowedOrigins: map[string]bool{"http://127.0.0.1:5173": true},
	}
}

func TestMainnetGuardRefusesMainnet(t *testing.T) {
	cfg := testCfg()
	cfg.ChainID = "xpl-mainnet-1"
	if err := ValidateConfig(cfg); err == nil {
		t.Fatal("expected mainnet chain_id to be blocked")
	}

	cfg = testCfg()
	cfg.NetworkMode = "mainnet"
	if err := ValidateConfig(cfg); err == nil {
		t.Fatal("expected mainnet mode to be blocked")
	}
}

func TestFaucetValidationCooldownAndDailyCap(t *testing.T) {
	cfg := testCfg()
	now := time.Date(2026, 12, 22, 12, 0, 0, 0, time.UTC)
	fs, err := NewFaucetServer(cfg, func(_ context.Context, _ string, _ int64) (string, error) {
		return "TESTHASH123", nil
	})
	if err != nil {
		t.Fatal(err)
	}
	fs.nowFn = func() time.Time { return now }

	// Invalid address rejected
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/v1/faucet/request", bytes.NewBufferString(`{"address":"invalid1abc"}`))
	req.RemoteAddr = "1.2.3.4:1234"
	fs.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid address, got %d", rec.Code)
	}

	// Valid request succeeds
	validBody := `{"address":"xpl13lx64wy3pg26nnywymnaqvr870qa50semqmn20"}`
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/v1/faucet/request", bytes.NewBufferString(validBody))
	req.RemoteAddr = "1.2.3.4:1234"
	fs.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d body=%s", rec.Code, rec.Body.String())
	}

	// Address cooldown blocks repeat request
	now = now.Add(30 * time.Second)
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/v1/faucet/request", bytes.NewBufferString(validBody))
	req.RemoteAddr = "5.6.7.8:1234"
	fs.ServeHTTP(rec, req)
	if rec.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 cooldown, got %d", rec.Code)
	}

	// Second address consumes remaining daily cap
	bobBody := `{"address":"xpl1g68cpe5vaxj3erdrf7ej7cktch73lr2y2hj3lc"}`
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/v1/faucet/request", bytes.NewBufferString(bobBody))
	req.RemoteAddr = "9.9.9.9:1234"
	fs.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for second drip, got %d", rec.Code)
	}

	// Third request exceeds daily cap
	thirdBody := `{"address":"xpl1rhqcy2qx27ud3l4c542ysktt4k2mw7duwhr3cm"}`
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/v1/faucet/request", bytes.NewBufferString(thirdBody))
	req.RemoteAddr = "10.10.10.10:1234"
	fs.ServeHTTP(rec, req)
	if rec.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 daily cap, got %d", rec.Code)
	}
}
