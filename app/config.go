package app

import (
	"sync"

	"cosmossdk.io/math"
	sdk "github.com/cosmos/cosmos-sdk/types"
)

const (
	// AppName is the application identifier for XPL Network.
	AppName = "XPLApp"

	// DefaultChainID is the chain identifier for local development.
	DefaultChainID = "xpl-local-1"

	// BinaryName is the daemon binary name.
	BinaryName = "xpld"

	// BaseDenom is the smallest indivisible denomination of XPL Coin.
	// 1 XPL = 1,000,000 uxpl (exponent 6).
	BaseDenom = "uxpl"

	// DisplayDenom is the human-readable display ticker (subject to conflict verification; see ADR-0002).
	DisplayDenom = "XPL"

	// CoinExponent is the decimal conversion power between uxpl and XPL (10^6).
	CoinExponent = 6

	// DefaultMinGasPrices is the default minimum gas price in app.toml.
	DefaultMinGasPrices = "0.0025uxpl"

	// CoinType is the working SLIP-44 coin type (standard Cosmos 118 for wallet compatibility).
	CoinType uint32 = 118

	// Bech32PrefixAccAddr is the prefix for account addresses.
	Bech32PrefixAccAddr = "xpl"
	// Bech32PrefixAccPub is the prefix for account public keys.
	Bech32PrefixAccPub = "xplpub"
	// Bech32PrefixValAddr is the prefix for validator operator addresses.
	Bech32PrefixValAddr = "xplvaloper"
	// Bech32PrefixValPub is the prefix for validator operator public keys.
	Bech32PrefixValPub = "xplvaloperpub"
	// Bech32PrefixConsAddr is the prefix for consensus node addresses.
	Bech32PrefixConsAddr = "xplvalcons"
	// Bech32PrefixConsPub is the prefix for consensus node public keys.
	Bech32PrefixConsPub = "xplvalconspub"
)

var (
	configureOnce sync.Once
	sealOnce      sync.Once
)

// SetConfig configures the global Cosmos SDK config for XPL Network without sealing it.
// Safe to call multiple times (e.g., from tests and CLI initialization).
func SetConfig() {
	configureOnce.Do(func() {
		sdk.DefaultBondDenom = BaseDenom

		cfg := sdk.GetConfig()
		cfg.SetBech32PrefixForAccount(Bech32PrefixAccAddr, Bech32PrefixAccPub)
		cfg.SetBech32PrefixForValidator(Bech32PrefixValAddr, Bech32PrefixValPub)
		cfg.SetBech32PrefixForConsensusNode(Bech32PrefixConsAddr, Bech32PrefixConsPub)
		cfg.SetCoinType(CoinType)

		// Register base and display denominations (integer-precision LegacyDec factors).
		_ = sdk.RegisterDenom(BaseDenom, math.LegacyNewDecWithPrec(1, CoinExponent))
		_ = sdk.RegisterDenom(DisplayDenom, math.LegacyOneDec())
	})
}

// SetAndSealConfig configures and seals the global Cosmos SDK config.
// Should be called once during daemon CLI initialization.
func SetAndSealConfig() {
	SetConfig()
	sealOnce.Do(func() {
		sdk.GetConfig().Seal()
	})
}
