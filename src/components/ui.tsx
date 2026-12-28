import { cn } from "@/utils/cn";
import type { ReactNode } from "react";

export function Panel({ title, subtitle, right, children, className, pad = true }: { title?: string; subtitle?: string; right?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cn("min-w-0 overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]", className)}>
      {(title || right) && (
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div className="min-w-0">
            {title && <h3 className="text-sm font-semibold tracking-wide text-[var(--text)]">{title}</h3>}
            {subtitle && <p className="break-words text-[13px] text-[var(--muted)]">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      <div className={cn(pad && "p-5")}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, unit, tone = "default", hint }: { label: string; value: string | number; unit?: string; tone?: "default" | "good" | "warn" | "bad" | "accent"; hint?: string }) {
  const tones = {
    default: "text-[var(--text)]",
    good: "text-[var(--success)]",
    warn: "text-[var(--muted)]",
    bad: "text-[var(--error)]",
    accent: "text-[var(--accent)]",
  } as const;
  return (
    <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--raised)] px-4 py-3">
      <div className="text-[13px] font-medium text-[var(--muted)]">{label}</div>
      <div className={cn("mt-1 break-words text-2xl font-semibold leading-tight tabular-nums", tones[tone])}>
        {value}
        {unit && <span className="ml-1 text-[13px] font-normal text-[var(--muted)]">{unit}</span>}
      </div>
      {hint && <div className="mt-1 break-words text-[13px] leading-snug text-[var(--muted)]">{hint}</div>}
    </div>
  );
}

export function Badge({ children, tone = "slate", className }: { children: ReactNode; tone?: "slate" | "cyan" | "violet" | "emerald" | "amber" | "rose"; className?: string }) {
  const tones = {
    slate: "border-[var(--border)] bg-[var(--raised)] text-[var(--muted)]",
    cyan: "border-[var(--accent)] bg-[var(--raised)] text-[var(--accent)]",
    violet: "border-[var(--border)] bg-[var(--raised)] text-[var(--muted)]",
    emerald: "border-[var(--success)] bg-[var(--raised)] text-[var(--success)]",
    amber: "border-[var(--border)] bg-[var(--raised)] text-[var(--muted)]",
    rose: "border-[var(--error)] bg-[var(--raised)] text-[var(--error)]",
  } as const;
  return <span className={cn("inline-flex max-w-full items-center gap-1 rounded-full border px-3 py-1 text-[13px] font-medium", tones[tone], className)}>{children}</span>;
}

export function Button({ children, onClick, variant = "ghost", disabled, className, title, ariaLabel, ariaPressed }: { children: ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "danger"; disabled?: boolean; className?: string; title?: string; ariaLabel?: string; ariaPressed?: boolean }) {
  const variants = {
    primary: "border border-[var(--accent)] bg-[var(--accent)] font-bold text-[#171816] hover:brightness-105",
    ghost: "border border-[var(--border)] bg-[var(--raised)] text-[var(--text)] hover:border-[var(--muted)]",
    danger: "border border-[var(--error)] bg-[var(--surface)] text-[var(--error)] hover:bg-[var(--raised)]",
  } as const;
  return (
    <button
      type="button"
      title={title}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        className
      )}
    >
      {children}
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium text-[var(--muted)]">{label}</span>
        {hint && <span className="text-[13px] text-[var(--muted)]">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export const inputCls =
  "min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--raised)] px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--muted)]";

export function Bar({ pct, tone = "cyan" }: { pct: number; tone?: "cyan" | "amber" | "rose" | "emerald" }) {
  const tones = { cyan: "bg-[var(--accent)]", amber: "bg-[var(--muted)]", rose: "bg-[var(--error)]", emerald: "bg-[var(--success)]" } as const;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border)]">
      <div className={cn("h-full rounded-full transition-all", tones[tone])} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

/** Minimal markdown renderer for agent-authored deliverables. */
export function Markdown({ text }: { text: string }) {
  const blocks = text.split("\n");
  const out: ReactNode[] = [];
  let table: string[] = [];
  let code: string[] | null = null;
  let actionSection = false;
  const flushTable = () => {
    if (!table.length) return;
    const rows = table.filter((r) => !/^\|\s*-{2,}/.test(r)).map((r) => r.split("|").slice(1, -1).map((c) => c.trim()));
    out.push(
      <div key={`t${out.length}`} className="my-4 max-w-full overflow-x-auto rounded-lg border border-[var(--border)]">
        <table className="w-full min-w-[420px] text-left text-sm">
          <thead className="bg-[var(--raised)] text-[var(--text)]">
            <tr>{rows[0]?.map((c, i) => <th key={i} className="px-3 py-2 font-semibold">{c}</th>)}</tr>
          </thead>
          <tbody className="text-[var(--muted)]">
            {rows.slice(1).map((r, i) => (
              <tr key={i} className="border-t border-[var(--border)]">
                {r.map((c, j) => <td key={j} className="px-3 py-2">{inline(c)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    table = [];
  };
  blocks.forEach((line, i) => {
    if (line.trim().startsWith("```")) {
      if (code) {
        out.push(<pre key={`c${i}`} className="my-4 max-w-full overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--background)] p-4 font-mono text-[13px] leading-relaxed text-[var(--text)]">{code.join("\n")}</pre>);
        code = null;
      } else code = [];
      return;
    }
    if (code) { code.push(line); return; }
    if (line.trim().startsWith("|")) { table.push(line); return; }
    flushTable();
    if (!line.trim()) { out.push(<div key={`s${i}`} className="h-2" />); return; }
    if (line.startsWith("### ")) out.push(<h4 key={i} className="mt-5 text-base font-semibold text-[var(--text)]">{inline(line.slice(4))}</h4>);
    else if (line.startsWith("## ")) {
      actionSection = /action items/i.test(line);
      out.push(<h3 key={i} className="mt-8 border-b border-[var(--border)] pb-2 text-lg font-semibold text-[var(--text)]">{inline(line.slice(3))}</h3>);
    } else if (line.startsWith("# ")) out.push(<h2 key={i} className="text-2xl font-semibold tracking-tight text-[var(--text)]">{inline(line.slice(2))}</h2>);
    else if (actionSection) {
      const item = line.match(/^\d+\.\s+\[ \]\s+(.+?)\s+— owner:\s*(.+?),\s*due:\s*(.+)$/);
      if (item) {
        out.push(
          <div key={i} className="my-3 rounded-xl border border-[var(--border)] bg-[var(--raised)] p-4">
            <p className="font-medium text-[var(--text)]">{inline(item[1])}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
              <span className="rounded-md border border-[var(--border)] px-2 py-1 text-[var(--muted)]">Owner: {inline(item[2])}</span>
              <span className="rounded-md border border-[var(--border)] px-2 py-1 text-[var(--muted)]">Due: {inline(item[3])}</span>
            </div>
          </div>
        );
      } else {
        out.push(<p key={i} className="text-base leading-relaxed text-[var(--text)]">{inline(line)}</p>);
      }
    } else if (/^\d+\.\s/.test(line)) out.push(<p key={i} className="my-2 pl-1 text-base leading-relaxed text-[var(--text)]">{inline(line)}</p>);
    else if (line.startsWith("- ")) out.push(<p key={i} className="my-2 pl-1 text-base leading-relaxed text-[var(--text)]">{inline(line.slice(2))}</p>);
    else if (line.startsWith("> ")) out.push(<p key={i} className="my-3 border-l-2 border-[var(--border)] pl-4 text-[13px] leading-relaxed text-[var(--muted)]">{inline(line.slice(2))}</p>);
    else if (line.startsWith("---")) out.push(<hr key={i} className="my-5 border-[var(--border)]" />);
    else out.push(<p key={i} className="text-base leading-relaxed text-[var(--text)]">{inline(line)}</p>);
  });
  flushTable();
  return <div className="min-w-0 max-w-[70ch] break-words">{out}</div>;
}

function inline(s: string): ReactNode {
  const parts = s.split(/(\bcitation `[^`]+`|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).filter(Boolean);
  return parts.map((p, i) => {
    if (p.startsWith("citation `")) return <span key={i} className="text-[var(--muted)]">citation <code className="rounded border border-[var(--border)] bg-[var(--raised)] px-1.5 py-0.5 font-mono text-[13px] text-[var(--accent)]">{p.slice(10, -1)}</code></span>;
    if (p.startsWith("**")) return <strong key={i} className="font-semibold text-[var(--text)]">{p.slice(2, -2)}</strong>;
    if (p.startsWith("`")) return <code key={i} className="break-all rounded bg-[var(--raised)] px-1 font-mono text-[13px] text-[var(--text)]">{p.slice(1, -1)}</code>;
    if (p.startsWith("*")) return <em key={i} className="text-[var(--muted)]">{p.slice(1, -1)}</em>;
    return <span key={i}>{p}</span>;
  });
}

export function Json({ data }: { data: unknown }) {
  return (
    <pre className="max-h-64 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--background)] p-3 font-mono text-[13px] leading-relaxed text-[var(--muted)]">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
