import { Activity, ArrowRightLeft, Blocks, Coins, Server, ShieldCheck } from 'lucide-react';
import { type NetworkSnapshot } from '../lib/api';
import { formatRelativeTime, formatUxplToXpl, IS_REMOTE_RPC, isUintString, truncateMiddle, XPL_CHAIN } from '../lib/chain';

interface OverviewTabProps {
  snapshot: NetworkSnapshot | null;
  onInspectTx: (hash: string) => void;
  onInspectAddress: (addr: string) => void;
  onOpenWallet: () => void;
  onOpenExplorer: () => void;
  onOpenStaking: () => void;
  onOpenDevelopers: () => void;
}

export function OverviewTab({
  snapshot,
  onInspectTx,
  onInspectAddress,
  onOpenWallet,
  onOpenExplorer,
  onOpenStaking,
  onOpenDevelopers,
}: OverviewTabProps) {
  const online = Boolean(snapshot?.online);
  const activeVals = snapshot?.validators.filter((v) => v.status === 'BOND_STATUS_BONDED').length ?? 0;
  const totalVals = snapshot?.validators.length ?? 0;
  const inflationPct = snapshot?.inflationRate
    ? `${(Number(snapshot.inflationRate) * 100).toFixed(2)}%`
    : 'Unavailable';
  const bondedPct =
    isUintString(snapshot?.totalSupplyUxpl) &&
    isUintString(snapshot?.bondedTokensUxpl) &&
    BigInt(snapshot.totalSupplyUxpl) > 0n
      ? `${((Number(BigInt(snapshot.bondedTokensUxpl) * 10000n / BigInt(snapshot.totalSupplyUxpl))) / 100).toFixed(1)}%`
      : 'Unavailable';

  return (
    <div className="space-y-6">
      {/* Institutional Hero Section */}
      <section className="surface-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs uppercase tracking-[0.14em] text-blue-400 font-semibold">
            Xploreon · Independent Layer-1 Blockchain
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-100">
            XPL NETWORK
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Built on Cosmos SDK v0.55.2 and CometBFT v0.40.0 for transparent, verifiable, and accessible decentralized infrastructure — powered by the native <span className="mono text-slate-100">uxpl / XPL</span> coin.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenExplorer}
              className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2.5 rounded-lg cursor-pointer"
            >
              Explore Blockchain
            </button>
            <button
              type="button"
              onClick={onOpenWallet}
              className="bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-sm font-medium px-4 py-2.5 rounded-lg cursor-pointer"
            >
              Open Wallet
            </button>
            <button
              type="button"
              onClick={onOpenStaking}
              className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-sm font-medium px-4 py-2.5 rounded-lg cursor-pointer"
            >
              Run a Validator
            </button>
            <button
              type="button"
              onClick={onOpenDevelopers}
              className="text-sm font-medium text-blue-300 hover:text-blue-200 px-3 py-2.5 cursor-pointer"
            >
              Build on XPL →
            </button>
          </div>
        </div>

        <div className="surface-elevated p-5 lg:w-80 space-y-2.5 shrink-0">
          <div className="text-xs uppercase tracking-wider text-slate-400">Financial Transparency</div>
          <p className="text-xs text-slate-200 font-medium">
            Market price unavailable — XPL is an experimental testnet asset.
          </p>
          <div className="text-xs text-slate-400 space-y-1 pt-2 border-t border-slate-800 mono">
            <div className="flex justify-between"><span>Market Cap</span><span>N/A</span></div>
            <div className="flex justify-between"><span>Exchange Listings</span><span>None</span></div>
            <div className="flex justify-between"><span>Inflation</span><span>{inflationPct}</span></div>
            <div className="flex justify-between"><span>Unit</span><span>1 XPL = 10⁶ uxpl</span></div>
          </div>
        </div>
      </section>

      {!online && (
        <div
          role="alert"
          className="surface-card p-4 border-red-500/40 bg-red-950/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div>
            <p className="font-semibold text-red-200">
              {IS_REMOTE_RPC ? 'Public blockchain node is offline' : 'Local blockchain node is offline'}
            </p>
            <p className="text-sm text-slate-300 mt-0.5">
              {IS_REMOTE_RPC ? (
                <>
                  Could not reach <code className="mono text-xs bg-slate-900 px-1.5 py-0.5 rounded">{XPL_CHAIN.rpcProxyBase}</code>. Please try again shortly — this page never shows fake data.
                </>
              ) : (
                <>
                  Start your 3-validator XPL Network with{' '}
                  <code className="mono text-xs bg-slate-900 px-1.5 py-0.5 rounded">
                    ./scripts/start-localnet.sh multi
                  </code>
                  . This page never shows fake data.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Primary KPI strip */}
      <section aria-label="Live blockchain metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs uppercase tracking-wider">
            <span>Latest Block Height</span>
            <Blocks className="w-4 h-4 text-blue-400" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold mono text-slate-100">
            {online ? `#${snapshot!.latestHeight.toLocaleString()}` : 'Unavailable'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {snapshot?.avgBlockTimeSec
              ? `Avg block time: ${snapshot.avgBlockTimeSec.toFixed(2)}s`
              : 'Measuring block time…'}
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs uppercase tracking-wider">
            <span>Total XPL Supply</span>
            <Coins className="w-4 h-4 text-slate-300" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold mono text-slate-100">
            {snapshot?.totalSupplyUxpl
              ? `${formatUxplToXpl(snapshot.totalSupplyUxpl, 2)} XPL`
              : 'Unavailable'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Inflation: {inflationPct} · {bondedPct} bonded
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs uppercase tracking-wider">
            <span>Active Validators</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold mono text-slate-100">
            {online ? `${activeVals} / ${totalVals}` : 'Unavailable'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            CometBFT BFT · {IS_REMOTE_RPC ? 'public preview node' : 'local host test only'}
          </p>
        </div>

        <div className="surface-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-400 text-xs uppercase tracking-wider">
              <span>Committed Transactions</span>
              <ArrowRightLeft className="w-4 h-4 text-blue-400" aria-hidden="true" />
            </div>
            <p className="mt-2.5 text-2xl font-semibold mono text-slate-100">
              {online ? snapshot!.recentTxs.length : 'Unavailable'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWallet}
            className="mt-2 text-xs text-blue-400 hover:text-blue-300 font-medium text-left cursor-pointer"
          >
            Open Wallet to check or send XPL →
          </button>
        </div>
      </section>

      {/* Live 3-validator node sync strip */}
      <section aria-labelledby="node-sync-heading" className="surface-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <h2 id="node-sync-heading" className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Server className="w-4 h-4 text-blue-400" aria-hidden="true" />
            Live Node Synchronization
          </h2>
          <span className="text-xs text-slate-400">
            {IS_REMOTE_RPC
              ? `Polled live from ${XPL_CHAIN.rpcProxyBase} every 5s`
              : 'Polled live from 127.0.0.1 RPC every 2s'}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(snapshot?.nodes ?? []).map((n) => (
            <div key={n.id} className="surface-elevated p-4 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm text-slate-100">
                  {n.moniker ?? n.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full font-medium ${
                    n.online
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/15 text-red-300 border border-red-500/30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${n.online ? 'bg-emerald-400 live-dot' : 'bg-red-400'}`}
                  />
                  {n.online ? (n.catchingUp ? 'Syncing' : 'Synced') : 'Offline'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 mt-1">
                <div>
                  Height:{' '}
                  <span className="mono text-slate-200">
                    {n.height !== undefined ? `#${n.height.toLocaleString()}` : '—'}
                  </span>
                </div>
                <div>
                  Peers:{' '}
                  <span className="mono text-slate-200">{n.peers ?? '—'}</span>
                </div>
                <div>
                  Power:{' '}
                  <span className="mono text-slate-200">
                    {n.votingPower ? Number(n.votingPower).toLocaleString() : '—'}
                  </span>
                </div>
                <div>
                  RPC:{' '}
                  <span className="mono text-slate-200">:{n.port}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          {IS_REMOTE_RPC
            ? 'Note: Single-server public preview node for testing. Real decentralization requires 3+ independent operators on separate infrastructure.'
            : 'Note: All three validator processes run on this computer for development testing. Real decentralization requires independent operators and separate infrastructure.'}
        </p>
      </section>

      {/* Latest Blocks + Latest Transactions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section aria-labelledby="recent-blocks-heading">
          <div className="flex items-center justify-between mb-3">
            <h2 id="recent-blocks-heading" className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-400" aria-hidden="true" />
              Latest Committed Blocks
            </h2>
          </div>
          <div tabIndex={0} role="region" aria-labelledby="recent-blocks-heading" className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Height</th>
                  <th>Block Hash</th>
                  <th>Txs</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {snapshot?.recentBlocks.slice(0, 7).map((b) => (
                  <tr key={b.height}>
                    <th scope="row" className="mono text-blue-300 font-medium">
                      #{b.height.toLocaleString()}
                    </th>
                    <td data-label="Hash" className="mono text-slate-300 text-xs">
                      {truncateMiddle(b.hash, 10, 6)}
                    </td>
                    <td data-label="Txs" className="mono">
                      {b.txCount}
                    </td>
                    <td data-label="Time" className="text-slate-400 text-xs whitespace-nowrap">
                      {formatRelativeTime(b.time)}
                    </td>
                  </tr>
                ))}
                {(!snapshot || snapshot.recentBlocks.length === 0) && (
                  <tr>
                    <td colSpan={4} className="text-center text-slate-400 py-8">
                      {online ? 'No blocks returned.' : 'Node offline — unavailable.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="recent-txs-heading">
          <div className="flex items-center justify-between mb-3">
            <h2 id="recent-txs-heading" className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-blue-400" aria-hidden="true" />
              Latest Confirmed Transactions
            </h2>
          </div>
          <div tabIndex={0} role="region" aria-labelledby="recent-txs-heading" className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tx Hash</th>
                  <th>Block</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {snapshot?.recentTxs.slice(0, 7).map((tx) => (
                  <tr key={tx.txhash}>
                    <th scope="row">
                      <button
                        type="button"
                        onClick={() => onInspectTx(tx.txhash)}
                        className="mono text-blue-300 hover:text-blue-200 underline-offset-2 hover:underline text-xs cursor-pointer"
                      >
                        {truncateMiddle(tx.txhash, 8, 6)}
                      </button>
                      {tx.from && (
                        <div className="mt-0.5">
                          <button
                            type="button"
                            onClick={() => onInspectAddress(tx.from!)}
                            className="text-[11px] text-slate-400 hover:text-slate-200 mono cursor-pointer"
                          >
                            {truncateMiddle(tx.from, 7, 4)} → {tx.to ? truncateMiddle(tx.to, 7, 4) : '…'}
                          </button>
                        </div>
                      )}
                    </th>
                    <td data-label="Block" className="mono text-slate-300 text-xs">
                      #{tx.height}
                    </td>
                    <td data-label="Amount" className="mono text-slate-100 text-xs whitespace-nowrap">
                      {tx.amountUxpl ? `${formatUxplToXpl(tx.amountUxpl, 4)} XPL` : '—'}
                    </td>
                    <td data-label="Status">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          tx.code === 0
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-red-500/15 text-red-300 border border-red-500/30'
                        }`}
                      >
                        {tx.code === 0 ? 'Success' : `Err ${tx.code}`}
                      </span>
                    </td>
                  </tr>
                ))}
                {(!snapshot || snapshot.recentTxs.length === 0) && (
                  <tr>
                    <td colSpan={4} className="text-center text-slate-400 py-8">
                      {online
                        ? 'No transactions committed yet. Send XPL in the Wallet tab!'
                        : 'Node offline — unavailable.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
