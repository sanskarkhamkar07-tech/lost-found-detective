import { CheckCircle2, Cpu, Database, Sparkles, AlertTriangle } from "lucide-react";

function StatusPill({ icon: Icon, label, subsystem }) {
  const ok = subsystem?.available;
  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
        ok
          ? "border-cyan-500/25 bg-cyan-500/5 text-slate-200"
          : "border-amber-500/25 bg-amber-500/5 text-amber-100"
      }`}
      title={subsystem?.detail || ""}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ok ? "text-cyan-400" : "text-amber-400"}`} />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 font-semibold">
          <span>{label}</span>
          {ok ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          )}
        </div>
        <p className="truncate font-mono text-[11px] text-slate-400">
          {subsystem?.mode || "checking..."}
        </p>
      </div>
    </div>
  );
}

export default function EngineStatusBanner({ health, error }) {
  if (error) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
        <p className="font-semibold">FastAPI backend unreachable</p>
        <p className="mt-1 text-xs text-rose-200/80">
          {error} — Start the API server (`uvicorn app.main:app --reload --port 8000`) to inspect live database, CLIP, and Gemini engine states.
        </p>
      </div>
    );
  }

  if (!health) return null;

  return (
    <div className="glass-panel rounded-2xl p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          Live Backend &amp; AI Subsystem Telemetry
        </p>
        <span className="font-mono text-[11px] text-slate-400">
          Honest Runtime Mode — No Simulated AI Scores
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatusPill icon={Database} label="Database" subsystem={health.database} />
        <StatusPill icon={Cpu} label="CLIP Embeddings" subsystem={health.clip} />
        <StatusPill icon={Sparkles} label="Gemini Agent" subsystem={health.gemini} />
      </div>
    </div>
  );
}

