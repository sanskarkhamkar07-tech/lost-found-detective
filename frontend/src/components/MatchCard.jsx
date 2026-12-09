import { BrainCircuit, CheckCircle2, Cpu, MapPin, ShieldQuestion, Sparkles } from "lucide-react";
import { resolveMediaUrl } from "../services/api";

function SignalBar({ label, value, unavailableText }) {
  const pct = value !== null && value !== undefined ? Math.round(value * 100) : null;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono text-cyan-300">
          {pct !== null ? `${pct}%` : unavailableText || "N/A"}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-navy-950">
        {pct !== null ? (
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-electric-500"
            style={{ width: `${pct}%` }}
          />
        ) : (
          <div className="h-full w-full bg-slate-800/70" />
        )}
      </div>
    </div>
  );
}

export default function MatchCard({
  match,
  onVerifyGemini,
  verifyingId,
  onClaim,
  geminiStatusMessage,
}) {
  const overallPct = Math.round(match.overall_score * 100);
  const { lost_item: lost, found_item: found, breakdown } = match;

  return (
    <div className="glass-panel rounded-2xl p-5 transition hover:border-cyan-400/35">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/15 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 to-electric-500/25 font-mono text-base font-bold text-cyan-300 ring-1 ring-cyan-400/40">
            {overallPct}%
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-white">Candidate Match</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-navy-950 px-2.5 py-0.5 font-mono text-[10px] text-cyan-300 ring-1 ring-cyan-500/25">
                <Cpu className="h-3 w-3" />
                {match.matching_mode}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {breakdown.category_match ? "Exact Category Match" : "Cross-Category Candidate"} &bull;
              Status: <span className="capitalize text-slate-200">{match.status.replace("_", " ")}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onVerifyGemini && (
            <button
              onClick={() => onVerifyGemini(match.id)}
              disabled={verifyingId === match.id}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {verifyingId === match.id ? "Analyzing..." : "Gemini Detective Check"}
            </button>
          )}
          {onClaim && found && (
            <button
              onClick={() => onClaim(found, match)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-electric-500 px-3.5 py-2 text-xs font-semibold text-navy-950 shadow-glow transition hover:brightness-110"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Claim Found Item
            </button>
          )}
        </div>
      </div>

      {/* Pair comparison */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {[
          { label: "Lost Report", item: lost, badge: "bg-rose-500/20 text-rose-300" },
          { label: "Found Report", item: found, badge: "bg-emerald-500/20 text-emerald-300" },
        ].map(
          ({ label, item, badge }) =>
            item && (
              <div
                key={label}
                className="flex gap-3 rounded-xl border border-slate-800 bg-navy-950/60 p-3"
              >
                {item.image_url ? (
                  <img
                    src={resolveMediaUrl(item.image_url)}
                    alt={item.title}
                    className="h-16 w-16 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-navy-900 font-mono text-[10px] text-slate-500">
                    No Img
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${badge}`}>
                    {label}
                  </span>
                  <h4 className="mt-1 truncate text-sm font-semibold text-white">{item.title}</h4>
                  <p className="line-clamp-2 text-xs text-slate-400">{item.description}</p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-cyan-300">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{item.campus_zone} &bull; {item.location_detail}</span>
                  </p>
                </div>
              </div>
            )
        )}
      </div>

      {/* Transparent 4-signal breakdown */}
      <div className="mt-4 grid gap-3 rounded-xl border border-cyan-500/10 bg-navy-950/50 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SignalBar
          label="CLIP Visual Similarity"
          value={breakdown.image_similarity}
          unavailableText="No CLIP vector"
        />
        <SignalBar label="Description & Specs" value={breakdown.text_similarity} />
        <SignalBar label="Campus Zone Proximity" value={breakdown.location_score} />
        <SignalBar label="Timestamp Plausibility" value={breakdown.time_score} />
      </div>

      {/* Gemini Reasoning Output */}
      {match.gemini_reasoning && (
        <div className="mt-4 rounded-xl border border-electric-400/30 bg-electric-500/10 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <BrainCircuit className="h-4 w-4" />
            <span>Gemini Detective Analysis</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{match.gemini_reasoning}</p>
          {match.verification_questions?.length > 0 && (
            <div className="mt-2.5 border-t border-electric-400/20 pt-2">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-electric-300">
                <ShieldQuestion className="h-3.5 w-3.5" />
                Suggested Ownership Verification Questions:
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-slate-300">
                {match.verification_questions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {geminiStatusMessage && (
        <p className="mt-3 text-xs text-amber-300">{geminiStatusMessage}</p>
      )}
    </div>
  );
}

