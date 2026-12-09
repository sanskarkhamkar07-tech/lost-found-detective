import { createContext, useContext, useEffect, useState } from "react";
import { isSupabaseFrontendConfigured, supabase } from "../services/supabaseClient";

const STORAGE_KEY = "lfd_local_session_v1";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (isSupabaseFrontendConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        if (active && data?.session?.user) {
          const u = data.session.user;
          setUser({
            id: u.id,
            email: u.email,
            fullName: u.user_metadata?.full_name || u.email?.split("@")[0] || "Student",
            studentId: u.user_metadata?.student_id || "",
            department: u.user_metadata?.department || "",
            role: u.user_metadata?.role || "student",
            authMode: "supabase",
          });
        }
        const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!active) return;
          if (session?.user) {
            const u = session.user;
            setUser({
              id: u.id,
              email: u.email,
              fullName: u.user_metadata?.full_name || u.email?.split("@")[0] || "Student",
              studentId: u.user_metadata?.student_id || "",
              department: u.user_metadata?.department || "",
              role: u.user_metadata?.role || "student",
              authMode: "supabase",
            });
          } else {
            setUser(null);
          }
        });
        setLoading(false);
        return () => listener?.subscription?.unsubscribe();
      }

      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved && active) {
          setUser(JSON.parse(saved));
        }
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
      if (active) setLoading(false);
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  async function login({ email, password, role = "student", fullName }) {
    if (isSupabaseFrontendConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data.user;
    }

    const sessionUser = {
      id: `local-${Date.now()}`,
      email: email.trim().toLowerCase(),
      fullName: fullName?.trim() || email.split("@")[0].replace(/\./g, " "),
      studentId: role === "admin" ? "ADMIN-01" : "STU-2026",
      department: role === "admin" ? "Campus Security" : "Computer Science",
      role,
      authMode: "local_dev",
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser));
    setUser(sessionUser);
    return sessionUser;
  }

  async function register({ email, password, fullName, studentId, department, role = "student" }) {
    if (isSupabaseFrontendConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            student_id: studentId,
            department,
            role,
          },
        },
      });
      if (error) throw error;
      return data.user;
    }

    const sessionUser = {
      id: `local-${Date.now()}`,
      email: email.trim().toLowerCase(),
      fullName: fullName.trim(),
      studentId: studentId.trim(),
      department: department.trim(),
      role,
      authMode: "local_dev",
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser));
    setUser(sessionUser);
    return sessionUser;
  }

  async function logout() {
    if (isSupabaseFrontendConfigured && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSupabaseAuth: isSupabaseFrontendConfigured,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

