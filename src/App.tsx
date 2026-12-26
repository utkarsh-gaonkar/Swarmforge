import { CommandDeck } from "@/views/CommandDeck";
import { engine } from "@/lib/engine";
import { useEngine } from "@/lib/useEngine";
import { Badge } from "@/components/ui";

export default function App() {
  useEngine();
  const run = engine.run;
  const status = engine.running ? "running" : run?.status ?? "ready";
  const statusTone = engine.running ? "cyan" : run?.status === "succeeded" ? "emerald" : run?.status === "failed" ? "rose" : "slate";

  return (
    <div className="min-h-screen bg-[#070a10] bg-console text-slate-200">
      <div className="glow-cyan">
        <header className="border-b border-white/10 bg-[#070a10]/85 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
            <Logo />
            <div className="min-w-0">
              <h1 className="text-sm font-semibold tracking-tight text-white">Swarmforge</h1>
              <p className="text-[11px] text-slate-500">Incident Postmortem Autopilot</p>
            </div>
            <Badge tone={statusTone} className="ml-auto">{status}</Badge>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
          <CommandDeck />
        </main>

        <footer className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
          <p className="border-t border-white/10 pt-4 text-[10px] leading-relaxed text-slate-600">
            Runs locally by default. If you enable a remote model, prompts are sent only to the endpoint you configure.
          </p>
        </footer>
      </div>
    </div>
  );
}

function Logo() {
  return (
    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
      <svg viewBox="0 0 40 40" className="h-9 w-9">
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#818cf8" />
          </linearGradient>
        </defs>
        <path d="M20 2 L35 11 L35 29 L20 38 L5 29 L5 11 Z" fill="none" stroke="url(#lg)" strokeWidth="1.6" />
        <circle cx="20" cy="20" r="3.2" fill="url(#lg)" />
        <g stroke="url(#lg)" strokeWidth="1.1" opacity="0.85">
          <path d="M20 20 L20 8" />
          <path d="M20 20 L31 26" />
          <path d="M20 20 L9 26" />
        </g>
        <circle cx="20" cy="8" r="1.9" fill="#22d3ee" />
        <circle cx="31" cy="26" r="1.9" fill="#818cf8" />
        <circle cx="9" cy="26" r="1.9" fill="#22d3ee" />
      </svg>
    </div>
  );
}
