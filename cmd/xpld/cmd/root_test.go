package cmd_test

import (
	"fmt"
	"testing"

	"github.com/stretchr/testify/require"

	"github.com/cosmos/cosmos-sdk/client/flags"
	svrcmd "github.com/cosmos/cosmos-sdk/server/cmd"
	"github.com/cosmos/cosmos-sdk/x/genutil/client/cli"

	"github.com/xpl-network/xpl/app"
	"github.com/xpl-network/xpl/cmd/xpld/cmd"
)

func TestInitCmd(t *testing.T) {
	homeDir := t.TempDir()
	rootCmd := cmd.NewRootCmd()
	rootCmd.SetArgs([]string{
		"init",
		"xpl-test-node",
		fmt.Sprintf("--%s=%s", flags.FlagHome, homeDir),
		fmt.Sprintf("--%s=%s", flags.FlagChainID, app.DefaultChainID),
		fmt.Sprintf("--%s=true", cli.FlagOverwrite),
	})

	require.NoError(t, svrcmd.Execute(rootCmd, "XPL", homeDir))
}

func TestHomeFlagRegistration(t *testing.T) {
	homeDir := t.TempDir()
	rootCmd := cmd.NewRootCmd()
	rootCmd.SetArgs([]string{
		"query",
		fmt.Sprintf("--%s", flags.FlagHome),
		homeDir,
	})

	require.NoError(t, svrcmd.Execute(rootCmd, "XPL", homeDir))
	result, err := rootCmd.Flags().GetString(flags.FlagHome)
	require.NoError(t, err)
	require.Equal(t, homeDir, result)
}
