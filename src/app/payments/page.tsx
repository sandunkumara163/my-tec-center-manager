"use client";

import { useState, useEffect } from "react";
import { useRole } from "@/components/layout/AppShell";
import { formatLKR, formatDate } from "@/lib/utils";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { DatePicker } from "@/components/ui/DatePicker";
import {
  CreditCard,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  RotateCcw,
  User,
  Calendar,
  DollarSign,
  X,
  Loader2,
  AlertCircle,
  FileSpreadsheet,
  Edit2,
  Trash2,
} from "lucide-react";
import { PaymentType, PaymentMethod } from "@/types";

interface LivePaymentRecord {
  id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  paymentType: PaymentType;
  targetMonth?: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  notes?: string;
  recordedBy: {
    userName: string;
    role: "admin" | "teacher";
  };
  status: "valid" | "reversed";
  reversalReason?: string;
}

interface StudentOption {
  id: string;
  studentNumber: string;
  fullName: string;
  callingName: string;
  phone: string;
  courseBalance: number;
}

export default function PaymentsPage() {
  const { role, user } = useRole();
  const [payments, setPayments] = useState<LivePaymentRecord[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [metrics, setMetrics] = useState({
    totalCollected: 0,
    downPaymentTotal: 0,
    monthlyTotal: 0,
    certFeeTotal: 0,
    reversedCount: 0,
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit / Delete State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activePayment, setActivePayment] = useState<LivePaymentRecord | null>(null);

  // New Payment Form State
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [paymentType, setPaymentType] = useState<PaymentType>("monthly_payment");
  const [targetMonth, setTargetMonth] = useState(new Date().toISOString().slice(0, 7));
  const [amount, setAmount] = useState(6000);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  // Edit Payment Form State
  const [editForm, setEditForm] = useState({
    amount: 6000,
    paymentType: "monthly_payment" as PaymentType,
    targetMonth: "",
    paymentDate: "",
    paymentMethod: "cash" as PaymentMethod,
    referenceNumber: "",
    notes: "",
    status: "valid" as "valid" | "reversed",
  });

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      if (search) queryParams.set("search", search);
      if (typeFilter !== "all") queryParams.set("type", typeFilter);

      const res = await fetch(`/api/payments?${queryParams.toString()}`);
      const data = await res.json();
      if (data.success) {
        setPayments(data.payments || []);
        if (data.metrics) setMetrics(data.metrics);
      }
    } catch (err) {
      console.error("Failed to load payments:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await fetch("/api/students");
      const data = await res.json();
      if (data.success && data.students) {
        setStudents(data.students);
        if (data.students.length > 0 && !selectedStudentId) {
          setSelectedStudentId(data.students[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to load students:", err);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPayments();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, typeFilter]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    setFormError(null);

    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudentId,
          paymentType,
          targetMonth: paymentType === "monthly_payment" ? targetMonth : undefined,
          amount: Number(amount),
          paymentDate: new Date().toISOString().split("T")[0],
          paymentMethod: method,
          referenceNumber: reference,
          notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save payment");

      setFeedback(`Payment recorded successfully! Receipt: ${data.receiptNumber}`);
      setIsModalOpen(false);
      setFormError(null);
      setReference("");
      setNotes("");
      fetchPayments();
      fetchStudents();
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      setFormError(err.message || "Failed to record payment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverse = async (paymentId: string) => {
    const reason = prompt("Enter the mandatory audit reason for reversing this payment:");
    if (!reason || !reason.trim()) return;

    try {
      const res = await fetch("/api/payments/reverse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reverse payment");

      setFeedback(data.message);
      fetchPayments();
      fetchStudents();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Open Edit Payment Modal
  const handleOpenEdit = (p: LivePaymentRecord) => {
    setActivePayment(p);
    setEditForm({
      amount: p.amount,
      paymentType: p.paymentType,
      targetMonth: p.targetMonth || "",
      paymentDate: p.paymentDate || new Date().toISOString().split("T")[0],
      paymentMethod: p.paymentMethod || "cash",
      referenceNumber: p.referenceNumber || "",
      notes: p.notes || "",
      status: p.status || "valid",
    });
    setIsEditModalOpen(true);
  };

  const handleUpdatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePayment) return;
    setSubmitting(true);

    try {
      const res = await fetch(`/api/payments/${activePayment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update payment");

      setFeedback(data.message || "Payment updated successfully!");
      setIsEditModalOpen(false);
      setActivePayment(null);
      fetchPayments();
      fetchStudents();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Open Delete Payment Modal
  const handleOpenDelete = (p: LivePaymentRecord) => {
    setActivePayment(p);
    setIsDeleteModalOpen(true);
  };

  const handleDeletePayment = async () => {
    if (!activePayment) return;
    setDeleting(true);

    try {
      const res = await fetch(`/api/payments/${activePayment.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete payment");

      setFeedback(data.message || "Payment receipt deleted successfully!");
      setIsDeleteModalOpen(false);
      setActivePayment(null);
      fetchPayments();
      fetchStudents();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
      setIsDeleteModalOpen(false);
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
            <h1 className="text-2xl font-bold text-slate-900">Student Payments & Fee Ledger</h1>
            <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
              Live MongoDB
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            {role === "admin"
              ? "Center financial ledger: Down payments, monthly installments, certification charges & reversals."
              : `Teacher payment entry: Record payments for your enrolled students. Logged as ${user?.name || "Teacher"}.`}
          </p>
        </div>

        <button
          onClick={() => {
            fetchStudents();
            setFormError(null);
            setIsModalOpen(true);
          }}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold transition-all shadow-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Record New Payment
        </button>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Financial Summary Metric Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-400">Total Valid Collections</span>
          <p className="text-xl font-black text-slate-900 mt-1">{formatLKR(metrics.totalCollected)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-blue-600">Down Payments</span>
          <p className="text-xl font-black text-blue-700 mt-1">{formatLKR(metrics.downPaymentTotal)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-indigo-600">Monthly Installments</span>
          <p className="text-xl font-black text-indigo-700 mt-1">{formatLKR(metrics.monthlyTotal)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-purple-600">Certification Fees</span>
          <p className="text-xl font-black text-purple-700 mt-1">{formatLKR(metrics.certFeeTotal)}</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search student, receipt #, slip ref..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5" />
            <span>Type:</span>
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="all">All Payment Types</option>
            <option value="down_payment">Down Payments</option>
            <option value="monthly_payment">Monthly Installments</option>
            <option value="certification_payment">Certification Fees</option>
          </select>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500 tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Receipt # & Date</th>
                <th className="px-4 py-3.5">Student</th>
                <th className="px-4 py-3.5">Type & Period</th>
                <th className="px-4 py-3.5 text-right">Amount</th>
                <th className="px-4 py-3.5">Method & Ref</th>
                <th className="px-4 py-3.5">Recorded By</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                {role === "admin" && <th className="px-4 py-3.5 text-center">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                    <span>Loading payment transactions from MongoDB Atlas...</span>
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    <CreditCard className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-700">No payment records found</p>
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr
                    key={p.id}
                    className={`hover:bg-slate-50/60 transition-colors ${
                      p.status === "reversed" ? "bg-rose-50/30 opacity-70" : ""
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <span className="font-mono font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded text-xs">
                        {p.receiptNumber}
                      </span>
                      <p className="text-xs text-slate-400 mt-1">{p.paymentDate}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{p.studentName}</p>
                      <span className="text-[11px] text-slate-400 font-mono">{p.studentNumber}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded uppercase ${
                          p.paymentType === "down_payment"
                            ? "bg-blue-50 text-blue-700"
                            : p.paymentType === "monthly_payment"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-purple-50 text-purple-700"
                        }`}
                      >
                        {p.paymentType.replace("_", " ")}
                      </span>
                      {p.targetMonth && (
                        <p className="text-xs text-slate-500 font-medium mt-1">
                          Month: {p.targetMonth}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900">
                      <span
                        className={p.status === "reversed" ? "line-through text-rose-500" : "text-emerald-600"}
                      >
                        {formatLKR(p.amount)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="capitalize text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        {p.paymentMethod.replace("_", " ")}
                      </span>
                      {p.referenceNumber && (
                        <p className="text-[11px] text-slate-400 font-mono mt-1">
                          Ref: {p.referenceNumber}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-700">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-medium">{p.recordedBy?.userName || "Staff"}</span>
                      </div>
                      <span className="text-[10px] uppercase font-semibold text-slate-400">
                        ({p.recordedBy?.role || "user"})
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {p.status === "valid" ? (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          Valid
                        </span>
                      ) : (
                        <div>
                          <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                            Reversed
                          </span>
                          {p.reversalReason && (
                            <p
                              className="text-[10px] text-rose-500 mt-0.5 max-w-[140px] truncate mx-auto"
                              title={p.reversalReason}
                            >
                              {p.reversalReason}
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                    {role === "admin" && (
                      <td className="px-4 py-3.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {p.status === "valid" && (
                            <button
                              onClick={() => handleReverse(p.id)}
                              title="Reverse payment with audit reason"
                              className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenEdit(p)}
                            title="Edit Payment"
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenDelete(p)}
                            title="Delete Payment Record"
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Record Student Payment</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span className="leading-relaxed">{formError}</span>
              </div>
            )}

            <form onSubmit={handleRecordPayment} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Enrolled Student *
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.studentNumber} — {s.fullName} ({s.callingName}) | Bal: {formatLKR(s.courseBalance)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Type *
                  </label>
                  <select
                    value={paymentType}
                    onChange={(e) => setPaymentType(e.target.value as PaymentType)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="monthly_payment">Monthly Installment</option>
                    <option value="down_payment">Down Payment</option>
                    <option value="certification_payment">Certification Fee</option>
                  </select>
                </div>

                {paymentType === "monthly_payment" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Target Month *
                    </label>
                    <input
                      type="month"
                      required
                      value={targetMonth}
                      onChange={(e) => setTargetMonth(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amount (රු.) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-bold text-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method *
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="slip">Bank Deposit Slip</option>
                    <option value="card">Credit / Debit Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Receipt / Bank Slip Reference
                </label>
                <input
                  type="text"
                  placeholder="e.g. BOC-110293 or CASH-REC-01"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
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
                  <span>Confirm & Save Payment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Payment Modal */}
      {isEditModalOpen && activePayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Edit Payment: {activePayment.receiptNumber}
                </h2>
                <p className="text-xs text-slate-500">{activePayment.studentName} ({activePayment.studentNumber})</p>
              </div>
              <button
                onClick={() => {
                  setIsEditModalOpen(false);
                  setActivePayment(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdatePayment} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Type *
                  </label>
                  <select
                    value={editForm.paymentType}
                    onChange={(e) => setEditForm({ ...editForm, paymentType: e.target.value as PaymentType })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="monthly_payment">Monthly Installment</option>
                    <option value="down_payment">Down Payment</option>
                    <option value="certification_payment">Certification Fee</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Month
                  </label>
                  <input
                    type="month"
                    value={editForm.targetMonth}
                    onChange={(e) => setEditForm({ ...editForm, targetMonth: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amount (LKR) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editForm.amount}
                    onChange={(e) => setEditForm({ ...editForm, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-bold text-emerald-600 focus:outline-none"
                  />
                </div>
                <DatePicker
                  label="Payment Date"
                  required
                  value={editForm.paymentDate}
                  onChange={(d) => setEditForm({ ...editForm, paymentDate: d })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={editForm.paymentMethod}
                    onChange={(e) => setEditForm({ ...editForm, paymentMethod: e.target.value as PaymentMethod })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="slip">Bank Deposit Slip</option>
                    <option value="card">Credit / Debit Card</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as any })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="valid">Valid</option>
                    <option value="reversed">Reversed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reference #
                </label>
                <input
                  type="text"
                  value={editForm.referenceNumber}
                  onChange={(e) => setEditForm({ ...editForm, referenceNumber: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setActivePayment(null);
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
                  <span>Update Payment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Payment Modal */}
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setActivePayment(null);
        }}
        onConfirm={handleDeletePayment}
        title="Delete Payment Receipt"
        itemName={activePayment ? `${activePayment.receiptNumber} (${formatLKR(activePayment.amount)}) — ${activePayment.studentName}` : ""}
        itemType="payment receipt"
        warningNote="Permanently deleting this payment receipt will immediately recalculate the student's remaining course balance."
        isDeleting={deleting}
      />
      </div>
  );
}
