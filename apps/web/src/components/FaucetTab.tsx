import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Droplets } from 'lucide-react';
import { formatUxplToXpl, IS_REMOTE_RPC, isValidXplAddress, XPL_CHAIN } from '../lib/chain';

interface FaucetStatus {
  status: string;
  network_mode: string;
  chain_id: string;
  drip_amount_uxpl: string;
  address_cooldown_s: number;
  daily_cap_uxpl: string;
  daily_spent_uxpl: string;
  dry_run: boolean;
}

export function FaucetTab({ defaultAddress = '' }: { defaultAddress?: string }) {
  const [faucetStatus, setFaucetStatus] = useState<FaucetStatus | null>(null);
  const [offline, setOffline] = useState(false);
  const [addr, setAddr] = useState(defaultAddress);
  const [busy, setBusy] = useState(false);
  const [resp, setResp] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (defaultAddress && !addr) setAddr(defaultAddress);
  }, [defaultAddress, addr]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), IS_REMOTE_RPC ? 10000 : 4000);
    let active = true;
    fetch(`${XPL_CHAIN.faucetBase}/api/v1/faucet/status`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('offline'))))
      .then((d: FaucetStatus) => {
        if (!active) return;
        setFaucetStatus(d);
        setOffline(false);
      })
      .catch(() => {
        if (!active) return;
        setFaucetStatus(null);
        setOffline(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    setResp(null);
    if (!isValidXplAddress(addr)) {
      setResp({ ok: false, text: 'Enter a valid xpl1… address.' });
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`${XPL_CHAIN.faucetBase}/api/v1/faucet/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: addr.trim() }),
      });
      const rawText = await r.text();
      let data: { tx_hash?: string; error?: string; status?: string } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as { tx_hash?: string; error?: string; status?: string };
        } catch {
          data = {};
        }
      }
      if (!r.ok) {
        setResp({
          ok: false,
          text:
            data.error ||
            `Faucet returned HTTP ${r.status}. If a transfer was already triggered, check your balance in a few seconds.`,
        });
      } else {
        setResp({ ok: true, text: `Submitted (${data.status}): ${data.tx_hash || 'ok'}` });
      }
    } catch {
      setResp({
        ok: false,
        text: IS_REMOTE_RPC
          ? 'Could not reach the faucet service.'
          : 'Faucet service is not running locally.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="surface-card p-5 border-amber-500/30 bg-amber-950/15 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-amber-200">Testnet tokens only:</strong> Faucet coins have <strong>zero guaranteed monetary value</strong> and cannot be used on any mainnet. The faucet service (<span className="mono">services/faucet/</span>) refuses to run against mainnet chain IDs and enforces cooldown, IP, and daily distribution limits.
        </p>
      </div>

      <section className="surface-card p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
          <Droplets className="w-5 h-5 text-blue-400" aria-hidden="true" />
          XPL Testnet Faucet
        </h2>

        {offline ? (
          <div className="surface-elevated p-4 text-xs text-slate-300 space-y-2">
            <p className="font-semibold text-amber-300">Faucet service offline / not deployed yet</p>
            <p>
              This UI never fakes token drips. To deploy the rate-limited faucet daemon (<span className="mono">services/faucet/</span>), run it against a funded testnet key or test locally:
            </p>
            <pre className="mono bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto text-slate-200">
{`cd services/faucet
FAUCET_NETWORK_MODE=localnet CHAIN_ID=${XPL_CHAIN.chainId} FAUCET_DRY_RUN=true go run .`}
            </pre>
          </div>
        ) : !faucetStatus ? (
          <div className="surface-elevated p-4 text-xs text-slate-400">
            Checking faucet status…
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="surface-elevated p-3">
              <div className="text-slate-400">Drip Amount</div>
              <div className="mono text-slate-100 mt-1">
                {formatUxplToXpl(faucetStatus.drip_amount_uxpl)} XPL
              </div>
            </div>
            <div className="surface-elevated p-3">
              <div className="text-slate-400">Daily Used</div>
              <div className="mono text-slate-100 mt-1">
                {formatUxplToXpl(faucetStatus.daily_spent_uxpl)} / {formatUxplToXpl(faucetStatus.daily_cap_uxpl)}
              </div>
            </div>
            <div className="surface-elevated p-3">
              <div className="text-slate-400">Mode</div>
              <div className="mono text-blue-300 mt-1">
                {faucetStatus.chain_id}{faucetStatus.dry_run ? ' (dry-run)' : ''}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleRequest} className="space-y-3">
          <div>
            <label htmlFor="faucet-addr" className="block text-xs text-slate-300 mb-1">
              Recipient XPL Address
            </label>
            <input
              id="faucet-addr"
              type="text"
              required
              value={addr}
              onChange={(e) => setAddr(e.target.value)}
              placeholder="xpl1…"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm mono text-slate-100 min-h-[44px]"
            />
          </div>
          <button
            type="submit"
            disabled={busy || offline}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium px-5 py-2.5 rounded-lg min-h-[44px] cursor-pointer"
          >
            {busy ? 'Requesting…' : offline ? 'Faucet Offline' : 'Request Test XPL'}
          </button>
        </form>

        {resp && (
          <p
            role="status"
            className={`text-xs rounded-lg p-3 mono break-all ${
              resp.ok
                ? 'bg-emerald-950/40 border border-emerald-500/30 text-emerald-200'
                : 'bg-red-950/40 border border-red-500/30 text-red-200'
            }`}
          >
            {resp.text}
          </p>
        )}
      </section>
    </div>
  );
}
