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

func TestTrustProxyHeadersAndSpoofProtection(t *testing.T) {
	cfg := testCfg()
	cfg.TrustProxyHeaders = false
	fsNoTrust, err := NewFaucetServer(cfg, func(_ context.Context, _ string, _ int64) (string, error) {
		return "HASH", nil
	})
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest(http.MethodPost, "/", nil)
	r.RemoteAddr = "198.51.100.1:9999"
	r.Header.Set("X-Forwarded-For", "203.0.113.7")
	if got := fsNoTrust.clientIP(r); got != "198.51.100.1" {
		t.Fatalf("direct mode must ignore X-Forwarded-For, got %s", got)
	}

	cfg.TrustProxyHeaders = true
	fsTrust, err := NewFaucetServer(cfg, func(_ context.Context, _ string, _ int64) (string, error) {
		return "HASH", nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if got := fsTrust.clientIP(r); got != "203.0.113.7" {
		t.Fatalf("trusted proxy mode should extract X-Forwarded-For IP, got %s", got)
	}

	// Malformed X-Forwarded-For must fall back safely to RemoteAddr.
	r.Header.Set("X-Forwarded-For", "not-an-ip")
	if got := fsTrust.clientIP(r); got != "198.51.100.1" {
		t.Fatalf("malformed X-Forwarded-For must fall back to RemoteAddr, got %s", got)
	}
}

func TestPruneExpiredMapsPreventsUnboundedGrowth(t *testing.T) {
	cfg := testCfg()
	fs, err := NewFaucetServer(cfg, func(_ context.Context, _ string, _ int64) (string, error) {
		return "HASH", nil
	})
	if err != nil {
		t.Fatal(err)
	}
	old := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	for i := 0; i < 1050; i++ {
		fs.addrLast[string(rune(i))] = old
		fs.ipLast[string(rune(i))] = old
	}
	fs.pruneExpiredMapsLocked(old.Add(2 * time.Hour))
	if len(fs.addrLast) != 0 || len(fs.ipLast) != 0 {
		t.Fatalf("expected expired maps pruned, got addr=%d ip=%d", len(fs.addrLast), len(fs.ipLast))
	}
}
