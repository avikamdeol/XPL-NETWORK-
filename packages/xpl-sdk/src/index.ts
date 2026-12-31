import { fromBech32 } from '@cosmjs/encoding';
import { type OfflineDirectSigner } from '@cosmjs/proto-signing';
import { GasPrice, SigningStargateClient } from '@cosmjs/stargate';

export const XPL_DEFAULTS = {
  baseDenom: 'uxpl',
  displayDenom: 'XPL',
  exponent: 6,
  prefix: 'xpl',
  gasPrice: '0.0025uxpl',
} as const;

const MICRO = 1_000_000n;

export function formatUxplToXpl(amount: string, maxDecimals = 6): string {
  if (!/^\d+$/.test(amount)) return '0';
  const raw = BigInt(amount);
  const whole = raw / MICRO;
  const frac = raw % MICRO;
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (frac === 0n || maxDecimals <= 0) return wholeStr;
  const fracStr = frac.toString().padStart(6, '0').slice(0, maxDecimals).replace(/0+$/, '');
  return fracStr ? `${wholeStr}.${fracStr}` : wholeStr;
}

export function parseXplToUxpl(input: string): string | null {
  const cleaned = input.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(cleaned)) return null;
  const [w, f = ''] = cleaned.split('.');
  const total = BigInt(w) * MICRO + BigInt(f.padEnd(6, '0'));
  return total > 0n ? total.toString() : null;
}

export function isValidXplAddress(addr: string): boolean {
  try {
    const decoded = fromBech32(addr.trim(), 90);
    return decoded.prefix === XPL_DEFAULTS.prefix && decoded.data.length === 20;
  } catch {
    return false;
  }
}

export class XplClient {
  constructor(
    public readonly rpcUrl: string,
    public readonly restUrl: string
  ) {}

  private async getJson<T>(url: string): Promise<T> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return (await res.json()) as T;
  }

  getStatus() {
    return this.getJson(`${this.rpcUrl.replace(/\/$/, '')}/status`);
  }

  getBlock(height?: number) {
    const q = height ? `?height=${height}` : '';
    return this.getJson(`${this.rpcUrl.replace(/\/$/, '')}/block${q}`);
  }

  getAccount(address: string) {
    return this.getJson(
      `${this.restUrl.replace(/\/$/, '')}/cosmos/auth/v1beta1/accounts/${encodeURIComponent(address)}`
    );
  }

  getBalance(address: string, denom: string = XPL_DEFAULTS.baseDenom) {
    return this.getJson(
      `${this.restUrl.replace(/\/$/, '')}/cosmos/bank/v1beta1/balances/${encodeURIComponent(
        address
      )}/by_denom?denom=${encodeURIComponent(denom)}`
    );
  }

  getSupply() {
    return this.getJson(`${this.restUrl.replace(/\/$/, '')}/cosmos/bank/v1beta1/supply`);
  }

  getTx(hash: string) {
    return this.getJson(
      `${this.restUrl.replace(/\/$/, '')}/cosmos/tx/v1beta1/txs/${encodeURIComponent(hash.toUpperCase())}`
    );
  }

  getValidators() {
    return this.getJson(`${this.restUrl.replace(/\/$/, '')}/cosmos/staking/v1beta1/validators`);
  }

  getProposals() {
    return this.getJson(`${this.restUrl.replace(/\/$/, '')}/cosmos/gov/v1/proposals`);
  }

  async sendXpl(
    signer: OfflineDirectSigner,
    from: string,
    to: string,
    amountUxpl: string,
    memo = ''
  ) {
    if (!isValidXplAddress(from) || !isValidXplAddress(to)) {
      throw new Error('Invalid xpl1 address');
    }
    const normalizedRpc = this.rpcUrl.endsWith('/') ? this.rpcUrl : `${this.rpcUrl}/`;
    const client = await SigningStargateClient.connectWithSigner(normalizedRpc, signer, {
      gasPrice: GasPrice.fromString(XPL_DEFAULTS.gasPrice),
      broadcastPollIntervalMs: 600,
      broadcastTimeoutMs: 30_000,
    });
    try {
      return await client.sendTokens(
        from,
        to,
        [{ denom: XPL_DEFAULTS.baseDenom, amount: amountUxpl }],
        {
          amount: [{ denom: XPL_DEFAULTS.baseDenom, amount: '1000' }],
          gas: '200000',
        },
        memo
      );
    } finally {
      client.disconnect();
    }
  }
}
