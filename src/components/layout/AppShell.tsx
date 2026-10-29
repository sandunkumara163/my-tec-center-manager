"use client";

import { useState, useEffect, createContext, useContext, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import { Laptop, Loader2, WifiOff } from "lucide-react";

type Role = "admin" | "teacher";

interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: Role;
  assignedSessions?: string[];
}

interface RoleContextType {
  role: Role;
  setRole: (role: Role) => void;
  user: UserInfo | null;
  setAuthUser: (user: UserInfo | null) => void;
  logout: () => void;
  refreshAuth: () => Promise<UserInfo | null>;
  loading: boolean;
}

const RoleContext = createContext<RoleContextType>({
  role: "admin",
  setRole: () => {},
  user: null,
  setAuthUser: () => {},
  logout: () => {},
  refreshAuth: async () => null,
  loading: true,
});

export const useRole = () => useContext(RoleContext);

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<Role>("admin");
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);

  // Live network connection monitoring
  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsOnline(navigator.onLine);
      const handleOnline = () => setIsOnline(true);
      const handleOffline = () => setIsOnline(false);

      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);

      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      };
    }
  }, []);

  // Authenticate session from server
  const checkAuth = useCallback(async (): Promise<UserInfo | null> => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user) {
          const authUser: UserInfo = {
            id: data.user.id || data.user.userId,
            name: data.user.name,
            email: data.user.email,
            role: data.user.role,
            assignedSessions: data.user.assignedSessions || [],
          };
          setUser(authUser);
          setRole(authUser.role);
          return authUser;
        }
      }
      setUser(null);
      return null;
    } catch (err) {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth().then((authUser) => {
      // If user is unauthenticated and attempting to view internal system pages, redirect to /login
      if (!authUser && pathname !== "/login") {
        router.push("/login");
      }
    });
  }, [checkAuth, pathname, router]);

  const setAuthUser = (newUserData: UserInfo | null) => {
    if (newUserData) {
      setUser(newUserData);
      setRole(newUserData.role);
    } else {
      setUser(null);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      setUser(null);
      setRole("admin");
      window.location.href = "/login";
    }
  };

  // Auto-logout after 30 minutes of inactivity if computer is left unattended
  useEffect(() => {
    if (!user || pathname === "/login") return;

    const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes
    let timer: NodeJS.Timeout;

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        handleLogout();
      }, INACTIVITY_LIMIT_MS);
    };

    const userEvents = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "click"];
    userEvents.forEach((evt) => {
      window.addEventListener(evt, resetTimer, { passive: true });
    });

    resetTimer();

    return () => {
      clearTimeout(timer);
      userEvents.forEach((evt) => {
        window.removeEventListener(evt, resetTimer);
      });
    };
  }, [user, pathname]);

  // If on login page, render clean full-screen view without Sidebar/Navbar
  if (pathname === "/login") {
    return (
      <RoleContext.Provider
        value={{
          role,
          setRole,
          user,
          setAuthUser,
          logout: handleLogout,
          refreshAuth: checkAuth,
          loading,
        }}
      >
        <main className="min-h-screen bg-slate-950 flex flex-col">
          {!isOnline && (
            <div className="bg-rose-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm">
              <WifiOff className="w-4 h-4 animate-pulse" />
              <span>No Internet Connection: Please check your network to log in and sync data with MongoDB Atlas.</span>
            </div>
          )}
          <div className="flex-1">{children}</div>
        </main>
      </RoleContext.Provider>
    );
  }

  // Initial loading splash screen or unauthenticated redirect guard
  // Completely prevents flashing the admin dashboard when opening the application
  if ((loading && !user) || (!user && pathname !== "/login")) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white select-none">
        <div className="w-14 h-14 bg-gradient-to-tr from-indigo-600 to-indigo-400 rounded-2xl flex items-center justify-center mb-4 shadow-xl shadow-indigo-500/20">
          <Laptop className="w-7 h-7 text-white" />
        </div>
        <div className="flex items-center gap-2.5 text-slate-400 text-sm font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
          <span>Starting My TEC Center Manager...</span>
        </div>
      </div>
    );
  }

  return (
    <RoleContext.Provider
      value={{
        role,
        setRole,
        user,
        setAuthUser,
        logout: handleLogout,
        refreshAuth: checkAuth,
        loading,
      }}
    >
      <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
        <Sidebar userRole={role} />
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {!isOnline && (
            <div className="bg-rose-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm">
              <WifiOff className="w-4 h-4 animate-pulse" />
              <span>No Internet Connection: Please reconnect your network to sync live data with MongoDB Atlas.</span>
            </div>
          )}
          <Navbar currentRole={role} />
          <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-slate-50/70">
            {children}
          </main>
        </div>
      </div>
    </RoleContext.Provider>
  );
}
