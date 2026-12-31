import { IS_REMOTE_RPC, XPL_CHAIN } from './chain';

export interface NodeHealth {
  id: string;
  label: string;
  port: string;
  online: boolean;
  moniker?: string;
  chainId?: string;
  height?: number;
  catchingUp?: boolean;
  votingPower?: string;
  peers?: number;
  latestBlockTime?: string;
}

export interface BlockSummary {
  height: number;
  hash: string;
  prevHash: string;
  time: string;
  txCount: number;
  proposer: string;
}

export interface TxSummary {
  txhash: string;
  height: number;
  code: number;
  rawLog: string;
  timestamp: string;
  gasWanted: string;
  gasUsed: string;
  feeUxpl: string;
  msgType: string;
  from?: string;
  to?: string;
  amountUxpl?: string;
  denom?: string;
}

export interface ValidatorInfo {
  operatorAddress: string;
  moniker: string;
  status: string;
  jailed: boolean;
  tokensUxpl: string;
  commissionRate: string;
}

export interface NetworkSnapshot {
  online: boolean;
  latestHeight: number;
  chainId: string;
  totalSupplyUxpl: string | null;
  bondedTokensUxpl: string | null;
  inflationRate: string | null;
  avgBlockTimeSec: number | null;
  nodes: NodeHealth[];
  validators: ValidatorInfo[];
  recentBlocks: BlockSummary[];
  recentTxs: TxSummary[];
  lastUpdated: number;
  error?: string;
}

async function fetchJson<T>(url: string, timeoutMs = 12000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchNodeHealth(node: (typeof XPL_CHAIN.validatorRpcs)[number]): Promise<NodeHealth> {
  try {
    const [statusRes, netRes] = await Promise.all([
      fetchJson<{
        result: {
          node_info: { moniker: string; network: string };
          sync_info: { latest_block_height: string; catching_up: boolean; latest_block_time: string };
          validator_info: { voting_power: string };
        };
      }>(`${node.rpcPath}/status`),
      fetchJson<{ result: { n_peers: string } }>(`${node.rpcPath}/net_info`).catch(() => null),
    ]);
    return {
      id: node.id,
      label: node.label,
      port: node.port,
      online: true,
      moniker: statusRes.result.node_info.moniker,
      chainId: statusRes.result.node_info.network,
      height: Number(statusRes.result.sync_info.latest_block_height),
      catchingUp: statusRes.result.sync_info.catching_up,
      votingPower: statusRes.result.validator_info.voting_power,
      peers: netRes ? Number(netRes.result.n_peers) : undefined,
      latestBlockTime: statusRes.result.sync_info.latest_block_time,
    };
  } catch {
    return { id: node.id, label: node.label, port: node.port, online: false };
  }
}

interface RawTxResponse {
  txhash: string;
  height: string;
  code: number;
  raw_log?: string;
  timestamp: string;
  gas_wanted?: string;
  gas_used?: string;
  tx?: {
    body?: {
      messages?: Array<Record<string, unknown>>;
    };
    auth_info?: {
      fee?: {
        amount?: Array<{ denom: string; amount: string }>;
      };
    };
  };
}

function parseTxResponse(r: RawTxResponse): TxSummary {
  const msg = r.tx?.body?.messages?.[0] ?? {};
  const msgType = typeof msg['@type'] === 'string' ? msg['@type'] : 'unknown';
  const feeCoin = r.tx?.auth_info?.fee?.amount?.find((c) => c.denom === XPL_CHAIN.baseDenom);
  let xplAmt: { denom: string; amount: string } | undefined;
  if (Array.isArray(msg.amount)) {
    const amountArr = msg.amount as Array<{ denom: string; amount: string }>;
    xplAmt = amountArr.find((c) => c.denom === XPL_CHAIN.baseDenom) ?? amountArr[0];
  } else if (
    msg.amount &&
    typeof msg.amount === 'object' &&
    typeof (msg.amount as Record<string, unknown>).amount === 'string' &&
    typeof (msg.amount as Record<string, unknown>).denom === 'string'
  ) {
    xplAmt = msg.amount as { denom: string; amount: string };
  }

  const from =
    typeof msg.from_address === 'string'
      ? msg.from_address
      : typeof msg.delegator_address === 'string'
        ? msg.delegator_address
        : typeof msg.voter === 'string'
          ? msg.voter
          : undefined;
  const to =
    typeof msg.to_address === 'string'
      ? msg.to_address
      : typeof msg.validator_address === 'string'
        ? msg.validator_address
        : undefined;

  return {
    txhash: r.txhash,
    height: Number(r.height),
    code: r.code ?? 0,
    rawLog: r.raw_log ?? '',
    timestamp: r.timestamp,
    gasWanted: r.gas_wanted ?? '0',
    gasUsed: r.gas_used ?? '0',
    feeUxpl: feeCoin?.amount ?? '0',
    msgType,
    from,
    to,
    amountUxpl: xplAmt?.amount,
    denom: xplAmt?.denom,
  };
}

export async function fetchNetworkSnapshot(): Promise<NetworkSnapshot> {
  const nodes = await Promise.all(XPL_CHAIN.validatorRpcs.map(fetchNodeHealth));
  const primary = nodes.find((n) => n.online);

  if (!primary || !primary.height) {
    return {
      online: false,
      latestHeight: 0,
      chainId: XPL_CHAIN.chainId,
      totalSupplyUxpl: null,
      bondedTokensUxpl: null,
      inflationRate: null,
      avgBlockTimeSec: null,
      nodes,
      validators: [],
      recentBlocks: [],
      recentTxs: [],
      lastUpdated: Date.now(),
      error: IS_REMOTE_RPC
        ? `Public blockchain node (${XPL_CHAIN.rpcProxyBase}) is unreachable right now.`
        : 'Local blockchain node is offline. Start it with ./scripts/start-localnet.sh multi',
    };
  }

  const minH = Math.max(1, primary.height - 9);

  const [supplyRes, poolRes, inflationRes, valsRes, blocksRes, txsRes] = await Promise.all([
    fetchJson<{ supply: Array<{ denom: string; amount: string }> }>(
      `${XPL_CHAIN.apiProxyBase}/cosmos/bank/v1beta1/supply`
    ).catch(() => null),
    fetchJson<{ pool: { bonded_tokens: string } }>(
      `${XPL_CHAIN.apiProxyBase}/cosmos/staking/v1beta1/pool`
    ).catch(() => null),
    fetchJson<{ inflation: string }>(
      `${XPL_CHAIN.apiProxyBase}/cosmos/mint/v1beta1/inflation`
    ).catch(() => null),
    fetchJson<{
      validators: Array<{
        operator_address: string;
        status: string;
        jailed: boolean;
        tokens: string;
        description: { moniker: string };
        commission: { commission_rates: { rate: string } };
      }>;
    }>(`${XPL_CHAIN.apiProxyBase}/cosmos/staking/v1beta1/validators`).catch(() => null),
    fetchJson<{
      result: {
        block_metas: Array<{
          block_id: { hash: string };
          num_txs: string;
          header: {
            height: string;
            time: string;
            proposer_address: string;
            last_block_id: { hash: string };
          };
        }>;
      };
    }>(`${XPL_CHAIN.rpcProxyBase}/blockchain?minHeight=${minH}&maxHeight=${primary.height}`).catch(
      () => null
    ),
    fetchJson<{ tx_responses: RawTxResponse[] }>(
      `${XPL_CHAIN.apiProxyBase}/cosmos/tx/v1beta1/txs?order_by=ORDER_BY_DESC&pagination.limit=20&query=${encodeURIComponent(
        'tx.height>0'
      )}`
    ).catch(() => null),
  ]);

  const supplyCoin = supplyRes?.supply.find((c) => c.denom === XPL_CHAIN.baseDenom);
  const recentBlocks: BlockSummary[] = (blocksRes?.result.block_metas ?? []).map((m) => ({
    height: Number(m.header.height),
    hash: m.block_id.hash,
    prevHash: m.header.last_block_id?.hash ?? '',
    time: m.header.time,
    txCount: Number(m.num_txs ?? '0'),
    proposer: m.header.proposer_address,
  }));

  let avgBlockTimeSec: number | null = null;
  if (recentBlocks.length >= 2) {
    const newest = Date.parse(recentBlocks[0].time);
    const oldest = Date.parse(recentBlocks[recentBlocks.length - 1].time);
    const span = newest - oldest;
    if (span > 0) {
      avgBlockTimeSec = span / 1000 / (recentBlocks.length - 1);
    }
  }

  const validators: ValidatorInfo[] = (valsRes?.validators ?? []).map((v) => ({
    operatorAddress: v.operator_address,
    moniker: v.description.moniker,
    status: v.status,
    jailed: v.jailed,
    tokensUxpl: v.tokens,
    commissionRate: v.commission.commission_rates.rate,
  }));

  return {
    online: true,
    latestHeight: primary.height,
    chainId: primary.chainId ?? XPL_CHAIN.chainId,
    totalSupplyUxpl: supplyCoin?.amount ?? null,
    bondedTokensUxpl: poolRes?.pool.bonded_tokens ?? null,
    inflationRate: inflationRes?.inflation ?? null,
    avgBlockTimeSec,
    nodes,
    validators,
    recentBlocks,
    recentTxs: (txsRes?.tx_responses ?? []).map(parseTxResponse),
    lastUpdated: Date.now(),
  };
}

export async function fetchAddressBalance(address: string): Promise<{
  availableUxpl: string;
  stakedUxpl: string;
}> {
  const [balRes, delRes] = await Promise.all([
    fetchJson<{ balance: { denom: string; amount: string } }>(
      `${XPL_CHAIN.apiProxyBase}/cosmos/bank/v1beta1/balances/${encodeURIComponent(
        address
      )}/by_denom?denom=${XPL_CHAIN.baseDenom}`
    ),
    fetchJson<{
      delegation_responses: Array<{ balance: { denom: string; amount: string } }>;
    }>(`${XPL_CHAIN.apiProxyBase}/cosmos/staking/v1beta1/delegations/${encodeURIComponent(address)}`).catch(
      () => null
    ),
  ]);

  let staked = 0n;
  for (const d of delRes?.delegation_responses ?? []) {
    if (d.balance?.denom === XPL_CHAIN.baseDenom && /^\d+$/.test(d.balance.amount)) {
      staked += BigInt(d.balance.amount);
    }
  }

  return {
    availableUxpl: balRes.balance?.amount ?? '0',
    stakedUxpl: staked.toString(),
  };
}

export async function fetchAddressTxs(address: string): Promise<TxSummary[]> {
  const [sent, recv] = await Promise.all([
    fetchJson<{ tx_responses: RawTxResponse[] }>(
      `${XPL_CHAIN.apiProxyBase}/cosmos/tx/v1beta1/txs?order_by=ORDER_BY_DESC&pagination.limit=25&query=${encodeURIComponent(
        `message.sender='${address}'`
      )}`
    ).catch(() => ({ tx_responses: [] })),
    fetchJson<{ tx_responses: RawTxResponse[] }>(
      `${XPL_CHAIN.apiProxyBase}/cosmos/tx/v1beta1/txs?order_by=ORDER_BY_DESC&pagination.limit=25&query=${encodeURIComponent(
        `transfer.recipient='${address}'`
      )}`
    ).catch(() => ({ tx_responses: [] })),
  ]);

  const map = new Map<string, TxSummary>();
  for (const r of [...(sent.tx_responses ?? []), ...(recv.tx_responses ?? [])]) {
    map.set(r.txhash, parseTxResponse(r));
  }
  return Array.from(map.values()).sort((a, b) => b.height - a.height);
}

export async function fetchTxByHash(hash: string): Promise<TxSummary | null> {
  try {
    const res = await fetchJson<{ tx_response: RawTxResponse }>(
      `${XPL_CHAIN.apiProxyBase}/cosmos/tx/v1beta1/txs/${encodeURIComponent(hash.trim().toUpperCase())}`
    );
    return res.tx_response ? parseTxResponse(res.tx_response) : null;
  } catch {
    return null;
  }
}

export async function fetchBlockByHeight(height: number): Promise<BlockSummary | null> {
  try {
    const res = await fetchJson<{
      result: {
        block_id: { hash: string };
        block: {
          header: {
            height: string;
            time: string;
            proposer_address: string;
            last_block_id: { hash: string };
          };
          data: { txs: string[] | null };
        };
      };
    }>(`${XPL_CHAIN.rpcProxyBase}/block?height=${height}`);
    const b = res.result.block;
    return {
      height: Number(b.header.height),
      hash: res.result.block_id.hash,
      prevHash: b.header.last_block_id?.hash ?? '',
      time: b.header.time,
      txCount: b.data.txs?.length ?? 0,
      proposer: b.header.proposer_address,
    };
  } catch {
    return null;
  }
}
