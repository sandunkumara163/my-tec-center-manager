"use client";

import { useRole } from "@/components/layout/AppShell";
import Link from "next/link";
import { ShieldAlert, ArrowLeft, Lock } from "lucide-react";

export default function AdminGuard({
  children,
  pageTitle = "This Section",
}: {
  children: React.ReactNode;
  pageTitle?: string;
}) {
  const { role, user } = useRole();

  if (role !== "admin") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center border border-slate-200/90 shadow-xl">
          <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl mx-auto flex items-center justify-center border border-rose-100 mb-4 shadow-xs">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
            Administrator Access Required
          </span>

          <h2 className="text-xl font-bold text-slate-900 mt-3">
            Access Restricted
          </h2>

          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            {pageTitle} is reserved strictly for Center Administrators. You are currently logged in with the <strong>Instructor / Teacher</strong> role ({user?.name || "Teacher"}).
          </p>

          <div className="mt-6 pt-6 border-t border-slate-100 flex flex-col gap-2">
            <Link
              href="/"
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition-all shadow-xs flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Teacher Dashboard</span>
            </Link>

            <Link
              href="/attendance"
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-all"
            >
              Go to Class Attendance
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
