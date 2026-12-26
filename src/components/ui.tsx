import { cn } from "@/utils/cn";
import type { ReactNode } from "react";

export function Panel({ title, subtitle, right, children, className, pad = true }: { title?: string; subtitle?: string; right?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cn("rounded-xl border border-white/10 bg-[#0b0f17]/80 shadow-[0_0_0_1px_rgba(255,255,255,0.02),0_18px_40px_-24px_rgba(0,0,0,0.9)] backdrop-blur", className)}>
      {(title || right) && (
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
          <div className="min-w-0">
            {title && <h3 className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-300">{title}</h3>}
            {subtitle && <p className="truncate text-[11px] text-slate-500">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      <div className={cn(pad && "p-4")}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, unit, tone = "default", hint }: { label: string; value: string | number; unit?: string; tone?: "default" | "good" | "warn" | "bad" | "accent"; hint?: string }) {
  const tones = {
    default: "text-slate-100",
    good: "text-emerald-300",
    warn: "text-amber-300",
    bad: "text-rose-300",
    accent: "text-cyan-300",
  } as const;
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5">
      <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">{label}</div>
      <div className={cn("mt-1 font-mono text-lg leading-none tabular-nums", tones[tone])}>
        {value}
        {unit && <span className="ml-0.5 text-[11px] text-slate-500">{unit}</span>}
      </div>
      {hint && <div className="mt-1 text-[10px] leading-tight text-slate-500">{hint}</div>}
    </div>
  );
}

export function Badge({ children, tone = "slate", className }: { children: ReactNode; tone?: "slate" | "cyan" | "violet" | "emerald" | "amber" | "rose"; className?: string }) {
  const tones = {
    slate: "border-white/10 bg-white/5 text-slate-300",
    cyan: "border-cyan-400/30 bg-cyan-400/10 text-cyan-200",
    violet: "border-violet-400/30 bg-violet-400/10 text-violet-200",
    emerald: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
    amber: "border-amber-400/30 bg-amber-400/10 text-amber-200",
    rose: "border-rose-400/30 bg-rose-400/10 text-rose-200",
  } as const;
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider", tones[tone], className)}>{children}</span>;
}

export function Button({ children, onClick, variant = "ghost", disabled, className, title }: { children: ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "danger"; disabled?: boolean; className?: string; title?: string }) {
  const variants = {
    primary: "bg-gradient-to-b from-cyan-400 to-cyan-500 text-slate-950 shadow-[0_6px_20px_-8px_rgba(34,211,238,0.8)] hover:from-cyan-300 hover:to-cyan-400",
    ghost: "border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10",
    danger: "border border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20",
  } as const;
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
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
        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">{label}</span>
        {hint && <span className="font-mono text-[10px] text-slate-600">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export const inputCls =
  "w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/20";

export function Bar({ pct, tone = "cyan" }: { pct: number; tone?: "cyan" | "amber" | "rose" | "emerald" }) {
  const tones = { cyan: "bg-cyan-400", amber: "bg-amber-400", rose: "bg-rose-400", emerald: "bg-emerald-400" } as const;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className={cn("h-full rounded-full transition-all duration-500", tones[tone])} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

/** Minimal markdown renderer for agent-authored deliverables. */
export function Markdown({ text }: { text: string }) {
  const blocks = text.split("\n");
  const out: ReactNode[] = [];
  let table: string[] = [];
  let code: string[] | null = null;
  const flushTable = () => {
    if (!table.length) return;
    const rows = table.filter((r) => !/^\|\s*-{2,}/.test(r)).map((r) => r.split("|").slice(1, -1).map((c) => c.trim()));
    out.push(
      <div key={`t${out.length}`} className="my-3 overflow-x-auto rounded-lg border border-white/10">
        <table className="w-full text-left text-xs">
          <thead className="bg-white/5 text-slate-300">
            <tr>{rows[0]?.map((c, i) => <th key={i} className="px-2.5 py-1.5 font-medium">{c}</th>)}</tr>
          </thead>
          <tbody className="text-slate-400">
            {rows.slice(1).map((r, i) => (
              <tr key={i} className="border-t border-white/5">
                {r.map((c, j) => <td key={j} className="px-2.5 py-1.5 font-mono text-[11px]">{inline(c)}</td>)}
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
        out.push(<pre key={`c${i}`} className="my-3 overflow-x-auto rounded-lg border border-white/10 bg-black/60 p-3 font-mono text-[11px] leading-relaxed text-cyan-200">{code.join("\n")}</pre>);
        code = null;
      } else code = [];
      return;
    }
    if (code) { code.push(line); return; }
    if (line.trim().startsWith("|")) { table.push(line); return; }
    flushTable();
    if (!line.trim()) { out.push(<div key={`s${i}`} className="h-2" />); return; }
    if (line.startsWith("### ")) out.push(<h4 key={i} className="mt-3 text-sm font-semibold text-slate-100">{inline(line.slice(4))}</h4>);
    else if (line.startsWith("## ")) out.push(<h3 key={i} className="mt-4 border-b border-white/10 pb-1 text-xs font-semibold uppercase tracking-[0.14em] text-cyan-300">{inline(line.slice(3))}</h3>);
    else if (line.startsWith("# ")) out.push(<h2 key={i} className="text-lg font-semibold tracking-tight text-white">{inline(line.slice(2))}</h2>);
    else if (/^\d+\.\s/.test(line)) out.push(<p key={i} className="ml-3 pl-1 text-xs leading-relaxed text-slate-300">{inline(line)}</p>);
    else if (line.startsWith("- ")) out.push(<p key={i} className="ml-3 text-xs leading-relaxed text-slate-300"><span className="mr-1.5 text-cyan-400">▸</span>{inline(line.slice(2))}</p>);
    else if (line.startsWith("> ")) out.push(<p key={i} className="border-l-2 border-cyan-400/40 pl-2 text-xs text-slate-400">{inline(line.slice(2))}</p>);
    else if (line.startsWith("---")) out.push(<hr key={i} className="my-3 border-white/10" />);
    else out.push(<p key={i} className="text-xs leading-relaxed text-slate-300">{inline(line)}</p>);
  });
  flushTable();
  return <div>{out}</div>;
}

function inline(s: string): ReactNode {
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).filter(Boolean);
  return parts.map((p, i) => {
    if (p.startsWith("**")) return <strong key={i} className="font-semibold text-slate-100">{p.slice(2, -2)}</strong>;
    if (p.startsWith("`")) return <code key={i} className="rounded bg-cyan-400/10 px-1 font-mono text-[11px] text-cyan-200">{p.slice(1, -1)}</code>;
    if (p.startsWith("*")) return <em key={i} className="text-slate-400">{p.slice(1, -1)}</em>;
    return <span key={i}>{p}</span>;
  });
}

export function Json({ data }: { data: unknown }) {
  return (
    <pre className="max-h-64 overflow-auto rounded-lg border border-white/10 bg-black/60 p-2.5 font-mono text-[10.5px] leading-relaxed text-slate-400">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
