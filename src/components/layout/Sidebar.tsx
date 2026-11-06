"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  CalendarDays,
  UserCheck,
  CreditCard,
  Receipt,
  GraduationCap,
  Award,
  Wallet,
  FileSpreadsheet,
  Settings,
  ShieldCheck,
  Laptop,
  Database,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  name: string;
  teacherName?: string;
  href: string;
  icon: any;
  badge?: string;
  adminOnly?: boolean;
}

export default function Sidebar({ userRole = "admin" }: { userRole?: "admin" | "teacher" }) {
  const pathname = usePathname();
  const [counts, setCounts] = useState<{
    students: number;
    certificates: number;
    todaySessions: number;
    exams: number;
  }>({
    students: 0,
    certificates: 0,
    todaySessions: 0,
    exams: 0,
  });
  const [loaded, setLoaded] = useState(false);

  // Fetch real database counts for sidebar badges
  const fetchCounts = useCallback(async () => {
    try {
      const res = await fetch("/api/sidebar/counts", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.counts) {
          setCounts(data.counts);
          setLoaded(true);
        }
      }
    } catch (err) {
      // offline/silent fallback
    }
  }, []);

  useEffect(() => {
    fetchCounts();

    // Auto refresh counts periodically and when global data updates
    const interval = setInterval(fetchCounts, 15000);
    const handleUpdate = () => fetchCounts();
    window.addEventListener("counts-updated", handleUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener("counts-updated", handleUpdate);
    };
  }, [fetchCounts, pathname]);

  const navItems: NavItem[] = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    {
      name: "Students",
      href: "/students",
      icon: Users,
      badge: loaded ? counts.students.toString() : "0",
    },
    { name: "Courses", href: "/courses", icon: BookOpen, adminOnly: true },
    {
      name: "Cohorts & Sessions",
      teacherName: "My Classes & Sessions",
      href: "/cohorts",
      icon: CalendarDays,
    },
    {
      name: "Attendance",
      href: "/attendance",
      icon: UserCheck,
      badge: counts.todaySessions > 0 ? "Today" : undefined,
    },
    { name: "Student Payments", href: "/payments", icon: CreditCard },
    { name: "Expenses", href: "/expenses", icon: Receipt, adminOnly: true },
    { name: "Teacher Payroll", teacherName: "My Payroll & Hours", href: "/teachers", icon: Wallet },
    {
      name: "Exams & Results",
      href: "/exams",
      icon: GraduationCap,
      badge: counts.exams > 0 ? counts.exams.toString() : undefined,
    },
    {
      name: "Certificates",
      href: "/certificates",
      icon: Award,
      badge: loaded ? counts.certificates.toString() : "0",
    },
    { name: "Reports & CSV", href: "/reports", icon: FileSpreadsheet, adminOnly: true },
    { name: "Database Backup", href: "/backup", icon: Database, adminOnly: true },
    { name: "Settings", href: "/settings", icon: Settings, adminOnly: true },
  ];

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col h-screen select-none border-r border-slate-800 flex-shrink-0">
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800 flex items-center space-x-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-400 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
          <Laptop className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white tracking-tight leading-tight">My TEC Center</h1>
          <div className="flex items-center space-x-1.5 mt-0.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-xs text-slate-400 font-medium">Desktop Manager</span>
          </div>
        </div>
      </div>

      {/* Role Pill */}
      <div className="px-4 py-3 bg-slate-950/50 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center space-x-2 text-xs">
          <ShieldCheck className="w-4 h-4 text-indigo-400" />
          <span className="text-slate-400">Current Role:</span>
          {userRole === "admin" ? (
            <span className="font-semibold uppercase tracking-wider text-[11px] px-2 py-0.5 rounded bg-indigo-900/60 text-indigo-300 border border-indigo-700/50">
              Admin
            </span>
          ) : (
            <span className="font-semibold uppercase tracking-wider text-[11px] px-2 py-0.5 rounded bg-emerald-900/60 text-emerald-300 border border-emerald-700/50">
              Teacher
            </span>
          )}
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const isRestricted = item.adminOnly && userRole === "teacher";

          if (isRestricted) return null;

          const Icon = item.icon;
          const label = (userRole === "teacher" && item.teacherName) ? item.teacherName : item.name;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all group",
                isActive
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/70"
              )}
            >
              <div className="flex items-center space-x-3">
                <Icon
                  className={cn(
                    "w-4 h-4 transition-colors",
                    isActive ? "text-white" : "text-slate-400 group-hover:text-indigo-400"
                  )}
                />
                <span>{label}</span>
              </div>
              {item.badge && (
                <span
                  className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors",
                    isActive
                      ? "bg-white text-indigo-700"
                      : "bg-slate-800 text-slate-300 group-hover:bg-slate-700"
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-3 border-t border-slate-800/80 text-center">
        <p className="text-[10px] text-slate-400 font-mono">
          My TEC Learning Center v1.0
        </p>
        <p className="text-[9px] text-slate-400">Desktop Next.js Client</p>
      </div>
    </aside>
  );
}
