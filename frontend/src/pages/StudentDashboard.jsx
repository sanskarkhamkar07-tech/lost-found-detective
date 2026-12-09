import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PlusCircle, RefreshCw, Search, Sparkles } from "lucide-react";
import AppShell from "../components/AppShell";
import ClaimModal from "../components/ClaimModal";
import EngineStatusBanner from "../components/EngineStatusBanner";
import ItemCard from "../components/ItemCard";
import MatchCard from "../components/MatchCard";
import { CAMPUS_ZONES, ITEM_CATEGORIES } from "../constants/campus";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";

export default function StudentDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("matches");
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState("");
  const [items, setItems] = useState([]);
  const [matches, setMatches] = useState([]);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");

  const [verifyingId, setVerifyingId] = useState(null);
  const [geminiNotices, setGeminiNotices] = useState({});

  const [claimTarget, setClaimTarget] = useState(null);
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [toast, setToast] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [h, itemList, matchList, claimList] = await Promise.all([
        api.getHealth().catch((err) => {
          setHealthError(err.message);
          return null;
        }),
        api.listItems({
          report_type: typeFilter || undefined,
          category: categoryFilter || undefined,
          campus_zone: zoneFilter || undefined,
          search: search || undefined,
        }),
        api.listMatches({ min_score: 0.3 }),
        api.listClaims(user?.email || undefined),
      ]);
      if (h) {
        setHealth(h);
        setHealthError("");
      }
      setItems(itemList);
      setMatches(matchList);
      setClaims(claimList);
    } catch (err) {
      setToast(err.message || "Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [typeFilter, categoryFilter, zoneFilter]);

  const handleVerifyGemini = async (matchId) => {
    setVerifyingId(matchId);
    try {
      const res = await api.verifyMatchWithGemini(matchId);
      if (!res.available) {
        setGeminiNotices((prev) => ({ ...prev, [matchId]: res.detail }));
      } else {
        setGeminiNotices((prev) => ({ ...prev, [matchId]: "" }));
        await loadData();
      }
    } catch (err) {
      setGeminiNotices((prev) => ({ ...prev, [matchId]: err.message }));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleSubmitClaim = async (payload) => {
    setSubmittingClaim(true);
    try {
      await api.createClaim(payload);
      setClaimTarget(null);
      setToast("Ownership claim submitted to Campus Admin for verification.");
      await loadData();
    } catch (err) {
      setToast(err.message || "Failed to submit claim");
    } finally {
      setSubmittingClaim(false);
    }
  };

  const myItems = user?.email
    ? items.filter((i) => i.reporter_email.toLowerCase() === user.email.toLowerCase())
    : items;

  return (
    <AppShell
      title="Student Detective Dashboard"
      subtitle={
        user
          ? `Signed in as ${user.fullName} (${user.email})`
          : "Browse active campus reports, inspect AI match signals, and submit ownership claims."
      }
      actions={
        <>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/25 bg-navy-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            to="/report-lost"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-electric-500 px-4 py-2 text-xs font-bold text-navy-950 shadow-glow"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Report Lost
          </Link>
        </>
      }
    >
      <div className="space-y-6">
        <EngineStatusBanner health={health} error={healthError} />

        {toast && (
          <div className="flex items-center justify-between rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-200">
            <span>{toast}</span>
            <button onClick={() => setToast("")} className="font-bold text-cyan-300">
              Dismiss
            </button>
          </div>
        )}

        {/* Overview KPI Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Active Lost Reports", value: items.filter((i) => i.report_type === "lost").length },
            { label: "Active Found Reports", value: items.filter((i) => i.report_type === "found").length },
            { label: "Match Candidates", value: matches.length },
            { label: "Tracked Claims", value: claims.length },
          ].map((stat) => (
            <div key={stat.label} className="glass-panel rounded-2xl p-4">
              <p className="text-xs text-slate-400">{stat.label}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-cyan-300">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-cyan-500/15 pb-3">
          {[
            { id: "matches", label: `Detective Matches (${matches.length})` },
            { id: "items", label: `Campus Feed (${items.length})` },
            { id: "my", label: `My Reports & Claims (${myItems.length} / ${claims.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-gradient-to-r from-cyan-500/25 to-electric-500/20 text-cyan-200 ring-1 ring-cyan-400/40"
                  : "text-slate-400 hover:bg-navy-900 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Matches */}
        {activeTab === "matches" && (
          <div className="space-y-4">
            {matches.length === 0 ? (
              <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-400">
                <Sparkles className="mx-auto h-8 w-8 text-cyan-400/60" />
                <p className="mt-2 font-semibold text-white">No Match Candidates Yet</p>
                <p className="mt-1 text-xs">
                  Submit a lost or found item report to run real multimodal matching.
                </p>
              </div>
            ) : (
              matches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  verifyingId={verifyingId}
                  onVerifyGemini={handleVerifyGemini}
                  geminiStatusMessage={geminiNotices[match.id]}
                  onClaim={(foundItem, m) => setClaimTarget({ item: foundItem, match: m })}
                />
              ))
            )}
          </div>
        )}

        {/* Tab 2: Browse Campus Feed */}
        {activeTab === "items" && (
          <div className="space-y-4">
            <div className="glass-panel grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loadData()}
                  placeholder="Search title, description, room..."
                  className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-xl border border-cyan-500/20 bg-navy-950 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="">All Types (Lost &amp; Found)</option>
                <option value="lost">Lost Only</option>
                <option value="found">Found Only</option>
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-xl border border-cyan-500/20 bg-navy-950 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="">All Categories</option>
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={zoneFilter}
                onChange={(e) => setZoneFilter(e.target.value)}
                className="rounded-xl border border-cyan-500/20 bg-navy-950 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="">All Campus Zones</option>
                {CAMPUS_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  footer={
                    item.report_type === "found" && item.status !== "resolved" ? (
                      <button
                        onClick={() => setClaimTarget({ item, match: null })}
                        className="w-full rounded-xl bg-cyan-500/15 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
                      >
                        This Might Be Mine &mdash; Claim
                      </button>
                    ) : (
                      <p className="text-center font-mono text-[11px] text-slate-400">
                        Reported by {item.reporter_name}
                      </p>
                    )
                  }
                />
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: My Reports & Claims */}
        {activeTab === "my" && (
          <div className="space-y-6">
            <div>
              <h3 className="mb-3 text-sm font-bold text-white">Submitted Claims ({claims.length})</h3>
              {claims.length === 0 ? (
                <div className="glass-panel rounded-2xl p-5 text-xs text-slate-400">
                  No ownership claims submitted yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {claims.map((c) => (
                    <div
                      key={c.id}
                      className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">
                          {c.item?.title || `Item ${c.item_id}`}
                        </p>
                        <p className="mt-1 text-xs text-slate-300">Proof: {c.ownership_proof}</p>
                        {c.admin_notes && (
                          <p className="mt-1 text-xs text-cyan-300">Admin note: {c.admin_notes}</p>
                        )}
                      </div>
                      <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 font-mono text-xs uppercase text-cyan-300">
                        {c.status.replace("_", " ")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-3 text-sm font-bold text-white">
                {user ? "My Item Reports" : "Recent Reports"} ({myItems.length})
              </h3>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {myItems.map((item) => (
                  <ItemCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <ClaimModal
        item={claimTarget?.item}
        match={claimTarget?.match}
        user={user}
        onClose={() => setClaimTarget(null)}
        onSubmit={handleSubmitClaim}
        submitting={submittingClaim}
      />
    </AppShell>
  );
}

