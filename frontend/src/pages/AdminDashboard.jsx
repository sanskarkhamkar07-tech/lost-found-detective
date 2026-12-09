import { useEffect, useState } from "react";
import { Check, RefreshCw, RotateCcw, ShieldCheck, X } from "lucide-react";
import AppShell from "../components/AppShell";
import EngineStatusBanner from "../components/EngineStatusBanner";
import { formatCategoryLabel } from "../constants/campus";
import { api } from "../services/api";

export default function AdminDashboard() {
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState("");
  const [stats, setStats] = useState(null);
  const [claims, setClaims] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState("");

  const loadAll = async () => {
    setLoading(true);
    try {
      const [h, s, c, it] = await Promise.all([
        api.getHealth().catch((err) => {
          setHealthError(err.message);
          return null;
        }),
        api.getStats(),
        api.listClaims(),
        api.listItems(),
      ]);
      if (h) {
        setHealth(h);
        setHealthError("");
      }
      setStats(s);
      setClaims(c);
      setItems(it);
    } catch (err) {
      setActionMsg(err.message || "Error loading admin console");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleClaimAction = async (claimId, status) => {
    try {
      await api.updateClaim(claimId, {
        status,
        admin_notes:
          status === "approved"
            ? "Verified by Campus Security Admin; ready for desk pickup."
            : status === "handed_over"
            ? "Item handed over to verified student."
            : "Insufficient ownership proof.",
      });
      setActionMsg(`Claim ${claimId.slice(0, 8)} updated to "${status}".`);
      await loadAll();
    } catch (err) {
      setActionMsg(err.message);
    }
  };

  const handleStatusChange = async (itemId, status) => {
    try {
      await api.updateItemStatus(itemId, status);
      setActionMsg(`Item status updated to "${status}".`);
      await loadAll();
    } catch (err) {
      setActionMsg(err.message);
    }
  };

  const handleRecompute = async (itemId) => {
    try {
      const matches = await api.recomputeMatches(itemId);
      setActionMsg(`Recomputed matches for item ${itemId.slice(0, 8)}: ${matches.length} candidates.`);
      await loadAll();
    } catch (err) {
      setActionMsg(err.message);
    }
  };

  return (
    <AppShell
      title="Campus Admin Console"
      subtitle="Verify ownership claims, manage custody handovers, and monitor AI matching pipelines."
      actions={
        <button
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/25 bg-navy-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Console
        </button>
      }
    >
      <div className="space-y-6">
        <EngineStatusBanner health={health} error={healthError} />

        {actionMsg && (
          <div className="flex items-center justify-between rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-200">
            <span>{actionMsg}</span>
            <button onClick={() => setActionMsg("")} className="font-bold">
              Dismiss
            </button>
          </div>
        )}

        {/* Admin Metrics */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Open Campus Cases", value: stats?.open_reports ?? "—" },
            { label: "Pending Claims Queue", value: stats?.pending_claims ?? "—" },
            { label: "Resolved / Returned", value: stats?.resolved_cases ?? "—" },
            { label: "CLIP-Indexed Photos", value: stats?.clip_embedded_items ?? "—" },
          ].map((kpi) => (
            <div key={kpi.label} className="glass-panel rounded-2xl p-4">
              <p className="text-xs text-slate-400">{kpi.label}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-cyan-300">{kpi.value}</p>
            </div>
          ))}
        </div>

        {/* Category & Zone Breakdown */}
        {stats && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="glass-panel rounded-2xl p-5">
              <h2 className="text-sm font-bold text-white">Reports by Category</h2>
              <div className="mt-3 space-y-2.5">
                {Object.entries(stats.category_counts).map(([cat, count]) => (
                  <div key={cat} className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{formatCategoryLabel(cat)}</span>
                    <span className="rounded bg-navy-950 px-2 py-0.5 font-mono text-cyan-300">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <h2 className="text-sm font-bold text-white">Campus Hotspots</h2>
              <div className="mt-3 space-y-2.5">
                {Object.entries(stats.zone_counts).map(([zone, count]) => (
                  <div key={zone} className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{zone}</span>
                    <span className="rounded bg-navy-950 px-2 py-0.5 font-mono text-electric-300">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Claims Verification Queue */}
        <section className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 border-b border-cyan-500/15 pb-3">
            <ShieldCheck className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">
              Ownership Claims Verification Queue ({claims.length})
            </h2>
          </div>

          {claims.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">No student claims pending or logged.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {claims.map((claim) => (
                <div
                  key={claim.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-navy-950/70 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        {claim.item?.title || claim.item_id}
                      </span>
                      <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] uppercase text-cyan-300">
                        {claim.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Claimant: <span className="text-slate-200">{claim.claimant_name}</span> (
                      {claim.claimant_email})
                    </p>
                    <p className="text-xs text-slate-300">Proof: {claim.ownership_proof}</p>
                    {claim.verification_answers?.length > 0 && (
                      <p className="text-xs text-electric-300">
                        Verification Answers: {claim.verification_answers.join(" | ")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleClaimAction(claim.id, "approved")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      onClick={() => handleClaimAction(claim.id, "handed_over")}
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
                    >
                      Mark Returned
                    </button>
                    <button
                      onClick={() => handleClaimAction(claim.id, "rejected")}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/30"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* All Items Moderation Table */}
        <section className="glass-panel overflow-hidden rounded-2xl">
          <div className="border-b border-cyan-500/15 px-5 py-4">
            <h2 className="text-base font-bold text-white">All Campus Reports ({items.length})</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-950/75 font-mono uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Zone</th>
                  <th className="px-4 py-3">Reporter</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-navy-900/50">
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase ${
                          item.report_type === "lost"
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {item.report_type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">{item.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatCategoryLabel(item.category)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{item.campus_zone}</td>
                    <td className="px-4 py-3 text-slate-400">{item.reporter_email}</td>
                    <td className="px-4 py-3">
                      <select
                        value={item.status}
                        onChange={(e) => handleStatusChange(item.id, e.target.value)}
                        className="rounded-lg border border-cyan-500/20 bg-navy-950 px-2.5 py-1 text-xs text-cyan-200 outline-none"
                      >
                        {["open", "under_review", "matched", "claimed", "resolved", "archived"].map(
                          (st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          )
                        )}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleRecompute(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/25 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/10"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Rescan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

