import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Mail, SearchCheck, Shield, User, UserPlus } from "lucide-react";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";

export default function AuthPage() {
  const [tab, setTab] = useState("login");
  const [role, setRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [department, setDepartment] = useState("Computer Science");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { login, register, isSupabaseAuth } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (tab === "login") {
        await login({ email, password, role, fullName });
      } else {
        await register({ email, password, fullName, studentId, department, role });
      }
      navigate(role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Navbar />

      <div className="mx-auto flex max-w-5xl flex-col items-center justify-center px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid w-full overflow-hidden rounded-3xl border border-cyan-500/20 bg-navy-900/75 shadow-glow-blue backdrop-blur-xl lg:grid-cols-12">
          {/* Left Panel */}
          <div className="cyber-grid flex flex-col justify-between border-b border-cyan-500/15 bg-navy-950/70 p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
                <SearchCheck className="h-3.5 w-3.5" />
                <span>Campus Identity Portal</span>
              </div>
              <h1 className="mt-5 text-2xl font-bold text-white">
                Access Lost &amp; Found Detective
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Sign in to track your lost reports, review CLIP + Gemini match candidates, and
                verify ownership claims with Campus Security.
              </p>
            </div>

            <div className="mt-8 rounded-2xl border border-cyan-500/20 bg-navy-900/80 p-4 text-xs">
              <p className="font-mono font-semibold text-cyan-300">
                Auth Provider: {isSupabaseAuth ? "Supabase Auth" : "Local Dev Session"}
              </p>
              <p className="mt-1.5 text-slate-400">
                {isSupabaseAuth
                  ? "Connected to your Supabase project authentication."
                  : "VITE_SUPABASE_URL is not set yet. Sign in creates a local dev session so you can test Student and Admin flows immediately."}
              </p>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="p-8 lg:col-span-7">
            {/* Tabs */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-navy-950 p-1">
              <button
                type="button"
                onClick={() => setTab("login")}
                className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
                  tab === "login"
                    ? "bg-gradient-to-r from-cyan-500 to-electric-500 text-navy-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Lock className="h-4 w-4" />
                Student Sign In
              </button>
              <button
                type="button"
                onClick={() => setTab("register")}
                className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
                  tab === "register"
                    ? "bg-gradient-to-r from-cyan-500 to-electric-500 text-navy-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <UserPlus className="h-4 w-4" />
                Register Account
              </button>
            </div>

            {/* Role Toggle */}
            <div className="mt-5">
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Portal Role</label>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: "student", label: "Student", icon: User },
                  { id: "admin", label: "Campus Admin", icon: Shield },
                ].map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRole(opt.id)}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                        role === opt.id
                          ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                          : "border-slate-800 bg-navy-950 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {tab === "register" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Student / Staff ID
                      </label>
                      <input
                        required
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                        placeholder="e.g. CS2026-104"
                        className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Department
                      </label>
                      <input
                        required
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Computer Science"
                        className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  University Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@campus.edu"
                    className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 py-2.5 pl-10 pr-3.5 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                  <input
                    required
                    minLength={6}
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 py-2.5 pl-10 pr-3.5 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-electric-500 py-3 text-sm font-bold text-navy-950 shadow-glow transition hover:brightness-110 disabled:opacity-50"
              >
                {submitting
                  ? "Authenticating..."
                  : tab === "login"
                  ? `Sign In as ${role === "admin" ? "Campus Admin" : "Student"}`
                  : "Create Campus Account"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

