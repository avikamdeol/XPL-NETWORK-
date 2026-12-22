package app

import (
	"context"

	storetypes "github.com/cosmos/cosmos-sdk/store/v2/types"
	"github.com/cosmos/cosmos-sdk/types/module"
	upgradetypes "github.com/cosmos/cosmos-sdk/x/upgrade/types"
)

// storeUpgrades maps coordinated on-chain upgrade names to KV store migrations.
// Register new protocol upgrades explicitly here alongside governance review.
var storeUpgrades = map[string]storetypes.StoreUpgrades{}

// RegisterUpgradeHandlers wires on-chain software upgrade handlers and store loaders.
func (app *XPLApp) RegisterUpgradeHandlers() {
	for name := range storeUpgrades {
		app.UpgradeKeeper.SetUpgradeHandler(
			name,
			func(ctx context.Context, _ upgradetypes.Plan, fromVM module.VersionMap) (module.VersionMap, error) {
				return app.ModuleManager.RunMigrations(ctx, app.Configurator(), fromVM)
			},
		)
	}

	upgradeInfo, err := app.UpgradeKeeper.ReadUpgradeInfoFromDisk()
	if err != nil {
		panic(err)
	}

	if upgrades, ok := storeUpgrades[upgradeInfo.Name]; ok && !app.UpgradeKeeper.IsSkipHeight(upgradeInfo.Height) {
		app.SetStoreLoader(upgradetypes.UpgradeStoreLoader(upgradeInfo.Height, &upgrades))
	}
}
