import { fromBech32 } from '@cosmjs/encoding';

const env = import.meta.env;
const stripSlash = (u: string) => u.replace(/\/+$/, '');

const RPC_BASE = stripSlash(env.VITE_RPC_URL || '/rpc0');
const API_BASE = stripSlash(env.VITE_REST_URL || '/api');
const INDEXER_BASE = stripSlash(env.VITE_INDEXER_URL || '/indexer');
const FAUCET_BASE = stripSlash(env.VITE_FAUCET_URL || '/faucet');
const IS_CUSTOM_RPC = Boolean(env.VITE_RPC_URL);
export const IS_REMOTE_RPC = /^https?:\/\//i.test(RPC_BASE);

export const XPL_CHAIN = {
  chainId: env.VITE_CHAIN_ID || 'xpl-local-1',
  chainName: env.VITE_CHAIN_NAME || 'XPL Network Localnet',
  coinName: 'XPL Coin',
  baseDenom: 'uxpl',
  displayDenom: 'XPL',
  exponent: 6,
  prefix: 'xpl',
  valPrefix: 'xplvaloper',
  gasPriceUxpl: '0.0025',
  defaultSendGas: 200_000,
  defaultSendFeeUxpl: '1000', // 0.001 XPL (> 0.0025 * 200,000 = 500 uxpl)
  // Publicly known localnet test account addresses ONLY (no private keys ever stored in frontend)
  sampleAddresses: [
    {
      label: 'Alice (localnet test account)',
      address: 'xpl13lx64wy3pg26nnywymnaqvr870qa50semqmn20',
    },
    {
      label: 'Bob (localnet test account)',
      address: 'xpl1g68cpe5vaxj3erdrf7ej7cktch73lr2y2hj3lc',
    },
  ],
  rpcProxyBase: RPC_BASE,
  apiProxyBase: API_BASE,
  indexerBase: INDEXER_BASE,
  faucetBase: FAUCET_BASE,
  validatorRpcs: IS_CUSTOM_RPC
    ? [{ id: 'primary', label: 'Primary Public RPC', rpcPath: RPC_BASE, port: '443' }]
    : [
        { id: 'val0', label: 'Validator 0', rpcPath: '/rpc0', port: '26657' },
        { id: 'val1', label: 'Validator 1', rpcPath: '/rpc1', port: '26667' },
        { id: 'val2', label: 'Validator 2', rpcPath: '/rpc2', port: '26677' },
      ],
} as const;

export function getAbsoluteRpcUrl(): string {
  const base = /^https?:\/\//i.test(XPL_CHAIN.rpcProxyBase)
    ? XPL_CHAIN.rpcProxyBase
    : `${window.location.origin}${XPL_CHAIN.rpcProxyBase}`;
  // Trailing slash ensures path-based reverse proxies (e.g. Caddy handle_path /rpc/*)
  // forward CosmJS JSON-RPC POST requests to the node instead of a catch-all route.
  return base.endsWith('/') ? base : `${base}/`;
}

const MICRO_FACTOR = 1_000_000n;

/**
 * Formats an integer uxpl amount string into a display XPL string using BigInt math only.
 * Zero floating-point arithmetic is used.
 */
export function formatUxplToXpl(amountStr: string | undefined | null, maxDecimals = 6): string {
  if (!amountStr || !/^\d+$/.test(amountStr)) return '0';
  const raw = BigInt(amountStr);
  const whole = raw / MICRO_FACTOR;
  const frac = raw % MICRO_FACTOR;
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (frac === 0n || maxDecimals <= 0) return wholeFormatted;
  const fracStr = frac.toString().padStart(6, '0').slice(0, maxDecimals).replace(/0+$/, '');
  return fracStr ? `${wholeFormatted}.${fracStr}` : wholeFormatted;
}

/**
 * Parses a decimal XPL string (up to 6 decimal places) into an integer uxpl string
 * using pure string & BigInt arithmetic — NO floating-point operations.
 */
export function parseXplToUxpl(input: string): string | null {
  const cleaned = input.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(cleaned)) return null;
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const fracPadded = fracPart.padEnd(6, '0');
  const total = BigInt(wholePart) * MICRO_FACTOR + BigInt(fracPadded);
  if (total <= 0n) return null;
  return total.toString();
}

export function getAbsoluteRestUrl(): string {
  if (/^https?:\/\//i.test(XPL_CHAIN.apiProxyBase)) {
    return XPL_CHAIN.apiProxyBase;
  }
  return `${window.location.origin}${XPL_CHAIN.apiProxyBase}`;
}

export function isUintString(value: string | undefined | null): value is string {
  return Boolean(value && /^\d+$/.test(value));
}

export function isValidXplAddress(address: string): boolean {
  try {
    const decoded = fromBech32(address.trim(), 90);
    return decoded.prefix === XPL_CHAIN.prefix && decoded.data.length === 20;
  } catch {
    return false;
  }
}

export function truncateMiddle(str: string, start = 10, end = 6): string {
  if (!str || str.length <= start + end + 3) return str;
  return `${str.slice(0, start)}…${str.slice(-end)}`;
}

export function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return new Date(ts).toLocaleDateString();
}
