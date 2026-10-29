"use client";

import { useState } from "react";
import { useRole } from "@/components/layout/AppShell";
import {
  FileSpreadsheet,
  Download,
  Users,
  CreditCard,
  Receipt,
  GraduationCap,
  Award,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  BookOpen,
  UserCheck,
  Briefcase,
  TrendingUp,
  Printer,
  X,
  Search,
  Filter,
  FileText,
} from "lucide-react";

interface ReportSummaryItem {
  label: string;
  value: string | number;
}

interface ReportDataPayload {
  id: string;
  title: string;
  category: string;
  generatedAt: string;
  summary: ReportSummaryItem[];
  columns: string[];
  rows: (string | number)[][];
}

export default function ReportsPage() {
  const { role } = useRole();
  const [downloadingCsvId, setDownloadingCsvId] = useState<string | null>(null);
  const [loadingPdfId, setLoadingPdfId] = useState<string | null>(null);
  const [activePreviewReport, setActivePreviewReport] = useState<ReportDataPayload | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  if (role === "teacher") {
    return (
      <div className="max-w-xl mx-auto mt-16 p-8 bg-white rounded-2xl border border-rose-200 text-center shadow-xs">
        <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-3">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="text-sm text-slate-500 mt-1">
          Center-wide financial reports and comprehensive data export are reserved for Administrators.
        </p>
      </div>
    );
  }

  const reportsList = [
    // 1. Student Roster
    {
      id: "student_roster",
      title: "Student Roster & Cohort Enrollments",
      desc: "Full list of registered students, contact numbers, NIC, assigned cohort batches, session schedules, and full course fees.",
      category: "Student Affairs",
      icon: Users,
      color: "bg-blue-50 text-blue-600 border-blue-200",
    },
    // 2. Student Attendance
    {
      id: "student_attendance",
      title: "Student Attendance & Participation Log",
      desc: "Session-by-session attendance audit tracking Present, Absent, and Late students across lecture and lab meetings.",
      category: "Student Affairs",
      icon: UserCheck,
      color: "bg-cyan-50 text-cyan-600 border-cyan-200",
    },
    // 3. Courses Catalog
    {
      id: "course_catalog",
      title: "Courses & Cohort Capacity Summary",
      desc: "Academic syllabus catalogue, course fees, active cohorts, target student capacities, and live enrollment utilization.",
      category: "Academic Affairs",
      icon: BookOpen,
      color: "bg-violet-50 text-violet-600 border-violet-200",
    },
    // 4. Exam Results
    {
      id: "exam_results",
      title: "Exams & Academic Assessment Register",
      desc: "Comprehensive student marksheet records, theory & practical scores, pass/fail grading rates, and examiner evaluation remarks.",
      category: "Academic Affairs",
      icon: GraduationCap,
      color: "bg-indigo-50 text-indigo-600 border-indigo-200",
    },
    // 5. Certificates Register
    {
      id: "certificates_register",
      title: "Certificates Issuance & Graduate Directory",
      desc: "Official registry of verified certificates, serial numbers, graduation statuses, and academic clearance audits.",
      category: "Academic Affairs",
      icon: Award,
      color: "bg-amber-50 text-amber-600 border-amber-200",
    },
    // 6. Fee Ledger
    {
      id: "fee_ledger",
      title: "Student Fee Payments & Collections Ledger",
      desc: "Down payments, monthly installments, certification fees, official receipt numbers, cashier audit stamps, and payment methods.",
      category: "Financial Accounts",
      icon: CreditCard,
      color: "bg-emerald-50 text-emerald-600 border-emerald-200",
    },
    // 7. Operational Expenses
    {
      id: "expense_summary",
      title: "Center Operational Expenses & Utilities",
      desc: "Categorized center expenditures: Electricity, Internet/Wi-Fi, Rent, Classroom Supplies, Hardware & Equipment.",
      category: "Financial Accounts",
      icon: Receipt,
      color: "bg-rose-50 text-rose-600 border-rose-200",
    },
    // 8. Teacher Payroll
    {
      id: "teacher_payroll",
      title: "Teacher Payments & Honorariums Ledger",
      desc: "Faculty honorariums, teaching compensations, covered academic periods, and bank reference numbers.",
      category: "Financial Accounts",
      icon: Briefcase,
      color: "bg-teal-50 text-teal-600 border-teal-200",
    },
    // 9. Financial Summary & PnL
    {
      id: "financial_pnl",
      title: "Center Executive Financial Statement & Cash Flow",
      desc: "Consolidated executive P&L statement: Total student revenue vs operating overhead and teacher honorariums with net surplus/deficit.",
      category: "Executive Financial",
      icon: TrendingUp,
      color: "bg-purple-50 text-purple-600 border-purple-200",
    },
  ];

  // Direct CSV Download Handler
  const handleDownloadCSV = async (reportId: string) => {
    try {
      setDownloadingCsvId(reportId);
      const res = await fetch(`/api/reports/export?type=${reportId}&format=csv`);
      if (!res.ok) throw new Error("Failed to export report");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TEC_${reportId}_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export error:", err);
      alert("Failed to export CSV. Please try again.");
    } finally {
      setDownloadingCsvId(null);
    }
  };

  // Preview & Print PDF Handler
  const handleOpenPrintPreview = async (reportId: string) => {
    try {
      setLoadingPdfId(reportId);
      const res = await fetch(`/api/reports/export?type=${reportId}&format=json`);
      if (!res.ok) throw new Error("Failed to load report data");

      const data: ReportDataPayload = await res.json();
      setActivePreviewReport(data);
    } catch (err) {
      console.error("Print preview error:", err);
      alert("Failed to load printable report data. Please try again.");
    } finally {
      setLoadingPdfId(null);
    }
  };

  // Filtered reports
  const filteredReports = reportsList.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.desc.toLowerCase().includes(search.toLowerCase()) ||
      r.category.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      categoryFilter === "all" || r.category.toLowerCase().includes(categoryFilter.toLowerCase());

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Institute Reports & Analytics</h1>
            <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
              Live Database
            </span>
            <span className="text-xs bg-indigo-50 text-indigo-700 font-semibold px-2 py-0.5 rounded border border-indigo-200">
              PDF & CSV Ready
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Generate and export official accounting registers, academic evaluations, student rosters, and executive statements.
          </p>
        </div>

        {/* Quick Search & Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search reports..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white w-44 sm:w-56"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 text-xs">
            <button
              onClick={() => setCategoryFilter("all")}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                categoryFilter === "all"
                  ? "bg-indigo-600 text-white font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All ({reportsList.length})
            </button>
            <button
              onClick={() => setCategoryFilter("student")}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                categoryFilter === "student"
                  ? "bg-indigo-600 text-white font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Students
            </button>
            <button
              onClick={() => setCategoryFilter("academic")}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                categoryFilter === "academic"
                  ? "bg-indigo-600 text-white font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Academics & Exams
            </button>
            <button
              onClick={() => setCategoryFilter("financial")}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                categoryFilter === "financial"
                  ? "bg-indigo-600 text-white font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Finance & PnL
            </button>
          </div>
        </div>
      </div>

      {/* Reports Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredReports.map((r) => {
          const Icon = r.icon;
          const isDownloading = downloadingCsvId === r.id;
          const isLoadingPdf = loadingPdfId === r.id;

          return (
            <div
              key={r.id}
              className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-indigo-300 hover:shadow-xs transition-all group"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${r.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200/60">
                    {r.category}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 text-sm mt-3.5 group-hover:text-indigo-600 transition-colors">
                  {r.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed min-h-[48px]">
                  {r.desc}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400 font-medium">Live MongoDB Atlas</span>
                <div className="flex items-center gap-1.5">
                  {/* Download CSV button */}
                  <button
                    onClick={() => handleDownloadCSV(r.id)}
                    disabled={isDownloading || isLoadingPdf}
                    className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 disabled:opacity-50"
                    title="Export as CSV Spreadsheet"
                  >
                    {isDownloading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600" />
                    ) : (
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                    <span>CSV</span>
                  </button>

                  {/* View & Print PDF button */}
                  <button
                    onClick={() => handleOpenPrintPreview(r.id)}
                    disabled={isDownloading || isLoadingPdf}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
                    title="Open Official Printable Document & PDF View"
                  >
                    {isLoadingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                    ) : (
                      <Printer className="w-3.5 h-3.5" />
                    )}
                    <span>PDF / Print</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredReports.length === 0 && (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-400">
          <Filter className="w-8 h-8 mx-auto mb-2 text-slate-300" />
          <p className="font-semibold text-slate-700">No reports match your search criteria</p>
          <p className="text-xs text-slate-400 mt-1">Try clearing your search query or selecting &quot;All&quot; categories.</p>
          <button
            onClick={() => {
              setSearch("");
              setCategoryFilter("all");
            }}
            className="mt-3 px-3 py-1.5 text-xs text-indigo-600 bg-indigo-50 hover:bg-indigo-100 font-semibold rounded-lg"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Official Printable Institute Report Modal (PDF / Print View) */}
      {activePreviewReport && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivePreviewReport(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
        >
          <style>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              #printable-institute-report, #printable-institute-report * {
                visibility: visible !important;
              }
              #printable-institute-report {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 16px !important;
                box-shadow: none !important;
                border: none !important;
                background: white !important;
              }
              .no-print {
                display: none !important;
              }
            }
          `}</style>

          <div
            id="printable-institute-report"
            className="bg-white rounded-3xl max-w-5xl w-full p-8 shadow-2xl border border-slate-200 relative my-6 text-slate-800"
          >
            {/* Top Close Button (Hidden on Print) */}
            <div className="no-print absolute top-4 right-4 z-10">
              <button
                type="button"
                onClick={() => setActivePreviewReport(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                title="Close Window (Esc)"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>

            {/* Official Report Header */}
            <div className="border-b-2 border-indigo-900/80 pb-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-xs">
                    <GraduationCap className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="text-xl font-serif font-black tracking-wide text-slate-900 uppercase">
                      My TEC Learning Center
                    </h2>
                    <p className="text-xs text-slate-500 font-medium">
                      Vocational & Professional Information Technology Training Institute • Sri Lanka
                    </p>
                  </div>
                </div>

                <div className="text-right text-xs pr-20">
                  <span className="font-bold text-slate-800 uppercase tracking-wider block">
                    {activePreviewReport.title}
                  </span>
                  <span className="text-indigo-700 font-mono text-[11px] font-semibold block">
                    Category: {activePreviewReport.category}
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    Date: {activePreviewReport.generatedAt}
                  </span>
                </div>
              </div>
            </div>

            {/* Performance Summary Metrics */}
            {activePreviewReport.summary && activePreviewReport.summary.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
                {activePreviewReport.summary.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center"
                  >
                    <span className="text-[10px] uppercase font-bold text-slate-500 block truncate">
                      {item.label}
                    </span>
                    <span className="text-lg font-extrabold text-slate-900 mt-0.5 block">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Data Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden mt-3 max-h-[460px] overflow-y-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100 text-slate-700 uppercase font-bold tracking-wider text-[11px] border-b border-slate-200 sticky top-0 z-1">
                  <tr>
                    <th className="px-3 py-2.5 w-10">#</th>
                    {activePreviewReport.columns.map((col, idx) => (
                      <th key={idx} className="px-3 py-2.5 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activePreviewReport.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={activePreviewReport.columns.length + 1}
                        className="px-4 py-8 text-center text-slate-400 italic"
                      >
                        No live records found for this report register.
                      </td>
                    </tr>
                  ) : (
                    activePreviewReport.rows.map((row, rowIdx) => (
                      <tr key={rowIdx} className="even:bg-slate-50/50 hover:bg-indigo-50/20">
                        <td className="px-3 py-2 text-slate-400 font-mono text-[11px]">
                          {rowIdx + 1}
                        </td>
                        {row.map((cell, cellIdx) => {
                          const strCell = String(cell);
                          const isPass = strCell === "PASS" || strCell === "ACTIVE" || strCell === "YES";
                          const isFail = strCell === "FAIL" || strCell === "NO";

                          return (
                            <td key={cellIdx} className="px-3 py-2 whitespace-nowrap">
                              {isPass ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  {strCell}
                                </span>
                              ) : isFail ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  {strCell}
                                </span>
                              ) : (
                                <span className="text-slate-800 font-medium">{strCell}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Official Signatures Section */}
            <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 gap-12 text-xs">
              <div className="text-center">
                <div className="border-b border-slate-400 w-3/4 mx-auto mb-2 h-8"></div>
                <p className="font-bold text-slate-800">Prepared & Audited By</p>
                <p className="text-[10px] text-slate-400">Center Administrator / Registrar</p>
              </div>
              <div className="text-center">
                <div className="border-b border-slate-400 w-3/4 mx-auto mb-2 h-8"></div>
                <p className="font-bold text-slate-800">Approved By Principal / Director</p>
                <p className="text-[10px] text-slate-400">Official Center Seal & Date</p>
              </div>
            </div>

            {/* Action Bar (Hidden when Printing) */}
            <div className="no-print mt-8 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-400">
                Tip: In the print window, choose &quot;Save as PDF&quot; to generate an official PDF file.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActivePreviewReport(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-1.5 transition-colors"
                >
                  <X className="w-4 h-4" />
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadCSV(activePreviewReport.id)}
                  className="px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl flex items-center gap-1.5 transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Download CSV
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  Print / Save as PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
