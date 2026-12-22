package app

import (
	"encoding/json"

	"cosmossdk.io/math"
	"github.com/cosmos/cosmos-sdk/codec"
	sdk "github.com/cosmos/cosmos-sdk/types"
	"github.com/cosmos/cosmos-sdk/x/bank"
	banktypes "github.com/cosmos/cosmos-sdk/x/bank/types"
	"github.com/cosmos/cosmos-sdk/x/gov"
	govclient "github.com/cosmos/cosmos-sdk/x/gov/client"
	govtypes "github.com/cosmos/cosmos-sdk/x/gov/types"
	govv1 "github.com/cosmos/cosmos-sdk/x/gov/types/v1"
	"github.com/cosmos/cosmos-sdk/x/mint"
	minttypes "github.com/cosmos/cosmos-sdk/x/mint/types"
	"github.com/cosmos/cosmos-sdk/x/staking"
	stakingtypes "github.com/cosmos/cosmos-sdk/x/staking/types"
)

// GenesisState represents the blockchain genesis state keyed by module name.
type GenesisState map[string]json.RawMessage

// DefaultXPLDenomMetadata returns the canonical x/bank metadata for XPL Coin.
func DefaultXPLDenomMetadata() banktypes.Metadata {
	return banktypes.Metadata{
		Description: "The native staking, fee, and governance coin of XPL Network (working ticker; see ADR-0002).",
		Base:        BaseDenom,
		Display:     DisplayDenom,
		Name:        "XPL Coin",
		Symbol:      DisplayDenom,
		DenomUnits: []*banktypes.DenomUnit{
			{
				Denom:    BaseDenom,
				Exponent: 0,
				Aliases:  []string{"microxpl"},
			},
			{
				Denom:    DisplayDenom,
				Exponent: CoinExponent,
				Aliases:  []string{"xpl"},
			},
		},
	}
}

// NewDefaultGenesisState returns a module default genesis customized for XPL Network:
//   - Native denomination: uxpl (1 XPL = 1,000,000 uxpl)
//   - Staking bond denom: uxpl
//   - Mint denom: uxpl, inflation DISABLED (0%) by default (ADR-0003)
//   - Governance deposits: 10 XPL (standard) / 50 XPL (expedited) in uxpl
func NewDefaultGenesisState(appCodec codec.JSONCodec, gs GenesisState) GenesisState {
	if gs == nil {
		gs = make(GenesisState)
	}

	// Configure x/bank denom metadata.
	bankState := banktypes.DefaultGenesisState()
	bankState.DenomMetadata = []banktypes.Metadata{DefaultXPLDenomMetadata()}
	gs[banktypes.ModuleName] = appCodec.MustMarshalJSON(bankState)

	// Configure x/staking bond denom.
	stakingState := stakingtypes.DefaultGenesisState()
	stakingState.Params.BondDenom = BaseDenom
	gs[stakingtypes.ModuleName] = appCodec.MustMarshalJSON(stakingState)

	// Configure x/mint with inflation DISABLED (0%) by default.
	mintState := minttypes.DefaultGenesisState()
	mintState.Minter.Inflation = math.LegacyZeroDec()
	mintState.Params.MintDenom = BaseDenom
	mintState.Params.InflationMin = math.LegacyZeroDec()
	mintState.Params.InflationMax = math.LegacyZeroDec()
	mintState.Params.InflationRateChange = math.LegacyZeroDec()
	gs[minttypes.ModuleName] = appCodec.MustMarshalJSON(mintState)

	// Configure x/gov deposits in uxpl.
	govState := govv1.DefaultGenesisState()
	if govState.Params != nil {
		govState.Params.MinDeposit = sdk.NewCoins(sdk.NewInt64Coin(BaseDenom, 10_000_000))          // 10 XPL
		govState.Params.ExpeditedMinDeposit = sdk.NewCoins(sdk.NewInt64Coin(BaseDenom, 50_000_000)) // 50 XPL
	}
	gs[govtypes.ModuleName] = appCodec.MustMarshalJSON(govState)

	return gs
}

// xplBankBasic overrides DefaultGenesis so `xpld init` emits XPL bank metadata automatically.
type xplBankBasic struct{ bank.AppModuleBasic }

func (xplBankBasic) DefaultGenesis(cdc codec.JSONCodec) json.RawMessage {
	state := banktypes.DefaultGenesisState()
	state.DenomMetadata = []banktypes.Metadata{DefaultXPLDenomMetadata()}
	return cdc.MustMarshalJSON(state)
}

// xplStakingBasic overrides DefaultGenesis so `xpld init` uses uxpl as bond_denom.
type xplStakingBasic struct{ staking.AppModuleBasic }

func (xplStakingBasic) DefaultGenesis(cdc codec.JSONCodec) json.RawMessage {
	state := stakingtypes.DefaultGenesisState()
	state.Params.BondDenom = BaseDenom
	return cdc.MustMarshalJSON(state)
}

// xplMintBasic overrides DefaultGenesis so `xpld init` disables inflation by default (ADR-0003).
type xplMintBasic struct{ mint.AppModuleBasic }

func (xplMintBasic) DefaultGenesis(cdc codec.JSONCodec) json.RawMessage {
	state := minttypes.DefaultGenesisState()
	state.Minter.Inflation = math.LegacyZeroDec()
	state.Params.MintDenom = BaseDenom
	state.Params.InflationMin = math.LegacyZeroDec()
	state.Params.InflationMax = math.LegacyZeroDec()
	state.Params.InflationRateChange = math.LegacyZeroDec()
	return cdc.MustMarshalJSON(state)
}

// xplGovBasic overrides DefaultGenesis so `xpld init` uses uxpl governance deposits.
type xplGovBasic struct{ gov.AppModuleBasic }

func newXPLGovBasic() xplGovBasic {
	return xplGovBasic{AppModuleBasic: gov.NewAppModuleBasic([]govclient.ProposalHandler{})}
}

func (xplGovBasic) DefaultGenesis(cdc codec.JSONCodec) json.RawMessage {
	state := govv1.DefaultGenesisState()
	if state.Params != nil {
		state.Params.MinDeposit = sdk.NewCoins(sdk.NewInt64Coin(BaseDenom, 10_000_000))          // 10 XPL
		state.Params.ExpeditedMinDeposit = sdk.NewCoins(sdk.NewInt64Coin(BaseDenom, 50_000_000)) // 50 XPL
	}
	return cdc.MustMarshalJSON(state)
}
