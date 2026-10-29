"use client";

import { useState, useEffect } from "react";
import { useRole } from "@/components/layout/AppShell";
import { formatLKR, formatDate, isValidEmail, isValidSriLankanPhone } from "@/lib/utils";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { DatePicker } from "@/components/ui/DatePicker";
import {
  Wallet,
  Plus,
  User,
  Calendar,
  CheckCircle2,
  ShieldAlert,
  Clock,
  X,
  Loader2,
  Edit2,
  Trash2,
  Phone,
  Mail,
  Lock,
  AlertCircle,
} from "lucide-react";
import { TeacherPaymentRecord, PaymentMethod } from "@/types";

interface LiveTeacherProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  isActive?: boolean;
  assignedSessionsCount: number;
  assignedDays: string;
}

export default function TeachersPage() {
  const { role } = useRole();
  const [payments, setPayments] = useState<TeacherPaymentRecord[]>([]);
  const [teachers, setTeachers] = useState<LiveTeacherProfile[]>([]);
  const [totalPaid, setTotalPaid] = useState(0);
  const [teachingHours, setTeachingHours] = useState(0);
  const [completedSessionsCount, setCompletedSessionsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modals
  const [isPayrollModalOpen, setIsPayrollModalOpen] = useState(false);
  const [isEditPayrollOpen, setIsEditPayrollOpen] = useState(false);
  const [isDeletePayrollOpen, setIsDeletePayrollOpen] = useState(false);
  const [isAddTeacherOpen, setIsAddTeacherOpen] = useState(false);
  const [isEditTeacherOpen, setIsEditTeacherOpen] = useState(false);
  const [isDeleteTeacherOpen, setIsDeleteTeacherOpen] = useState(false);

  // Active Teacher for edit / delete
  const [activeTeacher, setActiveTeacher] = useState<LiveTeacherProfile | null>(null);
  const [activePayroll, setActivePayroll] = useState<TeacherPaymentRecord | null>(null);

  // Teacher Form State
  const [teacherForm, setTeacherForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    isActive: true,
  });

  // Payroll Form State
  const [teacherId, setTeacherId] = useState("");
  const [period, setPeriod] = useState("October 2026 (Saturday & Sunday Sessions)");
  const [amount, setAmount] = useState(35000);
  const [method, setMethod] = useState<PaymentMethod>("bank_transfer");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("32 teaching hours completed");

  // Edit Payroll Form State
  const [editPayrollForm, setEditPayrollForm] = useState({
    teacherId: "",
    periodDescription: "",
    amount: 35000,
    paymentDate: "",
    paymentMethod: "bank_transfer" as PaymentMethod,
    referenceNumber: "",
    notes: "",
  });

  const fetchData = async () => {
    try {
      setLoading(true);

      if (role === "teacher") {
        const payrollRes = await fetch("/api/teachers/payroll", { cache: "no-store" });
        const payrollData = await payrollRes.json();

        if (payrollData.success) {
          setPayments(payrollData.payments || []);
          setTotalPaid(payrollData.totalPaid || 0);
          if (payrollData.teachingHours !== undefined) {
            setTeachingHours(payrollData.teachingHours);
          }
          if (payrollData.completedSessionsCount !== undefined) {
            setCompletedSessionsCount(payrollData.completedSessionsCount);
          }
        }
      } else {
        const [payrollRes, teachersRes] = await Promise.all([
          fetch("/api/teachers/payroll", { cache: "no-store" }),
          fetch("/api/teachers", { cache: "no-store" }),
        ]);

        const payrollData = await payrollRes.json();
        const teachersData = await teachersRes.json();

        if (payrollData.success) {
          setPayments(payrollData.payments || []);
          setTotalPaid(payrollData.totalPaid || 0);
        }

        if (teachersData.success) {
          setTeachers(teachersData.teachers || []);
          if (teachersData.teachers?.length > 0 && !teacherId) {
            setTeacherId(teachersData.teachers[0].id);
          }
        }
      }
    } catch (err: any) {
      console.error("Failed to load teacher data:", err);
      setFeedback({ type: "error", text: "Failed to connect to MongoDB Atlas" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [role]);

  if (role === "teacher") {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">My Compensation & Teaching Hours</h1>
              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                Instructor View
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Review your monthly compensation records, payment breakdown, and verified teaching hours.
            </p>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Total Compensation Received</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{formatLKR(totalPaid)}</h3>
              <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Verified & Paid by Center
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Wallet className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Total Teaching Hours</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{teachingHours} Hours</h3>
              <p className="text-[11px] text-indigo-600 font-semibold mt-1 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Conducted Laboratory & Theory
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Sessions Completed</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{completedSessionsCount} Sessions</h3>
              <p className="text-[11px] text-slate-500 font-semibold mt-1 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Weekend Batches Taught
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Calendar className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* My Payment History Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">My Compensation History</h3>
            <span className="text-xs text-slate-400">{payments.length} Payment Records</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Period / Covered Description</th>
                  <th className="px-5 py-3.5">Amount (LKR)</th>
                  <th className="px-5 py-3.5">Payment Date</th>
                  <th className="px-5 py-3.5">Method</th>
                  <th className="px-5 py-3.5">Reference #</th>
                  <th className="px-5 py-3.5">Teaching Hours / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto text-indigo-600 mb-2" />
                      Loading your payroll history...
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-slate-400">
                      No compensation records found yet for your instructor account.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-4 font-bold text-slate-900">{p.period}</td>
                      <td className="px-5 py-4 font-bold text-emerald-600 font-mono text-sm">
                        {formatLKR(p.amount)}
                      </td>
                      <td className="px-5 py-4 text-slate-600">{p.date ? formatDate(p.date) : "—"}</td>
                      <td className="px-5 py-4 capitalize">
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-medium text-slate-700">
                          {(p.method || "bank_transfer").replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-slate-500">{p.reference || "—"}</td>
                      <td className="px-5 py-4 text-slate-600 italic">{p.notes || "Teaching hours completed"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Teacher Handlers
  const handleOpenAddTeacher = () => {
    setTeacherForm({
      name: "",
      email: "",
      phone: "",
      password: "",
      isActive: true,
    });
    setFeedback(null);
    setIsAddTeacherOpen(true);
  };

  const handleOpenEditTeacher = (teacher: LiveTeacherProfile) => {
    setActiveTeacher(teacher);
    setTeacherForm({
      name: teacher.name,
      email: teacher.email,
      phone: teacher.phone || "",
      password: "",
      isActive: teacher.isActive !== false,
    });
    setFeedback(null);
    setIsEditTeacherOpen(true);
  };

  const handleOpenDeleteTeacher = (teacher: LiveTeacherProfile) => {
    setActiveTeacher(teacher);
    setFeedback(null);
    setIsDeleteTeacherOpen(true);
  };

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    // Validate email
    const trimmedEmail = teacherForm.email.trim().toLowerCase();
    if (!isValidEmail(trimmedEmail)) {
      setFeedback({ type: "error", text: "Please enter a valid email address (e.g. teacher@mytec.lk)." });
      return;
    }

    // Validate phone if provided
    if (teacherForm.phone?.trim() && !isValidSriLankanPhone(teacherForm.phone)) {
      setFeedback({ type: "error", text: "Contact Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567)." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...teacherForm, email: trimmedEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create teacher account");

      setFeedback({ type: "success", text: `Teacher "${teacherForm.name}" added successfully!` });
      setIsAddTeacherOpen(false);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "An error occurred" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeacher) return;
    setFeedback(null);

    // Validate email
    const trimmedEmail = teacherForm.email.trim().toLowerCase();
    if (!isValidEmail(trimmedEmail)) {
      setFeedback({ type: "error", text: "Please enter a valid email address (e.g. teacher@mytec.lk)." });
      return;
    }

    // Validate phone if provided
    if (teacherForm.phone?.trim() && !isValidSriLankanPhone(teacherForm.phone)) {
      setFeedback({ type: "error", text: "Contact Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567)." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/teachers/${activeTeacher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...teacherForm, email: trimmedEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update teacher");

      setFeedback({ type: "success", text: `Teacher "${teacherForm.name}" updated successfully!` });
      setIsEditTeacherOpen(false);
      setActiveTeacher(null);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "An error occurred" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTeacher = async () => {
    if (!activeTeacher) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/teachers/${activeTeacher.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete teacher");

      setFeedback({ type: "success", text: data.message || "Teacher account deleted successfully!" });
      setIsDeleteTeacherOpen(false);
      setActiveTeacher(null);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "Could not delete teacher" });
      setIsDeleteTeacherOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  // Payroll Handler
  const handleRecordPayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/teachers/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherId,
          periodDescription: period,
          amount: Number(amount),
          paymentDate: new Date().toISOString().split("T")[0],
          paymentMethod: method,
          referenceNumber: reference,
          notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to disburse teacher compensation");

      setFeedback({ type: "success", text: `Payment of ${formatLKR(Number(amount))} disbursed successfully!` });
      setIsPayrollModalOpen(false);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "An error occurred" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEditPayroll = (p: TeacherPaymentRecord) => {
    setActivePayroll(p);
    setEditPayrollForm({
      teacherId: p.teacherId,
      periodDescription: p.period,
      amount: p.amount,
      paymentDate: p.date,
      paymentMethod: p.method,
      referenceNumber: p.reference || "",
      notes: p.notes || "",
    });
    setIsEditPayrollOpen(true);
  };

  const handleUpdatePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePayroll) return;
    setSubmitting(true);

    try {
      const res = await fetch(`/api/teachers/payroll/${activePayroll.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editPayrollForm),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update payroll record");

      setFeedback({ type: "success", text: "Teacher payroll updated successfully!" });
      setIsEditPayrollOpen(false);
      setActivePayroll(null);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "An error occurred" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDeletePayroll = (p: TeacherPaymentRecord) => {
    setActivePayroll(p);
    setIsDeletePayrollOpen(true);
  };

  const handleDeletePayroll = async () => {
    if (!activePayroll) return;
    setDeleting(true);

    try {
      const res = await fetch(`/api/teachers/payroll/${activePayroll.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete payroll record");

      setFeedback({ type: "success", text: "Payroll record deleted successfully!" });
      setIsDeletePayrollOpen(false);
      setActivePayroll(null);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "An error occurred" });
      setIsDeletePayrollOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Teacher Management & Payroll</h1>
            <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
              Live MongoDB Atlas
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Add instructors, manage teaching schedules, and disburse monthly session compensation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setFeedback(null);
              setIsPayrollModalOpen(true);
            }}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5"
          >
            <Wallet className="w-4 h-4 text-slate-600" />
            Record Teacher Pay
          </button>
          <button
            onClick={handleOpenAddTeacher}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all shadow-xs flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add New Teacher
          </button>
        </div>
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Teacher Profiles Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900">Registered Instructors</h2>
          <span className="text-xs text-slate-500">Total: {teachers.length} Teachers</span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
            <span>Loading instructors from database...</span>
          </div>
        ) : teachers.length === 0 ? (
          <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-slate-400 text-xs">
            No instructors registered yet. Click &quot;Add New Teacher&quot; to create the first account.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {teachers.map((t) => (
              <div
                key={t.id}
                className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between hover:border-indigo-200 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700 font-bold text-sm flex-shrink-0">
                        {t.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">{t.name}</h3>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            t.isActive !== false
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {t.isActive !== false ? "Active Instructor" : "Inactive"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEditTeacher(t)}
                        className="p-1 text-slate-400 hover:text-indigo-600 rounded hover:bg-slate-50 transition-colors"
                        title="Edit Teacher"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleOpenDeleteTeacher(t)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                        title="Delete Teacher"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-500">
                    <p className="flex items-center gap-2 text-slate-600">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span className="truncate">{t.email}</span>
                    </p>
                    <p className="flex items-center gap-2 text-slate-600">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t.phone || "No phone recorded"}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Teaching Load:</span>
                  <span className="bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded text-[11px]">
                    {t.assignedSessionsCount} Session(s) ({t.assignedDays || "Weekend"})
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payroll History Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-800">Teacher Payment Ledger</h3>
            <p className="text-xs text-slate-500">All historical compensation disbursements for instruction</p>
          </div>
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
            Total Disbursed: {formatLKR(totalPaid)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500 tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Teacher Name</th>
                <th className="px-4 py-3.5">Covered Period</th>
                <th className="px-4 py-3.5 text-right">Amount Paid</th>
                <th className="px-4 py-3.5">Payment Date</th>
                <th className="px-4 py-3.5">Method & Ref</th>
                <th className="px-4 py-3.5">Notes</th>
                <th className="px-4 py-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                    <span>Loading payroll transactions...</span>
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    <Wallet className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-700">No teacher payroll records found</p>
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{p.teacherName}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">{p.period}</td>
                    <td className="px-4 py-3.5 text-right font-bold text-emerald-600">
                      {formatLKR(p.amount)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">{p.date}</td>
                    <td className="px-4 py-3.5">
                      <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded capitalize">
                        {(p.method || "bank_transfer").replace("_", " ")}
                      </span>
                      {p.reference && (
                        <p className="text-[11px] text-slate-400 font-mono mt-0.5">{p.reference}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">{p.notes || "—"}</td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleOpenEditPayroll(p)}
                          title="Edit Payroll Record"
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenDeletePayroll(p)}
                          title="Delete Payroll Record"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Teacher Modal */}
      {isAddTeacherOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Add New Teacher Account</h2>
              <button
                onClick={() => setIsAddTeacherOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTeacher} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mr. Nuwan Perera"
                  value={teacherForm.name}
                  onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. nuwan@mytec.lk"
                  value={teacherForm.email}
                  onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                  className={`w-full px-3 py-2 text-xs rounded-lg focus:outline-none transition-all ${
                    teacherForm.email.trim().length > 0 && !isValidEmail(teacherForm.email)
                      ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                      : teacherForm.email.trim().length > 0 && isValidEmail(teacherForm.email)
                      ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                      : "bg-slate-50 border border-slate-200 focus:outline-none"
                  }`}
                />
                {teacherForm.email.trim().length > 0 && !isValidEmail(teacherForm.email) && (
                  <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    Please enter a valid email format (e.g. teacher@mytec.lk)
                  </p>
                )}
                {teacherForm.email.trim().length > 0 && isValidEmail(teacherForm.email) && (
                  <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                    Valid email address
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Phone Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 077 123 4567"
                  value={teacherForm.phone}
                  onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                  className={`w-full px-3 py-2 text-xs rounded-lg focus:outline-none transition-all ${
                    (teacherForm.phone || "").trim().length > 0 && !isValidSriLankanPhone(teacherForm.phone || "")
                      ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                      : (teacherForm.phone || "").trim().length > 0 && isValidSriLankanPhone(teacherForm.phone || "")
                      ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                      : "bg-slate-50 border border-slate-200 focus:outline-none"
                  }`}
                />
                {(teacherForm.phone || "").trim().length > 0 && !isValidSriLankanPhone(teacherForm.phone || "") && (
                  <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    Must be a valid 10-digit number (e.g. 0771234567)
                  </p>
                )}
                {(teacherForm.phone || "").trim().length > 0 && isValidSriLankanPhone(teacherForm.phone || "") && (
                  <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                    Valid phone format
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Login Password *
                </label>
                <input
                  type="password"
                  required
                  placeholder="At least 6 characters"
                  value={teacherForm.password}
                  onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">Teacher will use this email & password to log in.</p>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddTeacherOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Teacher</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Teacher Modal */}
      {isEditTeacherOpen && activeTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Edit Teacher: {activeTeacher.name}</h2>
              <button
                onClick={() => {
                  setIsEditTeacherOpen(false);
                  setActiveTeacher(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateTeacher} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={teacherForm.name}
                  onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={teacherForm.email}
                  onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                  className={`w-full px-3 py-2 text-xs rounded-lg focus:outline-none transition-all ${
                    teacherForm.email.trim().length > 0 && !isValidEmail(teacherForm.email)
                      ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                      : teacherForm.email.trim().length > 0 && isValidEmail(teacherForm.email)
                      ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                      : "bg-slate-50 border border-slate-200 focus:outline-none"
                  }`}
                />
                {teacherForm.email.trim().length > 0 && !isValidEmail(teacherForm.email) && (
                  <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    Please enter a valid email format (e.g. teacher@mytec.lk)
                  </p>
                )}
                {teacherForm.email.trim().length > 0 && isValidEmail(teacherForm.email) && (
                  <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                    Valid email address
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Phone Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 077 123 4567"
                  value={teacherForm.phone}
                  onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                  className={`w-full px-3 py-2 text-xs rounded-lg focus:outline-none transition-all ${
                    (teacherForm.phone || "").trim().length > 0 && !isValidSriLankanPhone(teacherForm.phone || "")
                      ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                      : (teacherForm.phone || "").trim().length > 0 && isValidSriLankanPhone(teacherForm.phone || "")
                      ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                      : "bg-slate-50 border border-slate-200 focus:outline-none"
                  }`}
                />
                {(teacherForm.phone || "").trim().length > 0 && !isValidSriLankanPhone(teacherForm.phone || "") && (
                  <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    Must be a valid 10-digit number (e.g. 0771234567)
                  </p>
                )}
                {(teacherForm.phone || "").trim().length > 0 && isValidSriLankanPhone(teacherForm.phone || "") && (
                  <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                    Valid phone format
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reset Password (Leave blank to keep existing)
                </label>
                <input
                  type="password"
                  placeholder="Enter new password if changing"
                  value={teacherForm.password}
                  onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isActiveTeacher"
                  checked={teacherForm.isActive}
                  onChange={(e) => setTeacherForm({ ...teacherForm, isActive: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="isActiveTeacher" className="text-xs font-semibold text-slate-700">
                  Active Instructor
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditTeacherOpen(false);
                    setActiveTeacher(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Update Teacher</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Teacher Modal */}
      <ConfirmDeleteModal
        isOpen={isDeleteTeacherOpen}
        onClose={() => {
          setIsDeleteTeacherOpen(false);
          setActiveTeacher(null);
        }}
        onConfirm={handleDeleteTeacher}
        title="Delete Teacher Account"
        itemName={activeTeacher ? `${activeTeacher.name} (${activeTeacher.email})` : ""}
        itemType="teacher"
        warningNote="If this teacher is assigned to any active session slots, the system will prevent deletion until sessions are reassigned."
        isDeleting={deleting}
      />

      {/* Record Payroll Modal */}
      {isPayrollModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">Record Teacher Pay</h2>
              <button
                onClick={() => setIsPayrollModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayroll} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Instructor *
                </label>
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Covered Teaching Period *
                </label>
                <input
                  type="text"
                  required
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amount (LKR) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reference # (e.g. Bank slip, check #)
                </label>
                <input
                  type="text"
                  placeholder="TXN-202610-0982"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPayrollModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Disburse Payment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Payroll Modal */}
      {isEditPayrollOpen && activePayroll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">Edit Teacher Payment Record</h2>
              <button
                onClick={() => {
                  setIsEditPayrollOpen(false);
                  setActivePayroll(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdatePayroll} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Instructor *
                </label>
                <select
                  value={editPayrollForm.teacherId}
                  onChange={(e) => setEditPayrollForm({ ...editPayrollForm, teacherId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Covered Teaching Period *
                </label>
                <input
                  type="text"
                  required
                  value={editPayrollForm.periodDescription}
                  onChange={(e) => setEditPayrollForm({ ...editPayrollForm, periodDescription: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amount (LKR) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editPayrollForm.amount}
                    onChange={(e) => setEditPayrollForm({ ...editPayrollForm, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-bold text-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={editPayrollForm.paymentMethod}
                    onChange={(e) => setEditPayrollForm({ ...editPayrollForm, paymentMethod: e.target.value as PaymentMethod })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <DatePicker
                  label="Payment Date"
                  required
                  value={editPayrollForm.paymentDate}
                  onChange={(d) => setEditPayrollForm({ ...editPayrollForm, paymentDate: d })}
                />

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Reference #
                  </label>
                  <input
                    type="text"
                    value={editPayrollForm.referenceNumber}
                    onChange={(e) => setEditPayrollForm({ ...editPayrollForm, referenceNumber: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editPayrollForm.notes}
                  onChange={(e) => setEditPayrollForm({ ...editPayrollForm, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditPayrollOpen(false);
                    setActivePayroll(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Update Payroll</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Payroll Record Modal */}
      <ConfirmDeleteModal
        isOpen={isDeletePayrollOpen}
        onClose={() => {
          setIsDeletePayrollOpen(false);
          setActivePayroll(null);
        }}
        onConfirm={handleDeletePayroll}
        title="Delete Teacher Payroll Record"
        itemName={activePayroll ? `${activePayroll.teacherName} — ${activePayroll.period} (${formatLKR(activePayroll.amount)})` : ""}
        itemType="teacher payment record"
        warningNote="This payment record will be permanently deleted from teacher compensation history."
        isDeleting={deleting}
      />
    </div>
  );
}
