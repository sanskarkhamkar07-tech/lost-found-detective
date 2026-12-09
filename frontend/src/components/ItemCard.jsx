import { Clock, MapPin, Tag, Cpu } from "lucide-react";
import { formatCategoryLabel, formatRelativeTime } from "../constants/campus";
import { resolveMediaUrl } from "../services/api";

const STATUS_BADGE = {
  open: "bg-cyan-500/15 text-cyan-300 border-cyan-400/30",
  under_review: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  matched: "bg-electric-500/20 text-electric-300 border-electric-400/35",
  claimed: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  resolved: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  archived: "bg-slate-700/40 text-slate-400 border-slate-600/40",
};

export default function ItemCard({ item, footer }) {
  const imageSrc = resolveMediaUrl(item.image_url);
  const isLost = item.report_type === "lost";

  return (
    <article className="glass-panel flex flex-col justify-between overflow-hidden rounded-2xl transition hover:border-cyan-400/35">
      <div>
        <div className="relative h-40 w-full overflow-hidden bg-navy-900">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={item.title}
              className="h-full w-full object-cover transition duration-300 hover:scale-105"
            />
          ) : (
            <div className="cyber-grid flex h-full w-full flex-col items-center justify-center text-slate-500">
              <Tag className="h-8 w-8 text-cyan-500/40" />
              <span className="mt-1.5 font-mono text-[11px]">No Photo Uploaded</span>
            </div>
          )}

          <div className="absolute left-3 top-3 flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide ${
                isLost
                  ? "bg-rose-500/90 text-white"
                  : "bg-emerald-500/90 text-navy-950"
              }`}
            >
              {item.report_type}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] capitalize ${
                STATUS_BADGE[item.status] || STATUS_BADGE.open
              }`}
            >
              {item.status.replace("_", " ")}
            </span>
          </div>

          {item.has_clip_embedding && (
            <span
              title="512-dim CLIP vector indexed"
              className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-navy-950/85 px-2 py-0.5 font-mono text-[10px] text-cyan-300 ring-1 ring-cyan-400/40"
            >
              <Cpu className="h-3 w-3" />
              CLIP Indexed
            </span>
          )}
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-cyan-300">
            <span className="font-medium">{formatCategoryLabel(item.category)}</span>
            <span className="font-mono text-[11px] text-slate-400">
              {formatRelativeTime(item.event_timestamp)}
            </span>
          </div>

          <h3 className="mt-1.5 line-clamp-1 text-base font-bold text-white">{item.title}</h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300">
            {item.description}
          </p>

          <div className="mt-3 space-y-1.5 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <span className="truncate">
                {item.campus_zone} &bull; {item.location_detail}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 shrink-0 text-electric-400" />
              <span>{new Date(item.event_timestamp).toLocaleString()}</span>
            </div>
          </div>

          {(item.brand || item.color) && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {item.brand && (
                <span className="rounded-md bg-navy-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  Brand: {item.brand}
                </span>
              )}
              {item.color && (
                <span className="rounded-md bg-navy-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  Color: {item.color}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {footer && <div className="border-t border-cyan-500/10 bg-navy-900/50 p-3">{footer}</div>}
    </article>
  );
}

