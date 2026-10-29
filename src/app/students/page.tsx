"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { formatLKR, isValidSriLankanPhone } from "@/lib/utils";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import {
  Users,
  Search,
  Plus,
  Filter,
  Eye,
  CheckCircle2,
  AlertCircle,
  Clock,
  X,
  Loader2,
  Calendar,
  Edit2,
  Trash2,
} from "lucide-react";

interface StudentListItem {
  id: string;
  studentNumber: string;
  fullName: string;
  callingName: string;
  phone: string;
  whatsappPhone?: string;
  nic?: string;
  guardianName?: string;
  guardianPhone?: string;
  status: string;
  registrationDate: string;
  cohortId: string;
  cohortCode: string;
  sessionId: string;
  sessionDay: string;
  sessionTime: string;
  courseFullFee: number;
  certificationFee: number;
  downPaymentPaid: number;
  monthlyPaymentsTotal: number;
  totalCourseFeePaid: number;
  courseBalance: number;
  certFeePaid: boolean;
}

interface CohortOption {
  id: string;
  cohortCode: string;
  courseTitle: string;
  status: string;
}

interface SessionOption {
  id: string;
  cohortId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  teacherName: string;
  capacity: number;
  enrolledCount: number;
  room: string;
}

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [cohorts, setCohorts] = useState<CohortOption[]>([]);
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");
  const [cohortFilter, setCohortFilter] = useState("all");

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeStudent, setActiveStudent] = useState<StudentListItem | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Registration Form State
  const [formData, setFormData] = useState({
    fullName: "",
    callingName: "",
    phone: "",
    whatsappPhone: "",
    nic: "",
    guardianName: "",
    guardianPhone: "",
    cohortId: "",
    sessionGroupId: "",
    courseFullFee: 30000,
    certificationFee: 2500,
    initialDownPayment: 10000,
  });

  // Edit Form State
  const [editFormData, setEditFormData] = useState({
    fullName: "",
    callingName: "",
    phone: "",
    whatsappPhone: "",
    nic: "",
    guardianName: "",
    guardianPhone: "",
    cohortId: "",
    sessionGroupId: "",
    courseFullFee: 30000,
    certificationFee: 2500,
    status: "active",
  });

  // Load students from MongoDB
  const fetchStudents = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      if (search) queryParams.set("search", search);
      if (cohortFilter !== "all") queryParams.set("cohortId", cohortFilter);

      const res = await fetch(`/api/students?${queryParams.toString()}`);
      const data = await res.json();
      if (data.success) {
        setStudents(data.students || []);
      }
    } catch (err) {
      console.error("Failed to load students:", err);
    } finally {
      setLoading(false);
    }
  };

  // Load cohorts & sessions for dropdowns
  const fetchCohortsAndSessions = async () => {
    try {
      const res = await fetch("/api/cohorts");
      const data = await res.json();
      if (data.success) {
        setCohorts(data.cohorts || []);
        setSessions(data.sessions || []);
        if (data.cohorts?.length > 0 && !formData.cohortId) {
          const firstCohortId = data.cohorts[0].id;
          const matchingSessions = (data.sessions || []).filter(
            (s: SessionOption) => s.cohortId === firstCohortId
          );
          setFormData((prev) => ({
            ...prev,
            cohortId: firstCohortId,
            sessionGroupId: matchingSessions[0]?.id || "",
          }));
        }
      }
    } catch (err) {
      console.error("Failed to load cohorts/sessions:", err);
    }
  };

  useEffect(() => {
    fetchCohortsAndSessions();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStudents();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, cohortFilter]);

  // Handle Cohort Change in Registration Form
  const handleCohortChange = (newCohortId: string) => {
    const matchingSessions = sessions.filter((s) => s.cohortId === newCohortId);
    setFormData({
      ...formData,
      cohortId: newCohortId,
      sessionGroupId: matchingSessions[0]?.id || "",
    });
  };

  // Handle Cohort Change in Edit Form
  const handleEditCohortChange = (newCohortId: string) => {
    const matchingSessions = sessions.filter((s) => s.cohortId === newCohortId);
    setEditFormData({
      ...editFormData,
      cohortId: newCohortId,
      sessionGroupId: matchingSessions[0]?.id || "",
    });
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    // Validate Contact Phone
    if (!formData.phone.trim() || !isValidSriLankanPhone(formData.phone)) {
      setErrorMessage("Contact Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567 or 0112345678).");
      return;
    }

    // Validate optional WhatsApp phone if provided
    if (formData.whatsappPhone?.trim() && !isValidSriLankanPhone(formData.whatsappPhone)) {
      setErrorMessage("WhatsApp Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567).");
      return;
    }

    // Validate optional Guardian phone if provided
    if (formData.guardianPhone?.trim() && !isValidSriLankanPhone(formData.guardianPhone)) {
      setErrorMessage("Guardian Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567).");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to register student");
      }

      setSuccessMessage(`Successfully registered ${formData.fullName}! Student ID: ${data.student.studentNumber}`);
      setIsModalOpen(false);
      // Reset form
      setFormData({
        fullName: "",
        callingName: "",
        phone: "",
        whatsappPhone: "",
        nic: "",
        guardianName: "",
        guardianPhone: "",
        cohortId: cohorts[0]?.id || "",
        sessionGroupId: sessions[0]?.id || "",
        courseFullFee: 30000,
        certificationFee: 2500,
        initialDownPayment: 10000,
      });

      fetchStudents();
      fetchCohortsAndSessions();
      window.dispatchEvent(new Event("counts-updated"));
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || "An error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (student: StudentListItem) => {
    setActiveStudent(student);
    setEditFormData({
      fullName: student.fullName,
      callingName: student.callingName,
      phone: student.phone,
      whatsappPhone: student.whatsappPhone || "",
      nic: student.nic || "",
      guardianName: student.guardianName || "",
      guardianPhone: student.guardianPhone || "",
      cohortId: student.cohortId,
      sessionGroupId: student.sessionId,
      courseFullFee: student.courseFullFee || 30000,
      certificationFee: student.certificationFee || 2500,
      status: student.status || "active",
    });
    setErrorMessage(null);
    setIsEditModalOpen(true);
  };

  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent) return;
    setErrorMessage(null);

    // Validate Contact Phone
    if (!editFormData.phone.trim() || !isValidSriLankanPhone(editFormData.phone)) {
      setErrorMessage("Contact Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567 or 0112345678).");
      return;
    }

    // Validate optional WhatsApp phone if provided
    if (editFormData.whatsappPhone?.trim() && !isValidSriLankanPhone(editFormData.whatsappPhone)) {
      setErrorMessage("WhatsApp Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567).");
      return;
    }

    // Validate optional Guardian phone if provided
    if (editFormData.guardianPhone?.trim() && !isValidSriLankanPhone(editFormData.guardianPhone)) {
      setErrorMessage("Guardian Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567).");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch(`/api/students/${activeStudent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editFormData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update student");
      }

      setSuccessMessage(`Successfully updated ${editFormData.fullName}!`);
      setIsEditModalOpen(false);
      setActiveStudent(null);
      fetchStudents();
      fetchCohortsAndSessions();
      window.dispatchEvent(new Event("counts-updated"));
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || "An error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDelete = (student: StudentListItem) => {
    setActiveStudent(student);
    setErrorMessage(null);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteStudent = async () => {
    if (!activeStudent) return;
    setDeleting(true);

    try {
      const res = await fetch(`/api/students/${activeStudent.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete student");
      }

      setSuccessMessage(data.message || `Student record deleted successfully`);
      setIsDeleteModalOpen(false);
      setActiveStudent(null);
      fetchStudents();
      fetchCohortsAndSessions();
      window.dispatchEvent(new Event("counts-updated"));
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || "Could not delete student");
      setIsDeleteModalOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  // Filter available sessions for currently chosen cohort
  const availableSessionsForCohort = sessions.filter(
    (s) => s.cohortId === formData.cohortId
  );

  const availableSessionsForEditCohort = sessions.filter(
    (s) => s.cohortId === editFormData.cohortId
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Students & Registration</h1>
            <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
              Live MongoDB Atlas
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time student registry, weekend session group capacity checks, and fee balance tracking.
          </p>
        </div>
        <button
          onClick={() => {
            setErrorMessage(null);
            setIsModalOpen(true);
          }}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold transition-all shadow-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Register New Student
        </button>
      </div>

      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && !isModalOpen && !isEditModalOpen && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search student name, ID, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter Cohort:</span>
          </div>
          <select
            value={cohortFilter}
            onChange={(e) => setCohortFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="all">All Cohorts</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.cohortCode} - {c.courseTitle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500 tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Student Details</th>
                <th className="px-4 py-3.5">Cohort & Session</th>
                <th className="px-4 py-3.5 text-right">Full Fee</th>
                <th className="px-4 py-3.5 text-right">Paid Total</th>
                <th className="px-4 py-3.5 text-right">Balance</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-4 py-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                    <span>Loading student records from MongoDB Atlas...</span>
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-700">No students found matching your criteria</p>
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/students/${student.id}`}
                            className="font-bold text-slate-900 hover:text-indigo-600 transition-colors"
                          >
                            {student.fullName}
                          </Link>
                          <span className="text-[11px] font-mono font-medium text-slate-400">
                            ({student.callingName})
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                          <span className="font-mono text-indigo-600 font-medium">
                            {student.studentNumber}
                          </span>
                          <span>•</span>
                          <span>{student.phone}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-medium text-slate-800 text-xs">{student.cohortCode}</span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {student.sessionDay} ({student.sessionTime})
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-slate-800">
                      {formatLKR(student.courseFullFee)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-emerald-600">
                      {formatLKR(student.totalCourseFeePaid)}
                      <span className="block text-[10px] text-slate-400 font-normal">
                        Down: {formatLKR(student.downPaymentPaid)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold">
                      {student.courseBalance === 0 ? (
                        <span className="text-xs text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded">
                          Settled
                        </span>
                      ) : (
                        <span className="text-amber-600 font-semibold">
                          {formatLKR(student.courseBalance)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 capitalize">
                        {student.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Link
                          href={`/students/${student.id}`}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                          title="View Full Profile & Fee Ledger"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => handleOpenEdit(student)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Edit Student"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenDelete(student)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Student"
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

      {/* Registration Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Register New Student</h2>
                <p className="text-xs text-slate-500">
                  Data persists directly into MongoDB Atlas.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMessage && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleRegister} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Student Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kasun Chamara Perera"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Calling Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kasun"
                    value={formData.callingName}
                    onChange={(e) => setFormData({ ...formData, callingName: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Phone *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="07X XXXXXXX"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className={`w-full px-3 py-2 text-sm rounded-lg focus:outline-none transition-all ${
                      formData.phone.trim().length > 0 && !isValidSriLankanPhone(formData.phone)
                        ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                        : isValidSriLankanPhone(formData.phone)
                        ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                        : "bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500/20"
                    }`}
                  />
                  {formData.phone.trim().length > 0 && !isValidSriLankanPhone(formData.phone) && (
                    <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      Must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567 or 0112345678)
                    </p>
                  )}
                  {isValidSriLankanPhone(formData.phone) && (
                    <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      Valid phone number format
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NIC / Birth Certificate
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 200112345678"
                    value={formData.nic}
                    onChange={(e) => setFormData({ ...formData, nic: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Phone
                  </label>
                  <input
                    type="text"
                    placeholder="07X XXXXXXX"
                    value={formData.whatsappPhone}
                    onChange={(e) => setFormData({ ...formData, whatsappPhone: e.target.value })}
                    className={`w-full px-3 py-2 text-sm rounded-lg focus:outline-none transition-all ${
                      (formData.whatsappPhone || "").trim().length > 0 && !isValidSriLankanPhone(formData.whatsappPhone || "")
                        ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                        : (formData.whatsappPhone || "").trim().length > 0 && isValidSriLankanPhone(formData.whatsappPhone || "")
                        ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                        : "bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500/20"
                    }`}
                  />
                  {(formData.whatsappPhone || "").trim().length > 0 && !isValidSriLankanPhone(formData.whatsappPhone || "") && (
                    <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      Must be a valid 10-digit number (e.g. 0771234567)
                    </p>
                  )}
                  {(formData.whatsappPhone || "").trim().length > 0 && isValidSriLankanPhone(formData.whatsappPhone || "") && (
                    <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      Valid phone number format
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian Name
                  </label>
                  <input
                    type="text"
                    placeholder="Parent / Guardian"
                    value={formData.guardianName}
                    onChange={(e) => setFormData({ ...formData, guardianName: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian Phone
                  </label>
                  <input
                    type="text"
                    placeholder="Emergency Contact (07XXXXXXXX)"
                    value={formData.guardianPhone}
                    onChange={(e) => setFormData({ ...formData, guardianPhone: e.target.value })}
                    className={`w-full px-3 py-2 text-xs rounded-lg focus:outline-none transition-all ${
                      (formData.guardianPhone || "").trim().length > 0 && !isValidSriLankanPhone(formData.guardianPhone || "")
                        ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                        : (formData.guardianPhone || "").trim().length > 0 && isValidSriLankanPhone(formData.guardianPhone || "")
                        ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                        : "bg-slate-50 border border-slate-200 focus:outline-none"
                    }`}
                  />
                  {(formData.guardianPhone || "").trim().length > 0 && !isValidSriLankanPhone(formData.guardianPhone || "") && (
                    <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      Must be a valid 10-digit number (e.g. 0771234567)
                    </p>
                  )}
                  {(formData.guardianPhone || "").trim().length > 0 && isValidSriLankanPhone(formData.guardianPhone || "") && (
                    <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      Valid phone number format
                    </p>
                  )}
                </div>
              </div>

              {/* Cohort & Session Group Assignment */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Cohort & Weekend Session Assignment
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Target Cohort *</label>
                    <select
                      value={formData.cohortId}
                      onChange={(e) => handleCohortChange(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
                    >
                      {cohorts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.cohortCode} ({c.courseTitle})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Weekend Class Slot *
                    </label>
                    <select
                      value={formData.sessionGroupId}
                      onChange={(e) =>
                        setFormData({ ...formData, sessionGroupId: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
                    >
                      {availableSessionsForCohort.length === 0 ? (
                        <option value="">No sessions configured for cohort</option>
                      ) : (
                        availableSessionsForCohort.map((s) => {
                          const isFull = s.enrolledCount >= s.capacity;
                          return (
                            <option
                              key={s.id}
                              value={s.id}
                              disabled={isFull}
                              className={isFull ? "text-rose-500" : ""}
                            >
                              {s.dayOfWeek} ({s.startTime} - {s.endTime}) — {s.enrolledCount}/
                              {s.capacity} seats {isFull ? "(FULL)" : ""}
                            </option>
                          );
                        })
                      )}
                    </select>
                  </div>
                </div>
              </div>

              {/* Fee Structure Setup */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2.5">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Course Fee Agreement & Down Payment
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">Full Course Fee</label>
                    <input
                      type="number"
                      value={formData.courseFullFee}
                      onChange={(e) =>
                        setFormData({ ...formData, courseFullFee: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">Down Payment</label>
                    <input
                      type="number"
                      value={formData.initialDownPayment}
                      onChange={(e) =>
                        setFormData({ ...formData, initialDownPayment: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-bold text-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">Cert Fee</label>
                    <input
                      type="number"
                      value={formData.certificationFee}
                      onChange={(e) =>
                        setFormData({ ...formData, certificationFee: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="text-xs text-slate-600 flex justify-between pt-1.5 border-t border-slate-200">
                  <span>Initial Balance to Pay:</span>
                  <span className="font-bold text-indigo-700">
                    {formatLKR(Math.max(0, formData.courseFullFee - formData.initialDownPayment))}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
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
                  className="px-5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {submitting ? "Saving to MongoDB..." : "Confirm & Register"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {isEditModalOpen && activeStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Student: {activeStudent.studentNumber}
                </h2>
                <p className="text-xs text-slate-500">Update contact, batch assignment, and fee terms.</p>
              </div>
              <button
                onClick={() => {
                  setIsEditModalOpen(false);
                  setActiveStudent(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMessage && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleUpdateStudent} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Student Name *
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.fullName}
                  onChange={(e) => setEditFormData({ ...editFormData, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Calling Name
                  </label>
                  <input
                    type="text"
                    value={editFormData.callingName}
                    onChange={(e) => setEditFormData({ ...editFormData, callingName: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Phone *
                  </label>
                  <input
                    type="text"
                    required
                    value={editFormData.phone}
                    onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                    className={`w-full px-3 py-2 text-sm rounded-lg focus:outline-none transition-all ${
                      editFormData.phone.trim().length > 0 && !isValidSriLankanPhone(editFormData.phone)
                        ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                        : isValidSriLankanPhone(editFormData.phone)
                        ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                        : "bg-slate-50 border border-slate-200 focus:outline-none"
                    }`}
                  />
                  {editFormData.phone.trim().length > 0 && !isValidSriLankanPhone(editFormData.phone) && (
                    <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      Must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567 or 0112345678)
                    </p>
                  )}
                  {isValidSriLankanPhone(editFormData.phone) && (
                    <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      Valid phone format
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NIC / Birth Certificate
                  </label>
                  <input
                    type="text"
                    value={editFormData.nic}
                    onChange={(e) => setEditFormData({ ...editFormData, nic: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Phone
                  </label>
                  <input
                    type="text"
                    placeholder="07X XXXXXXX"
                    value={editFormData.whatsappPhone}
                    onChange={(e) => setEditFormData({ ...editFormData, whatsappPhone: e.target.value })}
                    className={`w-full px-3 py-2 text-sm rounded-lg focus:outline-none transition-all ${
                      (editFormData.whatsappPhone || "").trim().length > 0 && !isValidSriLankanPhone(editFormData.whatsappPhone || "")
                        ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                        : (editFormData.whatsappPhone || "").trim().length > 0 && isValidSriLankanPhone(editFormData.whatsappPhone || "")
                        ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                        : "bg-slate-50 border border-slate-200 focus:outline-none"
                    }`}
                  />
                  {(editFormData.whatsappPhone || "").trim().length > 0 && !isValidSriLankanPhone(editFormData.whatsappPhone || "") && (
                    <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      Must be a valid 10-digit number (e.g. 0771234567)
                    </p>
                  )}
                  {(editFormData.whatsappPhone || "").trim().length > 0 && isValidSriLankanPhone(editFormData.whatsappPhone || "") && (
                    <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      Valid phone format
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian Name
                  </label>
                  <input
                    type="text"
                    value={editFormData.guardianName}
                    onChange={(e) => setEditFormData({ ...editFormData, guardianName: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian Phone
                  </label>
                  <input
                    type="text"
                    placeholder="Emergency Contact (07XXXXXXXX)"
                    value={editFormData.guardianPhone}
                    onChange={(e) => setEditFormData({ ...editFormData, guardianPhone: e.target.value })}
                    className={`w-full px-3 py-2 text-xs rounded-lg focus:outline-none transition-all ${
                      (editFormData.guardianPhone || "").trim().length > 0 && !isValidSriLankanPhone(editFormData.guardianPhone || "")
                        ? "bg-rose-50/50 border border-rose-400 text-rose-900 focus:ring-2 focus:ring-rose-500/20"
                        : (editFormData.guardianPhone || "").trim().length > 0 && isValidSriLankanPhone(editFormData.guardianPhone || "")
                        ? "bg-emerald-50/30 border border-emerald-400 text-slate-900 focus:ring-2 focus:ring-emerald-500/20"
                        : "bg-slate-50 border border-slate-200 focus:outline-none"
                    }`}
                  />
                  {(editFormData.guardianPhone || "").trim().length > 0 && !isValidSriLankanPhone(editFormData.guardianPhone || "") && (
                    <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      Must be a valid 10-digit number (e.g. 0771234567)
                    </p>
                  )}
                  {(editFormData.guardianPhone || "").trim().length > 0 && isValidSriLankanPhone(editFormData.guardianPhone || "") && (
                    <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      Valid phone format
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Enrollment Status
                </label>
                <select
                  value={editFormData.status}
                  onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none capitalize"
                >
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="completed">Completed</option>
                  <option value="withdrawn">Withdrawn</option>
                </select>
              </div>

              {/* Cohort & Session Group Assignment */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Cohort & Weekend Session Assignment
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Target Cohort *</label>
                    <select
                      value={editFormData.cohortId}
                      onChange={(e) => handleEditCohortChange(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
                    >
                      {cohorts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.cohortCode} ({c.courseTitle})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Weekend Class Slot *
                    </label>
                    <select
                      value={editFormData.sessionGroupId}
                      onChange={(e) =>
                        setEditFormData({ ...editFormData, sessionGroupId: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
                    >
                      {availableSessionsForEditCohort.map((s) => {
                        const isCurrent = s.id === activeStudent.sessionId;
                        const isFull = !isCurrent && s.enrolledCount >= s.capacity;
                        return (
                          <option
                            key={s.id}
                            value={s.id}
                            disabled={isFull}
                            className={isFull ? "text-rose-500" : ""}
                          >
                            {s.dayOfWeek} ({s.startTime} - {s.endTime}) — {s.enrolledCount}/
                            {s.capacity} {isFull ? "(FULL)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              </div>

              {/* Fee Structure */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2.5">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Course Fee Agreement
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">Full Course Fee</label>
                    <input
                      type="number"
                      value={editFormData.courseFullFee}
                      onChange={(e) =>
                        setEditFormData({ ...editFormData, courseFullFee: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">Cert Fee</label>
                    <input
                      type="number"
                      value={editFormData.certificationFee}
                      onChange={(e) =>
                        setEditFormData({ ...editFormData, certificationFee: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setActiveStudent(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setActiveStudent(null);
        }}
        onConfirm={handleDeleteStudent}
        title="Delete Student Record"
        itemName={activeStudent ? `${activeStudent.fullName} (${activeStudent.studentNumber})` : ""}
        itemType="student"
        warningNote="This will remove the student profile and their active enrollment. Payment history and audit logs will be preserved safely."
        isDeleting={deleting}
      />
    </div>
  );
}
