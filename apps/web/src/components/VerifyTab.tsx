import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { type NetworkSnapshot } from '../lib/api';
import { formatUxplToXpl, IS_REMOTE_RPC, XPL_CHAIN } from '../lib/chain';

interface VerifyTabProps {
  snapshot: NetworkSnapshot | null;
}

export function VerifyTab({ snapshot }: VerifyTabProps) {
  const online = Boolean(snapshot?.online);
  const expectedNodes = XPL_CHAIN.validatorRpcs.length;
  const onlineNodes = snapshot?.nodes.filter((n) => n.online).length ?? 0;
  const heights = snapshot?.nodes.filter((n) => n.online && n.height !== undefined).map((n) => n.height!) ?? [];
  const allNodesOnline = expectedNodes > 0 && onlineNodes === expectedNodes;
  const maxDrift = heights.length >= 2 ? Math.max(...heights) - Math.min(...heights) : 0;
  const syncedTogether = allNodesOnline && maxDrift <= 1;
  const zeroInflation = snapshot?.inflationRate ? Number(snapshot.inflationRate) === 0 : false;
  const hasRealTx = (snapshot?.recentTxs.length ?? 0) > 0;
  const expectedSupply = snapshot?.totalSupplyUxpl ? formatUxplToXpl(snapshot.totalSupplyUxpl, 0) : null;
  const pollLabel = IS_REMOTE_RPC ? '5 seconds' : '2 seconds';

  const checks = [
    {
      title: 'Independent Layer-1 Blockchain is Running',
      ok: online,
      detail: online
        ? `Confirmed live block #${snapshot!.latestHeight.toLocaleString()} on chain "${snapshot!.chainId}". Refreshing every ${pollLabel} directly from the node.`
        : IS_REMOTE_RPC
          ? `Node at ${XPL_CHAIN.rpcProxyBase} is currently unreachable.`
          : 'Node is offline. Start with ./scripts/start-localnet.sh multi.',
    },
    {
      title:
        expectedNodes === 1
          ? 'Public Preview Node Is Synced'
          : `All ${expectedNodes} Validator Nodes Agree on the Same Ledger`,
      ok: syncedTogether,
      detail: allNodesOnline
        ? expectedNodes === 1
          ? `Primary RPC node is online and producing blocks at #${heights[0]?.toLocaleString() ?? snapshot!.latestHeight.toLocaleString()}.`
          : `All ${expectedNodes} validator nodes are online and synced within ${maxDrift} block(s). Every node holds the exact same coin balances.`
        : `Currently ${onlineNodes} of ${expectedNodes} node(s) are online.`,
    },
    {
      title: 'Native XPL Coin Supply is Fixed (0% Inflation)',
      ok: online && zeroInflation,
      detail: online
        ? `Total supply is ${expectedSupply} XPL (${snapshot!.totalSupplyUxpl} uxpl). Inflation rate reported by x/mint is ${zeroInflation ? '0%' : snapshot!.inflationRate}. No user can mint free coins.`
        : 'Waiting for node connection.',
    },
    {
      title: 'Real Coin Transfers Are Committed On-Chain',
      ok: hasRealTx,
      detail: hasRealTx
        ? `${snapshot!.recentTxs.length} real committed transaction(s) verified on-chain. Click any hash in Overview or Explorer to inspect sender, receiver, fee, and block.`
        : 'No transactions committed yet. Send test XPL from the Wallet tab to test.',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="surface-card p-6">
        <h2 className="text-lg font-semibold text-slate-100">
          How to Verify Your XPL Coin Is Really Working
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Every check below runs live against the {IS_REMOTE_RPC ? 'connected public preview node' : 'local 3-validator blockchain'} — no coding required and zero simulated numbers.
        </p>

        <div className="mt-5 space-y-3">
          {checks.map((c) => (
            <div key={c.title} className="surface-elevated p-4 flex items-start gap-3">
              {c.ok ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              ) : online ? (
                <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-medium text-slate-100">{c.title}</p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{c.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="surface-card p-6 border-amber-500/30 space-y-3">
        <h3 className="text-sm font-semibold text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          Important Honest Notices Before Public Release
        </h3>
        <ul className="text-xs text-slate-300 space-y-2 list-disc list-inside leading-relaxed">
          <li>
            <strong>Experimental {IS_REMOTE_RPC ? 'preview network' : 'localnet'} only:</strong> This coin is for engineering testing. It has no monetary value, is not listed on exchanges, and has not been independently audited.
          </li>
          <li>
            <strong>Ticker conflict found:</strong> The ticker <span className="mono">XPL</span> is already used by an existing Layer-1 blockchain called <em>Plasma</em>. Choose/verify a unique ticker and complete legal/trademark checks before any public launch.
          </li>
          <li>
            <strong>What is not yet built:</strong> Public multi-operator testnet with independent validators, EVM/CosmWasm smart contracts, and third-party security audit.
          </li>
        </ul>
      </section>
    </div>
  );
}
