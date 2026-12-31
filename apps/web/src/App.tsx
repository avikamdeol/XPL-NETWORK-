import { useEffect, useState } from 'react';
import { type DirectSecp256k1HdWallet } from '@cosmjs/proto-signing';
import {
  Activity,
  Code2,
  Coins,
  Droplets,
  LayoutDashboard,
  Search,
  Vote,
  Wallet,
} from 'lucide-react';
import { fetchNetworkSnapshot, type NetworkSnapshot } from './lib/api';
import { IS_REMOTE_RPC, XPL_CHAIN } from './lib/chain';
import { XplLogo } from './components/Logo';
import { OverviewTab } from './components/OverviewTab';
import { ExplorerTab } from './components/ExplorerTab';
import { WalletTab } from './components/WalletTab';
import { StakingTab } from './components/StakingTab';
import { GovernanceTab } from './components/GovernanceTab';
import { DevelopersTab } from './components/DevelopersTab';
import { FaucetTab } from './components/FaucetTab';
import { StatusTab } from './components/StatusTab';

type Tab =
  | 'overview'
  | 'explorer'
  | 'wallet'
  | 'staking'
  | 'governance'
  | 'developers'
  | 'faucet'
  | 'status';

export default function App() {
  const [tab, setTab] = useState<Tab>('overview');
  const [snapshot, setSnapshot] = useState<NetworkSnapshot | null>(null);
  const [explorerQuery, setExplorerQuery] = useState('');
  const [unlockedWallet, setUnlockedWallet] = useState<DirectSecp256k1HdWallet | null>(null);
  const [activeAddress, setActiveAddress] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const next = await fetchNetworkSnapshot();
        if (active) setSnapshot(next);
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const pollMs = IS_REMOTE_RPC ? 5000 : 2000;
    const id = setInterval(() => void poll(), pollMs);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const openExplorerWith = (q: string) => {
    setExplorerQuery(q);
    setTab('explorer');
  };

  const navItems: Array<{ id: Tab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'explorer', label: 'Explorer', icon: Search },
    { id: 'wallet', label: 'Wallet', icon: Wallet },
    { id: 'staking', label: 'Staking', icon: Coins },
    { id: 'governance', label: 'Governance', icon: Vote },
    { id: 'developers', label: 'Developers', icon: Code2 },
    { id: 'faucet', label: 'Faucet', icon: Droplets },
    { id: 'status', label: 'Status', icon: Activity },
  ];

  const online = Boolean(snapshot?.online);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#070b14]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className="flex items-center gap-3 text-left cursor-pointer"
            >
              <XplLogo className="w-9 h-9" />
              <div>
                <div className="font-semibold text-sm text-slate-100 tracking-tight">
                  XPL Network
                </div>
                <div className="text-[11px] text-slate-400">
                  by Xploreon · Independent Layer-1
                </div>
              </div>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="network-select" className="sr-only">Network selector</label>
              <select
                id="network-select"
                value="active"
                onChange={() => {}}
                className="text-xs bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200 mono"
              >
                <option value="active">{XPL_CHAIN.chainName} ({XPL_CHAIN.chainId})</option>
                <option value="testnet" disabled>XPL Testnet (Not Yet Deployed)</option>
              </select>

              <div
                className={`inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full border font-medium ${
                  online
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/30 text-red-300'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${online ? 'bg-emerald-400 live-dot' : 'bg-red-400'}`} />
                {online ? `LIVE · #${snapshot!.latestHeight.toLocaleString()}` : 'OFFLINE'}
              </div>
            </div>
          </div>

          <nav aria-label="Primary navigation" className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {tab === 'overview' && (
          <OverviewTab
            snapshot={snapshot}
            onInspectTx={openExplorerWith}
            onInspectAddress={openExplorerWith}
            onOpenWallet={() => setTab('wallet')}
            onOpenExplorer={() => setTab('explorer')}
            onOpenStaking={() => setTab('staking')}
            onOpenDevelopers={() => setTab('developers')}
          />
        )}
        {tab === 'explorer' && (
          <ExplorerTab snapshot={snapshot} initialQuery={explorerQuery} />
        )}
        {tab === 'wallet' && (
          <WalletTab
            onInspectTx={openExplorerWith}
            unlockedWallet={unlockedWallet}
            activeAddress={activeAddress}
            onWalletChange={(w, a) => {
              setUnlockedWallet(w);
              setActiveAddress(a);
            }}
          />
        )}
        {tab === 'staking' && (
          <StakingTab
            snapshot={snapshot}
            wallet={unlockedWallet}
            address={activeAddress}
            onOpenWallet={() => setTab('wallet')}
          />
        )}
        {tab === 'governance' && (
          <GovernanceTab
            wallet={unlockedWallet}
            address={activeAddress}
            onOpenWallet={() => setTab('wallet')}
          />
        )}
        {tab === 'developers' && <DevelopersTab />}
        {tab === 'faucet' && <FaucetTab defaultAddress={activeAddress ?? ''} />}
        {tab === 'status' && <StatusTab snapshot={snapshot} />}
      </main>

      <footer className="border-t border-slate-800/70 py-6 px-4 sm:px-6 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <strong className="text-slate-200">XPL Network</strong> by Xploreon · Experimental Layer-1 (Cosmos SDK v0.55.2 / CometBFT v0.40.0 / PebbleDB)
          </div>
          <div className="flex flex-wrap gap-4">
            <button type="button" onClick={() => setTab('explorer')} className="hover:text-white cursor-pointer">Explorer</button>
            <button type="button" onClick={() => setTab('developers')} className="hover:text-white cursor-pointer">Developers</button>
            <button type="button" onClick={() => setTab('status')} className="hover:text-white cursor-pointer">Network Status</button>
            <button type="button" onClick={() => setTab('faucet')} className="hover:text-white cursor-pointer">Testnet Faucet</button>
          </div>
        </div>
        <p className="max-w-7xl mx-auto mt-3 text-[11px] text-slate-500">
          Risk &amp; Brand Notice: Experimental software — not audited, no monetary value, no investment advice. Provisional ticker <span className="mono">XPL</span> conflicts with the existing Plasma Layer-1 blockchain and requires legal/trademark resolution before any public commercial release.
        </p>
      </footer>
    </div>
  );
}
