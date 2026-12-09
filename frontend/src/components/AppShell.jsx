import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  SearchCheck,
  ShieldCheck,
  UserCircle2,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const WORKSPACE_LINKS = [
  { to: "/dashboard", label: "Student Dashboard", icon: LayoutDashboard },
  { to: "/report-lost", label: "Report Lost Item", icon: AlertCircle },
  { to: "/report-found", label: "Report Found Item", icon: PackageCheck },
  { to: "/admin", label: "Admin Console", icon: ShieldCheck },
];

export default function AppShell({ title, subtitle, actions, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link to="/" className="mb-6 flex items-center gap-3 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-electric-500 text-navy-950 shadow-glow">
            <SearchCheck className="h-5 w-5 stroke-[2.4]" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">
              Lost &amp; Found <span className="text-cyan-400">Detective</span>
            </p>
            <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Campus Intelligence
            </p>
          </div>
        </Link>

        <p className="mb-2 px-3 font-mono text-[11px] uppercase tracking-widest text-slate-500">
          Workspace
        </p>
        <nav className="space-y-1">
          {WORKSPACE_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-gradient-to-r from-cyan-500/20 to-electric-500/15 text-cyan-300 ring-1 ring-cyan-400/35"
                      : "text-slate-300 hover:bg-navy-800/70 hover:text-white"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-6 rounded-xl border border-cyan-500/15 bg-navy-950/60 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <Compass className="h-4 w-4" />
            <span>Public Portal</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            View campus zones, architecture, and live engine readiness.
          </p>
          <Link
            to="/"
            className="mt-2.5 inline-block text-xs font-semibold text-electric-300 hover:text-cyan-300"
          >
            Back to Landing Page &rarr;
          </Link>
        </div>
      </div>

      <div className="border-t border-cyan-500/15 pt-4">
        {user ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-xl bg-navy-950/70 p-2.5">
              <UserCircle2 className="h-8 w-8 shrink-0 text-cyan-400" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
                <p className="truncate font-mono text-[11px] text-slate-400">{user.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/40 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <Link
            to="/auth"
            className="block w-full rounded-xl bg-gradient-to-r from-cyan-500 to-electric-500 px-4 py-2.5 text-center text-sm font-semibold text-navy-950 shadow-glow"
          >
            Sign In / Register
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-cyan-500/15 bg-navy-900/75 backdrop-blur-xl lg:block lg:w-64">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/80 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 border-r border-cyan-500/20 bg-navy-900">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:text-white"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-cyan-500/15 bg-navy-950/85 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg border border-cyan-500/20 bg-navy-900 p-2 text-slate-200 lg:hidden"
                aria-label="Open workspace menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">{title}</h1>
                {subtitle && <p className="text-xs text-slate-400 sm:text-sm">{subtitle}</p>}
              </div>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

