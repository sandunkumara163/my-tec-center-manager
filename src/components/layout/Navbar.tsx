"use client";

import { useState, useEffect } from "react";
import { Search, Calendar, LogOut, Minus, Square, X, Laptop, ShieldCheck, UserCheck } from "lucide-react";
import { useRole } from "./AppShell";
import { isElectron, getElectronAPI } from "@/lib/electron";
import NotificationBell from "./NotificationBell";

interface NavbarProps {
  currentRole: "admin" | "teacher";
}

export default function Navbar({ currentRole }: NavbarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [inDesktop, setInDesktop] = useState(false);
  const { user, logout } = useRole();

  useEffect(() => {
    setInDesktop(isElectron());
  }, []);

  const todayStr = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date());

  const displayName = user?.name || (currentRole === "admin" ? "Center Admin" : "Teacher");
  const displayRoleTitle = currentRole === "admin" ? "Director / Manager" : "IT Instructor";
  const initials = displayName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const electronAPI = getElectronAPI();

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shadow-xs sticky top-0 z-30 select-none">
      {/* Search Input */}
      <div className="flex items-center space-x-4 max-w-md w-full">
        <div className="relative w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search student, cohort, receipt #..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-4 py-1.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </div>
      </div>

      {/* Center / Right controls */}
      <div className="flex items-center space-x-3.5">
        {/* Desktop Shell Indicator Badge */}
        {inDesktop ? (
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-bold">
            <Laptop className="w-3.5 h-3.5 text-indigo-400" />
            <span>Windows Desktop Shell</span>
          </div>
        ) : (
          <div className="hidden md:flex items-center space-x-2 text-xs font-medium text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            <span>{todayStr}</span>
          </div>
        )}

        {/* Admin Notification Bell */}
        {currentRole === "admin" && <NotificationBell />}

        {/* Role Display Badge (Strictly Based on Authenticated User Role - No Manual Switching) */}
        <div className="flex items-center">
          {currentRole === "admin" ? (
            <span className="inline-flex items-center gap-1.5 text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>Admin</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-xs font-bold">
              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Teacher</span>
            </span>
          )}
        </div>

        {/* User Card */}
        <div className="flex items-center space-x-3 pl-3 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700 font-bold text-xs">
            {initials}
          </div>
          <div className="hidden lg:block text-left">
            <p className="text-xs font-semibold text-slate-800 leading-none">{displayName}</p>
            <p className="text-[11px] text-slate-400 mt-1 capitalize leading-none">
              {displayRoleTitle}
            </p>
          </div>

          {/* Logout button */}
          <button
            onClick={logout}
            title="Sign out"
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors ml-1"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Window Frame Controls (if running inside Electron) */}
        {inDesktop && electronAPI && (
          <div className="flex items-center space-x-1 pl-3 border-l border-slate-200">
            <button
              onClick={() => electronAPI.minimize()}
              title="Minimize"
              className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => electronAPI.maximize()}
              title="Maximize"
              className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded"
            >
              <Square className="w-3 h-3" />
            </button>
            <button
              onClick={() => electronAPI.close()}
              title="Close"
              className="p-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
