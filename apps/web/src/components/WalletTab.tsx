import { useEffect, useRef, useState, type FormEvent } from 'react';
import { DirectSecp256k1HdWallet } from '@cosmjs/proto-signing';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Lock,
  PlusCircle,
  Send,
  ShieldAlert,
  Trash2,
  Unlock,
  Wallet,
} from 'lucide-react';
import { fetchAddressBalance, fetchAddressTxs, type TxSummary } from '../lib/api';
import {
  formatRelativeTime,
  formatUxplToXpl,
  IS_REMOTE_RPC,
  isValidXplAddress,
  parseXplToUxpl,
  truncateMiddle,
  XPL_CHAIN,
} from '../lib/chain';
import {
  deleteEncryptedVault,
  generateNewWallet,
  getStoredVaultMeta,
  importWalletFromMnemonic,
  resetSigningClient,
  saveEncryptedVault,
  sendXplTransaction,
  unlockEncryptedVault,
} from '../lib/vault';

interface WalletTabProps {
  onInspectTx: (hash: string) => void;
  unlockedWallet: DirectSecp256k1HdWallet | null;
  activeAddress: string | null;
  onWalletChange: (wallet: DirectSecp256k1HdWallet | null, address: string | null) => void;
}

type OnboardMode = 'none' | 'create' | 'import' | 'unlock';

export function WalletTab({
  onInspectTx,
  unlockedWallet,
  activeAddress,
  onWalletChange,
}: WalletTabProps) {
  const [vaultMeta, setVaultMeta] = useState(() => getStoredVaultMeta());
  const [onboardMode, setOnboardMode] = useState<OnboardMode>(() =>
    getStoredVaultMeta().exists && !unlockedWallet ? 'unlock' : 'none'
  );

  // Onboarding state (mnemonic kept strictly in memory until user confirms & encrypts)
  const [pendingMnemonic, setPendingMnemonic] = useState('');
  const [pendingAddress, setPendingAddress] = useState('');
  const [backupConfirmed, setBackupConfirmed] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  // Live balances & tx history
  const [watchAddress, setWatchAddress] = useState<string>(XPL_CHAIN.sampleAddresses[0].address);
  const [customWatchInput, setCustomWatchInput] = useState('');
  const [customWatchError, setCustomWatchError] = useState('');
  const [watchBal, setWatchBal] = useState<{ address: string; availableUxpl: string; stakedUxpl: string } | null>(null);
  const [watchTxs, setWatchTxs] = useState<TxSummary[]>([]);
  const [watchError, setWatchError] = useState('');
  const latestInspectedRef = useRef('');

  // Send form
  const [recipient, setRecipient] = useState('');
  const [amountXpl, setAmountXpl] = useState('');
  const [memo, setMemo] = useState('');
  const [sendError, setSendError] = useState('');
  const [sendResult, setSendResult] = useState<{ txHash: string; height?: number; pending?: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  // Native <dialog> ref for pre-sign confirmation
  const confirmDialogRef = useRef<HTMLDialogElement>(null);

  const inspectedAddr = activeAddress ?? watchAddress;
  latestInspectedRef.current = inspectedAddr;
  const activeBalance = watchBal && watchBal.address === inspectedAddr ? watchBal : null;

  const refreshBalance = async (addr: string) => {
    if (!isValidXplAddress(addr)) {
      if (latestInspectedRef.current === addr) {
        setWatchError('Invalid XPL address format.');
      }
      return;
    }
    try {
      const [bal, txs] = await Promise.all([fetchAddressBalance(addr), fetchAddressTxs(addr)]);
      if (latestInspectedRef.current !== addr) return;
      setWatchError('');
      setWatchBal({ address: addr, ...bal });
      setWatchTxs(txs);
    } catch {
      if (latestInspectedRef.current !== addr) return;
      setWatchError('Could not load live balance from node RPC/REST. Retrying…');
    }
  };

  useEffect(() => {
    setWatchBal(null);
    setWatchTxs([]);
    setWatchError('');
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        await refreshBalance(inspectedAddr);
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const id = setInterval(() => void poll(), IS_REMOTE_RPC ? 5000 : 4000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [inspectedAddr]);

  const handleStartCreate = async () => {
    setAuthError('');
    setBackupConfirmed(false);
    setPassword('');
    try {
      setBusy(true);
      const created = await generateNewWallet();
      setPendingMnemonic(created.mnemonic);
      setPendingAddress(created.address);
      setOnboardMode('create');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to generate wallet.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCreatedWallet = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!backupConfirmed) {
      setAuthError('Please confirm that you backed up your recovery phrase.');
      return;
    }
    try {
      setBusy(true);
      await saveEncryptedVault(pendingMnemonic, pendingAddress, password);
      const { wallet, address } = await importWalletFromMnemonic(pendingMnemonic);
      setPendingMnemonic('');
      setPassword('');
      setVaultMeta({ exists: true, address });
      onWalletChange(wallet, address);
      setOnboardMode('none');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to create wallet.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportWallet = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      setBusy(true);
      const imported = await importWalletFromMnemonic(importInput);
      await saveEncryptedVault(importInput.trim().toLowerCase().replace(/\s+/g, ' '), imported.address, password);
      setImportInput('');
      setPassword('');
      setVaultMeta({ exists: true, address: imported.address });
      onWalletChange(imported.wallet, imported.address);
      setOnboardMode('none');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid recovery phrase or password.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      setBusy(true);
      const unlocked = await unlockEncryptedVault(password);
      setPassword('');
      onWalletChange(unlocked.wallet, unlocked.address);
      setOnboardMode('none');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not unlock wallet.');
    } finally {
      setBusy(false);
    }
  };

  const handleLock = () => {
    if (unlockedWallet) resetSigningClient(unlockedWallet);
    onWalletChange(null, null);
    setPendingMnemonic('');
    setPassword('');
    setSendError('');
    setSendResult(null);
    setOnboardMode(vaultMeta.exists ? 'unlock' : 'none');
  };

  const handleDeleteVault = () => {
    if (unlockedWallet) resetSigningClient(unlockedWallet);
    deleteEncryptedVault();
    onWalletChange(null, null);
    setVaultMeta({ exists: false, address: null });
    setPendingMnemonic('');
    setPassword('');
    setSendError('');
    setSendResult(null);
    setOnboardMode('none');
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setSendError('Could not copy to clipboard. Please copy the address manually.');
    }
  };

  const handleApplyCustomWatch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customWatchInput.trim();
    if (!isValidXplAddress(trimmed)) {
      setCustomWatchError('Enter a valid XPL address starting with "xpl1".');
      return;
    }
    setCustomWatchError('');
    setWatchAddress(trimmed);
  };

  const handleOpenSendPreview = (e: FormEvent) => {
    e.preventDefault();
    setSendError('');
    setSendResult(null);

    if (!isValidXplAddress(recipient)) {
      setSendError('Recipient must be a valid XPL address starting with "xpl1".');
      return;
    }
    const uxpl = parseXplToUxpl(amountXpl);
    if (!uxpl) {
      setSendError('Enter a positive XPL amount (up to 6 decimal places).');
      return;
    }
    if (activeBalance) {
      const needed = BigInt(uxpl) + BigInt(XPL_CHAIN.defaultSendFeeUxpl);
      if (BigInt(activeBalance.availableUxpl) < needed) {
        setSendError(
          `Insufficient balance. You need ${formatUxplToXpl(needed.toString())} XPL (including 0.001 XPL fee).`
        );
        return;
      }
    }
    confirmDialogRef.current?.showModal();
  };

  const handleConfirmAndSign = async () => {
    confirmDialogRef.current?.close();
    if (!unlockedWallet || !activeAddress) return;
    const uxpl = parseXplToUxpl(amountXpl);
    if (!uxpl) return;

    try {
      setBusy(true);
      setSendError('');
      setSendResult(null);
      const res = await sendXplTransaction({
        wallet: unlockedWallet,
        fromAddress: activeAddress,
        toAddress: recipient.trim(),
        amountUxpl: uxpl,
        memo,
        onSubmitted: (txHash) => {
          setSendResult({ txHash, pending: true });
        },
      });
      setSendResult({ txHash: res.txHash, height: res.height });
      setAmountXpl('');
      setMemo('');
      void refreshBalance(activeAddress);
    } catch (err) {
      setSendResult((prev) => (prev?.pending ? prev : null));
      setSendError(err instanceof Error ? err.message : 'Transaction failed.');
    } finally {
      setBusy(false);
    }
  };

  const pendingUxpl = parseXplToUxpl(amountXpl);

  return (
    <div className="space-y-6">
      {/* Security banner */}
      <div className="surface-card p-4 border-amber-500/30 bg-amber-950/15 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-amber-200">Client-side security:</strong> Your recovery phrase and private keys are generated and signed <strong>only inside your browser</strong> using CosmJS &amp; Web Crypto (AES-GCM + PBKDF2). They are never sent to any backend or server. This is an experimental <strong>{IS_REMOTE_RPC ? 'public preview network' : 'localnet'} ({XPL_CHAIN.chainId})</strong> — never store real money here.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: Wallet setup or active wallet */}
        <div className="lg:col-span-7 space-y-6">
          {!unlockedWallet ? (
            <section className="surface-card p-6 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
                  <Wallet className="w-5 h-5 text-blue-400" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-100">XPL Web Wallet</h2>
                  <p className="text-xs text-slate-400">
                    Create a new wallet or import an existing 12/24-word recovery phrase
                  </p>
                </div>
              </div>

              {onboardMode === 'none' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => void handleStartCreate()}
                    className="surface-elevated p-4 hover:border-blue-500/50 transition text-left cursor-pointer"
                  >
                    <PlusCircle className="w-5 h-5 text-blue-400 mb-2" aria-hidden="true" />
                    <div className="font-medium text-sm text-slate-100">Create New Wallet</div>
                    <div className="text-xs text-slate-400 mt-1">
                      Generates a fresh 24-word BIP-39 phrase with an <span className="mono">xpl1…</span> address
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('');
                      setOnboardMode('import');
                    }}
                    className="surface-elevated p-4 hover:border-blue-500/50 transition text-left cursor-pointer"
                  >
                    <KeyRound className="w-5 h-5 text-slate-300 mb-2" aria-hidden="true" />
                    <div className="font-medium text-sm text-slate-100">Import Recovery Phrase</div>
                    <div className="text-xs text-slate-400 mt-1">
                      Restore an existing wallet (12 or 24 words)
                    </div>
                  </button>
                </div>
              )}

              {onboardMode === 'unlock' && (
                <form onSubmit={handleUnlock} className="space-y-4">
                  <div className="surface-elevated p-3 text-xs">
                    <span className="text-slate-400">Saved wallet:</span>{' '}
                    <span className="mono text-slate-200">{vaultMeta.address}</span>
                  </div>
                  <div>
                    <label htmlFor="unlock-pw" className="block text-sm text-slate-200 mb-1.5">
                      Wallet Password
                    </label>
                    <input
                      id="unlock-pw"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 min-h-[44px]"
                    />
                  </div>
                  {authError && <p role="alert" className="text-xs text-red-300">{authError}</p>}
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-5 py-2.5 rounded-lg min-h-[44px] cursor-pointer"
                    >
                      <Unlock className="w-4 h-4" aria-hidden="true" />
                      {busy ? 'Unlocking…' : 'Unlock Wallet'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStartCreate()}
                      className="text-sm text-slate-300 hover:text-white px-3 py-2 cursor-pointer"
                    >
                      Create New
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteVault}
                      className="inline-flex items-center gap-1.5 text-sm text-red-300 hover:text-red-200 px-3 py-2 ml-auto cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      Remove Saved
                    </button>
                  </div>
                </form>
              )}

              {onboardMode === 'create' && (
                <form onSubmit={handleSaveCreatedWallet} className="space-y-4">
                  <div className="surface-elevated p-4 border-amber-500/30">
                    <p className="text-xs font-semibold text-amber-200 flex items-center gap-1.5 mb-2">
                      <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                      Write down your 24-word recovery phrase (never share it)
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mono text-xs">
                      {pendingMnemonic.split(' ').map((word, idx) => (
                        <div key={idx} className="bg-slate-950/80 border border-slate-800 rounded px-2.5 py-1.5">
                          <span className="text-slate-500 mr-1.5">{idx + 1}.</span>
                          <span className="text-slate-100">{word}</span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-slate-400">
                      Address: <span className="mono text-slate-200 break-all">{pendingAddress}</span>
                    </p>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={backupConfirmed}
                      onChange={(e) => setBackupConfirmed(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>I have saved this recovery phrase offline and understand it cannot be recovered if lost.</span>
                  </label>

                  <div>
                    <label htmlFor="create-pw" className="block text-sm text-slate-200 mb-1.5">
                      Set Local Encryption Password (min 8 characters)
                    </label>
                    <input
                      id="create-pw"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 min-h-[44px]"
                    />
                  </div>
                  {authError && <p role="alert" className="text-xs text-red-300">{authError}</p>}
                  <div className="flex gap-3">
                    <button
                      type="submit"
                      disabled={busy}
                      className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-5 py-2.5 rounded-lg min-h-[44px] cursor-pointer"
                    >
                      {busy ? 'Encrypting…' : 'Confirm & Open Wallet'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingMnemonic('');
                        setOnboardMode(vaultMeta.exists ? 'unlock' : 'none');
                      }}
                      className="text-sm text-slate-400 hover:text-slate-200 px-3 py-2 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {onboardMode === 'import' && (
                <form onSubmit={handleImportWallet} className="space-y-4">
                  <div>
                    <label htmlFor="import-mnemonic" className="block text-sm text-slate-200 mb-1.5">
                      Recovery Phrase (12 or 24 words)
                    </label>
                    <textarea
                      id="import-mnemonic"
                      required
                      rows={3}
                      value={importInput}
                      onChange={(e) => setImportInput(e.target.value)}
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="word1 word2 word3 …"
                      className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="import-pw" className="block text-sm text-slate-200 mb-1.5">
                      Set Local Encryption Password (min 8 characters)
                    </label>
                    <input
                      id="import-pw"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 min-h-[44px]"
                    />
                  </div>
                  {authError && <p role="alert" className="text-xs text-red-300">{authError}</p>}
                  <div className="flex gap-3">
                    <button
                      type="submit"
                      disabled={busy}
                      className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-5 py-2.5 rounded-lg min-h-[44px] cursor-pointer"
                    >
                      {busy ? 'Importing…' : 'Import & Encrypt Wallet'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnboardMode(vaultMeta.exists ? 'unlock' : 'none')}
                      className="text-sm text-slate-400 hover:text-slate-200 px-3 py-2 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </section>
          ) : (
            <section className="surface-card p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs uppercase tracking-wider text-emerald-400 font-medium">
                    Wallet Unlocked · {XPL_CHAIN.chainId}
                  </span>
                  <p className="mono text-3xl font-semibold text-slate-100 mt-1">
                    {activeBalance ? `${formatUxplToXpl(activeBalance.availableUxpl)} XPL` : watchError ? 'Unavailable' : 'Loading…'}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 mono">
                    Staked: {activeBalance ? `${formatUxplToXpl(activeBalance.stakedUxpl)} XPL` : '—'} · 1 XPL = 1,000,000 uxpl
                  </p>
                  {watchError && <p className="text-xs text-red-300 mt-1">{watchError}</p>}
                </div>
                <button
                  type="button"
                  onClick={handleLock}
                  className="inline-flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-lg cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Lock
                </button>
              </div>

              {/* Send XPL form */}
              <form onSubmit={handleOpenSendPreview} className="surface-elevated p-5 space-y-4">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Send className="w-4 h-4 text-blue-400" aria-hidden="true" />
                  Send XPL Coin
                </h3>
                <div>
                  <label htmlFor="send-recipient" className="block text-xs text-slate-300 mb-1">
                    Recipient Address
                  </label>
                  <input
                    id="send-recipient"
                    type="text"
                    required
                    value={recipient}
                    onChange={(e) => {
                      setRecipient(e.target.value);
                      setSendError('');
                    }}
                    placeholder="xpl1…"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3 py-2.5 text-sm mono text-slate-100 min-h-[44px]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="send-amount" className="block text-xs text-slate-300 mb-1">
                      Amount (XPL)
                    </label>
                    <input
                      id="send-amount"
                      type="text"
                      inputMode="decimal"
                      required
                      value={amountXpl}
                      onChange={(e) => {
                        setAmountXpl(e.target.value);
                        setSendError('');
                      }}
                      placeholder="1.0"
                      className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3 py-2.5 text-sm mono text-slate-100 min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="send-memo" className="block text-xs text-slate-300 mb-1">
                      Memo (optional)
                    </label>
                    <input
                      id="send-memo"
                      type="text"
                      value={memo}
                      onChange={(e) => setMemo(e.target.value)}
                      placeholder="Test transfer"
                      className="w-full bg-slate-950/70 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-100 min-h-[44px]"
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-400">
                  Network fee: <span className="mono text-slate-200">0.001 XPL</span> (1,000 uxpl · gas limit 200,000). You will review before signing.
                </p>
                {sendError && (
                  <p role="alert" className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg p-2.5">
                    {sendError}
                  </p>
                )}
                {sendResult && (
                  <div
                    role="status"
                    className={`text-xs rounded-lg p-3 space-y-1 border ${
                      sendResult.pending
                        ? 'text-blue-200 bg-blue-950/40 border-blue-500/30'
                        : 'text-emerald-200 bg-emerald-950/40 border-emerald-500/30'
                    }`}
                  >
                    <p className="font-semibold">
                      {sendResult.pending
                        ? 'Broadcasted! Confirming in next block (~2s)…'
                        : `Transaction confirmed in block #${sendResult.height}!`}
                    </p>
                    <button
                      type="button"
                      onClick={() => onInspectTx(sendResult.txHash)}
                      className={`mono underline break-all text-left cursor-pointer ${
                        sendResult.pending ? 'text-blue-300' : 'text-emerald-300'
                      }`}
                    >
                      {sendResult.txHash}
                    </button>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium px-5 py-2.5 rounded-lg min-h-[44px] cursor-pointer"
                >
                  {busy ? 'Broadcasting…' : 'Review & Send XPL'}
                </button>
              </form>
            </section>
          )}

          {/* Quick public balance checker (always available, zero keys needed!) */}
          <section className="surface-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-100">
              {activeAddress ? 'Your Live Transaction History' : 'Quick Live Balance Checker (No Wallet Needed)'}
            </h3>
            {!activeAddress && (
              <>
                <p className="text-xs text-slate-400">
                  Click a pre-funded localnet test account below or paste any <span className="mono">xpl1…</span> address to verify live on-chain balances:
                </p>
                <div className="flex flex-wrap gap-2">
                  {XPL_CHAIN.sampleAddresses.map((s) => (
                    <button
                      key={s.address}
                      type="button"
                      onClick={() => {
                        setCustomWatchError('');
                        setWatchAddress(s.address);
                      }}
                      className={`text-xs px-3 py-1.5 rounded-full border cursor-pointer transition ${
                        watchAddress === s.address
                          ? 'bg-blue-600/20 border-blue-500/60 text-blue-200'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <form onSubmit={handleApplyCustomWatch} className="flex flex-col sm:flex-row gap-2">
                  <label htmlFor="watch-custom-addr" className="sr-only">Check custom XPL address</label>
                  <input
                    id="watch-custom-addr"
                    type="text"
                    value={customWatchInput}
                    onChange={(e) => {
                      setCustomWatchInput(e.target.value);
                      setCustomWatchError('');
                    }}
                    placeholder="Paste any xpl1… address to inspect balance"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="flex-1 bg-slate-950/70 border border-slate-700 rounded-lg px-3 py-2 text-xs mono text-slate-100 min-h-[40px]"
                  />
                  <button
                    type="submit"
                    className="bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium px-4 py-2 rounded-lg min-h-[40px] cursor-pointer"
                  >
                    Check Balance
                  </button>
                </form>
                {customWatchError && <p role="alert" className="text-xs text-red-300">{customWatchError}</p>}
                <div className="surface-elevated p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="min-w-0">
                    <p className="mono text-xs text-slate-400 break-all">{watchAddress}</p>
                    <p className="mono text-2xl font-semibold text-slate-100 mt-1">
                      {activeBalance ? `${formatUxplToXpl(activeBalance.availableUxpl)} XPL` : watchError ? 'Unavailable' : 'Loading…'}
                    </p>
                    {activeBalance && (
                      <p className="mono text-xs text-slate-500">
                        Exact integer units: {activeBalance.availableUxpl} uxpl
                      </p>
                    )}
                    {watchError && <p className="text-xs text-red-300 mt-1">{watchError}</p>}
                  </div>
                </div>
              </>
            )}

            <div tabIndex={0} role="region" aria-label="Address transaction history" className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tx Hash</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Block</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {watchTxs.slice(0, 8).map((tx) => {
                    const isOut = tx.from === inspectedAddr;
                    return (
                      <tr key={tx.txhash}>
                        <th scope="row">
                          <button
                            type="button"
                            onClick={() => onInspectTx(tx.txhash)}
                            className="mono text-xs text-blue-300 hover:underline cursor-pointer"
                          >
                            {truncateMiddle(tx.txhash, 8, 5)}
                          </button>
                        </th>
                        <td data-label="Type">
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full ${
                              isOut
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {isOut ? 'Sent' : 'Received'}
                          </span>
                        </td>
                        <td data-label="Amount" className="mono text-xs">
                          {tx.amountUxpl ? `${formatUxplToXpl(tx.amountUxpl)} XPL` : '—'}
                        </td>
                        <td data-label="Block" className="mono text-xs">#{tx.height}</td>
                        <td data-label="Time" className="text-xs text-slate-400">
                          {formatRelativeTime(tx.timestamp)}
                        </td>
                      </tr>
                    );
                  })}
                  {watchTxs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-slate-400 py-5 text-xs">
                        No transactions yet for this address.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right column: Receive QR Card */}
        <aside className="lg:col-span-5">
          <div className="surface-card p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-100">
              Receive XPL Coin
            </h3>
            <p className="text-xs text-slate-400">
              {activeAddress
                ? `Share this public address to receive test XPL on ${XPL_CHAIN.chainId}.`
                : 'Currently displaying the selected public test address. Create or unlock your wallet to display your own address.'}
            </p>
            <div className="bg-white p-4 rounded-xl inline-flex mx-auto w-fit shadow-lg">
              <QRCodeSVG value={inspectedAddr} size={184} level="M" />
            </div>
            <div className="surface-elevated p-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Network</span>
                <span className="mono text-blue-300">{XPL_CHAIN.chainId}</span>
              </div>
              <p className="mono text-xs text-slate-100 break-all">{inspectedAddr}</p>
              <button
                type="button"
                onClick={() => void handleCopy(inspectedAddr)}
                className="w-full inline-flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium py-2.5 rounded-lg cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    Copied Address
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Address
                  </>
                )}
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Native <dialog> pre-sign transaction confirmation */}
      <dialog ref={confirmDialogRef} className="xpl-dialog" aria-labelledby="confirm-tx-title">
        <div className="p-6 space-y-4">
          <h1 id="confirm-tx-title" className="text-lg font-semibold text-slate-100">
            Confirm Transaction Before Signing
          </h1>
          <p className="text-xs text-amber-200 bg-amber-950/30 border border-amber-500/30 rounded-lg p-2.5">
            Verify the recipient address carefully. Blockchain transactions cannot be reversed once confirmed.
          </p>
          <dl className="space-y-2 text-xs surface-elevated p-4">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Network</dt>
              <dd className="mono text-slate-100">{XPL_CHAIN.chainId}</dd>
            </div>
            <div>
              <dt className="text-slate-400">From</dt>
              <dd className="mono text-slate-200 break-all mt-0.5">{activeAddress}</dd>
            </div>
            <div>
              <dt className="text-slate-400">To</dt>
              <dd className="mono text-slate-100 break-all mt-0.5">{recipient.trim()}</dd>
            </div>
            <div className="flex justify-between gap-4 pt-2 border-t border-slate-700/60">
              <dt className="text-slate-400">Amount</dt>
              <dd className="mono text-slate-100 font-semibold">
                {pendingUxpl ? `${formatUxplToXpl(pendingUxpl)} XPL (${pendingUxpl} uxpl)` : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Fee</dt>
              <dd className="mono text-slate-200">0.001 XPL (1,000 uxpl)</dd>
            </div>
          </dl>
          <div className="flex justify-end gap-3 pt-2">
            <form method="dialog">
              <button
                type="submit"
                autoFocus
                className="px-4 py-2.5 text-sm text-slate-300 hover:text-white rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            </form>
            <button
              type="button"
              onClick={() => void handleConfirmAndSign()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
            >
              Sign &amp; Broadcast
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
