"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { formatLKR, formatDate } from "@/lib/utils";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import {
  ArrowLeft,
  User,
  Phone,
  Calendar,
  CreditCard,
  GraduationCap,
  Award,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Loader2,
  Edit2,
  Save,
  Trash2,
} from "lucide-react";

export default function StudentProfilePage() {
  const params = useParams();
  const router = useRouter();
  const studentId = params?.id as string;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [status, setStatus] = useState("active");
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchStudentData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/students/${studentId}`);
      const json = await res.json();
      if (json.success && json.student) {
        setData(json.student);
        setStatus(json.student.status);
      }
    } catch (err) {
      console.error("Failed to load student details:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (studentId) {
      fetchStudentData();
    }
  }, [studentId]);

  const handleStatusChange = async (newStatus: string) => {
    try {
      setStatusUpdating(true);
      const res = await fetch(`/api/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setStatus(newStatus);
      }
    } catch (err) {
      console.error("Failed to update status:", err);
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleDeleteStudent = async () => {
    try {
      setDeleting(true);
      const res = await fetch(`/api/students/${studentId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || "Failed to delete student");
      }
      router.push("/students");
    } catch (err: any) {
      console.error("Failed to delete student:", err);
      alert(err.message || "Could not delete student record.");
    } finally {
      setDeleting(false);
      setIsDeleteModalOpen(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-indigo-600 mb-3" />
        <p className="text-sm font-semibold text-slate-700">
          Loading student record from MongoDB Atlas...
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-5xl mx-auto py-16 text-center">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-2" />
        <h2 className="text-lg font-bold text-slate-900">Student Not Found</h2>
        <p className="text-xs text-slate-500 mt-1">
          The requested student ID does not exist in the database.
        </p>
        <Link
          href="/students"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Return to Students Roster
        </Link>
      </div>
    );
  }

  const { feeSummary, payments, exams, certificate } = data;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Back button */}
      <div>
        <Link
          href="/students"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Students Roster
        </Link>
      </div>

      {/* Student Overview Header Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xl shadow-md shadow-indigo-600/20">
            {data.callingName ? data.callingName.slice(0, 2).toUpperCase() : "ST"}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{data.fullName}</h1>
              <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                {data.studentNumber}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1">
              <span>Calling: <strong>{data.callingName}</strong></span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {data.phone}
              </span>
              {data.nic && (
                <>
                  <span>•</span>
                  <span>NIC: <strong>{data.nic}</strong></span>
                </>
              )}
              <span>•</span>
              <span>Enrolled: {data.registrationDate}</span>
            </div>
          </div>
        </div>

        {/* Status Changer & Delete Action */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <span className="text-xs text-slate-500 font-medium">Status:</span>
          <select
            value={status}
            disabled={statusUpdating}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none"
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
            <option value="withdrawn">Withdrawn</option>
          </select>
          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            title="Delete Student"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Cohort & Weekend Session Group Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border-r-0 md:border-r border-slate-100 pr-0 md:pr-4">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Assigned Course Cohort
          </span>
          <p className="text-base font-bold text-slate-800 mt-1">
            {data.cohort?.code || "Unassigned Cohort"}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Duration: Started on {data.cohort?.startDate ? formatDate(data.cohort.startDate) : "TBD"}
          </p>
        </div>

        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Assigned Weekend Class Slot
          </span>
          <p className="text-base font-bold text-slate-800 mt-1">
            {data.session ? `${data.session.dayOfWeek} (${data.session.startTime} - ${data.session.endTime})` : "No session assigned"}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Instructor: <strong>{data.session?.teacherName || "Unassigned"}</strong> • Room: {data.session?.room || "Lab 01"}
          </p>
        </div>
      </div>

      {/* Dedicated Payment Breakdown Card (Specified Requirement) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-bold">Course Fee & Balance Breakdown</h2>
          </div>
          <span className="text-xs text-indigo-300 font-mono">
            {data.cohort?.code}
          </span>
        </div>

        <div className="p-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/70">
              <span className="text-xs text-slate-500 font-medium">Agreed Full Course Fee</span>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {formatLKR(feeSummary?.courseFullFee || 0)}
              </p>
            </div>
            <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200/80">
              <span className="text-xs text-emerald-700 font-medium">Total Course Fee Paid</span>
              <p className="text-xl font-bold text-emerald-700 mt-1">
                {formatLKR(feeSummary?.totalCourseFeePaid || 0)}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1">
                <span>Down: {formatLKR(feeSummary?.downPaymentPaid || 0)}</span>
                <span>•</span>
                <span>Monthly: {formatLKR(feeSummary?.monthlyPaymentsTotal || 0)}</span>
              </div>
            </div>
            <div className="bg-amber-50/60 p-4 rounded-xl border border-amber-200/80">
              <span className="text-xs text-amber-700 font-medium">Course Balance Remaining</span>
              <p className="text-xl font-bold text-amber-700 mt-1">
                {feeSummary?.courseBalance === 0 ? "Settled (රු. 0)" : formatLKR(feeSummary?.courseBalance || 0)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Full Fee - (Down Payment + Monthly Payments)
              </p>
            </div>
          </div>

          {/* Certification Fee Line Item */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-800">
                Final Certificate Fee ({formatLKR(feeSummary?.certificationFee || 2500)})
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                Tracked as a separate milestone fee required before official certificate issuance.
              </p>
            </div>
            <div>
              {feeSummary?.certFeePaid ? (
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
                  Paid
                </span>
              ) : (
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-800">
                  Unpaid
                </span>
              )}
            </div>
          </div>

          {/* Transaction History for this Student */}
          <div className="mt-6">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
              Payment Receipts for this Student ({payments?.length || 0})
            </h3>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
              {payments && payments.length > 0 ? (
                payments.map((p: any) => (
                  <div key={p.id} className="p-3 bg-white flex items-center justify-between">
                    <div>
                      <span className="font-mono font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                        {p.receiptNumber}
                      </span>
                      <span className="ml-2 font-medium capitalize text-slate-800">
                        {p.paymentType.replace("_", " ")} {p.targetMonth && `(${p.targetMonth})`}
                      </span>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {p.paymentDate} • via {p.paymentMethod} • Logged by {p.recordedBy?.userName || "Staff"}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-emerald-600 text-sm">{formatLKR(p.amount)}</span>
                      <span className="block text-[10px] text-emerald-700 font-semibold uppercase">
                        {p.status}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="p-4 text-center text-slate-400">No payment receipts logged yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Academic & Certificate Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Exams */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <GraduationCap className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-sm text-slate-900">Exam Assessment History</h3>
          </div>
          <div className="divide-y divide-slate-100 mt-2 text-xs">
            {exams && exams.length > 0 ? (
              exams.map((ex: any) => (
                <div key={ex.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-800">{ex.title}</p>
                    <p className="text-slate-400 text-[11px]">{ex.date}</p>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-slate-800">{ex.marks ?? "—"} / 100</span>
                    <span
                      className={`block text-[10px] font-semibold uppercase ${
                        ex.status === "pass" ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {ex.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-4 text-center text-slate-400">No exams taken yet.</p>
            )}
          </div>
        </div>

        {/* Certificate */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Award className="w-4 h-4 text-purple-600" />
            <h3 className="font-bold text-sm text-slate-900">Certificate Status</h3>
          </div>
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Current Status:</span>
              <span className="font-bold capitalize text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                {certificate?.status ? certificate.status.replace("_", " ") : "In Progress"}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Certificate Serial:</span>
              <span className="font-mono font-semibold text-slate-800">
                {certificate?.certificateNumber || "Pending Issue"}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Issue Date:</span>
              <span className="text-slate-800">
                {certificate?.issueDate || "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteStudent}
        title="Delete Student Record"
        itemName={data ? `${data.fullName} (${data.studentNumber})` : ""}
        itemType="student"
        warningNote="This will permanently delete this student record and their active enrollment."
        isDeleting={deleting}
      />
    </div>
  );
}
