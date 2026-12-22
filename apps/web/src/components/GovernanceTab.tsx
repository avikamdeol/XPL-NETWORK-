import { useEffect, useState } from 'react';
import { type DirectSecp256k1HdWallet } from '@cosmjs/proto-signing';
import { Vote } from 'lucide-react';
import { formatUxplToXpl } from '../lib/chain';
import { castGovVote, fetchGovProposals, type GovProposal } from '../lib/stakingGov';

interface GovernanceTabProps {
  wallet: DirectSecp256k1HdWallet | null;
  address: string | null;
  onOpenWallet: () => void;
}

export function GovernanceTab({ wallet, address, onOpenWallet }: GovernanceTabProps) {
  const [proposals, setProposals] = useState<GovProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    const list = await fetchGovProposals();
    setProposals(list);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const vote = async (proposalId: string, option: 1 | 2 | 3 | 4, label: string) => {
    if (!wallet || !address) return;
    setBusyId(proposalId);
    setMsg(null);
    try {
      const res = await castGovVote(wallet, address, proposalId, option);
      setMsg(
        res.code === 0
          ? { ok: true, text: `Voted "${label}" on #${proposalId}! Tx: ${res.transactionHash}` }
          : { ok: false, text: res.rawLog || `Vote rejected (code ${res.code})` }
      );
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Vote broadcast failed.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="surface-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
            <Vote className="w-5 h-5 text-blue-400" aria-hidden="true" />
            On-Chain Governance (<span className="mono text-base">x/gov/v1</span>)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Proposals, deposits, and votes are read live from the blockchain. No votes are ever simulated.
          </p>
        </div>
        {!wallet && (
          <button
            type="button"
            onClick={onOpenWallet}
            className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 rounded-lg cursor-pointer"
          >
            Unlock Wallet to Vote
          </button>
        )}
      </div>

      {msg && (
        <p
          role="status"
          className={`text-xs rounded-lg p-3 mono break-all ${
            msg.ok
              ? 'bg-emerald-950/40 border border-emerald-500/30 text-emerald-200'
              : 'bg-red-950/40 border border-red-500/30 text-red-200'
          }`}
        >
          {msg.text}
        </p>
      )}

      {loading ? (
        <div className="surface-card p-8 text-center text-sm text-slate-400">Loading on-chain proposals…</div>
      ) : proposals.length === 0 ? (
        <div className="surface-card p-8 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">No on-chain governance proposals yet</p>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            The <span className="mono">x/gov</span> module is active on-chain (minimum deposit: 10 XPL). Proposals submitted via <span className="mono">xpld tx gov submit-proposal</span> will appear here live.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {proposals.map((p) => (
            <article key={p.id} className="surface-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-100">
                  #{p.id} — {p.title}
                </h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30 mono">
                  {p.status.replace('PROPOSAL_STATUS_', '')}
                </span>
              </div>
              {p.summary && <p className="text-xs text-slate-300">{p.summary}</p>}
              <div className="flex flex-wrap gap-4 text-xs text-slate-400 mono">
                <span>Deposit: {formatUxplToXpl(p.totalDepositUxpl)} XPL</span>
                <span>Yes: {p.yesCount}</span>
                <span>No: {p.noCount}</span>
                <span>Abstain: {p.abstainCount}</span>
                <span>Veto: {p.vetoCount}</span>
              </div>
              {wallet && p.status === 'PROPOSAL_STATUS_VOTING_PERIOD' && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {(
                    [
                      [1, 'Yes'],
                      [3, 'No'],
                      [2, 'Abstain'],
                      [4, 'No with Veto'],
                    ] as const
                  ).map(([opt, label]) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => void vote(p.id, opt, label)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-blue-600 text-slate-100 transition cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
