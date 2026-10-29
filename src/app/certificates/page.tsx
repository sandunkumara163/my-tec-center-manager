"use client";

import { useState, useEffect } from "react";
import { useRole } from "@/components/layout/AppShell";
import { formatLKR, formatDate } from "@/lib/utils";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { DatePicker } from "@/components/ui/DatePicker";
import {
  Award,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Printer,
  Download,
  FileCheck,
  AlertCircle,
  Loader2,
  X,
  Sparkles,
  Edit2,
  Trash2,
  Plus,
  UserCheck,
} from "lucide-react";
import { CertificateStatus } from "@/types";

interface LiveCertificateItem {
  id: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  phone: string;
  cohortId: string;
  cohortCode: string;
  courseTitle?: string;
  certificateRecordId?: string | null;
  certificateNumber: string | null;
  issueDate: string | null;
  status: CertificateStatus;
  remarks?: string;
  eligibilityCheck: {
    examPassed: boolean;
    courseFeeSettled: boolean;
    certFeePaid: boolean;
    isEligible: boolean;
  };
  feeSummary: {
    courseBalance: number;
    certFeePaid: boolean;
  };
}

interface StudentOption {
  id: string;
  fullName: string;
  studentNumber: string;
  cohortId?: string;
  cohortCode?: string;
}

interface CohortOption {
  id: string;
  cohortCode: string;
  courseTitle: string;
}

export default function CertificatesPage() {
  const { role } = useRole();
  const [certificates, setCertificates] = useState<LiveCertificateItem[]>([]);
  const [allStudents, setAllStudents] = useState<StudentOption[]>([]);
  const [allCohorts, setAllCohorts] = useState<CohortOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Issue / Add Certificate Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCert, setSelectedCert] = useState<LiveCertificateItem | null>(null);
  const [issueForm, setIssueForm] = useState({
    studentId: "",
    cohortId: "",
    certificateNumber: "",
    issueDate: new Date().toISOString().split("T")[0],
    status: "issued" as CertificateStatus,
    remarks: "",
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  // Edit Certificate Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedCertToEdit, setSelectedCertToEdit] = useState<LiveCertificateItem | null>(null);
  const [editForm, setEditForm] = useState({
    certificateNumber: "",
    issueDate: new Date().toISOString().split("T")[0],
    status: "issued" as CertificateStatus,
    remarks: "",
  });

  // Delete Certificate Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [certToDelete, setCertToDelete] = useState<LiveCertificateItem | null>(null);

  // Print Preview Modal State
  const [printCert, setPrintCert] = useState<LiveCertificateItem | null>(null);
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [savePdfMessage, setSavePdfMessage] = useState<string | null>(null);

  const handlePrint = () => {
    if (typeof window !== "undefined" && window.electronAPI && typeof window.electronAPI.print === "function") {
      window.electronAPI.print({ landscape: true, pageSize: "A4" });
    } else {
      window.print();
    }
  };

  const handleSavePDF = async () => {
    if (!printCert) return;
    setIsSavingPdf(true);
    setSavePdfMessage(null);
    try {
      if (typeof window !== "undefined" && window.electronAPI && typeof window.electronAPI.savePDF === "function") {
        const cleanName = printCert.studentName.replace(/[^a-zA-Z0-9_-]/g, "_");
        const defaultFilename = `Certificate_${cleanName}_${printCert.certificateNumber || "MYTEC"}.pdf`;
        const res = await window.electronAPI.savePDF({
          filename: defaultFilename,
          landscape: true,
          pageSize: "A4",
        });
        if (res.success) {
          setSavePdfMessage(`Certificate PDF saved successfully to: ${res.filePath}`);
          setTimeout(() => setSavePdfMessage(null), 6000);
        } else if (res.error) {
          alert(`Could not save PDF: ${res.error}`);
        }
      } else {
        window.print();
      }
    } catch (err: any) {
      console.error("Save PDF error:", err);
      alert("Error saving PDF: " + err.message);
    } finally {
      setIsSavingPdf(false);
    }
  };

  const fetchCertificates = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      if (search) queryParams.set("search", search);
      if (statusFilter !== "all") queryParams.set("status", statusFilter);

      const res = await fetch(`/api/certificates?${queryParams.toString()}`);
      const data = await res.json();
      if (data.success) {
        setCertificates(data.certificates || []);
      }
    } catch (err) {
      console.error("Failed to load certificates:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchLookupData = async () => {
    try {
      const [stuRes, cohRes] = await Promise.all([
        fetch("/api/students"),
        fetch("/api/cohorts"),
      ]);
      const stuData = await stuRes.json();
      const cohData = await cohRes.json();

      if (stuData.success && stuData.students) {
        setAllStudents(
          stuData.students.map((s: any) => ({
            id: s.id,
            fullName: s.fullName,
            studentNumber: s.studentNumber,
            cohortId: s.cohortId,
            cohortCode: s.cohortCode,
          }))
        );
      }

      if (cohData.success && cohData.cohorts) {
        setAllCohorts(
          cohData.cohorts.map((c: any) => ({
            id: c.id,
            cohortCode: c.cohortCode,
            courseTitle: c.courseTitle,
          }))
        );
      }
    } catch (err) {
      console.error("Failed to load lookup data:", err);
    }
  };

  useEffect(() => {
    fetchLookupData();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCertificates();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  // Open Issue Modal from Top Header (+ Issue / Add Certificate)
  const handleOpenNewCertModal = () => {
    setSelectedCert(null);
    const defaultStudent = allStudents[0];
    const defaultCohort = allCohorts[0];
    const currentYear = new Date().getFullYear();
    const cohortCode = defaultStudent?.cohortCode || defaultCohort?.cohortCode || "MYTEC";
    const suggested = `MYTEC-${cohortCode}-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;

    setIssueForm({
      studentId: defaultStudent ? defaultStudent.id : "",
      cohortId: defaultStudent?.cohortId || (defaultCohort ? defaultCohort.id : ""),
      certificateNumber: suggested,
      issueDate: new Date().toISOString().split("T")[0],
      status: "issued",
      remarks: "",
    });
    setIsModalOpen(true);
  };

  // Open Issue Modal for specific student in table
  const handleOpenIssueModal = (cert: LiveCertificateItem) => {
    setSelectedCert(cert);
    const currentYear = new Date().getFullYear();
    const suggested = `MYTEC-${cert.cohortCode}-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;

    setIssueForm({
      studentId: cert.studentId,
      cohortId: cert.cohortId,
      certificateNumber: cert.certificateNumber || suggested,
      issueDate: cert.issueDate || new Date().toISOString().split("T")[0],
      status: "issued",
      remarks: cert.remarks || "",
    });
    setIsModalOpen(true);
  };

  // When student selection changes in manual issue modal
  const handleStudentSelectChange = (studentId: string) => {
    const stu = allStudents.find((s) => s.id === studentId);
    const currentYear = new Date().getFullYear();
    const cohortCode = stu?.cohortCode || "MYTEC";
    const suggested = `MYTEC-${cohortCode}-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;

    setIssueForm((prev) => ({
      ...prev,
      studentId,
      cohortId: stu?.cohortId || prev.cohortId,
      certificateNumber: prev.certificateNumber || suggested,
    }));
  };

  // Submit Issue Certificate
  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueForm.studentId || !issueForm.cohortId) {
      alert("Please select both a student and a cohort.");
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch("/api/certificates/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: issueForm.studentId,
          cohortId: issueForm.cohortId,
          certificateNumber: issueForm.certificateNumber,
          issueDate: issueForm.issueDate,
          status: issueForm.status,
          remarks: issueForm.remarks,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to issue certificate");

      setFeedback(data.message || "Certificate successfully recorded!");
      setIsModalOpen(false);
      setSelectedCert(null);
      fetchCertificates();
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Open Edit Modal for existing certificate record
  const handleOpenEditModal = (cert: LiveCertificateItem) => {
    setSelectedCertToEdit(cert);
    setEditForm({
      certificateNumber: cert.certificateNumber || "",
      issueDate: cert.issueDate || new Date().toISOString().split("T")[0],
      status: cert.status,
      remarks: cert.remarks || "",
    });
    setIsEditModalOpen(true);
  };

  // Submit Edit Certificate
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCertToEdit) return;
    setSubmitting(true);

    const targetId = selectedCertToEdit.certificateRecordId || selectedCertToEdit.id;

    try {
      const res = await fetch(`/api/certificates/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificateNumber: editForm.certificateNumber,
          issueDate: editForm.issueDate,
          status: editForm.status,
          remarks: editForm.remarks,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update certificate");

      setFeedback(data.message || "Certificate record updated successfully!");
      setIsEditModalOpen(false);
      setSelectedCertToEdit(null);
      fetchCertificates();
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Confirm Delete Certificate
  const handleConfirmDelete = async () => {
    if (!certToDelete) return;
    setDeleting(true);

    const targetId = certToDelete.certificateRecordId || certToDelete.id;

    try {
      const res = await fetch(`/api/certificates/${targetId}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete certificate record");

      setFeedback(data.message || "Certificate record deleted successfully!");
      setIsDeleteModalOpen(false);
      setCertToDelete(null);
      fetchCertificates();
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      alert(err.message);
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
            <h1 className="text-2xl font-bold text-slate-900">Certificate Issue Tracker</h1>
            <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
              Live Database
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Automated eligibility verification (Exam Passed + Course Fee Settled + Certification Fee Paid).
          </p>
        </div>
        {role === "admin" && (
          <button
            onClick={handleOpenNewCertModal}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs sm:text-sm font-semibold transition-all shadow-xs flex items-center gap-2 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Issue / Add Certificate
          </button>
        )}
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Eligibility Criteria Banner */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
            <FileCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900 text-sm">Automated 3-Step Eligibility Rules:</span>
            <div className="flex flex-wrap items-center gap-3 mt-1 text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> 1. Final Assessment Passed (≥50%)
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> 2. Course Fee Fully Settled (Balance = 0)
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> 3. Certification Fee Settled
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by student, TEC ID, or serial #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5" />
            <span>Status:</span>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="issued">Issued</option>
            <option value="eligible">Eligible (Ready to Issue)</option>
            <option value="prepared">Prepared</option>
            <option value="not_eligible">Not Eligible</option>
            <option value="reprint_requested">Reprint Requested</option>
          </select>
        </div>
      </div>

      {/* Certificates Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500 tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Student Details</th>
                <th className="px-4 py-3.5">Cohort</th>
                <th className="px-4 py-3.5 text-center">Automated Eligibility Verification</th>
                <th className="px-4 py-3.5 text-center">Certificate Serial #</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-4 py-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                    <span>Evaluating certificate eligibility from MongoDB Atlas...</span>
                  </td>
                </tr>
              ) : certificates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                    <Award className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-700">No student certificate records found</p>
                    {role === "admin" && (
                      <button
                        onClick={handleOpenNewCertModal}
                        className="mt-3 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Issue First Certificate
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                certificates.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{c.studentName}</p>
                      <span className="text-xs font-mono text-slate-400">{c.studentNumber}</span>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700 text-xs">{c.cohortCode}</td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="inline-flex items-center justify-center gap-3 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            c.eligibilityCheck.examPassed ? "text-emerald-600" : "text-rose-500"
                          }`}
                          title={c.eligibilityCheck.examPassed ? "Passed Final Assessment" : "Exam Not Passed"}
                        >
                          {c.eligibilityCheck.examPassed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          Exam
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            c.eligibilityCheck.courseFeeSettled ? "text-emerald-600" : "text-rose-500"
                          }`}
                          title={
                            c.eligibilityCheck.courseFeeSettled
                              ? "Course Balance Settled (0)"
                              : `Course Balance Pending: ${formatLKR(c.feeSummary.courseBalance)}`
                          }
                        >
                          {c.eligibilityCheck.courseFeeSettled ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          Full Fee
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            c.eligibilityCheck.certFeePaid ? "text-emerald-600" : "text-rose-500"
                          }`}
                          title={c.eligibilityCheck.certFeePaid ? "Certification Fee Paid" : "Cert Fee Unpaid"}
                        >
                          {c.eligibilityCheck.certFeePaid ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          Cert Fee
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-800">
                      {c.certificateNumber ? (
                        <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {c.certificateNumber}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal italic">Not assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded capitalize ${
                          c.status === "issued"
                            ? "bg-emerald-50 text-emerald-700"
                            : c.status === "eligible"
                            ? "bg-blue-50 text-blue-700 ring-1 ring-blue-300"
                            : c.status === "prepared"
                            ? "bg-purple-50 text-purple-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {c.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5 justify-center">
                        {c.certificateRecordId ? (
                          <>
                            {c.status === "issued" && (
                              <button
                                onClick={() => setPrintCert(c)}
                                className="p-1.5 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors border border-indigo-100 shadow-2xs flex items-center gap-1 font-semibold text-xs px-2"
                                title="View, Print A4 Landscape or Save as PDF"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Print / PDF</span>
                              </button>
                            )}
                            {role === "admin" && (
                              <>
                                <button
                                  onClick={() => handleOpenEditModal(c)}
                                  className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                                  title="Edit Certificate Details"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    setCertToDelete(c);
                                    setIsDeleteModalOpen(true);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                  title="Delete Certificate Record"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </>
                        ) : role === "admin" ? (
                          <button
                            onClick={() => handleOpenIssueModal(c)}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors border bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 flex items-center gap-1 shadow-2xs"
                            title="Create and issue certificate record for this student"
                          >
                            <Award className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Issue / Add Cert</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium italic">Pending Issue</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Issue / Add Certificate Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {selectedCert ? "Issue Student Certificate" : "Issue / Record New Certificate"}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedCert ? (
                    <>
                      Student: <strong>{selectedCert.studentName}</strong> ({selectedCert.studentNumber})
                    </>
                  ) : (
                    "Select an enrolled student to issue an official certificate."
                  )}
                </p>
              </div>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setSelectedCert(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleIssueSubmit} className="mt-4 space-y-3.5">
              {!selectedCert && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Student *
                  </label>
                  <select
                    required
                    value={issueForm.studentId}
                    onChange={(e) => handleStudentSelectChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {allStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.studentNumber}) {s.cohortCode ? `[${s.cohortCode}]` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!selectedCert && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Cohort *
                  </label>
                  <select
                    required
                    value={issueForm.cohortId}
                    onChange={(e) => setIssueForm({ ...issueForm, cohortId: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {allCohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.cohortCode} - {c.courseTitle}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Certificate Serial Number *
                </label>
                <input
                  type="text"
                  required
                  value={issueForm.certificateNumber}
                  onChange={(e) =>
                    setIssueForm({ ...issueForm, certificateNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs font-mono font-semibold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <DatePicker
                  label="Issue Date"
                  required
                  value={issueForm.issueDate}
                  onChange={(d) => setIssueForm({ ...issueForm, issueDate: d })}
                />
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status *
                  </label>
                  <select
                    value={issueForm.status}
                    onChange={(e) =>
                      setIssueForm({
                        ...issueForm,
                        status: e.target.value as CertificateStatus,
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none capitalize font-semibold"
                  >
                    <option value="issued">Issued</option>
                    <option value="prepared">Prepared</option>
                    <option value="eligible">Eligible</option>
                    <option value="reprint_requested">Reprint Requested</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Remarks / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Eligible or administrative override."
                  value={issueForm.remarks}
                  onChange={(e) => setIssueForm({ ...issueForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              {selectedCert && !selectedCert.eligibilityCheck.isEligible && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>Admin Notice:</strong> This student has not met all 3 criteria yet (e.g. pending exam or pending fee balance). Proceeding will register an administrative override.
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setSelectedCert(null);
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
                  {submitting ? "Saving..." : "Confirm & Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Certificate Modal */}
      {isEditModalOpen && selectedCertToEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">Edit Certificate Record</h2>
                <p className="text-xs text-slate-500">
                  Student: <strong>{selectedCertToEdit.studentName}</strong> ({selectedCertToEdit.studentNumber})
                </p>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Certificate Serial Number *
                </label>
                <input
                  type="text"
                  required
                  value={editForm.certificateNumber}
                  onChange={(e) => setEditForm({ ...editForm, certificateNumber: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono font-semibold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <DatePicker
                label="Issue Date"
                required
                value={editForm.issueDate}
                onChange={(d) => setEditForm({ ...editForm, issueDate: d })}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Certificate Status *
                </label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm({ ...editForm, status: e.target.value as CertificateStatus })
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none capitalize font-semibold"
                >
                  <option value="issued">Issued</option>
                  <option value="prepared">Prepared</option>
                  <option value="eligible">Eligible</option>
                  <option value="not_eligible">Not Eligible</option>
                  <option value="reprint_requested">Reprint Requested</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Remarks / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Certificate reprinted upon request."
                  value={editForm.remarks}
                  onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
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
                  {submitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Certificate Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setCertToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Delete Certificate Record"
        itemName={certToDelete ? `Certificate #${certToDelete.certificateNumber || "N/A"} (${certToDelete.studentName})` : ""}
        itemType="certificate record"
        warningNote="This will permanently remove the issued certificate record and reset the student's issuance status."
        isDeleting={deleting}
      />

      {/* Certificate Print Preview & Export Modal */}
      {printCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto print:p-0 print:m-0 print:bg-transparent print:static print:block">
          <div className="bg-slate-100 rounded-2xl max-w-5xl w-full p-4 sm:p-6 shadow-2xl border border-slate-300 relative my-auto print:p-0 print:m-0 print:border-none print:shadow-none print:bg-transparent print:max-w-none print:w-auto print:static">
            
            {/* Modal Top Control Bar (Hidden on print) */}
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-slate-200 gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Official Certificate Preview & Export
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {printCert.studentName} ({printCert.studentNumber}) • Serial: {printCert.certificateNumber || "Pending"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden md:inline-block px-2.5 py-1.5 bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold rounded-xl">
                  A4 Landscape (297 × 210 mm)
                </span>

                <button
                  type="button"
                  onClick={handleSavePDF}
                  disabled={isSavingPdf}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                  title="Direct high-resolution vector PDF export to Downloads"
                >
                  {isSavingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Save as PDF
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                  title="Print to Physical Printer or Microsoft Print to PDF"
                >
                  <Printer className="w-4 h-4" />
                  Print Certificate
                </button>

                <button
                  type="button"
                  onClick={() => setPrintCert(null)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                  title="Close Preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {savePdfMessage && (
              <div className="no-print mb-3 px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{savePdfMessage}</span>
              </div>
            )}

            {/* The Printable Certificate Container */}
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden print:border-none print:shadow-none print:rounded-none">
              <div
                id="printable-certificate"
                className="w-full bg-white relative text-slate-900 flex flex-col justify-between p-6 sm:p-8 aspect-[1.414/1] max-w-4xl mx-auto print:max-w-none print:aspect-auto"
              >
                {/* Outer Double Frame */}
                <div className="border-[4px] border-slate-900 h-full p-1.5 relative flex flex-col justify-between bg-white">
                  <div className="border-2 border-amber-600/70 h-full p-4 sm:p-6 flex flex-col justify-between relative bg-gradient-to-b from-amber-50/10 via-white to-amber-50/15">
                    
                    {/* Antique Gold Corner Ornaments */}
                    <div className="absolute top-1 left-1 w-6 h-6 border-t-2 border-l-2 border-amber-600 pointer-events-none"></div>
                    <div className="absolute top-1 right-1 w-6 h-6 border-t-2 border-r-2 border-amber-600 pointer-events-none"></div>
                    <div className="absolute bottom-1 left-1 w-6 h-6 border-b-2 border-l-2 border-amber-600 pointer-events-none"></div>
                    <div className="absolute bottom-1 right-1 w-6 h-6 border-b-2 border-r-2 border-amber-600 pointer-events-none"></div>

                    {/* Subtle Center Watermark */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.035]">
                      <div className="w-72 h-72 sm:w-80 sm:h-80 rounded-full border-[14px] border-slate-900 flex flex-col items-center justify-center text-center">
                        <Award className="w-28 h-28 text-slate-900" />
                        <span className="font-serif font-black text-2xl tracking-widest text-slate-900 mt-1">MY TEC</span>
                      </div>
                    </div>

                    {/* Header: Institute Identification */}
                    <div className="text-center relative z-10">
                      <div className="flex items-center justify-center gap-2 mb-1">
                        <div className="h-[1px] w-10 sm:w-16 bg-amber-500/70"></div>
                        <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-white shadow-xs">
                          <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </div>
                        <div className="h-[1px] w-10 sm:w-16 bg-amber-500/70"></div>
                      </div>
                      <h2 className="text-base sm:text-2xl font-serif font-black tracking-[0.2em] text-slate-900 uppercase">
                        My TEC Learning Center
                      </h2>
                      <p className="text-[9px] sm:text-xs uppercase tracking-[0.25em] text-slate-500 font-semibold mt-0.5">
                        Institute of Applied Information Technology & Vocational Education
                      </p>
                      <div className="flex items-center justify-center gap-2 mt-1.5">
                        <div className="h-[1px] w-20 sm:w-32 bg-gradient-to-r from-transparent via-amber-500 to-transparent"></div>
                        <span className="text-amber-600 text-[8px] sm:text-[10px]">◆</span>
                        <div className="h-[1px] w-20 sm:w-32 bg-gradient-to-r from-transparent via-amber-500 to-transparent"></div>
                      </div>
                    </div>

                    {/* Body: Recipient & Award Citation */}
                    <div className="text-center my-auto py-1 sm:py-2 relative z-10">
                      <p className="text-[10px] sm:text-xs uppercase tracking-[0.25em] text-amber-700 font-bold">
                        Certificate of Completion & Excellence
                      </p>
                      <p className="text-[11px] sm:text-xs text-slate-500 italic mt-0.5 font-serif">
                        This is proudly conferred upon
                      </p>
                      <h3 className="text-xl sm:text-3xl font-bold text-slate-900 font-serif tracking-wide mt-1 sm:mt-2">
                        {printCert.studentName}
                      </h3>
                      <div className="h-[1.5px] w-40 sm:w-56 bg-gradient-to-r from-transparent via-amber-500 to-transparent mx-auto mt-1 mb-1.5"></div>
                      <p className="text-[10px] sm:text-xs text-slate-500 font-mono tracking-wider font-semibold">
                        STUDENT REGISTRATION ID: {printCert.studentNumber}
                      </p>

                      <p className="text-[11px] sm:text-xs text-slate-600 max-w-xl mx-auto leading-relaxed mt-2 sm:mt-3">
                        For successfully fulfilling all prescribed curricula, laboratory coursework, and practical evaluations required for the program in
                      </p>

                      <div className="my-1.5 sm:my-2">
                        <p className="text-xs sm:text-base font-bold text-indigo-950 font-serif tracking-wide">
                          {printCert.courseTitle || "Applied Information & Communication Technology"}
                        </p>
                        <span className="inline-block bg-slate-100 border border-slate-200 text-slate-700 text-[9px] sm:text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md mt-0.5">
                          Intake Cohort: {printCert.cohortCode}
                        </span>
                      </div>

                      <p className="text-[9px] sm:text-[11px] text-slate-500 italic">
                        with all rights, honors, and privileges appertaining thereto.
                      </p>
                    </div>

                    {/* Footer: Serial, Gold Seal, and Signatures */}
                    <div className="pt-2 sm:pt-4 border-t border-slate-200/80 flex items-end justify-between relative z-10 text-xs">
                      {/* Left Column: Credential Verification */}
                      <div className="text-left font-mono space-y-0.5">
                        <p className="text-[8px] sm:text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                          Certificate Serial #
                        </p>
                        <p className="text-[10px] sm:text-xs font-bold text-slate-800 tracking-wider">
                          {printCert.certificateNumber || "MYTEC-VERIFIED"}
                        </p>
                        <p className="text-[8px] sm:text-[9px] uppercase tracking-wider text-slate-400 font-bold mt-1 sm:mt-1.5">
                          Date of Issuance
                        </p>
                        <p className="text-[10px] sm:text-xs font-semibold text-slate-800">
                          {printCert.issueDate ? formatDate(printCert.issueDate) : formatDate(new Date())}
                        </p>
                      </div>

                      {/* Center Column: Official Gold Foil Seal */}
                      <div className="text-center flex flex-col items-center">
                        <div className="w-14 h-14 sm:w-18 sm:h-18 rounded-full border border-amber-600/70 p-0.5 bg-gradient-to-br from-amber-100 via-amber-200 to-amber-400 shadow-xs flex flex-col items-center justify-center relative">
                          <Award className="w-4 h-4 sm:w-5 sm:h-5 text-amber-800" />
                          <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-wider text-amber-900 mt-0.5">
                            Official Seal
                          </span>
                          <span className="text-[5px] sm:text-[6px] font-bold text-amber-800">
                            MY TEC CENTER
                          </span>
                        </div>
                        <div className="flex gap-1 -mt-1 z-0">
                          <div className="w-2.5 h-4 bg-indigo-900 transform -rotate-12 rounded-b-xs"></div>
                          <div className="w-2.5 h-4 bg-amber-600 transform rotate-12 rounded-b-xs"></div>
                        </div>
                      </div>

                      {/* Right Column: Authorized Signatures */}
                      <div className="flex items-center gap-4 sm:gap-8">
                        <div className="text-center">
                          <div className="h-6 sm:h-7 flex items-end justify-center">
                            <span className="font-serif italic text-slate-400 text-[10px] sm:text-xs">Certified</span>
                          </div>
                          <div className="w-24 sm:w-32 border-t border-slate-800 mt-0.5"></div>
                          <p className="text-[8px] sm:text-[9px] font-bold text-slate-800 uppercase tracking-wider mt-0.5">
                            Course Coordinator
                          </p>
                          <p className="text-[7px] sm:text-[8px] text-slate-400">Head of Academics</p>
                        </div>

                        <div className="text-center">
                          <div className="h-6 sm:h-7 flex items-end justify-center">
                            <span className="font-serif italic text-slate-400 text-[10px] sm:text-xs">Authorized</span>
                          </div>
                          <div className="w-24 sm:w-32 border-t border-slate-800 mt-0.5"></div>
                          <p className="text-[8px] sm:text-[9px] font-bold text-slate-800 uppercase tracking-wider mt-0.5">
                            Managing Director
                          </p>
                          <p className="text-[7px] sm:text-[8px] text-slate-400">Center Principal</p>
                        </div>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}
      </div>
  );
}
