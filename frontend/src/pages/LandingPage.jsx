import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Clock,
  Cpu,
  CreditCard,
  Database,
  MapPin,
  SearchCheck,
  ShieldCheck,
  Smartphone,
  Wallet,
  Watch,
} from "lucide-react";
import Navbar from "../components/Navbar";
import EngineStatusBanner from "../components/EngineStatusBanner";
import { api } from "../services/api";

const DETECTIVE_PILLARS = [
  {
    icon: Cpu,
    title: "CLIP Visual Embeddings",
    description:
      "Encodes uploaded item photos into 512-dimensional normalized vectors to match visually similar belongings across angles and lighting.",
  },
  {
    icon: MapPin,
    title: "Campus Zone Graph",
    description:
      "Evaluates spatial plausibility across connected campus buildings like Main Library, Engineering Block, Student Union, and Hostels.",
  },
  {
    icon: Clock,
    title: "Temporal Decay Scoring",
    description:
      "Models realistic lost-to-found timelines so items discovered shortly after loss rank higher than stale or chronologically improbable reports.",
  },
  {
    icon: BrainCircuit,
    title: "Gemini Verification Agent",
    description:
      "Inspects candidate pairs to surface matching clues, discrepancies, and tailored ownership verification questions before handover.",
  },
];

const CAMPUS_CATEGORIES = [
  { icon: Wallet, name: "Wallets & Purses", hint: "Leather bifolds, cardholders, coin pouches" },
  { icon: CreditCard, name: "Student ID Cards", hint: "Smart IDs, lab access badges, transit passes" },
  { icon: Smartphone, name: "Phones & Tech", hint: "Smartphones, AirPods, laptops, chargers" },
  { icon: BookOpen, name: "Books & Notes", hint: "Textbooks, lab manuals, bound notebooks" },
  { icon: Watch, name: "Accessories & Keys", hint: "Glasses, watches, lanyards, dorm keys" },
];

export default function LandingPage() {
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState("");
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api
      .getHealth()
      .then(setHealth)
      .catch((err) => setHealthError(err.message));

    api
      .getStats()
      .then(setStats)
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-cyan-500/15">
        <div className="cyber-grid absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-300">
                <SearchCheck className="h-3.5 w-3.5" />
                <span>AI-Powered Campus Recovery Network</span>
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Reunite Campus Belongings with{" "}
                <span className="bg-gradient-to-r from-cyan-300 via-cyan-400 to-electric-400 bg-clip-text text-transparent">
                  Multimodal Detective AI
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Students lose wallets, ID cards, phones, books, and accessories every day. Lost &amp;
                Found Detective combines CLIP image similarity, description matching, campus zone
                proximity, timestamps, and Gemini verification agents to surface genuine matches fast.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/report-lost"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-electric-500 px-6 py-3.5 text-sm font-bold text-navy-950 shadow-glow transition hover:brightness-110"
                >
                  Report Lost Item
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/report-found"
                  className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-navy-900/80 px-6 py-3.5 text-sm font-semibold text-cyan-200 transition hover:bg-navy-800"
                >
                  Report Found Item
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-electric-400/50 hover:text-white"
                >
                  Open Student Dashboard
                </Link>
              </div>
            </div>

            {/* Live Telemetry Card */}
            <div className="lg:col-span-5">
              <div className="glass-panel rounded-3xl p-6 shadow-glow-blue">
                <div className="flex items-center justify-between border-b border-cyan-500/15 pb-4">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                      Campus Dispatch Live Feed
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-white">Recovery Metrics</h2>
                  </div>
                  <ShieldCheck className="h-6 w-6 text-cyan-400" />
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3.5">
                  {[
                    { label: "Active Lost Reports", value: stats?.total_lost ?? "—" },
                    { label: "Active Found Reports", value: stats?.total_found ?? "—" },
                    { label: "Candidate Matches", value: stats?.matched_pairs ?? "—" },
                    { label: "Pending Claims", value: stats?.pending_claims ?? "—" },
                  ].map((metric) => (
                    <div
                      key={metric.label}
                      className="rounded-2xl border border-cyan-500/15 bg-navy-950/75 p-4"
                    >
                      <p className="font-mono text-2xl font-bold text-cyan-300">{metric.value}</p>
                      <p className="mt-1 text-xs text-slate-400">{metric.label}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-electric-400/20 bg-navy-950/60 p-3.5 text-xs text-slate-300">
                  <div className="flex items-center gap-2 font-semibold text-electric-300">
                    <Database className="h-4 w-4" />
                    <span>Stack: React &bull; FastAPI &bull; Supabase &bull; CLIP &bull; Gemini</span>
                  </div>
                  <p className="mt-1 text-slate-400">
                    Every score breakdown clearly shows which signals ran—no fabricated AI metrics.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10">
            <EngineStatusBanner health={health} error={healthError} />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-cyan-400">
            Intelligent Multi-Signal Pipeline
          </p>
          <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            How the Detective Engine Matches Lost &amp; Found Reports
          </h2>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {DETECTIVE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="glass-panel rounded-2xl p-5 transition hover:border-cyan-400/35"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 to-electric-500/25 text-cyan-300 ring-1 ring-cyan-400/30">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-white">{pillar.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{pillar.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Categories Section */}
      <section className="border-t border-cyan-500/15 bg-navy-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-cyan-400">
                Built for Campus Life
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                Common Belongings Tracked Across Campus
              </h2>
            </div>
            <Link
              to="/auth"
              className="text-sm font-semibold text-cyan-300 hover:text-cyan-200"
            >
              Sign in with Campus Account &rarr;
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {CAMPUS_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <div
                  key={cat.name}
                  className="rounded-2xl border border-cyan-500/15 bg-navy-950/75 p-4 transition hover:border-electric-400/40"
                >
                  <Icon className="h-6 w-6 text-cyan-400" />
                  <h3 className="mt-3 text-sm font-bold text-white">{cat.name}</h3>
                  <p className="mt-1 text-xs text-slate-400">{cat.hint}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

