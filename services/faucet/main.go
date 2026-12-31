package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

var xplAddrRe = regexp.MustCompile(`^xpl1[02-9ac-hj-np-z]{38}$`)

// Config controls the testnet-only faucet.
type Config struct {
	NetworkMode       string
	ChainID           string
	Denom             string
	DripAmountUxpl    int64
	FeeUxpl           int64
	AddrCooldown      time.Duration
	IPCooldown        time.Duration
	DailyCapUxpl      int64
	NodeRPC           string
	BinaryPath        string
	HomeDir           string
	KeyName           string
	KeyringBackend    string
	ListenAddr        string
	AllowedOrigins    map[string]bool
	CaptchaSecret     string
	CaptchaVerifyURL  string
	TrustProxyHeaders bool
	DryRun            bool
}

type RequestRecord struct {
	ID         string    `json:"id"`
	Address    string    `json:"address"`
	AmountUxpl string    `json:"amount_uxpl"`
	Denom      string    `json:"denom"`
	Status     string    `json:"status"`
	TxHash     string    `json:"tx_hash,omitempty"`
	Message    string    `json:"message,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
}

type Dispatcher func(ctx context.Context, addr string, amountUxpl int64) (string, error)

type FaucetServer struct {
	cfg        Config
	dispatch   Dispatcher
	mu         sync.Mutex
	addrLast   map[string]time.Time
	ipLast     map[string]time.Time
	dayKey     string
	dayTotal   int64
	history    []RequestRecord
	seq        int64
	mux        *http.ServeMux
	nowFn      func() time.Time
	httpClient *http.Client
}

// ValidateConfig enforces hard safety rules so the faucet can never run against mainnet.
func ValidateConfig(cfg Config) error {
	mode := strings.ToLower(strings.TrimSpace(cfg.NetworkMode))
	if mode != "testnet" && mode != "localnet" {
		return fmt.Errorf("faucet refused to start: FAUCET_NETWORK_MODE must be 'testnet' or 'localnet', got %q", cfg.NetworkMode)
	}
	cid := strings.ToLower(cfg.ChainID)
	if strings.Contains(cid, "mainnet") {
		return fmt.Errorf("faucet refused to start: chain ID %q appears to be a mainnet", cfg.ChainID)
	}
	if cfg.DripAmountUxpl <= 0 || cfg.DailyCapUxpl < cfg.DripAmountUxpl {
		return errors.New("invalid drip amount or daily cap configuration")
	}
	return nil
}

func NewFaucetServer(cfg Config, dispatch Dispatcher) (*FaucetServer, error) {
	if err := ValidateConfig(cfg); err != nil {
		return nil, err
	}
	fs := &FaucetServer{
		cfg:        cfg,
		dispatch:   dispatch,
		addrLast:   make(map[string]time.Time),
		ipLast:     make(map[string]time.Time),
		history:    make([]RequestRecord, 0, 50),
		mux:        http.NewServeMux(),
		nowFn:      func() time.Time { return time.Now().UTC() },
		httpClient: &http.Client{Timeout: 5 * time.Second},
	}
	fs.mux.HandleFunc("GET /health", fs.handleHealth)
	fs.mux.HandleFunc("GET /api/v1/faucet/status", fs.handleStatus)
	fs.mux.HandleFunc("GET /api/v1/faucet/history", fs.handleHistory)
	fs.mux.HandleFunc("POST /api/v1/faucet/request", fs.handleRequest)
	return fs, nil
}

func (f *FaucetServer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("Referrer-Policy", "no-referrer")

	origin := r.Header.Get("Origin")
	if origin != "" && f.cfg.AllowedOrigins[origin] {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Vary", "Origin")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
	}
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	f.mux.ServeHTTP(w, r)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func (f *FaucetServer) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":       "ok",
		"network_mode": f.cfg.NetworkMode,
		"chain_id":     f.cfg.ChainID,
		"warning":      "Testnet faucet tokens have zero guaranteed monetary value.",
	})
}

func (f *FaucetServer) handleStatus(w http.ResponseWriter, _ *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	today := f.nowFn().Format("2006-01-02")
	spent := int64(0)
	if f.dayKey == today {
		spent = f.dayTotal
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"status":              "online",
		"network_mode":        f.cfg.NetworkMode,
		"chain_id":            f.cfg.ChainID,
		"denom":               f.cfg.Denom,
		"drip_amount_uxpl":    strconv.FormatInt(f.cfg.DripAmountUxpl, 10),
		"address_cooldown_s":  int64(f.cfg.AddrCooldown.Seconds()),
		"ip_cooldown_s":       int64(f.cfg.IPCooldown.Seconds()),
		"daily_cap_uxpl":      strconv.FormatInt(f.cfg.DailyCapUxpl, 10),
		"daily_spent_uxpl":    strconv.FormatInt(spent, 10),
		"captcha_required":    f.cfg.CaptchaSecret != "",
		"dry_run":             f.cfg.DryRun,
		"no_value_disclaimer": "Faucet coins are strictly for testing and have no monetary value.",
	})
}

func (f *FaucetServer) handleHistory(w http.ResponseWriter, _ *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := make([]RequestRecord, len(f.history))
	copy(out, f.history)
	writeJSON(w, http.StatusOK, map[string]any{"items": out})
}

func (f *FaucetServer) clientIP(r *http.Request) string {
	// Only trust X-Forwarded-For when explicitly deployed behind a hardened reverse proxy
	// (Caddy/Nginx). Prevents IP-spoofing rate-limit bypass on direct connections.
	if f.cfg.TrustProxyHeaders {
		if xff := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); xff != "" {
			first := strings.TrimSpace(strings.Split(xff, ",")[0])
			if parsed := net.ParseIP(first); parsed != nil {
				return parsed.String()
			}
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil {
		return host
	}
	return r.RemoteAddr
}

func (f *FaucetServer) pruneExpiredMapsLocked(now time.Time) {
	if len(f.addrLast) > 1000 {
		for k, ts := range f.addrLast {
			if now.Sub(ts) >= f.cfg.AddrCooldown {
				delete(f.addrLast, k)
			}
		}
	}
	if len(f.ipLast) > 1000 {
		for k, ts := range f.ipLast {
			if now.Sub(ts) >= f.cfg.IPCooldown {
				delete(f.ipLast, k)
			}
		}
	}
}

func (f *FaucetServer) verifyCaptcha(ctx context.Context, token, ip string) bool {
	if f.cfg.CaptchaSecret == "" {
		return true
	}
	if strings.TrimSpace(token) == "" {
		return false
	}
	body, _ := json.Marshal(map[string]string{
		"secret":   f.cfg.CaptchaSecret,
		"response": token,
		"remoteip": ip,
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, f.cfg.CaptchaVerifyURL, bytes.NewReader(body))
	if err != nil {
		return false
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := f.httpClient.Do(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	var parsed struct {
		Success bool `json:"success"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return false
	}
	return parsed.Success
}

func (f *FaucetServer) handleRequest(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	var req struct {
		Address      string `json:"address"`
		CaptchaToken string `json:"captcha_token"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid JSON request body"})
		return
	}
	addr := strings.TrimSpace(req.Address)
	if !xplAddrRe.MatchString(addr) {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid XPL account address (expected xpl1…)"})
		return
	}

	ip := f.clientIP(r)
	if !f.verifyCaptcha(r.Context(), req.CaptchaToken, ip) {
		writeJSON(w, http.StatusForbidden, map[string]any{"error": "CAPTCHA verification failed"})
		return
	}

	now := f.nowFn()
	today := now.Format("2006-01-02")

	f.mu.Lock()
	f.pruneExpiredMapsLocked(now)
	if f.dayKey != today {
		f.dayKey = today
		f.dayTotal = 0
	}
	if last, ok := f.addrLast[addr]; ok && now.Sub(last) < f.cfg.AddrCooldown {
		wait := int(f.cfg.AddrCooldown.Seconds() - now.Sub(last).Seconds())
		f.mu.Unlock()
		writeJSON(w, http.StatusTooManyRequests, map[string]any{"error": fmt.Sprintf("address cooldown active; retry in %ds", wait)})
		return
	}
	if last, ok := f.ipLast[ip]; ok && now.Sub(last) < f.cfg.IPCooldown {
		wait := int(f.cfg.IPCooldown.Seconds() - now.Sub(last).Seconds())
		f.mu.Unlock()
		writeJSON(w, http.StatusTooManyRequests, map[string]any{"error": fmt.Sprintf("rate limit active; retry in %ds", wait)})
		return
	}
	if f.dayTotal+f.cfg.DripAmountUxpl > f.cfg.DailyCapUxpl {
		f.mu.Unlock()
		writeJSON(w, http.StatusTooManyRequests, map[string]any{"error": "daily faucet distribution limit reached"})
		return
	}
	// Reserve quota before dispatch to prevent concurrent double-drain.
	f.addrLast[addr] = now
	f.ipLast[ip] = now
	f.dayTotal += f.cfg.DripAmountUxpl
	f.seq++
	recID := fmt.Sprintf("req-%d", f.seq)
	f.mu.Unlock()

	txHash, err := f.dispatch(r.Context(), addr, f.cfg.DripAmountUxpl)
	rec := RequestRecord{
		ID:         recID,
		Address:    addr,
		AmountUxpl: strconv.FormatInt(f.cfg.DripAmountUxpl, 10),
		Denom:      f.cfg.Denom,
		CreatedAt:  now,
	}
	if err != nil {
		// Refund quota on failed broadcast.
		f.mu.Lock()
		delete(f.addrLast, addr)
		delete(f.ipLast, ip)
		f.dayTotal -= f.cfg.DripAmountUxpl
		rec.Status = "failed"
		rec.Message = "faucet transfer failed"
		f.prependHistory(rec)
		f.mu.Unlock()
		slog.Error("faucet dispatch failed", "address", addr, "err", err)
		writeJSON(w, http.StatusBadGateway, map[string]any{"error": "failed to broadcast faucet transfer"})
		return
	}

	rec.Status = "submitted"
	rec.TxHash = txHash
	f.mu.Lock()
	f.prependHistory(rec)
	f.mu.Unlock()
	slog.Info("faucet transfer submitted", "id", rec.ID, "address", addr, "amount_uxpl", rec.AmountUxpl, "tx_hash", txHash)
	writeJSON(w, http.StatusOK, rec)
}

func (f *FaucetServer) prependHistory(rec RequestRecord) {
	f.history = append([]RequestRecord{rec}, f.history...)
	if len(f.history) > 50 {
		f.history = f.history[:50]
	}
}

func cliDispatcher(cfg Config) Dispatcher {
	return func(ctx context.Context, addr string, amountUxpl int64) (string, error) {
		if cfg.DryRun {
			return "DRYRUN_NO_TX_BROADCAST", nil
		}
		execCtx, cancel := context.WithTimeout(ctx, 25*time.Second)
		defer cancel()
		cmd := exec.CommandContext(execCtx, cfg.BinaryPath,
			"tx", "bank", "send", cfg.KeyName, addr,
			fmt.Sprintf("%d%s", amountUxpl, cfg.Denom),
			"--chain-id", cfg.ChainID,
			"--node", cfg.NodeRPC,
			"--home", cfg.HomeDir,
			"--keyring-backend", cfg.KeyringBackend,
			"--gas", "200000",
			"--fees", fmt.Sprintf("%d%s", cfg.FeeUxpl, cfg.Denom),
			"--broadcast-mode", "sync",
			"--yes",
			"-o", "json",
		)
		var stdout, stderr bytes.Buffer
		cmd.Stdout = &stdout
		cmd.Stderr = &stderr
		if err := cmd.Run(); err != nil {
			return "", fmt.Errorf("xpld tx failed: %w: %s", err, strings.TrimSpace(stderr.String()))
		}
		var parsed struct {
			Code   int    `json:"code"`
			TxHash string `json:"txhash"`
		}
		rawOut := stdout.Bytes()
		if idx := bytes.IndexByte(rawOut, '{'); idx >= 0 {
			rawOut = rawOut[idx:]
		}
		if err := json.Unmarshal(rawOut, &parsed); err != nil {
			return "", fmt.Errorf("parse tx output: %w", err)
		}
		if parsed.Code != 0 {
			return "", fmt.Errorf("tx rejected with code %d", parsed.Code)
		}
		return parsed.TxHash, nil
	}
}

func envOr(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

func envInt64(k string, def int64) int64 {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		if n, err := strconv.ParseInt(v, 10, 64); err == nil {
			return n
		}
	}
	return def
}

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))

	origins := make(map[string]bool)
	for _, o := range strings.Split(envOr("ALLOWED_ORIGINS", "http://127.0.0.1:5173"), ",") {
		if o = strings.TrimSpace(o); o != "" {
			origins[o] = true
		}
	}

	cfg := Config{
		NetworkMode:       envOr("FAUCET_NETWORK_MODE", "testnet"),
		ChainID:           envOr("CHAIN_ID", "xpl-testnet-1"),
		Denom:             envOr("DENOM", "uxpl"),
		DripAmountUxpl:    envInt64("DRIP_AMOUNT_UXPL", 10_000_000), // 10 XPL
		FeeUxpl:           envInt64("FEE_UXPL", 1_000),              // 0.001 XPL
		AddrCooldown:      time.Duration(envInt64("ADDR_COOLDOWN_SECONDS", 3600)) * time.Second,
		IPCooldown:        time.Duration(envInt64("IP_COOLDOWN_SECONDS", 60)) * time.Second,
		DailyCapUxpl:      envInt64("DAILY_CAP_UXPL", 1_000_000_000), // 1,000 XPL/day
		NodeRPC:           envOr("XPL_NODE_RPC", "tcp://127.0.0.1:26657"),
		BinaryPath:        envOr("XPLD_BINARY", "xpld"),
		HomeDir:           envOr("XPLD_HOME", "/data/faucet"),
		KeyName:           envOr("FAUCET_KEY_NAME", "faucet"),
		KeyringBackend:    envOr("KEYRING_BACKEND", "file"),
		ListenAddr:        envOr("LISTEN_ADDR", "127.0.0.1:8081"),
		AllowedOrigins:    origins,
		CaptchaSecret:     os.Getenv("CAPTCHA_SECRET_KEY"),
		CaptchaVerifyURL:  envOr("CAPTCHA_VERIFY_URL", "https://challenges.cloudflare.com/turnstile/v0/siteverify"),
		TrustProxyHeaders: strings.EqualFold(os.Getenv("TRUST_PROXY_HEADERS"), "true"),
		DryRun:            strings.EqualFold(os.Getenv("FAUCET_DRY_RUN"), "true"),
	}

	fs, err := NewFaucetServer(cfg, cliDispatcher(cfg))
	if err != nil {
		slog.Error("startup blocked", "err", err)
		os.Exit(1)
	}

	srv := &http.Server{
		Addr:              cfg.ListenAddr,
		Handler:           fs,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      45 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdownCtx)
	}()

	slog.Info("xpl-faucet started", "addr", cfg.ListenAddr, "chain_id", cfg.ChainID, "mode", cfg.NetworkMode, "dry_run", cfg.DryRun)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		slog.Error("server failed", "err", err)
		os.Exit(1)
	}
}
