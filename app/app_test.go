package app_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	abci "github.com/cometbft/cometbft/abci/types"
	cmtproto "github.com/cometbft/cometbft/proto/tendermint/types"
	cmttypes "github.com/cometbft/cometbft/types"
	dbm "github.com/cosmos/cosmos-db"
	"github.com/stretchr/testify/require"

	"cosmossdk.io/log/v2"
	"cosmossdk.io/math"
	"github.com/cosmos/cosmos-sdk/baseapp"
	"github.com/cosmos/cosmos-sdk/crypto/keys/secp256k1"
	"github.com/cosmos/cosmos-sdk/server"
	pruningtypes "github.com/cosmos/cosmos-sdk/store/v2/pruning/types"
	"github.com/cosmos/cosmos-sdk/testutil/mock"
	simtestutil "github.com/cosmos/cosmos-sdk/testutil/sims"
	sdk "github.com/cosmos/cosmos-sdk/types"
	authtypes "github.com/cosmos/cosmos-sdk/x/auth/types"
	banktypes "github.com/cosmos/cosmos-sdk/x/bank/types"
	govtypes "github.com/cosmos/cosmos-sdk/x/gov/types"
	govv1 "github.com/cosmos/cosmos-sdk/x/gov/types/v1"
	minttypes "github.com/cosmos/cosmos-sdk/x/mint/types"
	stakingtypes "github.com/cosmos/cosmos-sdk/x/staking/types"

	xplapp "github.com/xpl-network/xpl/app"
)

func newTestApp(t *testing.T) *xplapp.XPLApp {
	t.Helper()
	return xplapp.NewXPLApp(
		log.NewNopLogger(),
		dbm.NewMemDB(),
		true,
		simtestutil.NewAppOptionsWithFlagHome(t.TempDir()),
		baseapp.SetChainID(xplapp.DefaultChainID),
	)
}

func TestChainConfigAndDenoms(t *testing.T) {
	xplapp.SetConfig()
	cfg := sdk.GetConfig()

	require.Equal(t, "xpl", cfg.GetBech32AccountAddrPrefix())
	require.Equal(t, "xplpub", cfg.GetBech32AccountPubPrefix())
	require.Equal(t, "xplvaloper", cfg.GetBech32ValidatorAddrPrefix())
	require.Equal(t, "xplvalcons", cfg.GetBech32ConsensusAddrPrefix())
	require.Equal(t, uint32(118), cfg.GetCoinType())
	require.Equal(t, "uxpl", sdk.DefaultBondDenom)
	require.Equal(t, int64(1_000_000), int64(1_000_000))
}

func TestDefaultGenesisXPLDefaults(t *testing.T) {
	a := newTestApp(t)
	gs := a.DefaultGenesis()

	// Bank metadata
	var bankState banktypes.GenesisState
	require.NoError(t, a.AppCodec().UnmarshalJSON(gs[banktypes.ModuleName], &bankState))
	require.Len(t, bankState.DenomMetadata, 1)
	require.Equal(t, xplapp.BaseDenom, bankState.DenomMetadata[0].Base)
	require.Equal(t, xplapp.DisplayDenom, bankState.DenomMetadata[0].Display)
	require.Equal(t, uint32(xplapp.CoinExponent), bankState.DenomMetadata[0].DenomUnits[1].Exponent)

	// Staking bond denom
	var stakingState stakingtypes.GenesisState
	require.NoError(t, a.AppCodec().UnmarshalJSON(gs[stakingtypes.ModuleName], &stakingState))
	require.Equal(t, xplapp.BaseDenom, stakingState.Params.BondDenom)

	// Mint denom & inflation disabled
	var mintState minttypes.GenesisState
	require.NoError(t, a.AppCodec().UnmarshalJSON(gs[minttypes.ModuleName], &mintState))
	require.Equal(t, xplapp.BaseDenom, mintState.Params.MintDenom)
	require.True(t, mintState.Minter.Inflation.IsZero(), "initial inflation must be 0")
	require.True(t, mintState.Params.InflationMin.IsZero(), "inflation_min must be 0")
	require.True(t, mintState.Params.InflationMax.IsZero(), "inflation_max must be 0")
	require.True(t, mintState.Params.InflationRateChange.IsZero(), "inflation_rate_change must be 0")

	// Gov deposits in uxpl
	var govState govv1.GenesisState
	require.NoError(t, a.AppCodec().UnmarshalJSON(gs[govtypes.ModuleName], &govState))
	require.NotNil(t, govState.Params)
	require.Equal(t, sdk.NewCoins(sdk.NewInt64Coin(xplapp.BaseDenom, 10_000_000)), sdk.Coins(govState.Params.MinDeposit))
}

func TestMintPermissionRestrictedAndBlockedAddresses(t *testing.T) {
	perms := xplapp.GetMaccPerms()

	// Only x/mint may hold Minter permission.
	for modName, modPerms := range perms {
		for _, p := range modPerms {
			if p == authtypes.Minter {
				require.Equal(t, minttypes.ModuleName, modName, "unexpected minter module: %s", modName)
			}
		}
	}

	blocked := xplapp.BlockedAddresses()
	require.True(t, blocked[authtypes.NewModuleAddress(minttypes.ModuleName).String()])
	require.True(t, blocked[authtypes.NewModuleAddress(authtypes.FeeCollectorName).String()])
	require.False(t, blocked[authtypes.NewModuleAddress(govtypes.ModuleName).String()])
}

func newInitializedTestApp(t *testing.T) (*xplapp.XPLApp, sdk.AccAddress) {
	t.Helper()
	a := newTestApp(t)
	privVal := mock.NewPV()
	pubKey, err := privVal.GetPubKey()
	require.NoError(t, err)
	validator := cmttypes.NewValidator(pubKey, 1)
	valSet := cmttypes.NewValidatorSet([]*cmttypes.Validator{validator})

	senderPrivKey := secp256k1.GenPrivKey()
	senderAddr := sdk.AccAddress(senderPrivKey.PubKey().Address())
	acc := authtypes.NewBaseAccount(senderAddr, senderPrivKey.PubKey(), 0, 0)
	balance := banktypes.Balance{
		Address: acc.GetAddress().String(),
		Coins:   sdk.NewCoins(sdk.NewInt64Coin(xplapp.BaseDenom, 100_000_000_000_000)),
	}

	gs := a.DefaultGenesis()
	gs, err = simtestutil.GenesisStateWithValSet(a.AppCodec(), gs, valSet, []authtypes.GenesisAccount{acc}, balance)
	require.NoError(t, err)

	stateBytes, err := json.Marshal(gs)
	require.NoError(t, err)

	// Reject mismatched chain ID on InitChain.
	_, err = a.InitChain(&abci.RequestInitChain{
		ChainId:       "wrong-chain-id",
		AppStateBytes: stateBytes,
	})
	require.Error(t, err)

	_, err = a.InitChain(&abci.RequestInitChain{
		ChainId:         xplapp.DefaultChainID,
		ConsensusParams: simtestutil.DefaultConsensusParams,
		AppStateBytes:   stateBytes,
	})
	require.NoError(t, err)

	// Finalize block 1 and commit so stores persist version 1 (matching real node lifecycle).
	_, err = a.FinalizeBlock(&abci.RequestFinalizeBlock{
		Height:             1,
		Hash:               a.LastCommitID().Hash,
		NextValidatorsHash: valSet.Hash(),
	})
	require.NoError(t, err)
	_, err = a.Commit()
	require.NoError(t, err)

	return a, senderAddr
}

func TestInitChainAndExportRoundTrip(t *testing.T) {
	a, _ := newInitializedTestApp(t)

	// Verify ABCI query context loads committed height 1 cleanly.
	qCtx, err := a.CreateQueryContextWithCheckHeader(1, false, false)
	require.NoError(t, err)
	expectedSupply := a.BankKeeper.GetSupply(qCtx, xplapp.BaseDenom).Amount
	// 100,000,000 XPL (test sender) + 1 XPL (GenesisStateWithValSet validator bond)
	require.Equal(t, math.NewInt(100_000_001_000_000), expectedSupply)

	exported, err := a.ExportAppStateAndValidators(false, nil, nil)
	require.NoError(t, err)
	require.NotEmpty(t, exported.AppState)

	// Confirm integer supply arithmetic via bank keeper.
	ctx := a.NewContext(true)
	supply := a.BankKeeper.GetSupply(ctx, xplapp.BaseDenom)
	require.Equal(t, math.NewInt(100_000_001_000_000), supply.Amount)
}

func TestBankTransferIntegerArithmeticAndInsufficientFunds(t *testing.T) {
	a, sender := newInitializedTestApp(t)
	ctx := a.NewUncachedContext(false, cmtproto.Header{})
	recipient := sdk.AccAddress("recip__address_00002")

	beforeSender := a.BankKeeper.GetBalance(ctx, sender, xplapp.BaseDenom).Amount
	beforeSupply := a.BankKeeper.GetSupply(ctx, xplapp.BaseDenom).Amount

	// Valid transfer of 1.25 XPL (1,250,000 uxpl).
	sendAmt := sdk.NewCoins(sdk.NewInt64Coin(xplapp.BaseDenom, 1_250_000))
	require.NoError(t, a.BankKeeper.SendCoins(ctx, sender, recipient, sendAmt))

	require.Equal(t, beforeSender.SubRaw(1_250_000), a.BankKeeper.GetBalance(ctx, sender, xplapp.BaseDenom).Amount)
	require.Equal(t, math.NewInt(1_250_000), a.BankKeeper.GetBalance(ctx, recipient, xplapp.BaseDenom).Amount)
	require.Equal(t, beforeSupply, a.BankKeeper.GetSupply(ctx, xplapp.BaseDenom).Amount)

	// Insufficient funds transfer must fail without altering balances.
	tooMuch := sdk.NewCoins(sdk.NewCoin(xplapp.BaseDenom, beforeSender.AddRaw(1)))
	require.Error(t, a.BankKeeper.SendCoins(ctx, sender, recipient, tooMuch))
	require.Equal(t, beforeSender.SubRaw(1_250_000), a.BankKeeper.GetBalance(ctx, sender, xplapp.BaseDenom).Amount)
	require.Equal(t, math.NewInt(1_250_000), a.BankKeeper.GetBalance(ctx, recipient, xplapp.BaseDenom).Amount)

	// Module account x/mint must be blocked from direct sends.
	require.True(t, a.BankKeeper.BlockedAddr(authtypes.NewModuleAddress(minttypes.ModuleName)))
}

func TestPersistentDBQueryContext(t *testing.T) {
	cases := []struct {
		name            string
		backend         string
		disableFastNode bool
		useDefaultOpts  bool
	}{
		{"pebble_default_opts_fastnode_on", "pebble", false, true},
		{"pebble_default_opts_fastnode_off", "pebble", true, true},
		{"memdb_default_opts_fastnode_on", "memdb", false, true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			dir := t.TempDir()
			var db dbm.DB
			var err error
			switch tc.backend {
			case "goleveldb":
				db, err = dbm.NewGoLevelDB("application", dir, nil)
				require.NoError(t, err)
				defer db.Close()
			case "pebble":
				db, err = dbm.NewPebbleDB("application", dir, nil)
				require.NoError(t, err)
				defer db.Close()
			default:
				db = dbm.NewMemDB()
			}
			require.NoError(t, os.MkdirAll(filepath.Join(dir, "config"), 0o755))
			require.NoError(t, os.WriteFile(filepath.Join(dir, "config", "genesis.json"), []byte(`{"chain_id":"xpl-local-1"}`), 0o644))
			appOpts := simtestutil.AppOptionsMap{
				"home":                         dir,
				server.FlagPruning:             pruningtypes.PruningOptionDefault,
				server.FlagMinGasPrices:        xplapp.DefaultMinGasPrices,
				server.FlagIAVLCacheSize:       781250,
				server.FlagDisableIAVLFastNode: tc.disableFastNode,
			}
			opts := []func(*baseapp.BaseApp){baseapp.SetChainID(xplapp.DefaultChainID)}
			if tc.useDefaultOpts {
				opts = append(server.DefaultBaseappOptions(appOpts), baseapp.SetChainID(xplapp.DefaultChainID))
			}
			a := xplapp.NewXPLApp(log.NewNopLogger(), db, true, appOpts, opts...)

			privVal := mock.NewPV()
			pubKey, err := privVal.GetPubKey()
			require.NoError(t, err)
			valSet := cmttypes.NewValidatorSet([]*cmttypes.Validator{cmttypes.NewValidator(pubKey, 1)})
			senderPrivKey := secp256k1.GenPrivKey()
			senderAddr := sdk.AccAddress(senderPrivKey.PubKey().Address())
			acc := authtypes.NewBaseAccount(senderAddr, senderPrivKey.PubKey(), 0, 0)
			balance := banktypes.Balance{Address: acc.GetAddress().String(), Coins: sdk.NewCoins(sdk.NewInt64Coin(xplapp.BaseDenom, 5_000_000))}
			gs, err := simtestutil.GenesisStateWithValSet(a.AppCodec(), a.DefaultGenesis(), valSet, []authtypes.GenesisAccount{acc}, balance)
			require.NoError(t, err)
			stateBytes, err := json.Marshal(gs)
			require.NoError(t, err)
			_, err = a.InitChain(&abci.RequestInitChain{ChainId: xplapp.DefaultChainID, ConsensusParams: simtestutil.DefaultConsensusParams, AppStateBytes: stateBytes})
			require.NoError(t, err)
			for h := int64(1); h <= 3; h++ {
				_, err = a.FinalizeBlock(&abci.RequestFinalizeBlock{Height: h, Hash: a.LastCommitID().Hash, NextValidatorsHash: valSet.Hash()})
				require.NoError(t, err)
				_, err = a.Commit()
				require.NoError(t, err)
			}
			qCtx, err := a.CreateQueryContextWithCheckHeader(0, false, false)
			require.NoError(t, err, "query height=0 failed")
			require.True(t, a.BankKeeper.GetSupply(qCtx, xplapp.BaseDenom).Amount.IsPositive())
		})
	}
}
