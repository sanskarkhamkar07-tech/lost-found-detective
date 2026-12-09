import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, SearchCheck, Shield, Sparkles, User, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navLinks = [
    { to: "/", label: "Home" },
    { to: "/dashboard", label: "Student Dashboard" },
    { to: "/report-lost", label: "Report Lost" },
    { to: "/report-found", label: "Report Found" },
    { to: "/admin", label: "Admin Console" },
  ];

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-cyan-500/15 bg-navy-950/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-electric-500 text-navy-950 shadow-glow transition-transform group-hover:scale-105">
            <SearchCheck className="h-5 w-5 stroke-[2.4]" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight text-white">
              Lost &amp; Found <span className="text-cyan-400">Detective</span>
            </span>
            <span className="block text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Campus AI Recovery
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30"
                    : "text-slate-300 hover:bg-navy-800/70 hover:text-white"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-cyan-500/20 bg-navy-900/90 px-3 py-1.5 text-xs">
                {user.role === "admin" ? (
                  <Shield className="h-3.5 w-3.5 text-cyan-400" />
                ) : (
                  <User className="h-3.5 w-3.5 text-electric-300" />
                )}
                <span className="font-medium text-slate-200">{user.fullName}</span>
                <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] uppercase text-cyan-300">
                  {user.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/40 hover:text-white"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-electric-500 px-4 py-2 text-sm font-semibold text-navy-950 shadow-glow transition hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              Student Portal
            </Link>
          )}
        </div>

        <button
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg border border-cyan-500/20 bg-navy-900 p-2 text-slate-200 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-cyan-500/15 bg-navy-900/95 px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1.5">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                    isActive
                      ? "bg-cyan-500/15 text-cyan-300"
                      : "text-slate-300 hover:bg-navy-800 hover:text-white"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 border-t border-slate-800 pt-3">
              {user ? (
                <button
                  onClick={handleLogout}
                  className="w-full rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200"
                >
                  Sign out ({user.fullName})
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="block w-full rounded-xl bg-gradient-to-r from-cyan-500 to-electric-500 px-4 py-2.5 text-center text-sm font-semibold text-navy-950"
                >
                  Sign In / Register
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

