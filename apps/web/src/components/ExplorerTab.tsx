import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Search, Shield, XCircle } from 'lucide-react';
import {
  fetchAddressBalance,
  fetchAddressTxs,
  fetchBlockByHeight,
  fetchTxByHash,
  type BlockSummary,
  type NetworkSnapshot,
  type TxSummary,
} from '../lib/api';
import { formatRelativeTime, formatUxplToXpl, IS_REMOTE_RPC, isUintString, isValidXplAddress, truncateMiddle } from '../lib/chain';

interface ExplorerTabProps {
  snapshot: NetworkSnapshot | null;
  initialQuery?: string;
}

type SearchResult =
  | { kind: 'tx'; tx: TxSummary }
  | { kind: 'block'; block: BlockSummary }
  | { kind: 'address'; address: string; availableUxpl: string; stakedUxpl: string; txs: TxSummary[] }
  | { kind: 'error'; message: string }
  | null;

export function ExplorerTab({ snapshot, initialQuery = '' }: ExplorerTabProps) {
  const [query, setQuery] = useState(initialQuery);
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<SearchResult>(null);
  const searchSeqRef = useRef(0);

  const runSearch = async (raw: string) => {
    const seq = ++searchSeqRef.current;
    const q = raw.trim();
    if (!q) {
      setResult(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    setResult(null);
    try {
      if (/^\d+$/.test(q)) {
        const blk = await fetchBlockByHeight(Number(q));
        if (seq !== searchSeqRef.current) return;
        setResult(
          blk
            ? { kind: 'block', block: blk }
            : { kind: 'error', message: `Block #${q} was not found.` }
        );
      } else if (isValidXplAddress(q)) {
        const [bal, txs] = await Promise.all([fetchAddressBalance(q), fetchAddressTxs(q)]);
        if (seq !== searchSeqRef.current) return;
        setResult({
          kind: 'address',
          address: q,
          availableUxpl: bal.availableUxpl,
          stakedUxpl: bal.stakedUxpl,
          txs,
        });
      } else if (/^[a-fA-F0-9]{64}$/.test(q)) {
        const tx = await fetchTxByHash(q);
        if (seq !== searchSeqRef.current) return;
        setResult(
          tx
            ? { kind: 'tx', tx }
            : { kind: 'error', message: `Transaction ${truncateMiddle(q, 10, 6)} was not found.` }
        );
      } else {
        setResult({
          kind: 'error',
          message:
            'Enter a block height (e.g. 230), a 64-character transaction hash, or a valid xpl1… address.',
        });
      }
    } catch {
      if (seq !== searchSeqRef.current) return;
      setResult({
        kind: 'error',
        message: IS_REMOTE_RPC
          ? 'Could not reach the blockchain node.'
          : 'Could not reach the local blockchain node.',
      });
    } finally {
      if (seq === searchSeqRef.current) setSearching(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      void runSearch(initialQuery);
    }
  }, [initialQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const totalBonded = isUintString(snapshot?.bondedTokensUxpl) ? BigInt(snapshot.bondedTokensUxpl) : 0n;

  return (
    <div className="space-y-6">
      <search>
        <form onSubmit={handleSubmit} className="surface-card p-5">
          <label htmlFor="explorer-search" className="block text-sm font-medium text-slate-200 mb-2">
            Search Blocks, Transactions, or Addresses
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="explorer-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. 230, 91875670AD…, or xpl1…"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="flex-1 bg-slate-950/70 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm mono text-slate-100 placeholder:text-slate-500 min-h-[44px]"
            />
            <button
              type="submit"
              disabled={searching}
              className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-medium text-sm px-5 py-2.5 rounded-lg min-h-[44px] cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              {searching ? 'Searching…' : 'Search'}
            </button>
          </div>
          {snapshot?.recentTxs[0] && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>Quick lookup:</span>
              <button
                type="button"
                onClick={() => {
                  const h = snapshot.recentTxs[0].txhash;
                  setQuery(h);
                  void runSearch(h);
                }}
                className="mono text-blue-400 hover:text-blue-300 underline cursor-pointer"
              >
                Latest tx ({truncateMiddle(snapshot.recentTxs[0].txhash, 8, 5)})
              </button>
              <button
                type="button"
                onClick={() => {
                  const h = String(snapshot.latestHeight);
                  setQuery(h);
                  void runSearch(h);
                }}
                className="mono text-blue-400 hover:text-blue-300 underline cursor-pointer"
              >
                Latest block (#{snapshot.latestHeight})
              </button>
            </div>
          )}
        </form>
      </search>

      {/* Search Result Panel */}
      {result && (
        <section role="status" aria-live="polite" className="surface-card p-5">
          {result.kind === 'error' && (
            <p className="text-sm text-amber-300 flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              {result.message}
            </p>
          )}

          {result.kind === 'block' && (
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-slate-100">
                Block #{result.block.height.toLocaleString()}
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">Block Hash</dt>
                  <dd className="mono text-xs text-slate-100 break-all mt-1">{result.block.hash}</dd>
                </div>
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">Previous Block Hash</dt>
                  <dd className="mono text-xs text-slate-300 break-all mt-1">{result.block.prevHash || 'Genesis'}</dd>
                </div>
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">Timestamp</dt>
                  <dd className="text-slate-100 mt-1">{new Date(result.block.time).toLocaleString()}</dd>
                </div>
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">Transactions / Proposer</dt>
                  <dd className="mono text-xs text-slate-100 mt-1 break-all">
                    {result.block.txCount} txs · {result.block.proposer}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {result.kind === 'tx' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                {result.tx.code === 0 ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-400" aria-hidden="true" />
                )}
                <h2 className="text-base font-semibold text-slate-100">
                  Transaction {result.tx.code === 0 ? 'Confirmed' : `Failed (code ${result.tx.code})`}
                </h2>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="surface-elevated p-3 sm:col-span-2">
                  <dt className="text-xs text-slate-400">Hash</dt>
                  <dd className="mono text-xs text-slate-100 break-all mt-1">{result.tx.txhash}</dd>
                </div>
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">Block Height</dt>
                  <dd className="mono text-slate-100 mt-1">#{result.tx.height}</dd>
                </div>
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">Timestamp</dt>
                  <dd className="text-slate-100 mt-1">{new Date(result.tx.timestamp).toLocaleString()}</dd>
                </div>
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">From</dt>
                  <dd className="mono text-xs text-slate-100 break-all mt-1">{result.tx.from ?? '—'}</dd>
                </div>
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">To</dt>
                  <dd className="mono text-xs text-slate-100 break-all mt-1">{result.tx.to ?? '—'}</dd>
                </div>
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">Amount</dt>
                  <dd className="mono text-slate-100 mt-1">
                    {result.tx.amountUxpl
                      ? `${formatUxplToXpl(result.tx.amountUxpl)} XPL (${result.tx.amountUxpl} uxpl)`
                      : '—'}
                  </dd>
                </div>
                <div className="surface-elevated p-3">
                  <dt className="text-xs text-slate-400">Fee & Gas</dt>
                  <dd className="mono text-xs text-slate-100 mt-1">
                    {formatUxplToXpl(result.tx.feeUxpl)} XPL ({result.tx.feeUxpl} uxpl) · gas {result.tx.gasUsed}/{result.tx.gasWanted}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {result.kind === 'address' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">Account Details</h2>
                <p className="mono text-xs text-slate-300 break-all mt-1">{result.address}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="surface-elevated p-4">
                  <p className="text-xs text-slate-400">Available Balance</p>
                  <p className="mono text-xl font-semibold text-slate-100 mt-1">
                    {formatUxplToXpl(result.availableUxpl)} XPL
                  </p>
                  <p className="mono text-xs text-slate-500 mt-0.5">{result.availableUxpl} uxpl</p>
                </div>
                <div className="surface-elevated p-4">
                  <p className="text-xs text-slate-400">Staked / Delegated Balance</p>
                  <p className="mono text-xl font-semibold text-slate-100 mt-1">
                    {formatUxplToXpl(result.stakedUxpl)} XPL
                  </p>
                  <p className="mono text-xs text-slate-500 mt-0.5">{result.stakedUxpl} uxpl</p>
                </div>
              </div>
              <div tabIndex={0} role="region" aria-label="Account transactions" className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Hash</th>
                      <th>Block</th>
                      <th>Direction</th>
                      <th>Amount</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.txs.map((tx) => {
                      const isOut = tx.from === result.address;
                      return (
                        <tr key={tx.txhash}>
                          <th scope="row" className="mono text-xs text-blue-300">
                            <button
                              type="button"
                              onClick={() => {
                                setQuery(tx.txhash);
                                void runSearch(tx.txhash);
                              }}
                              className="hover:underline cursor-pointer"
                            >
                              {truncateMiddle(tx.txhash, 8, 6)}
                            </button>
                          </th>
                          <td data-label="Block" className="mono text-xs">#{tx.height}</td>
                          <td data-label="Direction">
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                isOut
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-emerald-500/15 text-emerald-300'
                              }`}
                            >
                              {isOut ? 'Sent' : 'Received'}
                            </span>
                          </td>
                          <td data-label="Amount" className="mono text-xs">
                            {tx.amountUxpl ? `${formatUxplToXpl(tx.amountUxpl)} XPL` : '—'}
                          </td>
                          <td data-label="Time" className="text-xs text-slate-400">
                            {formatRelativeTime(tx.timestamp)}
                          </td>
                        </tr>
                      );
                    })}
                    {result.txs.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-center text-slate-400 py-6">
                          No transactions found for this address.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Active Validators Table */}
      <section aria-labelledby="validators-heading">
        <h2 id="validators-heading" className="text-sm font-semibold text-slate-100 flex items-center gap-2 mb-3">
          <Shield className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          Validators ({snapshot?.validators.length ?? 0})
        </h2>
        <div tabIndex={0} role="region" aria-labelledby="validators-heading" className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Moniker</th>
                <th>Operator Address</th>
                <th>Bonded Stake</th>
                <th>Voting Share</th>
                <th>Commission</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(snapshot?.validators ?? []).map((v) => {
                const stake = isUintString(v.tokensUxpl) ? BigInt(v.tokensUxpl) : 0n;
                const share =
                  totalBonded > 0n
                    ? `${(Number((stake * 10000n) / totalBonded) / 100).toFixed(2)}%`
                    : '—';
                const comm = `${(Number(v.commissionRate) * 100).toFixed(1)}%`;
                return (
                  <tr key={v.operatorAddress}>
                    <th scope="row" className="font-medium text-slate-100">
                      {v.moniker}
                    </th>
                    <td data-label="Operator" className="mono text-xs text-slate-300">
                      {truncateMiddle(v.operatorAddress, 14, 6)}
                    </td>
                    <td data-label="Bonded" className="mono text-xs">
                      {formatUxplToXpl(v.tokensUxpl, 0)} XPL
                    </td>
                    <td data-label="Share" className="mono text-xs">
                      {share}
                    </td>
                    <td data-label="Commission" className="mono text-xs">
                      {comm}
                    </td>
                    <td data-label="Status">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          v.status === 'BOND_STATUS_BONDED' && !v.jailed
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {v.jailed ? 'Jailed' : v.status === 'BOND_STATUS_BONDED' ? 'Active' : v.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {(!snapshot || snapshot.validators.length === 0) && (
                <tr>
                  <td colSpan={6} className="text-center text-slate-400 py-8">
                    Unavailable — node is offline.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
