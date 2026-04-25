"use client";

import { FormEvent, useEffect, useState } from "react";
import { ethers } from "ethers";

type WalletData = Record<string, string>;

export default function Home() {
  const [wallet, setWallet] = useState<WalletData>({});
  const [fieldKey, setFieldKey] = useState("");
  const [fieldValue, setFieldValue] = useState("");
  const [verifyKey, setVerifyKey] = useState("");
  const [verifyValue, setVerifyValue] = useState("");
  const [verifyResult, setVerifyResult] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<string | null>(null);
  const [isMetaMaskInstalled, setIsMetaMaskInstalled] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [signatureMessage, setSignatureMessage] = useState<string | null>(null);
  const [sigVerifyKey, setSigVerifyKey] = useState("");
  const [sigVerifyValue, setSigVerifyValue] = useState("");
  const [sigVerifySignature, setSigVerifySignature] = useState("");
  const [sigVerifyResult, setSigVerifyResult] = useState<string | null>(null);

  useEffect(() => {
    const ethereum = (window as any).ethereum;
    if (ethereum?.isMetaMask) {
      setIsMetaMaskInstalled(true);

      ethereum
        .request({ method: "eth_accounts" })
        .then((accounts: string[]) => {
          if (accounts.length) setAccount(accounts[0]);
        })
        .catch(() => undefined);

      ethereum
        .request({ method: "eth_chainId" })
        .then((chain: string) => setChainId(chain))
        .catch(() => undefined);

      const handleAccountsChanged = (accounts: string[]) => {
        setAccount(accounts[0] || null);
      };

      const handleChainChanged = (chain: string) => {
        setChainId(chain);
      };

      ethereum.on("accountsChanged", handleAccountsChanged);
      ethereum.on("chainChanged", handleChainChanged);

      return () => {
        ethereum.removeListener("accountsChanged", handleAccountsChanged);
        ethereum.removeListener("chainChanged", handleChainChanged);
      };
    }
  }, []);

  useEffect(() => {
    fetchWallet();
  }, []);

  async function fetchWallet() {
    try {
      const res = await fetch("/api/wallet");
      const data = await res.json();
      setWallet(data);
    } catch {
      setMessage("Unable to load wallet details.");
    }
  }

  async function connectMetaMask() {
    const ethereum = (window as any).ethereum;
    if (!ethereum) {
      setMessage("MetaMask is not installed.");
      return;
    }

    try {
      const accounts: string[] = await ethereum.request({ method: "eth_requestAccounts" });
      setAccount(accounts[0]);
      const chain: string = await ethereum.request({ method: "eth_chainId" });
      setChainId(chain);
      setMessage("MetaMask connected.");
    } catch (error) {
      setMessage("MetaMask connection failed.");
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fieldKey.trim() || !fieldValue.trim()) {
      setMessage("Enter both a field name and a value.");
      return;
    }

    const payload = { [fieldKey.trim()]: fieldValue.trim() };
    const response = await fetch("/api/wallet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error || "Failed to save wallet field.");
      return;
    }

    setWallet(result.wallet);
    setMessage(`Saved ${fieldKey.trim()} successfully.`);
    setFieldKey("");
    setFieldValue("");
  }

  async function handleSignCredential() {
    if (!account) {
      setSignatureMessage("Connect MetaMask before signing.");
      return;
    }
    if (!fieldKey.trim() || !fieldValue.trim()) {
      setSignatureMessage("Enter a field name and value to sign.");
      return;
    }

    try {
      const ethereum = (window as any).ethereum;
      const provider = new ethers.BrowserProvider(ethereum);
      const signer = await provider.getSigner();
      const message = `IdentityCredential:${fieldKey.trim()}:${fieldValue.trim()}`;
      const signed = await signer.signMessage(message);
      setSignature(signed);
      setSignatureMessage(`Signed ${fieldKey.trim()} with MetaMask.`);
    } catch (error) {
      setSignatureMessage("MetaMask signing failed.");
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verifyKey.trim() || !verifyValue.trim()) {
      setVerifyResult("Enter both verify key and value.");
      return;
    }

    const response = await fetch(
      `/api/wallet/verify?key=${encodeURIComponent(verifyKey.trim())}&value=${encodeURIComponent(verifyValue.trim())}`
    );
    const result = await response.json();
    if (!response.ok) {
      setVerifyResult(result.error || "Verification failed.");
      return;
    }

    setVerifyResult(
      result.verified
        ? `Verified: ${verifyKey.trim()} matches wallet value.`
        : `Not verified: wallet value is ${result.actual ?? "missing"}.`
    );
  }

  async function handleVerifySignature(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sigVerifyKey.trim() || !sigVerifyValue.trim() || !sigVerifySignature.trim()) {
      setSigVerifyResult("Provide key, value, and signature to verify.");
      return;
    }

    const response = await fetch("/api/wallet/verify-signature", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: sigVerifyKey.trim(),
        value: sigVerifyValue.trim(),
        signature: sigVerifySignature.trim(),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setSigVerifyResult(result.error || "Signature verification failed.");
      return;
    }

    if (result.verified) {
      setSigVerifyResult(`Signature verified for address ${result.recoveredAddress}.`);
    } else {
      setSigVerifyResult(`Signature invalid. Recovered ${result.recoveredAddress ?? "none"}.`);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 px-6 py-10 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-5xl space-y-10">
        <section className="rounded-3xl bg-white/90 p-8 shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-semibold">Digital Identity Wallet</h1>
              <p className="mt-3 max-w-2xl text-base text-slate-600 dark:text-slate-300">
                Connect MetaMask, add identity fields like <strong>name: mark</strong>, sign them with your wallet, and verify signatures from external services.
              </p>
            </div>
            <div className="space-y-3 rounded-3xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">MetaMask</p>
              <p className="text-sm text-slate-600 dark:text-slate-400">Status: {account ? "Connected" : isMetaMaskInstalled ? "Not connected" : "Not installed"}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400">Account: {account ?? "—"}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400">Chain: {chainId ?? "—"}</p>
              <button
                className="w-full rounded-2xl bg-slate-900 px-5 py-3 text-white transition hover:bg-slate-700"
                onClick={connectMetaMask}
                type="button"
              >
                Connect MetaMask
              </button>
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.2fr,0.85fr]">
          <div className="space-y-6 rounded-3xl bg-white/90 p-8 shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl bg-slate-100 p-6 dark:bg-slate-800">
                <h2 className="text-xl font-semibold">Add or update wallet field</h2>
                <form className="mt-4 space-y-4" onSubmit={handleSave}>
                  <label className="block text-sm font-medium">Field</label>
                  <input
                    value={fieldKey}
                    onChange={(event) => setFieldKey(event.target.value)}
                    placeholder="name"
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-slate-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <label className="block text-sm font-medium">Value</label>
                  <input
                    value={fieldValue}
                    onChange={(event) => setFieldValue(event.target.value)}
                    placeholder="mark"
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-slate-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap gap-3">
                    <button className="rounded-2xl bg-slate-900 px-5 py-3 text-white transition hover:bg-slate-700" type="submit">
                      Save field
                    </button>
                    <button
                      className="rounded-2xl border border-slate-300 bg-white px-5 py-3 text-slate-900 transition hover:border-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      onClick={handleSignCredential}
                      type="button"
                    >
                      Sign with MetaMask
                    </button>
                  </div>
                </form>
                {signatureMessage ? <p className="mt-4 text-sm text-slate-700 dark:text-slate-300">{signatureMessage}</p> : null}
                {signature ? (
                  <div className="mt-4 rounded-3xl bg-slate-50 p-4 text-sm text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                    <p className="font-medium">Last signature</p>
                    <p className="break-all text-xs">{signature}</p>
                  </div>
                ) : null}
              </div>

              <div className="rounded-3xl bg-slate-100 p-6 dark:bg-slate-800">
                <h2 className="text-xl font-semibold">Verify field</h2>
                <form className="mt-4 space-y-4" onSubmit={handleVerify}>
                  <label className="block text-sm font-medium">Verify key</label>
                  <input
                    value={verifyKey}
                    onChange={(event) => setVerifyKey(event.target.value)}
                    placeholder="name"
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-slate-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <label className="block text-sm font-medium">Verify value</label>
                  <input
                    value={verifyValue}
                    onChange={(event) => setVerifyValue(event.target.value)}
                    placeholder="mark"
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-slate-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button className="rounded-2xl bg-slate-900 px-5 py-3 text-white transition hover:bg-slate-700" type="submit">
                    Verify field
                  </button>
                </form>
                {verifyResult ? <p className="mt-4 text-sm text-slate-700 dark:text-slate-300">{verifyResult}</p> : null}
              </div>
            </div>

            <div className="rounded-3xl bg-slate-100 p-6 dark:bg-slate-800">
              <h2 className="text-xl font-semibold">Verify signature</h2>
              <form className="mt-4 space-y-4" onSubmit={handleVerifySignature}>
                <label className="block text-sm font-medium">Field key</label>
                <input
                  value={sigVerifyKey}
                  onChange={(event) => setSigVerifyKey(event.target.value)}
                  placeholder="name"
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-slate-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <label className="block text-sm font-medium">Field value</label>
                <input
                  value={sigVerifyValue}
                  onChange={(event) => setSigVerifyValue(event.target.value)}
                  placeholder="mark"
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-slate-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <label className="block text-sm font-medium">Signature</label>
                <textarea
                  value={sigVerifySignature}
                  onChange={(event) => setSigVerifySignature(event.target.value)}
                  placeholder="Paste MetaMask signature here"
                  rows={4}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-slate-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button className="rounded-2xl bg-slate-900 px-5 py-3 text-white transition hover:bg-slate-700" type="submit">
                  Verify signature
                </button>
              </form>
              {sigVerifyResult ? <p className="mt-4 text-sm text-slate-700 dark:text-slate-300">{sigVerifyResult}</p> : null}
            </div>
          </div>

          <div className="rounded-3xl bg-white/90 p-8 shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold">Current Wallet</h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  These identity fields are stored in the wallet backend and can be verified by external services.
                </p>
              </div>
              <code className="rounded-2xl bg-slate-100 px-3 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                GET /api/wallet
              </code>
            </div>

            <div className="mt-6 space-y-3">
              {Object.keys(wallet).length === 0 ? (
                <p className="text-slate-600 dark:text-slate-400">No wallet fields saved yet.</p>
              ) : (
                Object.entries(wallet).map(([key, value]) => (
                  <div key={key} className="rounded-3xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
                    <p className="text-sm text-slate-500 dark:text-slate-400">{key}</p>
                    <p className="mt-1 text-lg font-medium text-slate-900 dark:text-slate-100">{value}</p>
                  </div>
                ))
              )}
            </div>
            <div className="mt-6 rounded-3xl bg-slate-100 p-4 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Try verifying from another service with <code className="rounded bg-slate-200 px-1 py-0.5">/api/wallet/verify?key=name&value=mark</code> or verify a signature with <code className="rounded bg-slate-200 px-1 py-0.5">POST /api/wallet/verify-signature</code>.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
