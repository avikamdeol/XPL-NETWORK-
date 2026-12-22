import { type DirectSecp256k1HdWallet } from '@cosmjs/proto-signing';
import { GasPrice, SigningStargateClient } from '@cosmjs/stargate';
import { XPL_CHAIN } from './chain';

export interface StakingParams {
  unbondingTime: string;
  maxValidators: number;
  bondDenom: string;
}

export interface DelegationEntry {
  validatorAddress: string;
  amountUxpl: string;
}

export interface GovProposal {
  id: string;
  title: string;
  summary: string;
  status: string;
  votingEndTime: string;
  totalDepositUxpl: string;
  yesCount: string;
  noCount: string;
  abstainCount: string;
  vetoCount: string;
}

export interface ServiceCheck {
  name: string;
  endpoint: string;
  status: 'operational' | 'degraded' | 'offline';
  latencyMs: number | null;
  detail: string;
  checkedAt: string;
}

async function getJson<T>(url: string, timeoutMs = 3500): Promise<T> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: c.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

export async function fetchStakingParams(): Promise<StakingParams | null> {
  try {
    const res = await getJson<{
      params: { unbonding_time: string; max_validators: number; bond_denom: string };
    }>(`${XPL_CHAIN.apiProxyBase}/cosmos/staking/v1beta1/params`);
    return {
      unbondingTime: res.params.unbonding_time,
      maxValidators: res.params.max_validators,
      bondDenom: res.params.bond_denom,
    };
  } catch {
    return null;
  }
}

export async function fetchDelegations(address: string): Promise<DelegationEntry[]> {
  try {
    const res = await getJson<{
      delegation_responses: Array<{
        delegation: { validator_address: string };
        balance: { denom: string; amount: string };
      }>;
    }>(`${XPL_CHAIN.apiProxyBase}/cosmos/staking/v1beta1/delegations/${encodeURIComponent(address)}`);
    return (res.delegation_responses ?? []).map((d) => ({
      validatorAddress: d.delegation.validator_address,
      amountUxpl: d.balance.amount,
    }));
  } catch {
    return [];
  }
}

export async function fetchTotalRewardsUxpl(address: string): Promise<string> {
  try {
    const res = await getJson<{
      total: Array<{ denom: string; amount: string }>;
    }>(`${XPL_CHAIN.apiProxyBase}/cosmos/distribution/v1beta1/delegators/${encodeURIComponent(address)}/rewards`);
    const found = (res.total ?? []).find((c) => c.denom === XPL_CHAIN.baseDenom);
    if (!found) return '0';
    return found.amount.split('.')[0] || '0';
  } catch {
    return '0';
  }
}

export async function fetchGovProposals(): Promise<GovProposal[]> {
  try {
    const res = await getJson<{
      proposals: Array<{
        id: string;
        title?: string;
        summary?: string;
        status: string;
        voting_end_time?: string;
        total_deposit?: Array<{ denom: string; amount: string }>;
        final_tally_result?: {
          yes_count?: string;
          no_count?: string;
          abstain_count?: string;
          no_with_veto_count?: string;
        };
      }>;
    }>(`${XPL_CHAIN.apiProxyBase}/cosmos/gov/v1/proposals`);
    return (res.proposals ?? []).map((p) => ({
      id: p.id,
      title: p.title || `Proposal #${p.id}`,
      summary: p.summary || '',
      status: p.status,
      votingEndTime: p.voting_end_time || '',
      totalDepositUxpl: p.total_deposit?.find((c) => c.denom === XPL_CHAIN.baseDenom)?.amount ?? '0',
      yesCount: p.final_tally_result?.yes_count ?? '0',
      noCount: p.final_tally_result?.no_count ?? '0',
      abstainCount: p.final_tally_result?.abstain_count ?? '0',
      vetoCount: p.final_tally_result?.no_with_veto_count ?? '0',
    }));
  } catch {
    return [];
  }
}

export async function delegateXpl(
  wallet: DirectSecp256k1HdWallet,
  delegator: string,
  validator: string,
  amountUxpl: string
) {
  const client = await SigningStargateClient.connectWithSigner(
    `${window.location.origin}${XPL_CHAIN.rpcProxyBase}`,
    wallet,
    { gasPrice: GasPrice.fromString(`${XPL_CHAIN.gasPriceUxpl}${XPL_CHAIN.baseDenom}`) }
  );
  try {
    return await client.delegateTokens(
      delegator,
      validator,
      { denom: XPL_CHAIN.baseDenom, amount: amountUxpl },
      { amount: [{ denom: XPL_CHAIN.baseDenom, amount: '1500' }], gas: '300000' }
    );
  } finally {
    client.disconnect();
  }
}

export async function undelegateXpl(
  wallet: DirectSecp256k1HdWallet,
  delegator: string,
  validator: string,
  amountUxpl: string
) {
  const client = await SigningStargateClient.connectWithSigner(
    `${window.location.origin}${XPL_CHAIN.rpcProxyBase}`,
    wallet,
    { gasPrice: GasPrice.fromString(`${XPL_CHAIN.gasPriceUxpl}${XPL_CHAIN.baseDenom}`) }
  );
  try {
    return await client.undelegateTokens(
      delegator,
      validator,
      { denom: XPL_CHAIN.baseDenom, amount: amountUxpl },
      { amount: [{ denom: XPL_CHAIN.baseDenom, amount: '1500' }], gas: '300000' }
    );
  } finally {
    client.disconnect();
  }
}

export async function claimAllRewards(
  wallet: DirectSecp256k1HdWallet,
  delegator: string,
  validators: string[]
) {
  const client = await SigningStargateClient.connectWithSigner(
    `${window.location.origin}${XPL_CHAIN.rpcProxyBase}`,
    wallet,
    { gasPrice: GasPrice.fromString(`${XPL_CHAIN.gasPriceUxpl}${XPL_CHAIN.baseDenom}`) }
  );
  try {
    const msgs = validators.map((v) => ({
      typeUrl: '/cosmos.distribution.v1beta1.MsgWithdrawDelegatorReward',
      value: { delegatorAddress: delegator, validatorAddress: v },
    }));
    return await client.signAndBroadcast(
      delegator,
      msgs,
      { amount: [{ denom: XPL_CHAIN.baseDenom, amount: '1500' }], gas: '300000' }
    );
  } finally {
    client.disconnect();
  }
}

export async function castGovVote(
  wallet: DirectSecp256k1HdWallet,
  voter: string,
  proposalId: string,
  option: 1 | 2 | 3 | 4
) {
  const client = await SigningStargateClient.connectWithSigner(
    `${window.location.origin}${XPL_CHAIN.rpcProxyBase}`,
    wallet,
    { gasPrice: GasPrice.fromString(`${XPL_CHAIN.gasPriceUxpl}${XPL_CHAIN.baseDenom}`) }
  );
  try {
    const msg = {
      typeUrl: '/cosmos.gov.v1.MsgVote',
      value: {
        proposalId: BigInt(proposalId),
        voter,
        option,
        metadata: '',
      },
    };
    return await client.signAndBroadcast(
      voter,
      [msg],
      { amount: [{ denom: XPL_CHAIN.baseDenom, amount: '1000' }], gas: '200000' }
    );
  } finally {
    client.disconnect();
  }
}

async function probeService(name: string, endpoint: string, url: string, check: (data: unknown) => string): Promise<ServiceCheck> {
  const start = performance.now();
  const checkedAt = new Date().toLocaleTimeString();
  try {
    const data = await getJson<unknown>(url, 2500);
    return {
      name,
      endpoint,
      status: 'operational',
      latencyMs: Math.round(performance.now() - start),
      detail: check(data),
      checkedAt,
    };
  } catch {
    return {
      name,
      endpoint,
      status: 'offline',
      latencyMs: null,
      detail: 'Unreachable / not running',
      checkedAt,
    };
  }
}

export async function fetchAllServiceHealth(): Promise<ServiceCheck[]> {
  return Promise.all([
    probeService('Consensus & RPC (val0)', '127.0.0.1:26657', '/rpc0/status', (d) => {
      const s = d as { result: { sync_info: { latest_block_height: string; catching_up: boolean } } };
      return `Height #${s.result.sync_info.latest_block_height} · catching_up=${s.result.sync_info.catching_up}`;
    }),
    probeService('Validator RPC (val1)', '127.0.0.1:26667', '/rpc1/status', (d) => {
      const s = d as { result: { sync_info: { latest_block_height: string } } };
      return `Height #${s.result.sync_info.latest_block_height}`;
    }),
    probeService('Validator RPC (val2)', '127.0.0.1:26677', '/rpc2/status', (d) => {
      const s = d as { result: { sync_info: { latest_block_height: string } } };
      return `Height #${s.result.sync_info.latest_block_height}`;
    }),
    probeService('Cosmos REST API (val0)', '127.0.0.1:1317', '/api/cosmos/bank/v1beta1/supply', () => 'Bank & module REST serving'),
    probeService('PostgreSQL Indexer API', '127.0.0.1:8080', '/indexer/health', () => 'Indexer healthy'),
    probeService('Testnet Faucet Service', '127.0.0.1:8081', '/faucet/health', () => 'Faucet online'),
  ]);
}
