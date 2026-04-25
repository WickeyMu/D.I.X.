import Link from "next/link";
import { Bot, Landmark, ShieldCheck, Triangle } from "lucide-react";

export default function DocsPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#1f2937,_#0b1220_45%,_#060914)] px-4 py-8 text-slate-100 md:px-8">
      <div className="mx-auto mb-6 flex w-full max-w-7xl items-center justify-between rounded-2xl border border-indigo-400/30 bg-slate-900/55 px-5 py-3 shadow-[0_8px_40px_rgba(79,70,229,0.2)] backdrop-blur-xl">
        <p className="text-sm text-indigo-100">architecture + api docs</p>
        <div className="flex items-center gap-3 text-xs">
          <Link href="/" className="rounded-lg border border-indigo-300/50 px-3 py-2 text-indigo-100">
            dashboard
          </Link>
          <Link href="/docs" className="rounded-lg border border-sky-300/50 px-3 py-2 text-sky-100">
            docs
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-8">
        <section className="rounded-3xl border border-indigo-400/35 bg-slate-900/45 p-8 shadow-[0_0_50px_rgba(99,102,241,0.2)] backdrop-blur-xl">
          <h1 className="bg-gradient-to-r from-indigo-100 via-sky-100 to-purple-200 bg-clip-text text-3xl font-semibold text-transparent md:text-5xl">
            decentralized ai identity delegator
          </h1>
          <p className="mt-4 max-w-3xl text-sm text-slate-300 md:text-base">
            A cyberpunk trust model for 2126: humans do not reveal passwords to AI. Instead, they issue cryptographic intent signatures that are scoped, auditable, and revocable.
          </p>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <article className="rounded-3xl border border-rose-400/30 bg-slate-900/35 p-6 backdrop-blur-xl">
            <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold text-rose-200">
              <ShieldCheck className="h-5 w-5" />
              the problem
            </h2>
            <p className="text-sm text-slate-300">
              Giving AI assistants full passwords creates a catastrophic blast radius. If the agent, session, or provider is compromised, attackers inherit unrestricted access across user accounts.
            </p>
          </article>

          <article className="rounded-3xl border border-emerald-400/30 bg-slate-900/35 p-6 backdrop-blur-xl">
            <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold text-emerald-200">
              <Bot className="h-5 w-5" />
              the solution
            </h2>
            <p className="text-sm text-slate-300">
              Use a cryptographic leash. The holder signs a one-time intent message with MetaMask, while identity assertions come from a Government Root of Trust credential that the verifier can mathematically validate.
            </p>
          </article>
        </section>

        <section className="rounded-3xl border border-violet-400/30 bg-slate-900/40 p-8 backdrop-blur-xl">
          <h2 className="mb-6 flex items-center gap-2 text-2xl font-semibold text-violet-200">
            <Triangle className="h-6 w-6" />
            triangle of trust architecture
          </h2>

          <div className="grid gap-5 md:grid-cols-3">
            <article className="rounded-2xl border border-cyan-400/25 bg-cyan-950/20 p-5">
              <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-cyan-200">
                <Landmark className="h-4 w-4" />
                issuer (identity vault)
              </h3>
              <p className="text-sm text-slate-300">
                `POST /api/identity-vault/issue` signs root identity (`name`, `address`, `birthday`, `gender`) using a mock government wallet and returns `credentialData + governmentSignature + governmentAddress`.
              </p>
            </article>

            <article className="rounded-2xl border border-violet-400/25 bg-violet-950/20 p-5">
              <h3 className="mb-3 text-base font-semibold text-violet-200">
                holder (user wallet)
              </h3>
              <p className="text-sm text-slate-300">
                The user stores the identity vault credential locally as `identity_vault_credential`. For each action, they sign a fresh one-time intent message with MetaMask, producing `intentSignature`.
              </p>
            </article>

            <article className="rounded-2xl border border-emerald-400/25 bg-emerald-950/20 p-5">
              <h3 className="mb-3 text-base font-semibold text-emerald-200">
                verifier (cyberpizza app)
              </h3>
              <p className="text-sm text-slate-300">
                `POST /api/cyberpizza/authenticate` verifies user intent signature, verifies government credential signature, and enforces policy checks such as `age &gt;= 18` before dispatching.
              </p>
            </article>
          </div>
        </section>

        <section className="rounded-3xl border border-sky-400/30 bg-slate-900/40 p-8 backdrop-blur-xl">
          <h2 className="mb-6 text-2xl font-semibold text-sky-100">api reference</h2>

          <article className="mb-5 rounded-2xl border border-slate-700/70 bg-slate-950/70 p-5">
            <p className="mb-3 text-sm font-semibold text-emerald-300">POST /api/identity-vault/issue</p>
            <p className="mb-2 text-xs text-slate-300">issues a government-signed identity vault credential with a deterministic payload hash.</p>
            <pre className="overflow-x-auto rounded-xl bg-black/40 p-4 text-xs text-slate-200">{`request
{
  "name": "Ari Winter",
  "address": "73 Jetstream Ave, Wellington",
  "birthday": "1997-09-14",
  "gender": "female"
}

response 200
{
  "credentialData": {
    "name": "Ari Winter",
    "address": "73 Jetstream Ave, Wellington",
    "birthday": "1997-09-14",
    "age": 28,
    "gender": "female",
    "issuedAt": "2026-04-25T06:30:00.000Z",
    "payloadHash": "0x..."
  },
  "governmentSignature": "0x...",
  "governmentAddress": "0x..."
}`}</pre>
          </article>

          <article className="mb-5 rounded-2xl border border-slate-700/70 bg-slate-950/70 p-5">
            <p className="mb-3 text-sm font-semibold text-emerald-300">POST /api/cyberpizza/authenticate</p>
            <p className="mb-2 text-xs text-slate-300">verifies the user intent signature and the identity vault credential signature, then enforces policy checks (age gate).</p>
            <pre className="overflow-x-auto rounded-xl bg-black/40 p-4 text-xs text-slate-200">{`request
{
  "intentMessage": "Authorize AI Agent. Intent: Order Pizza...",
  "intentSignature": "0x...",
  "userAddress": "0x...",
  "govCredential": {
    "credentialData": {
      "name": "Ari Winter",
      "address": "73 Jetstream Ave, Wellington",
      "birthday": "1997-09-14",
      "age": 28,
      "gender": "female",
      "issuedAt": "2026-04-25T06:30:00.000Z",
      "payloadHash": "0x..."
    },
    "governmentSignature": "0x...",
    "governmentAddress": "0x..."
  }
}

response 200
{
  "message": "Authentication successful. Pizza dispatched to 73 Jetstream Ave, Wellington."
}`}</pre>
          </article>

          <article className="rounded-2xl border border-slate-700/70 bg-slate-950/70 p-5">
            <p className="mb-3 text-sm font-semibold text-amber-300">compatibility route</p>
            <p className="text-xs text-slate-300">
              `POST /api/gov/issue` remains available and now behaves exactly like `POST /api/identity-vault/issue`.
            </p>
          </article>
        </section>
      </div>
    </main>
  );
}
