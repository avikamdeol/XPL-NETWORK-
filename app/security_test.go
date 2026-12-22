package app_test

import (
	"encoding/json"
	"testing"

	abci "github.com/cometbft/cometbft/abci/types"
	cmttypes "github.com/cometbft/cometbft/types"
	dbm "github.com/cosmos/cosmos-db"
	"github.com/stretchr/testify/require"

	"cosmossdk.io/log/v2"
	"cosmossdk.io/math"
	"github.com/cosmos/cosmos-sdk/baseapp"
	"github.com/cosmos/cosmos-sdk/client/tx"
	"github.com/cosmos/cosmos-sdk/crypto/keys/secp256k1"
	cryptotypes "github.com/cosmos/cosmos-sdk/crypto/types"
	simtestutil "github.com/cosmos/cosmos-sdk/testutil/sims"
	sdk "github.com/cosmos/cosmos-sdk/types"
	"github.com/cosmos/cosmos-sdk/types/tx/signing"
	authsigning "github.com/cosmos/cosmos-sdk/x/auth/signing"
	authtypes "github.com/cosmos/cosmos-sdk/x/auth/types"
	banktypes "github.com/cosmos/cosmos-sdk/x/bank/types"
	distrtypes "github.com/cosmos/cosmos-sdk/x/distribution/types"
	govtypes "github.com/cosmos/cosmos-sdk/x/gov/types"
	minttypes "github.com/cosmos/cosmos-sdk/x/mint/types"

	xplapp "github.com/xpl-network/xpl/app"
)

func setupSecurityApp(t *testing.T) (*xplapp.XPLApp, *secp256k1.PrivKey, sdk.AccAddress, *cmttypes.ValidatorSet) {
	t.Helper()
	db := dbm.NewMemDB()
	appOpts := simtestutil.NewAppOptionsWithFlagHome(t.TempDir())
	a := xplapp.NewXPLApp(
		log.NewNopLogger(),
		db,
		true,
		appOpts,
		baseapp.SetChainID(xplapp.DefaultChainID),
		baseapp.SetMinGasPrices(xplapp.DefaultMinGasPrices),
	)

	privVal := cmttypes.NewMockPV()
	pubKey, err := privVal.GetPubKey()
	require.NoError(t, err)
	valSet := cmttypes.NewValidatorSet([]*cmttypes.Validator{cmttypes.NewValidator(pubKey, 1)})

	senderPriv := secp256k1.GenPrivKey()
	senderAddr := sdk.AccAddress(senderPriv.PubKey().Address())
	acc := authtypes.NewBaseAccount(senderAddr, senderPriv.PubKey(), 0, 0)
	balance := banktypes.Balance{
		Address: senderAddr.String(),
		Coins:   sdk.NewCoins(sdk.NewInt64Coin(xplapp.BaseDenom, 50_000_000)), // 50 XPL
	}

	gs, err := simtestutil.GenesisStateWithValSet(a.AppCodec(), a.DefaultGenesis(), valSet, []authtypes.GenesisAccount{acc}, balance)
	require.NoError(t, err)

	stateBytes, err := json.Marshal(gs)
	require.NoError(t, err)

	_, err = a.InitChain(&abci.RequestInitChain{
		ChainId:         xplapp.DefaultChainID,
		ConsensusParams: simtestutil.DefaultConsensusParams,
		AppStateBytes:   stateBytes,
	})
	require.NoError(t, err)

	_, err = a.FinalizeBlock(&abci.RequestFinalizeBlock{
		Height:             1,
		Hash:               a.LastCommitID().Hash,
		NextValidatorsHash: valSet.Hash(),
	})
	require.NoError(t, err)
	_, err = a.Commit()
	require.NoError(t, err)

	return a, senderPriv, senderAddr, valSet
}

func buildSignedSendTx(
	t *testing.T,
	a *xplapp.XPLApp,
	signerPriv cryptotypes.PrivKey,
	fromAddr sdk.AccAddress,
	toAddr sdk.AccAddress,
	amountUxpl int64,
	feeUxpl int64,
	chainID string,
	accNum uint64,
	seq uint64,
) (sdk.Tx, []byte) {
	t.Helper()
	txConfig := a.TxConfig()
	txBuilder := txConfig.NewTxBuilder()

	msg := banktypes.NewMsgSend(fromAddr, toAddr, sdk.NewCoins(sdk.NewInt64Coin(xplapp.BaseDenom, amountUxpl)))
	require.NoError(t, txBuilder.SetMsgs(msg))
	txBuilder.SetGasLimit(200_000)
	txBuilder.SetFeeAmount(sdk.NewCoins(sdk.NewInt64Coin(xplapp.BaseDenom, feeUxpl)))

	signMode := signing.SignMode(txConfig.SignModeHandler().DefaultMode())
	sigV2 := signing.SignatureV2{
		PubKey: signerPriv.PubKey(),
		Data: &signing.SingleSignatureData{
			SignMode:  signMode,
			Signature: nil,
		},
		Sequence: seq,
	}
	require.NoError(t, txBuilder.SetSignatures(sigV2))

	signerData := authsigning.SignerData{
		ChainID:       chainID,
		AccountNumber: accNum,
		Sequence:      seq,
		Address:       fromAddr.String(),
		PubKey:        signerPriv.PubKey(),
	}
	sigV2, err := tx.SignWithPrivKey(
		t.Context(),
		signMode,
		signerData,
		txBuilder,
		signerPriv,
		txConfig,
		seq,
	)
	require.NoError(t, err)
	require.NoError(t, txBuilder.SetSignatures(sigV2))

	builtTx := txBuilder.GetTx()
	bz, err := txConfig.TxEncoder()(builtTx)
	require.NoError(t, err)
	return builtTx, bz
}

func TestSecurityTxRejectionMatrix(t *testing.T) {
	a, senderPriv, senderAddr, _ := setupSecurityApp(t)
	recipientAddr := sdk.AccAddress(secp256k1.GenPrivKey().PubKey().Address())
	wrongPriv := secp256k1.GenPrivKey()

	// Find real account number assigned by InitGenesis.
	qCtx, err := a.CreateQueryContextWithCheckHeader(1, false, false)
	require.NoError(t, err)
	senderAcc := a.AccountKeeper.GetAccount(qCtx, senderAddr)
	require.NotNil(t, senderAcc)
	accNum := senderAcc.GetAccountNumber()
	seq := senderAcc.GetSequence()

	// 1. Malformed transaction bytes must fail decoding.
	_, err = a.TxConfig().TxDecoder()([]byte("not-a-valid-protobuf-tx-!@#$"))
	require.Error(t, err, "malformed tx bytes must be rejected")

	// 2. Truncated transaction bytes must fail decoding.
	_, validBytes := buildSignedSendTx(t, a, senderPriv, senderAddr, recipientAddr, 1000, 1000, xplapp.DefaultChainID, accNum, seq)
	_, err = a.TxConfig().TxDecoder()(validBytes[:len(validBytes)/2])
	require.Error(t, err, "truncated tx bytes must be rejected")

	// 3. Invalid signature (signed with wrong private key) must fail CheckTx.
	_, wrongSigBytes := buildSignedSendTx(t, a, wrongPriv, senderAddr, recipientAddr, 1000, 1000, xplapp.DefaultChainID, accNum, seq)
	res, err := a.CheckTx(&abci.RequestCheckTx{Tx: wrongSigBytes})
	require.NoError(t, err)
	require.NotEqual(t, uint32(0), res.Code, "wrong-key signature must be rejected")

	// 4. Replay protection: wrong chain ID must fail CheckTx.
	_, wrongChainBytes := buildSignedSendTx(t, a, senderPriv, senderAddr, recipientAddr, 1000, 1000, "xpl-other-chain-99", accNum, seq)
	res, err = a.CheckTx(&abci.RequestCheckTx{Tx: wrongChainBytes})
	require.NoError(t, err)
	require.NotEqual(t, uint32(0), res.Code, "wrong chain-id tx must be rejected")

	// 5. Wrong account number must fail CheckTx.
	_, wrongAccNumBytes := buildSignedSendTx(t, a, senderPriv, senderAddr, recipientAddr, 1000, 1000, xplapp.DefaultChainID, accNum+999, seq)
	res, err = a.CheckTx(&abci.RequestCheckTx{Tx: wrongAccNumBytes})
	require.NoError(t, err)
	require.NotEqual(t, uint32(0), res.Code, "wrong account number tx must be rejected")

	// 6. Wrong sequence number must fail CheckTx.
	_, wrongSeqBytes := buildSignedSendTx(t, a, senderPriv, senderAddr, recipientAddr, 1000, 1000, xplapp.DefaultChainID, accNum, seq+42)
	res, err = a.CheckTx(&abci.RequestCheckTx{Tx: wrongSeqBytes})
	require.NoError(t, err)
	require.NotEqual(t, uint32(0), res.Code, "wrong sequence number tx must be rejected")

	// 7. Insufficient fee must fail CheckTx (min gas price 0.0025 * 200,000 = 500 uxpl).
	_, lowFeeBytes := buildSignedSendTx(t, a, senderPriv, senderAddr, recipientAddr, 1000, 1, xplapp.DefaultChainID, accNum, seq)
	res, err = a.CheckTx(&abci.RequestCheckTx{Tx: lowFeeBytes})
	require.NoError(t, err)
	require.NotEqual(t, uint32(0), res.Code, "insufficient fee tx must be rejected")

	// 8. Valid signed transaction must pass CheckTx.
	res, err = a.CheckTx(&abci.RequestCheckTx{Tx: validBytes})
	require.NoError(t, err)
	require.Equal(t, uint32(0), res.Code, "valid tx should pass CheckTx, got log=%s", res.Log)

	// 9. Duplicate/replayed transaction with already-used sequence must fail CheckTx after commit.
	_, err = a.FinalizeBlock(&abci.RequestFinalizeBlock{
		Height: 2,
		Txs:    [][]byte{validBytes},
		Hash:   a.LastCommitID().Hash,
	})
	require.NoError(t, err)
	_, err = a.Commit()
	require.NoError(t, err)

	replayRes, err := a.CheckTx(&abci.RequestCheckTx{Tx: validBytes})
	require.NoError(t, err)
	require.NotEqual(t, uint32(0), replayRes.Code, "replayed tx after commit must be rejected")
}

func TestSecuritySupplyAndModuleInvariants(t *testing.T) {
	a, _, _, _ := setupSecurityApp(t)
	ctx, err := a.CreateQueryContextWithCheckHeader(1, false, false)
	require.NoError(t, err)

	// Mint module must have 0% inflation and 0 annual provisions.
	mintParams, err := a.MintKeeper.Params.Get(ctx)
	require.NoError(t, err)
	require.Equal(t, xplapp.BaseDenom, mintParams.MintDenom)
	require.True(t, mintParams.InflationMin.IsZero())
	require.True(t, mintParams.InflationMax.IsZero())
	require.True(t, mintParams.InflationRateChange.IsZero())

	// Staking bond denom must be uxpl and at least 1 bonded validator exists.
	bondDenom, err := a.StakingKeeper.BondDenom(ctx)
	require.NoError(t, err)
	require.Equal(t, xplapp.BaseDenom, bondDenom)
	power, err := a.StakingKeeper.GetLastTotalPower(ctx)
	require.NoError(t, err)
	require.True(t, power.IsPositive())

	// Gov module must be configured with uxpl deposits.
	govParams, err := a.GovKeeper.Params.Get(ctx)
	require.NoError(t, err)
	require.Equal(t, xplapp.BaseDenom, govParams.MinDeposit[0].Denom)

	// Blocked module addresses cannot receive direct transfers; gov can receive deposits.
	require.True(t, a.BankKeeper.BlockedAddr(authtypes.NewModuleAddress(minttypes.ModuleName)))
	require.True(t, a.BankKeeper.BlockedAddr(authtypes.NewModuleAddress(authtypes.FeeCollectorName)))
	require.True(t, a.BankKeeper.BlockedAddr(authtypes.NewModuleAddress(distrtypes.ModuleName)))
	require.False(t, a.BankKeeper.BlockedAddr(authtypes.NewModuleAddress(govtypes.ModuleName)))

	// Negative coin amount must be rejected by Validate().
	negCoin := sdk.Coin{Denom: xplapp.BaseDenom, Amount: math.NewInt(-1)}
	require.Error(t, negCoin.Validate())
}
