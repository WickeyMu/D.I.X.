"use client";

import { FormEvent, useMemo, useState } from "react";
import { ethers } from "ethers";
import {
  BadgeCheck,
  Bot,
  KeyRound,
  ShieldCheck,
  ShieldEllipsis,
  Wallet,
} from "lucide-react";

declare global {
  interface Window {
    ethereum?: {
      isMetaMask?: boolean;
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
    };
  }
}

type TerminalLevel = "info" | "success" | "error";

type TerminalEntry = {
  level: TerminalLevel;
  text: string;
};

type CredentialSubject = {
  name: string;
  age: number;
  shippingAddress: string;
};

type VerifiableCredential = {
  credential: {
    issuer: string;
    issuedAt: string;
    credentialSubject: CredentialSubject;
  };
  issuerSignature: string;
  issuerAddress: string;
};

type ActiveTab = "delegator" | "identity-vault";

const CREDENTIAL_STORAGE_KEY = "dix_verifiable_credential";

function loadStoredCredential(): VerifiableCredential | null {
  if (typeof window === "undefined") {
    return null;
  }

  const stored = window.localStorage.getItem(CREDENTIAL_STORAGE_KEY);
  if (!stored) {
    return null;
  }

  try {
    const parsed = JSON.parse(stored) as VerifiableCredential;
    if (
      parsed?.credential?.credentialSubject?.shippingAddress &&
      parsed?.issuerAddress &&
      parsed?.issuerSignature
    ) {
      return parsed;
    }
  } catch {
    window.localStorage.removeItem(CREDENTIAL_STORAGE_KEY);
  }

  return null;
}

function shortAddress(address: string | null): string {
  if (!address) {
    return "not connected";
  }
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function makeIdentityScore(address: string | null): number {
  if (!address) {
    return 0;
  }
  const cleaned = address.toLowerCase().replace("0x", "");
  const sum = cleaned.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return 700 + (sum % 301);
}

function makeNonce(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("delegator");
  const [address, setAddress] = useState<string | null>(null);
  const [command, setCommand] = useState("Order me a pizza from CyberPizza");
  const [lastMessage, setLastMessage] = useState<string>("");
  const [lastSignature, setLastSignature] = useState<string>("");
  const [apiResult, setApiResult] = useState<string>("");
  const [credential, setCredential] = useState<VerifiableCredential | null>(() =>
    loadStoredCredential()
  );
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [issuerStatus, setIssuerStatus] = useState(() =>
    loadStoredCredential()
      ? "credential restored from identity vault."
      : ""
  );
  const [isIssuingCredential, setIsIssuingCredential] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [logs, setLogs] = useState<TerminalEntry[]>([
    { level: "info", text: "System online. Awaiting wallet handshake..." },
    ...(loadStoredCredential()
      ? [{ level: "success" as const, text: "Identity Vault restored a verifiable credential from localStorage." }]
      : []),
  ]);

  const identityScore = useMemo(() => makeIdentityScore(address), [address]);

  function pushLog(level: TerminalLevel, text: string): void {
    setLogs((previous) => [...previous, { level, text }]);
  }

  async function connectWallet(): Promise<void> {
    if (!window.ethereum?.isMetaMask) {
      pushLog("error", "MetaMask not detected. Install wallet extension.");
      return;
    }

    try {
      pushLog("info", "Opening wallet request...");
      const accounts = (await window.ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];

      const nextAddress = accounts?.[0] ?? null;
      if (!nextAddress) {
        pushLog("error", "No wallet account returned.");
        return;
      }

      setAddress(nextAddress);
      pushLog("success", `Wallet connected: ${shortAddress(nextAddress)}`);
      pushLog("info", `Mock identity score generated: ${makeIdentityScore(nextAddress)}`);
    } catch {
      pushLog("error", "Wallet connection rejected by user.");
    }
  }

  async function issueCredential(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isIssuingCredential) {
      return;
    }

    const parsedAge = Number(age);
    if (!name.trim() || !shippingAddress.trim() || !Number.isInteger(parsedAge)) {
      setIssuerStatus("Enter valid name, age, and shipping address.");
      pushLog("error", "Identity Vault validation failed before issuer call.");
      return;
    }

    setIsIssuingCredential(true);
    setIssuerStatus("");

    try {
      pushLog("info", "Submitting identity data to Global AI Notary...");
      const response = await fetch("/api/issuer/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          age: parsedAge,
          shippingAddress: shippingAddress.trim(),
        }),
      });

      const result = (await response.json()) as {
        credential?: VerifiableCredential["credential"];
        issuerSignature?: string;
        issuerAddress?: string;
        error?: string;
      };

      if (!response.ok || !result.credential || !result.issuerSignature || !result.issuerAddress) {
        const errorText = result.error ?? "Issuer failed to create credential.";
        setIssuerStatus(errorText);
        pushLog("error", `Issuer verification failed: ${errorText}`);
        return;
      }

      const nextCredential: VerifiableCredential = {
        credential: result.credential,
        issuerSignature: result.issuerSignature,
        issuerAddress: result.issuerAddress,
      };

      localStorage.setItem(CREDENTIAL_STORAGE_KEY, JSON.stringify(nextCredential));
      setCredential(nextCredential);
      setIssuerStatus("Verifiable credential minted and stored in Identity Vault.");
      pushLog("success", "Issuer signed credential payload.");
      pushLog("success", `Credential stored locally with issuer ${shortAddress(result.issuerAddress)}.`);
    } catch {
      setIssuerStatus("Network error while contacting issuer.");
      pushLog("error", "Issuer request failed due to network or runtime error.");
    } finally {
      setIsIssuingCredential(false);
    }
  }

  async function delegateIdentity(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isWorking) {
      return;
    }
    if (!address) {
      pushLog("error", "connect wallet before delegating.");
      return;
    }
    if (!command.trim()) {
      pushLog("error", "chat command cannot be empty.");
      return;
    }
    if (!window.ethereum) {
      pushLog("error", "ethereum provider unavailable.");
      return;
    }
    if (!credential) {
      pushLog("error", "no verifiable credential found. issue one in identity vault.");
      setApiResult("Missing verifiable credential. Open Identity Vault first.");
      return;
    }

    setIsWorking(true);
    setApiResult("");

    const nonce = makeNonce();
    const scopedMessage = `Authorize AI Agent to log into CyberPizza. Action: ${command.trim()}. Nonce: ${nonce}`;
    setLastMessage(scopedMessage);

    try {
      pushLog("info", "Requesting signature from wallet...");
      pushLog("info", `Message scope: ${scopedMessage}`);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const signature = await signer.signMessage(scopedMessage);
      setLastSignature(signature);
      pushLog("success", `Signature generated: ${signature.slice(0, 18)}...`);
      pushLog("info", "Loading verifiable credential from local identity vault...");
      pushLog(
        "info",
        `Credential subject loaded for ${credential.credential.credentialSubject.name}.`
      );
      pushLog("info", "Sending payload to CyberPizza API...");

      const response = await fetch("/api/cyberpizza/authenticate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: scopedMessage,
          actionSignature: signature,
          address,
          credential,
        }),
      });

      const result = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        const errorText = result.error ?? "Authentication failed.";
        setApiResult(errorText);
        pushLog("error", `Verification failed: ${errorText}`);
        return;
      }

      const successText = result.message ?? "Authentication successful.";
      setApiResult(successText);
      pushLog("success", "Action signature verified against connected wallet.");
      pushLog("success", "Credential signature verified against issuer address.");
      pushLog("success", "CyberPizza accepted delegated identity.");
    } catch {
      setApiResult("Signing failed or request aborted.");
      pushLog("error", "Operation aborted before verification.");
    } finally {
      setIsWorking(false);
    }
  }

  const logStyles: Record<TerminalLevel, string> = {
    info: "text-cyan-300",
    success: "text-emerald-300",
    error: "text-rose-300",
  };

  return (
    <main className="min-h-screen bg-[#060714] px-4 py-8 text-slate-100 md:px-8">
      <div className="mx-auto grid w-full max-w-7xl gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-3xl border border-cyan-500/30 bg-slate-900/40 p-6 shadow-[0_0_45px_rgba(34,211,238,0.15)] backdrop-blur-xl">
          <div className="mb-6 flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-cyan-300" />
            <h1 className="text-2xl font-semibold tracking-wide md:text-3xl">
              decentralized ai identity delegator
            </h1>
          </div>

          <div className="mb-6 inline-flex rounded-xl border border-white/10 bg-black/20 p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("delegator")}
              className={`rounded-lg px-3 py-2 transition ${
                activeTab === "delegator"
                  ? "bg-cyan-400/20 text-cyan-200"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              ai delegator
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("identity-vault")}
              className={`rounded-lg px-3 py-2 transition ${
                activeTab === "identity-vault"
                  ? "bg-violet-400/20 text-violet-200"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              identity vault
            </button>
          </div>

          <p className="mb-6 text-sm text-slate-300 md:text-base">
            In 2126, humans do not type passwords. They authorize personal AI agents with one-time signatures to execute tasks across the web.
          </p>

          <div className="mb-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/20 p-4">
              <div className="mb-3 flex items-center gap-2 text-cyan-200">
                <Wallet className="h-4 w-4" />
                <span className="text-sm">wallet</span>
              </div>
              <p className="text-xs text-slate-300">{shortAddress(address)}</p>
            </div>
            <div className="rounded-2xl border border-violet-400/30 bg-violet-950/20 p-4">
              <div className="mb-3 flex items-center gap-2 text-violet-200">
                <KeyRound className="h-4 w-4" />
                <span className="text-sm">identity score</span>
              </div>
              <p className="text-xl font-semibold">{identityScore}</p>
            </div>
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/20 p-4">
              <div className="mb-3 flex items-center gap-2 text-emerald-200">
                <Bot className="h-4 w-4" />
                <span className="text-sm">agent status</span>
              </div>
              <p className="text-xs text-slate-300">
                {address ? "ready to receive delegated actions" : "waiting for delegated identity"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={connectWallet}
            className="mb-8 rounded-xl border border-cyan-300/70 bg-cyan-400/20 px-5 py-3 text-sm font-medium text-cyan-100 transition hover:bg-cyan-400/35"
          >
            connect wallet
          </button>

          {activeTab === "delegator" ? (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
              <h2 className="mb-3 text-lg font-semibold text-cyan-200">ai command interface</h2>
              <form onSubmit={delegateIdentity} className="space-y-4">
                <label className="block text-xs uppercase tracking-wider text-slate-400">
                  prompt your agent
                </label>
                <textarea
                  rows={3}
                  value={command}
                  onChange={(event) => setCommand(event.target.value)}
                  className="w-full rounded-xl border border-cyan-700/60 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-cyan-400"
                  placeholder="Order me a pizza from CyberPizza"
                />
                <button
                  type="submit"
                  disabled={isWorking}
                  className="rounded-xl border border-emerald-400/70 bg-emerald-400/20 px-5 py-3 text-sm font-medium text-emerald-100 transition hover:bg-emerald-400/35 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isWorking ? "delegation in progress..." : "delegate to ai + authenticate"}
                </button>
              </form>

              <div className="mt-6 space-y-3 text-xs">
                <p className="text-slate-300">
                  <span className="text-cyan-300">credential status:</span>{" "}
                  {credential ? "verified credential loaded" : "missing credential"}
                </p>
                <p className="text-slate-300">
                  <span className="text-cyan-300">last scoped message:</span>{" "}
                  {lastMessage || "none yet"}
                </p>
                <p className="text-slate-300 break-all">
                  <span className="text-cyan-300">last action signature:</span>{" "}
                  {lastSignature || "none yet"}
                </p>
                <p className="text-slate-200">
                  <span className="text-cyan-300">cyberpizza response:</span>{" "}
                  {apiResult || "awaiting delegated action"}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-violet-200">identity vault</h2>
                {credential ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-xs text-emerald-200">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full border border-slate-500/40 bg-slate-500/20 px-3 py-1 text-xs text-slate-300">
                    <ShieldEllipsis className="h-3.5 w-3.5" />
                    unverified
                  </span>
                )}
              </div>

              <form onSubmit={issueCredential} className="space-y-3">
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Name"
                  className="w-full rounded-xl border border-violet-700/60 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-violet-400"
                />
                <input
                  value={age}
                  onChange={(event) => setAge(event.target.value)}
                  placeholder="Age"
                  className="w-full rounded-xl border border-violet-700/60 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-violet-400"
                />
                <textarea
                  rows={3}
                  value={shippingAddress}
                  onChange={(event) => setShippingAddress(event.target.value)}
                  placeholder="Shipping address"
                  className="w-full rounded-xl border border-violet-700/60 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-violet-400"
                />
                <button
                  type="submit"
                  disabled={isIssuingCredential}
                  className="rounded-xl border border-violet-400/70 bg-violet-400/20 px-5 py-3 text-sm font-medium text-violet-100 transition hover:bg-violet-400/35 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isIssuingCredential ? "issuing credential..." : "verify with global ai notary"}
                </button>
              </form>

              <div className="mt-6 space-y-3 text-xs">
                <p className="text-slate-300">
                  <span className="text-violet-300">issuer status:</span>{" "}
                  {issuerStatus || "awaiting identity submission"}
                </p>
                {credential ? (
                  <>
                    <p className="text-slate-300">
                      <span className="text-violet-300">holder:</span>{" "}
                      {credential.credential.credentialSubject.name}
                    </p>
                    <p className="text-slate-300 break-all">
                      <span className="text-violet-300">issuer:</span>{" "}
                      {credential.credential.issuer} ({credential.issuerAddress})
                    </p>
                  </>
                ) : null}
              </div>
            </div>
          )}
        </section>

        <aside className="rounded-3xl border border-fuchsia-500/30 bg-slate-900/40 p-6 shadow-[0_0_45px_rgba(217,70,239,0.15)] backdrop-blur-xl">
          <h2 className="mb-3 text-lg font-semibold text-fuchsia-200">protocol console</h2>
          <p className="mb-4 text-xs text-slate-400">
            transparent execution trace for judges
          </p>
          <div className="h-[620px] overflow-y-auto rounded-xl border border-white/10 bg-black/60 p-4 font-mono text-xs leading-6">
            {logs.map((entry, index) => (
              <div key={`${entry.text}-${index}`} className={logStyles[entry.level]}>
                [{entry.level.toUpperCase()}] {entry.text}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
}
