import { useEffect, useState } from 'react';
import { type DirectSecp256k1HdWallet } from '@cosmjs/proto-signing';
import { Coins, Shield, Unlock } from 'lucide-react';
import { type NetworkSnapshot } from '../lib/api';
import { formatUxplToXpl, parseXplToUxpl, truncateMiddle } from '../lib/chain';
import {
  claimAllRewards,
  delegateXpl,
  fetchDelegations,
  fetchStakingParams,
  fetchTotalRewardsUxpl,
  undelegateXpl,
  type DelegationEntry,
  type StakingParams,
} from '../lib/stakingGov';

interface StakingTabProps {
  snapshot: NetworkSnapshot | null;
  wallet: DirectSecp256k1HdWallet | null;
  address: string | null;
  onOpenWallet: () => void;
}

function formatUnbondingTime(raw: string | undefined | null): string {
  if (!raw) return 'Unavailable';
  const seconds = parseInt(raw, 10);
  if (Number.isNaN(seconds) || seconds < 0) return raw;
  if (seconds >= 86400) {
    const days = Math.round(seconds / 86400);
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  if (seconds >= 3600) {
    const hours = Math.round(seconds / 3600);
    return `${hours} hour${hours === 1 ? '' : 's'}`;
  }
  if (seconds >= 60) {
    const mins = Math.round(seconds / 60);
    return `${mins} min${mins === 1 ? '' : 's'}`;
  }
  return `${seconds}s`;
}

export function StakingTab({ snapshot, wallet, address, onOpenWallet }: StakingTabProps) {
  const [params, setParams] = useState<StakingParams | null>(null);
  const [delegations, setDelegations] = useState<DelegationEntry[]>([]);
  const [rewardsUxpl, setRewardsUxpl] = useState('0');
  const [selectedVal, setSelectedVal] = useState('');
  const [amountXpl, setAmountXpl] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const load = async (cancelled?: () => boolean) => {
    const p = await fetchStakingParams();
    if (cancelled?.()) return;
    setParams(p);
    if (address) {
      const [dels, rew] = await Promise.all([fetchDelegations(address), fetchTotalRewardsUxpl(address)]);
      if (cancelled?.()) return;
      setDelegations(dels);
      setRewardsUxpl(rew);
    } else {
      setDelegations([]);
      setRewardsUxpl('0');
    }
  };

  useEffect(() => {
    let active = true;
    void load(() => !active);
    return () => {
      active = false;
    };
  }, [address]);

  useEffect(() => {
    if (!selectedVal && snapshot?.validators[0]) {
      setSelectedVal(snapshot.validators[0].operatorAddress);
    }
  }, [snapshot, selectedVal]);

  const unbondingDays = formatUnbondingTime(params?.unbondingTime);

  const runAction = async (kind: 'delegate' | 'undelegate' | 'claim') => {
    if (!wallet || !address) return;
    setStatus(null);
    setBusy(true);
    try {
      if (kind === 'claim') {
        const vals = delegations.map((d) => d.validatorAddress);
        if (vals.length === 0) {
          setStatus({ ok: false, msg: 'No active delegations to claim rewards from.' });
          return;
        }
        const res = await claimAllRewards(wallet, address, vals);
        setStatus(
          res.code === 0
            ? { ok: true, msg: `Rewards claimed! Tx: ${res.transactionHash}` }
            : { ok: false, msg: res.rawLog || `Failed (code ${res.code})` }
        );
      } else {
        const uxpl = parseXplToUxpl(amountXpl);
        if (!uxpl || !selectedVal) {
          setStatus({ ok: false, msg: 'Choose a validator and enter a valid positive XPL amount.' });
          return;
        }
        const res =
          kind === 'delegate'
            ? await delegateXpl(wallet, address, selectedVal, uxpl)
            : await undelegateXpl(wallet, address, selectedVal, uxpl);
        setStatus(
          res.code === 0
            ? { ok: true, msg: `${kind === 'delegate' ? 'Delegated' : 'Undelegated'}! Tx: ${res.transactionHash}` }
            : { ok: false, msg: res.rawLog || `Failed (code ${res.code})` }
        );
        if (res.code === 0) setAmountXpl('');
      }
      await load();
    } catch (err) {
      setStatus({ ok: false, msg: err instanceof Error ? err.message : 'Transaction failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card p-5">
          <div className="text-xs text-slate-400 uppercase tracking-wider">Total Bonded Stake</div>
          <p className="mono text-xl font-semibold text-slate-100 mt-2">
            {snapshot?.bondedTokensUxpl ? `${formatUxplToXpl(snapshot.bondedTokensUxpl, 0)} XPL` : 'Unavailable'}
          </p>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-slate-400 uppercase tracking-wider">Unbonding Period</div>
          <p className="mono text-xl font-semibold text-slate-100 mt-2">{unbondingDays}</p>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-slate-400 uppercase tracking-wider">Your Pending Rewards</div>
          <p className="mono text-xl font-semibold text-slate-100 mt-2">
            {address ? `${formatUxplToXpl(rewardsUxpl, 6)} XPL` : 'Connect Wallet'}
          </p>
          <p className="text-xs text-slate-500 mt-1">Rewards are variable and not guaranteed (inflation is currently 0%).</p>
        </div>
      </div>

      {!wallet ? (
        <div className="surface-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Unlock className="w-4 h-4 text-blue-400" aria-hidden="true" />
              Unlock your XPL Wallet to delegate or claim rewards
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Staking transactions are signed client-side directly against the Cosmos <span className="mono">x/staking</span> module.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWallet}
            className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-5 py-2.5 rounded-lg cursor-pointer"
          >
            Open Wallet
          </button>
        </div>
      ) : (
        <div className="surface-card p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Coins className="w-4 h-4 text-blue-400" aria-hidden="true" />
            Manage Delegation
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="stake-val" className="block text-xs text-slate-300 mb-1">Validator</label>
              <select
                id="stake-val"
                value={selectedVal}
                onChange={(e) => setSelectedVal(e.target.value)}
                className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-100 min-h-[44px]"
              >
                {(snapshot?.validators ?? []).map((v) => (
                  <option key={v.operatorAddress} value={v.operatorAddress}>
                    {v.moniker} ({(Number(v.commissionRate) * 100).toFixed(1)}% comm)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="stake-amt" className="block text-xs text-slate-300 mb-1">Amount (XPL)</label>
              <input
                id="stake-amt"
                type="text"
                inputMode="decimal"
                value={amountXpl}
                onChange={(e) => setAmountXpl(e.target.value)}
                placeholder="10.0"
                className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3 py-2.5 text-sm mono text-slate-100 min-h-[44px]"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction('delegate')}
              className="bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg cursor-pointer"
            >
              Delegate XPL
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction('undelegate')}
              className="bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-100 text-sm font-medium px-4 py-2 rounded-lg cursor-pointer"
            >
              Undelegate
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction('claim')}
              className="bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg cursor-pointer"
            >
              Claim Rewards
            </button>
          </div>
          {status && (
            <p
              role="status"
              className={`text-xs rounded-lg p-3 mono break-all ${
                status.ok
                  ? 'bg-emerald-950/40 border border-emerald-500/30 text-emerald-200'
                  : 'bg-red-950/40 border border-red-500/30 text-red-200'
              }`}
            >
              {status.msg}
            </p>
          )}
          {delegations.length > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Your Active Delegations
              </h3>
              <ul className="space-y-1.5 text-xs">
                {delegations.map((d) => {
                  const valMoniker = snapshot?.validators.find(
                    (v) => v.operatorAddress === d.validatorAddress
                  )?.moniker;
                  return (
                    <li key={d.validatorAddress} className="surface-elevated px-3 py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-200">
                        {valMoniker ?? truncateMiddle(d.validatorAddress, 14, 6)}
                      </span>
                      <span className="mono text-slate-100">{formatUxplToXpl(d.amountUxpl)} XPL</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      <section aria-labelledby="staking-vals-heading">
        <h2 id="staking-vals-heading" className="text-sm font-semibold text-slate-100 flex items-center gap-2 mb-3">
          <Shield className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          Validator Directory
        </h2>
        <div tabIndex={0} role="region" aria-labelledby="staking-vals-heading" className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Moniker</th>
                <th>Operator Address</th>
                <th>Bonded</th>
                <th>Commission</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(snapshot?.validators ?? []).map((v) => (
                <tr key={v.operatorAddress}>
                  <th scope="row" className="font-medium text-slate-100">{v.moniker}</th>
                  <td data-label="Operator" className="mono text-xs text-slate-300">{truncateMiddle(v.operatorAddress, 14, 6)}</td>
                  <td data-label="Bonded" className="mono text-xs">{formatUxplToXpl(v.tokensUxpl, 0)} XPL</td>
                  <td data-label="Commission" className="mono text-xs">{(Number(v.commissionRate) * 100).toFixed(1)}%</td>
                  <td data-label="Status">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        v.status === 'BOND_STATUS_BONDED' && !v.jailed
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {v.jailed ? 'Jailed' : v.status === 'BOND_STATUS_BONDED' ? 'Bonded' : v.status}
                    </span>
                  </td>
                </tr>
              ))}
              {(!snapshot || snapshot.validators.length === 0) && (
                <tr>
                  <td colSpan={5} className="text-center text-slate-400 py-8">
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
