package app_test

import (
	"testing"

	"cosmossdk.io/log/v2"
	dbm "github.com/cosmos/cosmos-db"
	simtestutil "github.com/cosmos/cosmos-sdk/testutil/sims"
	sdk "github.com/cosmos/cosmos-sdk/types"

	xplapp "github.com/xpl-network/xpl/app"
)

// FuzzTxDecode ensures arbitrary/malformed bytes never panic the XPL TxDecoder.
func FuzzTxDecode(f *testing.F) {
	a := xplapp.NewXPLApp(
		log.NewNopLogger(),
		dbm.NewMemDB(),
		true,
		simtestutil.NewAppOptionsWithFlagHome(f.TempDir()),
	)
	decoder := a.TxConfig().TxDecoder()

	f.Add([]byte{})
	f.Add([]byte("not-a-valid-protobuf-tx"))
	f.Add([]byte{0x0a, 0xff, 0xff, 0xff, 0x01})
	f.Add([]byte{0x00, 0x00, 0x00})

	f.Fuzz(func(_ *testing.T, raw []byte) {
		// Errors are expected; panics are failures.
		_, _ = decoder(raw)
	})
}

// FuzzBech32AddressParsing ensures arbitrary strings never panic Bech32 parsers.
func FuzzBech32AddressParsing(f *testing.F) {
	xplapp.SetConfig()

	f.Add("")
	f.Add("xpl13lx64wy3pg26nnywymnaqvr870qa50semqmn20")
	f.Add("xplvaloper1rhqcy2qx27ud3l4c542ysktt4k2mw7duwhr3cm")
	f.Add("invalid1address")
	f.Add("xpl1" + string(make([]byte, 100)))

	f.Fuzz(func(_ *testing.T, s string) {
		_, _ = sdk.AccAddressFromBech32(s)
		_, _ = sdk.ValAddressFromBech32(s)
	})
}
