import { CommandDeck } from "@/views/CommandDeck";
import { engine } from "@/lib/engine";
import { useEngine } from "@/lib/useEngine";
import { Badge } from "@/components/ui";

export default function App() {
  useEngine();
  const run = engine.run;
  const status = engine.running ? "Running" : run?.status ?? "Ready";
  const statusTone = engine.running ? "cyan" : run?.status === "succeeded" ? "emerald" : run?.status === "failed" || run?.status === "aborted" ? "rose" : "slate";

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text)]">
      <header className="border-b border-[var(--border)] bg-[var(--background)]">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <div className="min-w-0">
            <h1 className="text-base font-semibold tracking-tight">Swarmforge</h1>
            <p className="text-[13px] leading-snug text-[var(--muted)]">
              A supervised agent workflow that turns incidents into cited postmortems.
            </p>
          </div>
          <div className="ml-auto shrink-0" aria-live="polite">
            <Badge tone={statusTone}>{status}</Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
        <CommandDeck />
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <p className="border-t border-[var(--border)] pt-4 text-[13px] leading-relaxed text-[var(--muted)]">
          Offline mode is deterministic and uses bundled sample evidence. No live logs, alerting, or ticketing integrations are connected.
          Remote mode sends prompts and tool context only to the endpoint you configure.
        </p>
      </footer>
    </div>
  );
}

function Logo() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)]" aria-hidden="true">
      <svg viewBox="0 0 40 40" className="h-7 w-7" fill="none">
        <path d="M20 20 9 10M20 20l11-10M20 20v13" stroke="var(--accent)" strokeWidth="1.8" />
        <circle cx="20" cy="20" r="4" fill="var(--accent)" />
        <circle cx="9" cy="10" r="3" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.8" />
        <circle cx="31" cy="10" r="3" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.8" />
        <circle cx="20" cy="33" r="3" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.8" />
      </svg>
    </div>
  );
}
