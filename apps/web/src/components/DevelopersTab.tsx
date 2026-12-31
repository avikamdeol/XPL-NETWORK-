import { useState } from 'react';
import { Code2, Terminal } from 'lucide-react';
import { IS_REMOTE_RPC, XPL_CHAIN } from '../lib/chain';

type Lang = 'curl' | 'ts' | 'go' | 'cli';

const RPC_DISPLAY = IS_REMOTE_RPC ? XPL_CHAIN.rpcProxyBase : 'http://127.0.0.1:26657';
const REST_DISPLAY = IS_REMOTE_RPC ? XPL_CHAIN.apiProxyBase : 'http://127.0.0.1:1317';

const SNIPPETS: Record<Lang, string> = {
  curl: `# Check live node status (${XPL_CHAIN.chainId})
curl -s ${RPC_DISPLAY}/status | jq '.result.sync_info'

# Query native uxpl supply
curl -s ${REST_DISPLAY}/cosmos/bank/v1beta1/supply | jq .

# Query account balance
curl -s "${REST_DISPLAY}/cosmos/bank/v1beta1/balances/xpl13lx64wy3pg26nnywymnaqvr870qa50semqmn20/by_denom?denom=uxpl" | jq .

# List active validators
curl -s ${REST_DISPLAY}/cosmos/staking/v1beta1/validators | jq '.validators[] | {moniker: .description.moniker, tokens, status}'`,
  ts: `import { XplClient, formatUxplToXpl } from '@xpl-network/sdk';

const client = new XplClient('${RPC_DISPLAY}', '${REST_DISPLAY}');

const status = await client.getStatus();
console.log('Latest height:', status.result.sync_info.latest_block_height);

const bal = await client.getBalance('xpl13lx64wy3pg26nnywymnaqvr870qa50semqmn20');
console.log('Balance:', formatUxplToXpl(bal.balance.amount), 'XPL');`,
  go: `package main

import (
    "fmt"
    "net/http"
    "io"
)

func main() {
    resp, err := http.Get("${REST_DISPLAY}/cosmos/bank/v1beta1/supply")
    if err != nil { panic(err) }
    defer resp.Body.Close()
    body, _ := io.ReadAll(resp.Body)
    fmt.Println(string(body))
}`,
  cli: `# Build daemon
make build

# Start 3-validator localnet
./scripts/init-localnet.sh multi
./scripts/start-localnet.sh multi

# Run live E2E tx & security checks
./scripts/test-tx-e2e.sh
./scripts/test-security-e2e.sh

# Submit a real transfer
./bin/xpld tx bank send alice <RECIPIENT_XPL1> 1000000uxpl \\
  --chain-id ${XPL_CHAIN.chainId} --node tcp://127.0.0.1:26657 \\
  --home .localnet/val0 --keyring-backend test --gas 200000 --fees 1000uxpl --yes`,
};

export function DevelopersTab() {
  const [lang, setLang] = useState<Lang>('curl');

  return (
    <div className="space-y-6">
      <section className="surface-card p-6">
        <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
          <Code2 className="w-5 h-5 text-blue-400" aria-hidden="true" />
          XPL Developer Platform
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Build directly on XPL Network using standard Cosmos SDK v0.55.2 / CometBFT v0.40.0 APIs and the lightweight <span className="mono">@xpl-network/sdk</span> TypeScript client (<span className="mono">packages/xpl-sdk/</span>).
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5 text-xs">
          <div className="surface-elevated p-4">
            <div className="text-slate-400 uppercase tracking-wider">Chain Parameters</div>
            <p className="mono text-slate-100 mt-2">chain_id: {XPL_CHAIN.chainId}</p>
            <p className="mono text-slate-300 mt-0.5">denom: uxpl (1 XPL = 10⁶ uxpl)</p>
            <p className="mono text-slate-300 mt-0.5">prefix: xpl / xplvaloper</p>
          </div>
          <div className="surface-elevated p-4">
            <div className="text-slate-400 uppercase tracking-wider">
              {IS_REMOTE_RPC ? 'Public Preview Endpoints' : 'Localnet Endpoints'}
            </div>
            <p className="mono text-slate-100 mt-2 break-all">RPC: {RPC_DISPLAY}</p>
            <p className="mono text-slate-300 mt-0.5 break-all">REST: {REST_DISPLAY}</p>
            {!IS_REMOTE_RPC && <p className="mono text-slate-300 mt-0.5">gRPC: 127.0.0.1:9090</p>}
          </div>
          <div className="surface-elevated p-4">
            <div className="text-slate-400 uppercase tracking-wider">Smart Contracts / EVM</div>
            <p className="text-amber-300 mt-2 font-medium">Not yet implemented</p>
            <p className="text-slate-400 mt-0.5">Currently native Cosmos SDK modules only (no EVM or CosmWasm).</p>
          </div>
        </div>
      </section>

      <section className="surface-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-400" aria-hidden="true" />
            Quick Start Examples
          </h3>
          <div className="flex gap-1 bg-slate-900 border border-slate-800 rounded-lg p-1">
            {(
              [
                ['curl', 'cURL'],
                ['ts', 'TypeScript SDK'],
                ['go', 'Go'],
                ['cli', 'xpld CLI'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLang(id)}
                className={`text-xs px-3 py-1 rounded-md font-medium cursor-pointer transition ${
                  lang === id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <pre className="mono text-xs bg-slate-950/90 border border-slate-800 rounded-xl p-4 overflow-x-auto text-slate-200 leading-relaxed">
          <code>{SNIPPETS[lang]}</code>
        </pre>
      </section>
    </div>
  );
}
