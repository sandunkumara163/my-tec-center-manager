"use client";

import { useState, useEffect } from "react";
import { useRole } from "@/components/layout/AppShell";
import {
  Users,
  Calendar,
  CreditCard,
  AlertCircle,
  GraduationCap,
  Award,
  ArrowUpRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  Receipt,
  UserCheck,
  BookOpen,
  CalendarDays,
  ShieldCheck,
  Layers,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { formatLKR } from "@/lib/utils";
import Link from "next/link";

interface DashboardSession {
  id: string;
  cohortId: string;
  cohortCode: string;
  courseTitle: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  teacherId: string;
  teacherName: string;
  capacity: number;
  enrolledCount: number;
  room: string;
  isActive: boolean;
}

interface DashboardPayment {
  id: string;
  studentName: string;
  studentNumber: string;
  receiptNumber: string;
  paymentType: string;
  amount: number;
  paymentDate: string;
  recordedByName: string;
}

interface DashboardData {
  timestamp: string;
  adminMetrics: {
    totalStudents: number;
    allRegisteredStudents: number;
    activeCohorts: number;
    totalCollectedFees: number;
    totalOutstandingBalance: number;
    totalExpenses: number;
  };
  teacherMetrics: {
    enrolledStudents: number;
    activeCohorts: number;
    weeklySessionsCount: number;
    activeExamsCount: number;
  };
  sessions: DashboardSession[];
  recentPayments: DashboardPayment[];
}

export default function DashboardPage() {
  const { role, user } = useRole();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Real-time data fetcher
  const fetchDashboardStats = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/dashboard/stats", { cache: "no-store" });
      if (res.ok) {
        const json: DashboardData = await res.json();
        setData(json);
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error("Failed to load dashboard live stats:", err);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardStats();

    // Auto-poll every 8 seconds for real-time live synchronization (only when app/tab is active)
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchDashboardStats();
      }
    }, 8000);

    const handleFocus = () => {
      fetchDashboardStats();
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, []);

  const adminMetrics = data?.adminMetrics || {
    totalStudents: 0,
    allRegisteredStudents: 0,
    activeCohorts: 0,
    totalCollectedFees: 0,
    totalOutstandingBalance: 0,
    totalExpenses: 0,
  };

  const teacherMetrics = data?.teacherMetrics || {
    enrolledStudents: 0,
    activeCohorts: 0,
    weeklySessionsCount: 0,
    activeExamsCount: 0,
  };

  const sessions = data?.sessions || [];
  const recentPayments = data?.recentPayments || [];

  // Filter sessions by weekend day
  const saturdaySessions = sessions.filter((s) => s.dayOfWeek === "Saturday");
  const sundaySessions = sessions.filter((s) => s.dayOfWeek === "Sunday");

  // -------------------------------------------------------------
  // TEACHER PORTAL DASHBOARD (Strictly Non-Financial & Class Oriented)
  // -------------------------------------------------------------
  if (role === "teacher") {
    return (
      <div className="space-y-8 max-w-7xl mx-auto">
        {/* Top Banner / Welcome for Teacher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 p-6 rounded-2xl text-white shadow-md border border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase font-semibold tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-md border border-emerald-800/60 inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                Teacher Portal
              </span>
              <span className="text-xs font-medium text-emerald-300 bg-emerald-900/40 border border-emerald-700/40 px-2 py-0.5 rounded-full inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                Live Real-Time
              </span>
              {lastUpdated && (
                <span className="text-[11px] text-slate-400">
                  Updated: {lastUpdated.toLocaleTimeString()}
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold mt-2">
              Welcome, {user?.name || "Instructor"}
            </h1>
            <p className="text-slate-300 text-sm mt-1 max-w-2xl">
              View your assigned weekend teaching schedule, mark class attendance, and enter student exam results with live MongoDB synchronization.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => fetchDashboardStats(true)}
              disabled={refreshing}
              className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-all border border-white/20 flex items-center gap-1.5"
              title="Refresh live data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-emerald-400" : ""}`} />
              <span>{refreshing ? "Syncing..." : "Sync Live"}</span>
            </button>

            <Link
              href="/attendance"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-semibold transition-all shadow-sm flex items-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              Mark Class Attendance
            </Link>
            <Link
              href="/exams"
              className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white rounded-lg text-sm font-semibold transition-all border border-white/20 flex items-center gap-2"
            >
              <GraduationCap className="w-4 h-4" />
              Enter Exam Marks
            </Link>
          </div>
        </div>

        {/* Teacher Specific KPI Metrics (Zero Financial Exposure) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1: Active Enrolled Students */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Enrolled Students
              </span>
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600 mt-4" />
            ) : (
              <p className="text-3xl font-extrabold text-slate-900 mt-3">
                {teacherMetrics.enrolledStudents}
              </p>
            )}
            <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500">
              <span className="font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                Active Candidates
              </span>
              <span>in your batches</span>
            </div>
          </div>

          {/* Card 2: Active Cohorts */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs hover:border-indigo-300 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Active Cohorts
              </span>
              <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <CalendarDays className="w-5 h-5" />
              </div>
            </div>
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600 mt-4" />
            ) : (
              <p className="text-3xl font-extrabold text-slate-900 mt-3">
                {teacherMetrics.activeCohorts}
              </p>
            )}
            <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">Course Batches</span>
            </div>
          </div>

          {/* Card 3: Teaching Sessions */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs hover:border-blue-300 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Weekly Lab Sessions
              </span>
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-blue-600 mt-4" />
            ) : (
              <p className="text-3xl font-extrabold text-indigo-600 mt-3">
                {teacherMetrics.weeklySessionsCount} Sessions
              </p>
            )}
            <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500">
              <span>Saturday & Sunday Time Slots</span>
            </div>
          </div>

          {/* Card 4: Evaluation Assessments */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs hover:border-purple-300 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Assessment Grading
              </span>
              <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                <GraduationCap className="w-5 h-5" />
              </div>
            </div>
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-purple-600 mt-4" />
            ) : (
              <p className="text-3xl font-extrabold text-purple-600 mt-3">
                {teacherMetrics.activeExamsCount} Active
              </p>
            )}
            <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500">
              <span>Practical tests & marking open</span>
            </div>
          </div>
        </div>

        {/* Main Content: Weekend Teaching Schedule & Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column (2 Cols): Weekend Session Schedule */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Your Weekend Teaching Schedule</h2>
                <p className="text-xs text-slate-500">
                  Live cohort batches with real-time student seat occupancy from MongoDB Atlas.
                </p>
              </div>
              <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Live Schedule
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Saturday Column */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-indigo-500"></div>
                    <h3 className="font-bold text-sm text-slate-800">Saturday Sessions</h3>
                  </div>
                  <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                    {saturdaySessions.length} Time Slots
                  </span>
                </div>
                <div className="divide-y divide-slate-100 mt-2">
                  {saturdaySessions.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center italic">
                      No Saturday sessions scheduled.
                    </p>
                  ) : (
                    saturdaySessions.map((session) => (
                      <div key={session.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{session.startTime} - {session.endTime}</span>
                          </div>
                          <p className="text-slate-500 text-[11px] mt-0.5">
                            {session.cohortCode} • {session.courseTitle}
                          </p>
                          <p className="text-slate-400 text-[10px]">Instructor: {session.teacherName}</p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                              session.enrolledCount >= session.capacity
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {session.enrolledCount} / {session.capacity} Enrolled
                          </span>
                          <p className="text-[10px] text-slate-400 mt-0.5">{session.room}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Sunday Column */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-indigo-500"></div>
                    <h3 className="font-bold text-sm text-slate-800">Sunday Sessions</h3>
                  </div>
                  <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                    {sundaySessions.length} Time Slots
                  </span>
                </div>
                <div className="divide-y divide-slate-100 mt-2">
                  {sundaySessions.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center italic">
                      No Sunday sessions scheduled.
                    </p>
                  ) : (
                    sundaySessions.map((session) => (
                      <div key={session.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{session.startTime} - {session.endTime}</span>
                          </div>
                          <p className="text-slate-500 text-[11px] mt-0.5">
                            {session.cohortCode} • {session.courseTitle}
                          </p>
                          <p className="text-slate-400 text-[10px]">Instructor: {session.teacherName}</p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                              session.enrolledCount >= session.capacity
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {session.enrolledCount} / {session.capacity} Enrolled
                          </span>
                          <p className="text-[10px] text-slate-400 mt-0.5">{session.room}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (1 Col): Teacher Quick Tools & Shortcuts */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Instructor Tools</h2>
              <p className="text-xs text-slate-500">Quick shortcuts for classroom duties</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
              <Link
                href="/attendance"
                className="p-3 rounded-xl border border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/40 transition-all flex items-center gap-3 group block"
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Daily Attendance</h4>
                  <p className="text-xs text-slate-500">Mark student presence for current session</p>
                </div>
              </Link>

              <Link
                href="/exams"
                className="p-3 rounded-xl border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/40 transition-all flex items-center gap-3 group block"
              >
                <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Assessment Marks</h4>
                  <p className="text-xs text-slate-500">Record practical test evaluations</p>
                </div>
              </Link>

              <Link
                href="/students"
                className="p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/40 transition-all flex items-center gap-3 group block"
              >
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Student Roster</h4>
                  <p className="text-xs text-slate-500">View enrolled students & contact numbers</p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // ADMIN DASHBOARD (Complete Center Oversight & Financial Control)
  // -------------------------------------------------------------
  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Top Banner / Welcome */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-2xl text-white shadow-md border border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs uppercase font-semibold tracking-wider text-indigo-400 bg-indigo-950/80 px-2.5 py-1 rounded-md border border-indigo-800/60 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Administrator Center Overview
            </span>
            <span className="text-xs font-medium text-emerald-300 bg-emerald-950/60 border border-emerald-700/60 px-2 py-0.5 rounded-full inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              Live Real-Time
            </span>
            {lastUpdated && (
              <span className="text-[11px] text-slate-400">
                Updated: {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </div>

          <h1 className="text-2xl font-bold mt-2">
            Welcome to My TEC Learning Center Manager
          </h1>
          <p className="text-slate-300 text-sm mt-1 max-w-2xl">
            Live desktop overview for managing cohorts, classroom sessions, attendance, student payments, and operating accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => fetchDashboardStats(true)}
            disabled={refreshing}
            className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-all border border-white/20 flex items-center gap-1.5"
            title="Refresh live data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-indigo-300" : ""}`} />
            <span>{refreshing ? "Syncing..." : "Sync Live"}</span>
          </button>

          <Link
            href="/attendance"
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold transition-all shadow-sm flex items-center gap-2"
          >
            <UserCheck className="w-4 h-4" />
            Mark Today&apos;s Attendance
          </Link>
          <Link
            href="/payments"
            className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white rounded-lg text-sm font-semibold transition-all border border-white/20 flex items-center gap-2"
          >
            <CreditCard className="w-4 h-4" />
            Record Payment
          </Link>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Active Students */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Students
            </span>
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600 mt-4" />
          ) : (
            <p className="text-3xl font-extrabold text-slate-900 mt-3">
              {adminMetrics.totalStudents}
            </p>
          )}
          <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500">
            <span className="font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
              {adminMetrics.activeCohorts} Active Cohorts
            </span>
            <span>across Sat & Sun batches</span>
          </div>
        </div>

        {/* Card 2: Total Fees Received */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Fees Received
            </span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600 mt-4" />
          ) : (
            <p className="text-3xl font-extrabold text-slate-900 mt-3">
              {formatLKR(adminMetrics.totalCollectedFees)}
            </p>
          )}
          <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">Down payments + Monthly</span>
          </div>
        </div>

        {/* Card 3: Unpaid Course Balances */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Unpaid Course Balances
            </span>
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin text-amber-600 mt-4" />
          ) : (
            <p className="text-3xl font-extrabold text-amber-600 mt-3">
              {formatLKR(adminMetrics.totalOutstandingBalance)}
            </p>
          )}
          <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500">
            <span>Pending collection from enrolled students</span>
          </div>
        </div>

        {/* Card 4: Operating Expenses */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs hover:border-rose-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Operating Expenses
            </span>
            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin text-rose-600 mt-4" />
          ) : (
            <p className="text-3xl font-extrabold text-slate-900 mt-3">
              {formatLKR(adminMetrics.totalExpenses)}
            </p>
          )}
          <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500">
            <span>Rent, Electricity, Wi-Fi & Supplies</span>
          </div>
        </div>
      </div>

      {/* Main Content Sections: Weekend Schedule & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column (2 Cols): Weekend Session Schedule */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Weekend Class Schedule</h2>
              <p className="text-xs text-slate-500">
                Configurable sessions: Target capacity 5 students per session. Real-time enrollment tracking.
              </p>
            </div>
            <Link
              href="/cohorts"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
            >
              Configure Schedule <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Saturday Column */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-indigo-500"></div>
                  <h3 className="font-bold text-sm text-slate-800">Saturday Sessions</h3>
                </div>
                <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                  {saturdaySessions.length} Time Slots
                </span>
              </div>
              <div className="divide-y divide-slate-100 mt-2">
                {saturdaySessions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center italic">
                    No Saturday sessions configured.
                  </p>
                ) : (
                  saturdaySessions.map((session) => (
                    <div key={session.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{session.startTime} - {session.endTime}</span>
                        </div>
                        <p className="text-slate-600 text-[11px] font-medium mt-0.5">
                          {session.cohortCode} • {session.courseTitle}
                        </p>
                        <p className="text-slate-400 text-[10px]">Instructor: {session.teacherName}</p>
                      </div>
                      <div className="text-right">
                        <span
                          className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                            session.enrolledCount >= session.capacity
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {session.enrolledCount} / {session.capacity} Enrolled
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">{session.room}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Sunday Column */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-indigo-500"></div>
                  <h3 className="font-bold text-sm text-slate-800">Sunday Sessions</h3>
                </div>
                <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                  {sundaySessions.length} Time Slots
                </span>
              </div>
              <div className="divide-y divide-slate-100 mt-2">
                {sundaySessions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center italic">
                    No Sunday sessions configured.
                  </p>
                ) : (
                  sundaySessions.map((session) => (
                    <div key={session.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{session.startTime} - {session.endTime}</span>
                        </div>
                        <p className="text-slate-600 text-[11px] font-medium mt-0.5">
                          {session.cohortCode} • {session.courseTitle}
                        </p>
                        <p className="text-slate-400 text-[10px]">Instructor: {session.teacherName}</p>
                      </div>
                      <div className="text-right">
                        <span
                          className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                            session.enrolledCount >= session.capacity
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {session.enrolledCount} / {session.capacity} Enrolled
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">{session.room}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Recent Student Fee Transactions */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Recent Payments</h2>
              <p className="text-xs text-slate-500">Live incoming student fee transactions</p>
            </div>
            <Link
              href="/payments"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
            >
              Full Ledger <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs divide-y divide-slate-100">
            {recentPayments.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center italic">
                No recent fee transactions recorded.
              </p>
            ) : (
              recentPayments.map((payment) => (
                <div key={payment.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{payment.studentName}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] font-medium text-slate-400">{payment.receiptNumber}</span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.2 rounded uppercase ${
                            payment.paymentType === "down_payment"
                              ? "bg-blue-50 text-blue-700"
                              : payment.paymentType === "monthly_payment"
                              ? "bg-indigo-50 text-indigo-700"
                              : "bg-purple-50 text-purple-700"
                          }`}
                        >
                          {payment.paymentType.replace("_", " ")}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-emerald-600">+{formatLKR(payment.amount)}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">By {payment.recordedByName}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
