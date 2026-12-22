import { DirectSecp256k1HdWallet } from '@cosmjs/proto-signing';
import { SigningStargateClient, GasPrice } from '@cosmjs/stargate';
import { XPL_CHAIN } from './chain';

const VAULT_STORAGE_KEY = 'xpl_localnet_encrypted_vault_v1';
const PBKDF2_ITERATIONS = 210_000;

interface EncryptedVault {
  version: 1;
  saltB64: string;
  ivB64: string;
  cipherB64: string;
  address: string;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function getStoredVaultMeta(): { exists: boolean; address: string | null } {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return { exists: false, address: null };
    const parsed = JSON.parse(raw) as EncryptedVault;
    if (parsed.version === 1 && typeof parsed.address === 'string') {
      return { exists: true, address: parsed.address };
    }
    return { exists: false, address: null };
  } catch {
    return { exists: false, address: null };
  }
}

export async function generateNewWallet(): Promise<{
  mnemonic: string;
  address: string;
  wallet: DirectSecp256k1HdWallet;
}> {
  const wallet = await DirectSecp256k1HdWallet.generate(24, {
    prefix: XPL_CHAIN.prefix,
  });
  const [account] = await wallet.getAccounts();
  return {
    mnemonic: wallet.mnemonic,
    address: account.address,
    wallet,
  };
}

export async function importWalletFromMnemonic(mnemonic: string): Promise<{
  address: string;
  wallet: DirectSecp256k1HdWallet;
}> {
  const cleaned = mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
  const wallet = await DirectSecp256k1HdWallet.fromMnemonic(cleaned, {
    prefix: XPL_CHAIN.prefix,
  });
  const [account] = await wallet.getAccounts();
  return { address: account.address, wallet };
}

export async function saveEncryptedVault(
  mnemonic: string,
  address: string,
  password: string
): Promise<void> {
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    new TextEncoder().encode(mnemonic)
  );
  const payload: EncryptedVault = {
    version: 1,
    saltB64: bytesToB64(salt),
    ivB64: bytesToB64(iv),
    cipherB64: bytesToB64(new Uint8Array(cipher)),
    address,
  };
  localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(payload));
}

export async function unlockEncryptedVault(password: string): Promise<{
  address: string;
  wallet: DirectSecp256k1HdWallet;
}> {
  const raw = localStorage.getItem(VAULT_STORAGE_KEY);
  if (!raw) throw new Error('No saved wallet found in this browser.');
  const payload = JSON.parse(raw) as EncryptedVault;
  const salt = b64ToBytes(payload.saltB64);
  const iv = b64ToBytes(payload.ivB64);
  const cipher = b64ToBytes(payload.cipherB64);
  const key = await deriveKey(password, salt);
  let decrypted: ArrayBuffer;
  try {
    decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipher as BufferSource
    );
  } catch {
    throw new Error('Incorrect password. Could not unlock wallet.');
  }
  const mnemonic = new TextDecoder().decode(decrypted);
  return importWalletFromMnemonic(mnemonic);
}

export function deleteEncryptedVault(): void {
  localStorage.removeItem(VAULT_STORAGE_KEY);
}

export async function sendXplTransaction(params: {
  wallet: DirectSecp256k1HdWallet;
  fromAddress: string;
  toAddress: string;
  amountUxpl: string;
  memo?: string;
}): Promise<{ txHash: string; height: number; gasUsed: string }> {
  const rpcEndpoint = `${window.location.origin}${XPL_CHAIN.rpcProxyBase}`;
  const client = await SigningStargateClient.connectWithSigner(rpcEndpoint, params.wallet, {
    gasPrice: GasPrice.fromString(`${XPL_CHAIN.gasPriceUxpl}${XPL_CHAIN.baseDenom}`),
  });
  try {
    const result = await client.sendTokens(
      params.fromAddress,
      params.toAddress,
      [{ denom: XPL_CHAIN.baseDenom, amount: params.amountUxpl }],
      {
        amount: [{ denom: XPL_CHAIN.baseDenom, amount: XPL_CHAIN.defaultSendFeeUxpl }],
        gas: String(XPL_CHAIN.defaultSendGas),
      },
      params.memo?.trim() || ''
    );
    if (result.code !== 0) {
      throw new Error(result.rawLog || `Transaction failed with code ${result.code}`);
    }
    return {
      txHash: result.transactionHash,
      height: result.height,
      gasUsed: String(result.gasUsed),
    };
  } finally {
    client.disconnect();
  }
}
