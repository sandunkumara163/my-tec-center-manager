"use client";

import { useState, useEffect } from "react";
import { useRole } from "@/components/layout/AppShell";
import { formatDate } from "@/lib/utils";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { DatePicker } from "@/components/ui/DatePicker";
import {
  GraduationCap,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Edit2,
  Trash2,
  Save,
  Loader2,
  X,
  AlertCircle,
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  UserPlus,
  RefreshCw,
  Users,
  BookOpen,
  FileSpreadsheet,
  Printer,
  Download,
  FileText,
  Award,
} from "lucide-react";
import { ExamStatus } from "@/types";

interface LiveExamResult {
  id: string;
  examId: string;
  title: string;
  cohortId: string;
  cohortCode: string;
  courseId: string;
  courseTitle: string;
  courseCode: string;
  date: string;
  maxMarks: number;
  passMarks: number;
  studentId: string;
  studentName: string;
  studentNumber: string;
  phone?: string;
  marks: number | null;
  status: ExamStatus;
  remarks: string;
}

interface ExamOption {
  id: string;
  title: string;
  cohortId: string;
  cohortCode: string;
  courseId?: string;
  courseTitle?: string;
  courseCode?: string;
  date: string;
  maxMarks: number;
  passMarks: number;
  candidateCount?: number;
  enrolledCohortCount?: number;
}

interface CohortOption {
  id: string;
  cohortCode: string;
  courseTitle: string;
  courseId?: string;
  enrolledCount?: number;
}

interface CourseOption {
  id: string;
  title: string;
  code: string;
}

interface StudentOption {
  id: string;
  fullName: string;
  studentNumber: string;
  cohortId?: string;
  cohortCode?: string;
}

export default function ExamsPage() {
  const { role } = useRole();
  const [results, setResults] = useState<LiveExamResult[]>([]);
  const [exams, setExams] = useState<ExamOption[]>([]);
  const [cohorts, setCohorts] = useState<CohortOption[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [syncingExamId, setSyncingExamId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [cohortFilter, setCohortFilter] = useState("all");
  const [examFilter, setExamFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showExamsList, setShowExamsList] = useState(false);

  // Printable Report Modal State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  // Individual Student Marksheet Modal State
  const [selectedStudentSlip, setSelectedStudentSlip] = useState<LiveExamResult | null>(null);

  // New Exam Form State
  const [examForm, setExamForm] = useState({
    cohortId: "",
    title: "",
    examDate: new Date().toISOString().split("T")[0],
    maxMarks: 100,
    passMarks: 50,
  });

  // Edit Exam Modal State
  const [isEditExamOpen, setIsEditExamOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamOption | null>(null);
  const [editExamForm, setEditExamForm] = useState({
    title: "",
    cohortId: "",
    examDate: "",
    maxMarks: 100,
    passMarks: 50,
  });

  // Delete Exam State
  const [isDeleteExamOpen, setIsDeleteExamOpen] = useState(false);
  const [examToDelete, setExamToDelete] = useState<ExamOption | null>(null);

  // Add Student Result Modal State
  const [isAddResultOpen, setIsAddResultOpen] = useState(false);
  const [addResultForm, setAddResultForm] = useState({
    examId: "",
    studentId: "",
    marks: "",
    status: "pass" as ExamStatus,
    remarks: "",
  });

  // Edit Result Modal State
  const [isEditResultOpen, setIsEditResultOpen] = useState(false);
  const [editingResult, setEditingResult] = useState<LiveExamResult | null>(null);
  const [editResultForm, setEditResultForm] = useState({
    marks: "",
    status: "pending" as ExamStatus,
    remarks: "",
  });

  // Delete Result State
  const [isDeleteResultOpen, setIsDeleteResultOpen] = useState(false);
  const [resultToDelete, setResultToDelete] = useState<LiveExamResult | null>(null);

  const fetchExamsAndResults = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      if (search) queryParams.set("search", search);
      if (courseFilter !== "all") queryParams.set("courseId", courseFilter);
      if (cohortFilter !== "all") queryParams.set("cohortId", cohortFilter);
      if (examFilter !== "all") queryParams.set("examId", examFilter);
      if (statusFilter !== "all") queryParams.set("status", statusFilter);

      const res = await fetch(`/api/exams?${queryParams.toString()}`);
      const data = await res.json();
      if (data.success) {
        setResults(data.results || []);
        setExams(data.exams || []);
        if (data.courses) setCourses(data.courses);
        if (data.exams && data.exams.length > 0 && !addResultForm.examId) {
          setAddResultForm((prev) => ({ ...prev, examId: data.exams[0].id }));
        }
      }
    } catch (err) {
      console.error("Failed to load exams:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCohortsAndCourses = async () => {
    try {
      const [cohRes, courseRes] = await Promise.all([
        fetch("/api/cohorts"),
        fetch("/api/courses"),
      ]);
      const cohData = await cohRes.json();
      const courseData = await courseRes.json();

      if (cohData.success && cohData.cohorts) {
        setCohorts(cohData.cohorts);
        if (cohData.cohorts.length > 0 && !examForm.cohortId) {
          setExamForm((prev) => ({ ...prev, cohortId: cohData.cohorts[0].id }));
        }
      }

      if (courseData.success && courseData.courses) {
        setCourses(
          courseData.courses.map((c: any) => ({
            id: c.id,
            title: c.title,
            code: c.code,
          }))
        );
      }
    } catch (err) {
      console.error("Failed to load cohorts & courses:", err);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await fetch("/api/students");
      const data = await res.json();
      if (data.success && data.students) {
        setStudents(
          data.students.map((s: any) => ({
            id: s.id,
            fullName: s.fullName,
            studentNumber: s.studentNumber,
            cohortId: s.cohortId,
            cohortCode: s.cohortCode,
          }))
        );
        if (data.students.length > 0 && !addResultForm.studentId) {
          setAddResultForm((prev) => ({ ...prev, studentId: data.students[0].id }));
        }
      }
    } catch (err) {
      console.error("Failed to load students:", err);
    }
  };

  useEffect(() => {
    fetchCohortsAndCourses();
    fetchStudents();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchExamsAndResults();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, courseFilter, cohortFilter, examFilter, statusFilter]);

  // Export Results to CSV
  const handleDownloadCSV = () => {
    if (results.length === 0) {
      alert("No assessment results available to export for the current filters.");
      return;
    }

    const headers = [
      "Student ID",
      "Student Name",
      "Contact Phone",
      "Course Title",
      "Course Code",
      "Cohort Code",
      "Exam Assessment",
      "Exam Date",
      "Marks Obtained",
      "Max Marks",
      "Pass Marks",
      "Result Status",
      "Remarks",
    ];

    const rows = results.map((r) => [
      `"${r.studentNumber}"`,
      `"${r.studentName.replace(/"/g, '""')}"`,
      `"${r.phone || ""}"`,
      `"${(r.courseTitle || "Course").replace(/"/g, '""')}"`,
      `"${r.courseCode || ""}"`,
      `"${r.cohortCode}"`,
      `"${r.title.replace(/"/g, '""')}"`,
      `"${r.date}"`,
      r.marks !== null ? r.marks : `"Pending"`,
      r.maxMarks,
      r.passMarks,
      `"${r.status.toUpperCase()}"`,
      `"${(r.remarks || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");

    const selectedCourseObj = courses.find((c) => c.id === courseFilter);
    const selectedExamObj = exams.find((e) => e.id === examFilter);
    const filterTag = selectedExamObj
      ? selectedExamObj.title.replace(/\s+/g, "_")
      : selectedCourseObj
      ? selectedCourseObj.code
      : "All_Exams";
    const dateStr = new Date().toISOString().split("T")[0];

    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `TEC_Exam_Results_${filterTag}_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Individual Student Marksheet to CSV
  const handleDownloadSingleStudentCSV = (slip: LiveExamResult) => {
    const calcGrade = (m: number | null) => {
      if (m === null) return "PENDING";
      if (m >= 75) return "DISTINCTION";
      if (m >= 65) return "MERIT";
      if (m >= 50) return "PASS";
      return "FAIL";
    };

    const lines = [
      ["MY TEC LEARNING CENTER - OFFICIAL STUDENT ASSESSMENT MARKSHEET"],
      ["Date Generated", new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })],
      [],
      ["--- STUDENT INFORMATION ---"],
      ["Student ID", `"${slip.studentNumber}"`],
      ["Student Full Name", `"${slip.studentName.replace(/"/g, '""')}"`],
      ["Contact Phone", `"${slip.phone || "N/A"}"`],
      [],
      ["--- ASSESSMENT INFORMATION ---"],
      ["Course Title", `"${(slip.courseTitle || "").replace(/"/g, '""')}"`],
      ["Course Code", `"${slip.courseCode || ""}"`],
      ["Cohort", `"${slip.cohortCode}"`],
      ["Assessment Title", `"${slip.title.replace(/"/g, '""')}"`],
      ["Examination Date", `"${slip.date}"`],
      [],
      ["--- EVALUATION & RESULTS ---"],
      ["Marks Obtained", slip.marks !== null ? slip.marks : "Pending"],
      ["Maximum Marks", slip.maxMarks],
      ["Pass Marks", slip.passMarks],
      ["Percentage", slip.marks !== null ? `${Math.round((slip.marks / slip.maxMarks) * 100)}%` : "Pending"],
      ["Result Status", slip.status.toUpperCase()],
      ["Grade Classification", calcGrade(slip.marks)],
      ["Examiner Remarks", `"${(slip.remarks || "Satisfactory completion").replace(/"/g, '""')}"`],
    ];

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      lines.map((row) => row.join(",")).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    const safeStudentName = slip.studentName.replace(/[^a-zA-Z0-9]/g, "_");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Marksheet_${slip.studentNumber}_${safeStudentName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Create New Exam
  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(examForm),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to schedule exam");

      setFeedback(`Exam "${examForm.title}" scheduled!`);
      setIsModalOpen(false);
      setExamForm((prev) => ({ ...prev, title: "" }));
      fetchExamsAndResults();
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Sync / Enroll Cohort Students into an Exam
  const handleSyncCohortStudents = async (examId: string) => {
    try {
      setSyncingExamId(examId);
      const res = await fetch(`/api/exams/${examId}/sync`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to sync cohort students");

      setFeedback(data.message);
      fetchExamsAndResults();
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSyncingExamId(null);
    }
  };

  // Add / Record Single Student Result
  const handleAddStudentResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addResultForm.examId || !addResultForm.studentId) {
      alert("Please select both an exam assessment and a student.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/exams/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId: addResultForm.examId,
          studentId: addResultForm.studentId,
          marks: addResultForm.marks.trim() === "" ? null : Number(addResultForm.marks),
          status: addResultForm.status,
          remarks: addResultForm.remarks,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record student result");

      setFeedback(data.message || "Student exam result recorded successfully!");
      setIsAddResultOpen(false);
      setAddResultForm((prev) => ({ ...prev, marks: "", remarks: "" }));
      fetchExamsAndResults();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Open Edit Exam Modal
  const handleOpenEditExam = (exam: ExamOption) => {
    setEditingExam(exam);
    setEditExamForm({
      title: exam.title,
      cohortId: exam.cohortId,
      examDate: exam.date || new Date().toISOString().split("T")[0],
      maxMarks: exam.maxMarks || 100,
      passMarks: exam.passMarks || 50,
    });
    setIsEditExamOpen(true);
  };

  // Submit Edit Exam
  const handleUpdateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExam) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/exams/${editingExam.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editExamForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update exam");

      setFeedback(`Exam "${editExamForm.title}" updated successfully!`);
      setIsEditExamOpen(false);
      setEditingExam(null);
      fetchExamsAndResults();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Exam
  const handleConfirmDeleteExam = async () => {
    if (!examToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/exams/${examToDelete.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete exam");

      setFeedback(`Exam "${examToDelete.title}" and candidate records deleted successfully!`);
      setIsDeleteExamOpen(false);
      setExamToDelete(null);
      fetchExamsAndResults();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setDeleting(false);
    }
  };

  // Quick Inline Update Marks
  const handleUpdateMarks = async (resultId: string, newMarks: string) => {
    try {
      setUpdatingId(resultId);
      const parsedMarks = newMarks.trim() === "" ? null : Number(newMarks);

      const res = await fetch("/api/exams/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resultId, marks: parsedMarks }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update marks");

      setResults((prev) =>
        prev.map((r) =>
          r.id === resultId
            ? { ...r, marks: data.result.marks, status: data.result.status }
            : r
        )
      );
    } catch (err: any) {
      alert(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  // Open Edit Result Modal
  const handleOpenEditResult = (result: LiveExamResult) => {
    setEditingResult(result);
    setEditResultForm({
      marks: result.marks !== null ? String(result.marks) : "",
      status: result.status,
      remarks: result.remarks || "",
    });
    setIsEditResultOpen(true);
  };

  // Submit Edit Result
  const handleUpdateResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingResult) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/exams/marks/${editingResult.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marks: editResultForm.marks.trim() === "" ? null : Number(editResultForm.marks),
          status: editResultForm.status,
          remarks: editResultForm.remarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update exam result");

      setFeedback(`Result for ${editingResult.studentName} updated successfully!`);
      setIsEditResultOpen(false);
      setEditingResult(null);
      fetchExamsAndResults();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Result Record
  const handleConfirmDeleteResult = async () => {
    if (!resultToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/exams/marks/${resultToDelete.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete exam result record");

      setFeedback(`Exam result record for "${resultToDelete.studentName}" deleted successfully!`);
      setIsDeleteResultOpen(false);
      setResultToDelete(null);
      fetchExamsAndResults();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const selectedCohortInfo = cohorts.find((c) => c.id === examForm.cohortId);
  const selectedCourseObj = courses.find((c) => c.id === courseFilter);
  const selectedExamObj = exams.find((e) => e.id === examFilter);

  // Summary stats for filtered results
  const totalCandidates = results.length;
  const passedCandidates = results.filter((r) => r.status === "pass").length;
  const failedCandidates = results.filter((r) => r.status === "fail").length;
  const pendingCandidates = results.filter((r) => r.status === "pending").length;
  const passRate = totalCandidates > 0 ? Math.round((passedCandidates / totalCandidates) * 100) : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Exams & Assessment Results</h1>
            <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
              Live Database
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Filter practical evaluations by Course & Exam, enter marks, and export official reports to PDF or CSV.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {role === "admin" && (
            <>
              <button
                onClick={() => setShowExamsList(!showExamsList)}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs sm:text-sm font-semibold transition-all border border-slate-200 flex items-center gap-1.5"
              >
                <Layers className="w-4 h-4 text-indigo-600" />
                Manage Exams ({exams.length})
                {showExamsList ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setIsAddResultOpen(true)}
                className="px-3 py-2 bg-white hover:bg-slate-50 text-indigo-700 border border-indigo-300 rounded-lg text-xs sm:text-sm font-semibold transition-all shadow-xs flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                Add Student Result
              </button>
              <button
                onClick={() => setIsModalOpen(true)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs sm:text-sm font-semibold transition-all shadow-xs flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Schedule New Exam
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Scheduled Exams Management Panel (Admin only) */}
      {role === "admin" && showExamsList && (
        <div className="bg-gradient-to-r from-indigo-50/40 via-white to-purple-50/30 p-5 rounded-2xl border border-indigo-100 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                Active Assessment Exams ({exams.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Edit metadata, sync candidate students from cohort, or delete scheduled assessments.
              </p>
            </div>
            <button
              onClick={() => setShowExamsList(false)}
              className="text-xs text-slate-400 hover:text-slate-600 font-semibold"
            >
              Close Panel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {exams.map((ex) => (
              <div
                key={ex.id}
                className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900 line-clamp-1">{ex.title}</h4>
                    <span className="text-xs font-mono font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 shrink-0">
                      {ex.cohortCode}
                    </span>
                  </div>
                  {ex.courseTitle && (
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">{ex.courseTitle}</p>
                  )}
                  <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {ex.date || "No date set"}
                    </span>
                    <span>•</span>
                    <span>
                      Pass: <strong className="text-emerald-600">{ex.passMarks}</strong> / {ex.maxMarks}
                    </span>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <span className="flex items-center gap-1 font-medium">
                      <Users className="w-3.5 h-3.5 text-indigo-500" />
                      Candidates: <strong>{ex.candidateCount ?? 0}</strong>
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      Cohort Enrolled: {ex.enrolledCohortCount ?? 0}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5 mt-3 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => handleSyncCohortStudents(ex.id)}
                    disabled={syncingExamId === ex.id}
                    className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors flex items-center gap-1 text-xs font-semibold disabled:opacity-50"
                    title="Pull/Sync all enrolled students from this cohort into exam"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${syncingExamId === ex.id ? "animate-spin" : ""}`}
                    />
                    <span>Sync Students</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditExam(ex)}
                      className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors flex items-center gap-1 text-xs font-semibold"
                      title="Edit Exam Assessment"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => {
                        setExamToDelete(ex);
                        setIsDeleteExamOpen(true);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors flex items-center gap-1 text-xs font-semibold"
                      title="Delete Exam Assessment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter and Export Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Search Box */}
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search student, TEC ID, exam..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Action Buttons: Export to CSV and Print / PDF Report */}
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <button
              onClick={handleDownloadCSV}
              disabled={results.length === 0}
              className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 disabled:opacity-50 shadow-2xs"
              title="Download filtered examination results as CSV spreadsheet"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Download CSV</span>
            </button>
            <button
              onClick={() => setIsReportModalOpen(true)}
              disabled={results.length === 0}
              className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 disabled:opacity-50 shadow-2xs"
              title="Open printable assessment grade sheet & PDF report"
            >
              <Printer className="w-3.5 h-3.5 text-indigo-600" />
              <span>Print / PDF Report</span>
            </button>
          </div>
        </div>

        {/* Multi-Filters: Course, Exam, Cohort, Result Status */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
          {/* 1. Course Filter */}
          <div className="flex items-center gap-1 text-xs text-slate-600">
            <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
            <span className="font-medium">Course:</span>
          </div>
          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setCohortFilter("all");
              setExamFilter("all");
            }}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none font-medium max-w-[200px]"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.code})
              </option>
            ))}
          </select>

          {/* 2. Exam Assessment Filter */}
          <div className="flex items-center gap-1 text-xs text-slate-600 ml-1">
            <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
            <span className="font-medium">Exam:</span>
          </div>
          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none font-medium max-w-[180px]"
          >
            <option value="all">All Exams</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title} ({ex.cohortCode})
              </option>
            ))}
          </select>

          {/* 3. Cohort Filter */}
          <div className="flex items-center gap-1 text-xs text-slate-600 ml-1">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium">Cohort:</span>
          </div>
          <select
            value={cohortFilter}
            onChange={(e) => setCohortFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none font-medium max-w-[170px]"
          >
            <option value="all">All Cohorts</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.cohortCode} ({c.enrolledCount ?? 0} students)
              </option>
            ))}
          </select>

          {/* 4. Result Status Filter */}
          <div className="flex items-center gap-1 text-xs text-slate-600 ml-1">
            <span className="font-medium">Result:</span>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none font-medium"
          >
            <option value="all">All Results</option>
            <option value="pass">Passed</option>
            <option value="fail">Failed</option>
            <option value="pending">Pending</option>
          </select>

          {/* Reset Filters button if any active */}
          {(courseFilter !== "all" || cohortFilter !== "all" || examFilter !== "all" || statusFilter !== "all" || search) && (
            <button
              onClick={() => {
                setCourseFilter("all");
                setCohortFilter("all");
                setExamFilter("all");
                setStatusFilter("all");
                setSearch("");
              }}
              className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold px-2 py-1 rounded hover:bg-indigo-50 ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Exams Results Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500 tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Student Name</th>
                <th className="px-4 py-3.5">Exam Assessment</th>
                <th className="px-4 py-3.5">Cohort</th>
                <th className="px-4 py-3.5">Exam Date</th>
                <th className="px-4 py-3.5 text-center">Marks (Pass: ≥50)</th>
                <th className="px-4 py-3.5 text-center">Result Status</th>
                <th className="px-4 py-3.5">Remarks</th>
                <th className="px-4 py-3.5 text-center">Actions / Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                    <span>Loading exam records from MongoDB Atlas...</span>
                  </td>
                </tr>
              ) : results.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    <GraduationCap className="w-10 h-10 mx-auto mb-2 text-indigo-300" />
                    <p className="font-semibold text-slate-700 text-base">No assessment results found</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                      No candidate results match the selected course or exam filters. You can add a student result manually or clear active filters.
                    </p>
                    {role === "admin" && (
                      <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                        <button
                          onClick={() => setIsAddResultOpen(true)}
                          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all shadow-xs flex items-center gap-1.5"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Add Student Result
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                results.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {ex.studentName}
                      <span className="block text-xs font-mono font-normal text-slate-400">
                        {ex.studentNumber}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-800 font-medium">{ex.title}</td>
                    <td className="px-4 py-3.5">
                      <span className="text-xs font-mono font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                        {ex.cohortCode}
                      </span>
                      {ex.courseTitle && (
                        <span className="block text-[11px] text-slate-400 truncate max-w-[140px]">
                          {ex.courseTitle}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">{ex.date}</td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={ex.maxMarks}
                          defaultValue={ex.marks ?? ""}
                          placeholder="Pending"
                          onBlur={(e) => handleUpdateMarks(ex.id, e.target.value)}
                          className="w-16 px-2 py-1 text-xs text-center border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-bold bg-slate-50"
                        />
                        {updatingId === ex.id && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {ex.status === "pass" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Pass
                        </span>
                      ) : ex.status === "fail" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-rose-50 text-rose-700">
                          <XCircle className="w-3.5 h-3.5" /> Fail
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-700">
                          <Clock className="w-3.5 h-3.5" /> Pending
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 max-w-xs truncate">
                      {ex.remarks || <span className="text-slate-300 italic">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5 justify-center">
                        <button
                          type="button"
                          onClick={() => setSelectedStudentSlip(ex)}
                          className="px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-all flex items-center gap-1 shadow-2xs"
                          title="View & Download Individual Student Marksheet"
                        >
                          <FileText className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Marksheet</span>
                        </button>
                        {role === "admin" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEditResult(ex)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                              title="Edit Result & Remarks"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResultToDelete(ex);
                                setIsDeleteResultOpen(true);
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Delete Student Result"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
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

      {/* Printable Assessment Report Sheet Modal (PDF / Print View) */}
      {isReportModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsReportModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
        >
          <style>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              #printable-exam-report, #printable-exam-report * {
                visibility: visible !important;
              }
              #printable-exam-report {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 15px !important;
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
            id="printable-exam-report"
            className="bg-white rounded-3xl max-w-4xl w-full p-8 shadow-2xl border border-slate-200 relative my-6 text-slate-800"
          >
            {/* Top Close Button (Hidden on Print) */}
            <div className="no-print absolute top-4 right-4 z-10">
              <button
                type="button"
                onClick={() => setIsReportModalOpen(false)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                title="Close Report (Esc)"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>

            {/* Official Report Header */}
            <div className="border-b-2 border-indigo-900/80 pb-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-serif font-black tracking-wide text-slate-900 uppercase">
                        My TEC Learning Center
                      </h2>
                      <p className="text-[11px] text-slate-500 font-medium">
                        Vocational & Professional Information Technology Training
                      </p>
                    </div>
                  </div>
                </div>

                <div className="text-right text-xs pr-20">
                  <span className="font-bold text-slate-800 uppercase tracking-wider block">
                    Official Grade Marksheet
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    Generated: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                  </span>
                </div>
              </div>

              {/* Assessment Context */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Course</span>
                  <span className="font-bold text-slate-900">
                    {selectedCourseObj ? `${selectedCourseObj.title} (${selectedCourseObj.code})` : "All Courses"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Exam Assessment</span>
                  <span className="font-bold text-indigo-700">
                    {selectedExamObj ? `${selectedExamObj.title} (${selectedExamObj.cohortCode})` : "All Exam Assessments"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Cohort Filter</span>
                  <span className="font-bold text-slate-800">
                    {cohortFilter !== "all" ? cohorts.find((c) => c.id === cohortFilter)?.cohortCode || cohortFilter : "All Cohorts"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Passing Rule</span>
                  <span className="font-bold text-emerald-700">Marks ≥ 50 / 100</span>
                </div>
              </div>
            </div>

            {/* Performance Metric Badges */}
            <div className="grid grid-cols-4 gap-3 my-5">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Candidates</span>
                <span className="text-xl font-extrabold text-slate-900">{totalCandidates}</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                <span className="text-[10px] uppercase font-bold text-emerald-600 block">Passed</span>
                <span className="text-xl font-extrabold text-emerald-700">
                  {passedCandidates} <span className="text-xs font-normal">({passRate}%)</span>
                </span>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-center">
                <span className="text-[10px] uppercase font-bold text-rose-600 block">Failed</span>
                <span className="text-xl font-extrabold text-rose-700">{failedCandidates}</span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
                <span className="text-[10px] uppercase font-bold text-amber-600 block">Pending</span>
                <span className="text-xl font-extrabold text-amber-700">{pendingCandidates}</span>
              </div>
            </div>

            {/* Grade Sheet Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden mt-2">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100 text-slate-700 uppercase font-bold tracking-wider text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Student ID</th>
                    <th className="px-4 py-2.5">Candidate Name</th>
                    <th className="px-3 py-2.5">Cohort</th>
                    <th className="px-3 py-2.5">Exam</th>
                    <th className="px-3 py-2.5 text-center">Marks</th>
                    <th className="px-3 py-2.5 text-center">Result</th>
                    <th className="px-3 py-2.5">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {results.map((r, index) => (
                    <tr key={r.id} className="even:bg-slate-50/50">
                      <td className="px-3 py-2 text-slate-400 font-mono text-[11px]">{index + 1}</td>
                      <td className="px-3 py-2 font-mono font-semibold text-slate-800">{r.studentNumber}</td>
                      <td className="px-4 py-2 font-bold text-slate-900">{r.studentName}</td>
                      <td className="px-3 py-2 font-mono text-indigo-700 font-semibold">{r.cohortCode}</td>
                      <td className="px-3 py-2 text-slate-700">{r.title}</td>
                      <td className="px-3 py-2 text-center font-bold font-mono">
                        {r.marks !== null ? `${r.marks} / ${r.maxMarks}` : "Pending"}
                      </td>
                      <td className="px-3 py-2 text-center font-bold">
                        {r.status === "pass" ? (
                          <span className="text-emerald-700 uppercase text-[10px]">Pass</span>
                        ) : r.status === "fail" ? (
                          <span className="text-rose-700 uppercase text-[10px]">Fail</span>
                        ) : (
                          <span className="text-amber-700 uppercase text-[10px]">Pending</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-slate-500 italic max-w-xs truncate">
                        {r.remarks || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Official Certification & Signatures Section */}
            <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 gap-12 text-xs">
              <div className="text-center">
                <div className="border-b border-slate-400 w-3/4 mx-auto mb-2 h-10"></div>
                <p className="font-bold text-slate-800">Assigned Examiner / Instructor</p>
                <p className="text-[10px] text-slate-400">Signature & Date</p>
              </div>
              <div className="text-center">
                <div className="border-b border-slate-400 w-3/4 mx-auto mb-2 h-10"></div>
                <p className="font-bold text-slate-800">Center Director / Principal</p>
                <p className="text-[10px] text-slate-400">Official Seal & Approval</p>
              </div>
            </div>

            {/* Action Bar (Hidden when Printing) */}
            <div className="no-print mt-8 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-400">
                Tip: In the print dialog, choose &quot;Save as PDF&quot; to generate an official PDF file.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-1.5 transition-colors"
                >
                  <X className="w-4 h-4" />
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCSV}
                  className="px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Download CSV
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  Print / Save as PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individual Student Assessment Marksheet Modal */}
      {selectedStudentSlip && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedStudentSlip(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
        >
          <style>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              #printable-student-slip, #printable-student-slip * {
                visibility: visible !important;
              }
              #printable-student-slip {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 24px !important;
                box-shadow: none !important;
                border: 2px solid #0f172a !important;
                background: white !important;
              }
              .no-print {
                display: none !important;
              }
            }
          `}</style>

          <div
            id="printable-student-slip"
            className="bg-white rounded-3xl max-w-2xl w-full p-8 shadow-2xl border border-slate-200 relative my-6 text-slate-800"
          >
            {/* Top Close Button (Hidden on Print) */}
            <div className="no-print absolute top-4 right-4 z-10">
              <button
                type="button"
                onClick={() => setSelectedStudentSlip(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                title="Close (Esc)"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>

            {/* Official Header */}
            <div className="border-b-2 border-indigo-900 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-sm">
                  <GraduationCap className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-xl font-serif font-black tracking-wide text-slate-900 uppercase">
                    My TEC Learning Center
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">
                    Vocational & Professional IT Training Institute • Sri Lanka
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-xs font-mono font-bold text-indigo-700 uppercase tracking-widest bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                    Official Student Assessment Marksheet
                  </span>
                </div>
                <div className="text-right text-xs text-slate-500 pr-16">
                  <span className="font-mono font-semibold text-slate-700">
                    Ref: {selectedStudentSlip.studentNumber}-{selectedStudentSlip.id.slice(-4).toUpperCase()}
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    Issued: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                  </span>
                </div>
              </div>
            </div>

            {/* Candidate & Course Information Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-4">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                  Candidate Information
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedStudentSlip.studentName}
                </h3>
                <div className="mt-2 space-y-1 text-xs">
                  <p className="flex justify-between">
                    <span className="text-slate-500">Student ID:</span>
                    <span className="font-mono font-bold text-indigo-700">{selectedStudentSlip.studentNumber}</span>
                  </p>
                  {selectedStudentSlip.phone && (
                    <p className="flex justify-between">
                      <span className="text-slate-500">Contact:</span>
                      <span className="font-medium text-slate-700">{selectedStudentSlip.phone}</span>
                    </p>
                  )}
                  <p className="flex justify-between">
                    <span className="text-slate-500">Cohort:</span>
                    <span className="font-semibold text-slate-800">{selectedStudentSlip.cohortCode}</span>
                  </p>
                </div>
              </div>

              <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-4">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                  Assessment Information
                </span>
                <h3 className="text-sm font-bold text-slate-900">
                  {selectedStudentSlip.title}
                </h3>
                <div className="mt-2 space-y-1 text-xs">
                  <p className="flex justify-between">
                    <span className="text-slate-500">Course:</span>
                    <span className="font-medium text-slate-800 truncate max-w-[150px]" title={selectedStudentSlip.courseTitle}>
                      {selectedStudentSlip.courseTitle || "TEC IT Course"}
                    </span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-slate-500">Exam Date:</span>
                    <span className="font-medium text-slate-700">{selectedStudentSlip.date}</span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-slate-500">Pass Mark:</span>
                    <span className="font-semibold text-emerald-700">{selectedStudentSlip.passMarks} / {selectedStudentSlip.maxMarks}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Score & Grading Highlight Box */}
            <div className="mt-6 border-2 border-indigo-100 bg-gradient-to-br from-indigo-50/50 via-white to-slate-50 rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs uppercase font-bold text-indigo-600 tracking-wider block">
                    Marks Obtained
                  </span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-4xl font-extrabold text-slate-900 font-mono">
                      {selectedStudentSlip.marks !== null ? selectedStudentSlip.marks : "—"}
                    </span>
                    <span className="text-base text-slate-400 font-bold">
                      / {selectedStudentSlip.maxMarks}
                    </span>
                    {selectedStudentSlip.marks !== null && (
                      <span className="text-sm font-bold text-indigo-700 ml-2">
                        ({Math.round((selectedStudentSlip.marks / selectedStudentSlip.maxMarks) * 100)}%)
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs uppercase font-bold text-slate-400 tracking-wider block mb-1">
                    Final Result
                  </span>
                  {selectedStudentSlip.status === "pass" ? (
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-sm border border-emerald-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      PASS
                    </div>
                  ) : selectedStudentSlip.status === "fail" ? (
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-rose-100 text-rose-800 font-black text-sm border border-rose-300">
                      <XCircle className="w-4 h-4 text-rose-600" />
                      FAIL
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-100 text-amber-800 font-black text-sm border border-amber-300">
                      <Clock className="w-4 h-4 text-amber-600" />
                      PENDING
                    </div>
                  )}

                  {selectedStudentSlip.marks !== null && (
                    <span className="block text-[11px] font-bold text-slate-600 mt-1 uppercase">
                      {selectedStudentSlip.marks >= 75
                        ? "Classification: Distinction"
                        : selectedStudentSlip.marks >= 65
                        ? "Classification: Merit"
                        : selectedStudentSlip.marks >= 50
                        ? "Classification: Pass"
                        : "Classification: Fail"}
                    </span>
                  )}
                </div>
              </div>

              {/* Remarks Box */}
              <div className="mt-4 pt-4 border-t border-indigo-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                  Examiner Remarks & Assessment Notes:
                </span>
                <p className="text-xs text-slate-700 italic mt-1">
                  &ldquo;{selectedStudentSlip.remarks || "Performance verified and approved as per center evaluation standards."}&rdquo;
                </p>
              </div>
            </div>

            {/* Official Signatures */}
            <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs">
              <div className="text-center">
                <div className="border-b border-slate-400 w-3/4 mx-auto mb-2 h-8"></div>
                <p className="font-bold text-slate-800">Assigned Examiner / Lecturer</p>
                <p className="text-[10px] text-slate-400">Signature</p>
              </div>
              <div className="text-center">
                <div className="border-b border-slate-400 w-3/4 mx-auto mb-2 h-8"></div>
                <p className="font-bold text-slate-800">Center Director / Registrar</p>
                <p className="text-[10px] text-slate-400">Official Seal & Approval</p>
              </div>
            </div>

            {/* Bottom Actions Bar (Hidden when Printing) */}
            <div className="no-print mt-8 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedStudentSlip(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-1.5 transition-colors"
              >
                <X className="w-4 h-4" />
                Close
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadSingleStudentCSV(selectedStudentSlip)}
                  className="px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl flex items-center gap-1.5 transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Download Marksheet (CSV)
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

      {/* Schedule Exam Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Schedule Assessment Exam</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Cohort *
                </label>
                <select
                  value={examForm.cohortId}
                  onChange={(e) => setExamForm({ ...examForm, cohortId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.cohortCode} - {c.courseTitle} ({c.enrolledCount ?? 0} enrolled)
                    </option>
                  ))}
                </select>
                {selectedCohortInfo && (selectedCohortInfo.enrolledCount ?? 0) === 0 && (
                  <p className="text-[11px] text-amber-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Notice: This cohort currently has 0 enrolled students. You can add results manually via &quot;+ Add Student Result&quot;.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Exam Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Practical Lab Assessment"
                  value={examForm.title}
                  onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <DatePicker
                label="Assessment Date"
                required
                value={examForm.examDate}
                onChange={(d) => setExamForm({ ...examForm, examDate: d })}
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Marks</label>
                  <input
                    type="number"
                    value={examForm.maxMarks}
                    onChange={(e) =>
                      setExamForm({ ...examForm, maxMarks: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pass Marks</label>
                  <input
                    type="number"
                    value={examForm.passMarks}
                    onChange={(e) =>
                      setExamForm({ ...examForm, passMarks: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-bold text-emerald-600"
                  />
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
                  className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {submitting ? "Saving..." : "Schedule Exam"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Record Student Result Modal */}
      {isAddResultOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Record Student Assessment Result</h2>
              <button
                onClick={() => setIsAddResultOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddStudentResult} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Exam Assessment *
                </label>
                <select
                  required
                  value={addResultForm.examId}
                  onChange={(e) => setAddResultForm({ ...addResultForm, examId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title} ({ex.cohortCode}) - Pass: {ex.passMarks}/{ex.maxMarks}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Student *
                </label>
                <select
                  required
                  value={addResultForm.studentId}
                  onChange={(e) => setAddResultForm({ ...addResultForm, studentId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentNumber}) {s.cohortCode ? `[${s.cohortCode}]` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Marks Obtained
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="e.g. 75"
                    value={addResultForm.marks}
                    onChange={(e) => {
                      const val = e.target.value;
                      const selectedExam = exams.find((x) => x.id === addResultForm.examId);
                      const passThreshold = selectedExam?.passMarks || 50;
                      const nextStatus =
                        val.trim() === ""
                          ? "pending"
                          : Number(val) >= passThreshold
                          ? "pass"
                          : "fail";
                      setAddResultForm({ ...addResultForm, marks: val, status: nextStatus });
                    }}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Result Status
                  </label>
                  <select
                    value={addResultForm.status}
                    onChange={(e) =>
                      setAddResultForm({
                        ...addResultForm,
                        status: e.target.value as ExamStatus,
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-semibold capitalize"
                  >
                    <option value="pass">Pass</option>
                    <option value="fail">Fail</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Evaluation Remarks / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Completed practical session successfully."
                  value={addResultForm.remarks}
                  onChange={(e) =>
                    setAddResultForm({ ...addResultForm, remarks: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddResultOpen(false)}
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
                  {submitting ? "Saving..." : "Save Result"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Scheduled Exam Modal */}
      {isEditExamOpen && editingExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Edit Assessment Exam</h2>
              <button
                onClick={() => setIsEditExamOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateExam} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cohort
                </label>
                <select
                  value={editExamForm.cohortId}
                  onChange={(e) => setEditExamForm({ ...editExamForm, cohortId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.cohortCode} - {c.courseTitle} ({c.enrolledCount ?? 0} enrolled)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Exam Title *
                </label>
                <input
                  type="text"
                  required
                  value={editExamForm.title}
                  onChange={(e) => setEditExamForm({ ...editExamForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <DatePicker
                label="Assessment Date"
                required
                value={editExamForm.examDate}
                onChange={(d) => setEditExamForm({ ...editExamForm, examDate: d })}
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Marks</label>
                  <input
                    type="number"
                    value={editExamForm.maxMarks}
                    onChange={(e) =>
                      setEditExamForm({ ...editExamForm, maxMarks: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pass Marks</label>
                  <input
                    type="number"
                    value={editExamForm.passMarks}
                    onChange={(e) =>
                      setEditExamForm({ ...editExamForm, passMarks: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-bold text-emerald-600"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditExamOpen(false)}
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
                  {submitting ? "Saving..." : "Update Exam"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Result Modal */}
      {isEditResultOpen && editingResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">Edit Student Exam Result</h2>
                <p className="text-xs text-slate-500">
                  {editingResult.studentName} ({editingResult.studentNumber})
                </p>
              </div>
              <button
                onClick={() => setIsEditResultOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateResult} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Marks Obtained (Max: {editingResult.maxMarks})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={editingResult.maxMarks}
                    placeholder="e.g. 75"
                    value={editResultForm.marks}
                    onChange={(e) => {
                      const val = e.target.value;
                      const nextStatus =
                        val.trim() === ""
                          ? "pending"
                          : Number(val) >= editingResult.passMarks
                          ? "pass"
                          : "fail";
                      setEditResultForm({
                        ...editResultForm,
                        marks: val,
                        status: nextStatus,
                      });
                    }}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editResultForm.status}
                    onChange={(e) =>
                      setEditResultForm({
                        ...editResultForm,
                        status: e.target.value as ExamStatus,
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-semibold capitalize"
                  >
                    <option value="pending">Pending</option>
                    <option value="pass">Pass</option>
                    <option value="fail">Fail</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Evaluation Remarks / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Completed practical session with distinction."
                  value={editResultForm.remarks}
                  onChange={(e) =>
                    setEditResultForm({ ...editResultForm, remarks: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditResultOpen(false)}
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
                  {submitting ? "Saving..." : "Update Result"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Exam Assessment Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={isDeleteExamOpen}
        onClose={() => {
          setIsDeleteExamOpen(false);
          setExamToDelete(null);
        }}
        onConfirm={handleConfirmDeleteExam}
        title="Delete Assessment Exam"
        itemName={examToDelete ? `${examToDelete.title} (${examToDelete.cohortCode})` : ""}
        itemType="assessment exam"
        warningNote="This will permanently delete the assessment exam and all student candidate marks and records linked to it."
        isDeleting={deleting}
      />

      {/* Delete Student Result Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={isDeleteResultOpen}
        onClose={() => {
          setIsDeleteResultOpen(false);
          setResultToDelete(null);
        }}
        onConfirm={handleConfirmDeleteResult}
        title="Delete Student Exam Result"
        itemName={resultToDelete ? `${resultToDelete.studentName} - ${resultToDelete.title}` : ""}
        itemType="student exam result"
        warningNote="This will permanently delete this student evaluation score from the system."
        isDeleting={deleting}
      />
    </div>
  );
}
