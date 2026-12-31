import { useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { fetchAllServiceHealth, type ServiceCheck } from '../lib/stakingGov';
import { type NetworkSnapshot } from '../lib/api';
import { VerifyTab } from './VerifyTab';

export function StatusTab({ snapshot }: { snapshot: NetworkSnapshot | null }) {
  const [checks, setChecks] = useState<ServiceCheck[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const run = async (cancelled?: () => boolean) => {
    setRefreshing(true);
    try {
      const res = await fetchAllServiceHealth();
      if (!cancelled?.()) setChecks(res);
    } finally {
      if (!cancelled?.()) setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        await run(() => !active);
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const id = setInterval(() => void poll(), 10000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="space-y-6">
      <section className="surface-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-400" aria-hidden="true" />
              Live Service Health Matrix
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Services are never marked operational unless actively verified live. Offline optional services (like PostgreSQL Indexer or Faucet) show honestly as offline.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void run()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            Recheck Now
          </button>
        </div>

        <div tabIndex={0} role="region" aria-label="Service health checks" className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Endpoint</th>
                <th>Status</th>
                <th>Latency</th>
                <th>Detail</th>
                <th>Last Checked</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((c) => (
                <tr key={c.name}>
                  <th scope="row" className="font-medium text-slate-100">{c.name}</th>
                  <td data-label="Endpoint" className="mono text-xs text-slate-400">{c.endpoint}</td>
                  <td data-label="Status">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full font-medium ${
                        c.status === 'operational'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-red-500/15 text-red-300 border border-red-500/30'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${c.status === 'operational' ? 'bg-emerald-400' : 'bg-red-400'}`} />
                      {c.status === 'operational' ? 'Operational' : 'Offline'}
                    </span>
                  </td>
                  <td data-label="Latency" className="mono text-xs">
                    {c.latencyMs !== null ? `${c.latencyMs}ms` : '—'}
                  </td>
                  <td data-label="Detail" className="text-xs text-slate-300">{c.detail}</td>
                  <td data-label="Checked" className="mono text-xs text-slate-400">{c.checkedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <VerifyTab snapshot={snapshot} />
    </div>
  );
}
