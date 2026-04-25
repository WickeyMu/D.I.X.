"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { ethers } from "ethers";
import {
  BadgeCheck,
  Bot,
  KeyRound,
  Landmark,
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
type ActiveTab = "delegator" | "identity-vault";
type GenderOption = "female" | "male" | "non-binary" | "prefer-not-to-say";

type TerminalEntry = {
  level: TerminalLevel;
  text: string;
};

type GovCredential = {
  credentialData: {
    name: string;
    address: string;
    birthday: string;
    age: number;
    gender: GenderOption;
    issuedAt: string;
    payloadHash: string;
  };
  governmentSignature: string;
  governmentAddress: string;
};

const IDENTITY_VAULT_STORAGE_KEY = "identity_vault_credential";

function loadStoredGovCredential(): GovCredential | null {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = window.localStorage.getItem(IDENTITY_VAULT_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as GovCredential;
    if (
      parsed?.credentialData?.name &&
      parsed?.credentialData?.address &&
      parsed?.credentialData?.birthday &&
      typeof parsed.credentialData.age === "number" &&
      parsed?.credentialData?.gender &&
      parsed?.governmentSignature &&
      parsed?.governmentAddress
    ) {
      return parsed;
    }
  } catch {
    window.localStorage.removeItem(IDENTITY_VAULT_STORAGE_KEY);
  }
  return null;
}

function calculateAgeFromBirthday(birthday: string): number | null {
  const date = new Date(`${birthday}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const now = new Date();
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const monthDelta = now.getUTCMonth() - date.getUTCMonth();
  const dayDelta = now.getUTCDate() - date.getUTCDate();
  if (monthDelta < 0 || (monthDelta === 0 && dayDelta < 0)) {
    age -= 1;
  }
  return age;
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
  const bootCredential = loadStoredGovCredential();
  const [activeTab, setActiveTab] = useState<ActiveTab>("delegator");
  const [address, setAddress] = useState<string | null>(null);
  const [command, setCommand] = useState("Order Pizza from CyberPizza");
  const [name, setName] = useState("");
  const [residentialAddress, setResidentialAddress] = useState("");
  const [birthday, setBirthday] = useState("");
  const [gender, setGender] = useState<GenderOption>("prefer-not-to-say");
  const [portalStatus, setPortalStatus] = useState(
    bootCredential ? "identity vault credential restored from secure local storage." : ""
  );
  const [govCredential, setGovCredential] = useState<GovCredential | null>(bootCredential);
  const [lastIntentMessage, setLastIntentMessage] = useState("");
  const [lastIntentSignature, setLastIntentSignature] = useState("");
  const [apiResult, setApiResult] = useState("");
  const [isIssuing, setIsIssuing] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [logs, setLogs] = useState<TerminalEntry[]>([
    { level: "info", text: "System online. Awaiting wallet handshake..." },
    ...(bootCredential
      ? [
          {
            level: "success" as const,
            text: "Identity Vault restored from localStorage.",
          },
        ]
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
      pushLog("info", `Identity score generated: ${makeIdentityScore(nextAddress)}`);
    } catch {
      pushLog("error", "Wallet connection rejected by user.");
    }
  }

  async function issueIdentityVaultCredential(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isIssuing) {
      return;
    }

    const calculatedAge = calculateAgeFromBirthday(birthday);
    if (!name.trim() || !residentialAddress.trim() || !birthday.trim()) {
      setPortalStatus("Provide name, address, birthday, and gender.");
      pushLog("error", "Identity Vault input validation failed.");
      return;
    }
    if (calculatedAge === null || calculatedAge < 0 || calculatedAge > 120) {
      setPortalStatus("Provide a valid birthday. Age must be between 0 and 120.");
      pushLog("error", "Identity Vault rejected invalid birthday.");
      return;
    }

    setIsIssuing(true);
    setPortalStatus("");
    try {
      pushLog("info", "Sending identity packet to Identity Vault issuer...");
      const response = await fetch("/api/identity-vault/issue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          address: residentialAddress.trim(),
          birthday,
          gender,
        }),
      });

      const result = (await response.json()) as {
        credentialData?: GovCredential["credentialData"];
        governmentSignature?: string;
        governmentAddress?: string;
        error?: string;
      };

      if (
        !response.ok ||
        !result.credentialData ||
        !result.governmentSignature ||
        !result.governmentAddress
      ) {
        const errorText = result.error ?? "identity vault issuance failed.";
        setPortalStatus(errorText);
        pushLog("error", `Identity Vault rejected request: ${errorText}`);
        return;
      }

      const credential: GovCredential = {
        credentialData: result.credentialData,
        governmentSignature: result.governmentSignature,
        governmentAddress: result.governmentAddress,
      };

      window.localStorage.setItem(IDENTITY_VAULT_STORAGE_KEY, JSON.stringify(credential));
      setGovCredential(credential);
      setPortalStatus("identity vault credential issued and secured in local storage.");
      pushLog("success", "Identity Vault signed credential hash payload.");
      pushLog("success", `Credential stored locally (issuer ${shortAddress(result.governmentAddress)}).`);
    } catch {
      setPortalStatus("network error while contacting identity vault api.");
      pushLog("error", "Identity Vault issuance request failed.");
    } finally {
      setIsIssuing(false);
    }
  }

  async function delegateIntent(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isWorking) {
      return;
    }
    if (!address) {
      pushLog("error", "Connect wallet before delegating intent.");
      return;
    }
    if (!command.trim()) {
      pushLog("error", "Intent command cannot be empty.");
      return;
    }
    if (!govCredential) {
      pushLog("error", "Missing identity vault credential. Open Identity Vault first.");
      setApiResult("Missing identity vault credential. Issue one first.");
      return;
    }
    if (!window.ethereum) {
      pushLog("error", "Ethereum provider unavailable.");
      return;
    }

    setIsWorking(true);
    setApiResult("");
    const intentMessage = `Authorize AI Agent. Intent: ${command.trim()}. Nonce: ${makeNonce()}`;
    setLastIntentMessage(intentMessage);

    try {
      pushLog("info", "Requesting one-time intent signature from MetaMask...");
      pushLog("info", `Intent scope: ${intentMessage}`);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const intentSignature = await signer.signMessage(intentMessage);
      setLastIntentSignature(intentSignature);
      pushLog("success", `Intent signature generated: ${intentSignature.slice(0, 18)}...`);
      pushLog("info", "Attaching identity vault credential to verifier payload...");
      pushLog(
        "info",
        `Credential holder: ${govCredential.credentialData.name}, age ${govCredential.credentialData.age}.`
      );
      pushLog("info", "Calling CyberPizza verifier for dual cryptographic checks...");

      const response = await fetch("/api/cyberpizza/authenticate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          intentMessage,
          intentSignature,
          userAddress: address,
          govCredential,
        }),
      });

      const result = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        const errorText = result.error ?? "authentication failed.";
        setApiResult(errorText);
        pushLog("error", `Verifier rejected request: ${errorText}`);
        return;
      }

      const successText = result.message ?? "Authentication successful.";
      setApiResult(successText);
      pushLog("success", "Check 1 passed: intent signature matches userAddress.");
      pushLog("success", "Check 2 passed: identity vault signature matches government public key.");
      pushLog("success", "Check 3 passed: age gate satisfied (>= 18).");
      pushLog("success", "CyberPizza accepted delegation and dispatched order.");
    } catch {
      setApiResult("delegation flow aborted.");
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
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#1f2937,_#0b1220_45%,_#060914)] px-4 py-8 text-slate-100 md:px-8">
      <div className="mx-auto mb-6 flex w-full max-w-7xl items-center justify-between rounded-2xl border border-indigo-400/30 bg-slate-900/55 px-5 py-3 shadow-[0_8px_40px_rgba(79,70,229,0.2)] backdrop-blur-xl">
        <p className="text-sm text-indigo-100">decentralized ai identity delegator</p>
        <div className="flex items-center gap-3 text-xs">
          <Link href="/" className="rounded-lg border border-indigo-300/50 px-3 py-2 text-indigo-100">
            dashboard
          </Link>
          <Link href="/docs" className="rounded-lg border border-sky-300/50 px-3 py-2 text-sky-100">
            docs
          </Link>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-7xl gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-3xl border border-indigo-400/35 bg-slate-900/45 p-6 shadow-[0_0_50px_rgba(99,102,241,0.2)] backdrop-blur-xl">
          <div className="mb-6 flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-indigo-200" />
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
                  ? "bg-indigo-500/25 text-indigo-100"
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
                  ? "bg-sky-500/25 text-sky-100"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              identity vault
            </button>
          </div>

          <p className="mb-6 text-sm text-slate-300 md:text-base">
            In 2126, humans never share passwords. They use a government-root identity vault and one-time intent signatures to leash autonomous agents.
          </p>

          <div className="mb-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/20 p-4">
              <div className="mb-3 flex items-center gap-2 text-indigo-100">
                <Wallet className="h-4 w-4" />
                <span className="text-sm">wallet</span>
              </div>
              <p className="text-xs text-slate-300">{shortAddress(address)}</p>
            </div>
            <div className="rounded-2xl border border-sky-400/30 bg-sky-950/20 p-4">
              <div className="mb-3 flex items-center gap-2 text-sky-100">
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
                {address ? "ready for signed delegation" : "waiting for wallet connection"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={connectWallet}
            className="mb-8 rounded-xl border border-indigo-300/70 bg-indigo-500/20 px-5 py-3 text-sm font-medium text-indigo-100 transition hover:bg-indigo-500/35"
          >
            connect wallet
          </button>

          {activeTab === "delegator" ? (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
              <h2 className="mb-3 text-lg font-semibold text-indigo-100">ai command interface</h2>
              <form onSubmit={delegateIntent} className="space-y-4">
                <label className="block text-xs uppercase tracking-wider text-slate-400">
                  prompt your agent
                </label>
                <textarea
                  rows={3}
                  value={command}
                  onChange={(event) => setCommand(event.target.value)}
                  className="w-full rounded-xl border border-indigo-700/60 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-indigo-400"
                  placeholder="Order Pizza from CyberPizza"
                />
                <button
                  type="submit"
                  disabled={isWorking}
                  className="rounded-xl border border-emerald-400/70 bg-emerald-400/20 px-5 py-3 text-sm font-medium text-emerald-100 transition hover:bg-emerald-400/35 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isWorking ? "delegation in progress..." : "sign intent + authenticate"}
                </button>
              </form>

              <div className="mt-6 space-y-3 text-xs">
                <p className="text-slate-300">
                  <span className="text-indigo-200">identity vault status:</span>{" "}
                  {govCredential ? "credential loaded" : "missing credential"}
                </p>
                <p className="text-slate-300">
                  <span className="text-indigo-200">last intent message:</span>{" "}
                  {lastIntentMessage || "none yet"}
                </p>
                <p className="text-slate-300 break-all">
                  <span className="text-indigo-200">last intent signature:</span>{" "}
                  {lastIntentSignature || "none yet"}
                </p>
                <p className="text-slate-200">
                  <span className="text-indigo-200">cyberpizza response:</span>{" "}
                  {apiResult || "awaiting delegated action"}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-sky-100">
                  <Landmark className="h-5 w-5" />
                  identity vault
                </h2>
                {govCredential ? (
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

              <form onSubmit={issueIdentityVaultCredential} className="space-y-3">
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="name"
                  className="w-full rounded-xl border border-sky-700/60 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-400"
                />
                <input
                  type="date"
                  value={birthday}
                  onChange={(event) => setBirthday(event.target.value)}
                  className="w-full rounded-xl border border-sky-700/60 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-400"
                />
                <input
                  value={residentialAddress}
                  onChange={(event) => setResidentialAddress(event.target.value)}
                  placeholder="address"
                  className="w-full rounded-xl border border-sky-700/60 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-400"
                />
                <select
                  value={gender}
                  onChange={(event) => setGender(event.target.value as GenderOption)}
                  className="w-full rounded-xl border border-sky-700/60 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-400"
                >
                  <option value="female">female</option>
                  <option value="male">male</option>
                  <option value="non-binary">non-binary</option>
                  <option value="prefer-not-to-say">prefer not to say</option>
                </select>
                <div className="rounded-xl border border-sky-400/20 bg-sky-950/20 px-4 py-3 text-xs text-sky-100">
                  computed age: {birthday ? (calculateAgeFromBirthday(birthday) ?? "invalid date") : "n/a"}
                </div>
                <button
                  type="submit"
                  disabled={isIssuing}
                  className="rounded-xl border border-sky-400/70 bg-sky-500/20 px-5 py-3 text-sm font-medium text-sky-100 transition hover:bg-sky-500/35 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isIssuing ? "issuing identity vault credential..." : "issue identity vault credential"}
                </button>
              </form>

              <div className="mt-6 space-y-3 text-xs">
                <p className="text-slate-300">
                  <span className="text-sky-200">vault status:</span>{" "}
                  {portalStatus || "awaiting identity submission"}
                </p>
                {govCredential ? (
                  <>
                    <p className="text-slate-300">
                      <span className="text-sky-200">holder:</span> {govCredential.credentialData.name}
                    </p>
                    <p className="text-slate-300">
                      <span className="text-sky-200">birthday:</span>{" "}
                      {govCredential.credentialData.birthday}
                    </p>
                    <p className="text-slate-300">
                      <span className="text-sky-200">age:</span> {govCredential.credentialData.age}
                    </p>
                    <p className="text-slate-300">
                      <span className="text-sky-200">gender:</span> {govCredential.credentialData.gender}
                    </p>
                    <p className="text-slate-300">
                      <span className="text-sky-200">address:</span>{" "}
                      {govCredential.credentialData.address}
                    </p>
                    <p className="text-slate-300 break-all">
                      <span className="text-sky-200">government key:</span>{" "}
                      {govCredential.governmentAddress}
                    </p>
                  </>
                ) : null}
              </div>
            </div>
          )}
        </section>

        <aside className="rounded-3xl border border-purple-500/35 bg-slate-900/45 p-6 shadow-[0_0_45px_rgba(168,85,247,0.2)] backdrop-blur-xl">
          <h2 className="mb-3 text-lg font-semibold text-purple-200">protocol console</h2>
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
