"use client";

import { useState, useEffect } from "react";
import { useRole } from "@/components/layout/AppShell";
import {
  CalendarDays,
  Clock,
  Users,
  Plus,
  AlertCircle,
  Building,
  Loader2,
  X,
  CheckCircle2,
  Edit2,
  Trash2,
  BookOpen,
  ShieldCheck,
} from "lucide-react";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { TimePicker } from "@/components/ui/TimePicker";
import { DatePicker } from "@/components/ui/DatePicker";

interface CohortItem {
  id: string;
  courseId: string;
  courseTitle: string;
  cohortCode: string;
  startDate: string;
  endDate: string;
  targetCapacity: number;
  enrolledCount: number;
  status: string;
}

interface SessionItem {
  id: string;
  cohortId: string;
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

interface TeacherOption {
  id: string;
  name: string;
  email: string;
}

interface CourseOption {
  id: string;
  title: string;
  code: string;
}

export default function CohortsPage() {
  const { role } = useRole();
  const isAdmin = role === "admin";

  const [cohorts, setCohorts] = useState<CohortItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [isCohortModalOpen, setIsCohortModalOpen] = useState(false);
  const [isEditCohortModalOpen, setIsEditCohortModalOpen] = useState(false);
  const [isDeleteCohortModalOpen, setIsDeleteCohortModalOpen] = useState(false);

  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [isEditSessionModalOpen, setIsEditSessionModalOpen] = useState(false);
  const [isDeleteSessionModalOpen, setIsDeleteSessionModalOpen] = useState(false);

  // Selected items for action
  const [activeCohort, setActiveCohort] = useState<CohortItem | null>(null);
  const [activeSession, setActiveSession] = useState<SessionItem | null>(null);

  // Feedback & Progress
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Cohort Form State
  const [cohortForm, setCohortForm] = useState({
    courseId: "",
    cohortCode: "",
    startDate: "",
    endDate: "",
    targetIntake: 20,
    status: "active",
  });

  // Session Form State
  const [sessionForm, setSessionForm] = useState({
    cohortId: "",
    dayOfWeek: "Saturday",
    startTime: "08:30 AM",
    endTime: "10:30 AM",
    teacherId: "",
    capacity: 5,
    room: "Lab 01",
    isActive: true,
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/cohorts");
      const data = await res.json();
      if (data.success) {
        setCohorts(data.cohorts || []);
        setSessions(data.sessions || []);
        setTeachers(data.teachers || []);
        setCourses(data.courses || []);

        if (data.courses?.length > 0 && !cohortForm.courseId) {
          setCohortForm((prev) => ({ ...prev, courseId: data.courses[0].id }));
        }
        if (data.cohorts?.length > 0 && !sessionForm.cohortId) {
          setSessionForm((prev) => ({
            ...prev,
            cohortId: data.cohorts[0].id,
            teacherId: data.teachers?.[0]?.id || "",
          }));
        }
      }
    } catch (err: any) {
      console.error("Failed to load cohorts & sessions:", err);
      setFeedback({ type: "error", text: "Failed to connect to MongoDB Atlas" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Cohort Handlers
  const handleOpenAddCohort = () => {
    setCohortForm({
      courseId: courses[0]?.id || cohorts[0]?.courseId || "",
      cohortCode: "",
      startDate: new Date().toISOString().split("T")[0],
      endDate: "",
      targetIntake: 20,
      status: "active",
    });
    setFeedback(null);
    setIsCohortModalOpen(true);
  };

  const handleOpenEditCohort = (cohort: CohortItem) => {
    setActiveCohort(cohort);
    setCohortForm({
      courseId: cohort.courseId,
      cohortCode: cohort.cohortCode,
      startDate: cohort.startDate,
      endDate: cohort.endDate || "",
      targetIntake: cohort.targetCapacity || 20,
      status: cohort.status || "active",
    });
    setFeedback(null);
    setIsEditCohortModalOpen(true);
  };

  const handleOpenDeleteCohort = (cohort: CohortItem) => {
    setActiveCohort(cohort);
    setFeedback(null);
    setIsDeleteCohortModalOpen(true);
  };

  const handleCreateCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/cohorts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cohortForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create cohort");

      setFeedback({ type: "success", text: `Cohort ${cohortForm.cohortCode} created successfully!` });
      setIsCohortModalOpen(false);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "An error occurred" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCohort) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/cohorts/${activeCohort.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cohortForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update cohort");

      setFeedback({ type: "success", text: `Cohort ${cohortForm.cohortCode} updated successfully!` });
      setIsEditCohortModalOpen(false);
      setActiveCohort(null);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "An error occurred" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCohort = async () => {
    if (!activeCohort) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/cohorts/${activeCohort.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete cohort");

      setFeedback({ type: "success", text: data.message || "Cohort deleted successfully!" });
      setIsDeleteCohortModalOpen(false);
      setActiveCohort(null);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "Could not delete cohort" });
      setIsDeleteCohortModalOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  // Session Handlers
  const handleOpenAddSession = () => {
    setSessionForm({
      cohortId: cohorts[0]?.id || "",
      dayOfWeek: "Saturday",
      startTime: "08:30 AM",
      endTime: "10:30 AM",
      teacherId: teachers[0]?.id || "",
      capacity: 5,
      room: "Lab 01",
      isActive: true,
    });
    setFeedback(null);
    setIsSessionModalOpen(true);
  };

  const handleOpenEditSession = (session: SessionItem) => {
    setActiveSession(session);
    setSessionForm({
      cohortId: session.cohortId,
      dayOfWeek: session.dayOfWeek,
      startTime: session.startTime,
      endTime: session.endTime,
      teacherId: session.teacherId,
      capacity: session.capacity || 5,
      room: session.room || "Lab 01",
      isActive: session.isActive !== false,
    });
    setFeedback(null);
    setIsEditSessionModalOpen(true);
  };

  const handleOpenDeleteSession = (session: SessionItem) => {
    setActiveSession(session);
    setFeedback(null);
    setIsDeleteSessionModalOpen(true);
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sessionForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create session");

      setFeedback({ type: "success", text: `Session slot created with capacity ${sessionForm.capacity} seats!` });
      setIsSessionModalOpen(false);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "An error occurred" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/sessions/${activeSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sessionForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update session");

      setFeedback({ type: "success", text: `Session slot updated successfully!` });
      setIsEditSessionModalOpen(false);
      setActiveSession(null);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "An error occurred" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSession = async () => {
    if (!activeSession) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/sessions/${activeSession.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete session slot");

      setFeedback({ type: "success", text: data.message || "Session slot removed successfully!" });
      setIsDeleteSessionModalOpen(false);
      setActiveSession(null);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "Could not delete session slot" });
      setIsDeleteSessionModalOpen(false);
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
            <h1 className="text-2xl font-bold text-slate-900">Cohorts & Weekend Sessions</h1>
            <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
              Live MongoDB
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Configure batches (~20 target capacity), Saturday & Sunday session slots (default capacity 5), and instructor assignments.
          </p>
        </div>

        {isAdmin ? (
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenAddSession}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-slate-600" />
              Add Session Slot
            </button>
            <button
              onClick={handleOpenAddCohort}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all shadow-xs flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Create Cohort
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border border-slate-200 text-slate-600 rounded-lg text-xs font-semibold">
            <CalendarDays className="w-3.5 h-3.5 text-indigo-600" />
            <span>Class Timetable (Read-Only)</span>
          </div>
        )}
      </div>

      {/* Feedback Messages */}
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

      {/* Cohort Cards */}
      {loading ? (
        <div className="py-12 text-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
          <span>Loading batches from MongoDB Atlas...</span>
        </div>
      ) : cohorts.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center">
          <CalendarDays className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="font-bold text-slate-800 text-sm">No Cohorts Found</h3>
          <p className="text-xs text-slate-500 mt-1">Create a cohort to begin grouping students into weekend sessions.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {cohorts.map((cohort) => {
            const percentage = Math.min(
              100,
              Math.round((cohort.enrolledCount / (cohort.targetCapacity || 20)) * 100)
            );

            return (
              <div
                key={cohort.id}
                className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between hover:border-indigo-200 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded">
                      {cohort.cohortCode}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 capitalize border border-emerald-200">
                        {cohort.status}
                      </span>
                      {isAdmin && (
                        <>
                          <button
                            onClick={() => handleOpenEditCohort(cohort)}
                            className="p-1 text-slate-400 hover:text-indigo-600 rounded hover:bg-slate-50 transition-colors"
                            title="Edit Cohort"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenDeleteCohort(cohort)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                            title="Delete Cohort"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-2">{cohort.courseTitle || "Computer Course"}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Duration: {cohort.startDate} to {cohort.endDate || "Ongoing"}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Users className="w-4 h-4 text-slate-400" />
                    <span>
                      Enrolled: <strong>{cohort.enrolledCount}</strong> / {cohort.targetCapacity || 20} Target Intake
                    </span>
                  </div>
                  <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full rounded-full transition-all"
                      style={{ width: `${percentage}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Configurable Session Groups Breakdown */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Configured Weekend Session Slots</h2>
            <p className="text-xs text-slate-500">
              Each session has configurable capacity (default 5 seats). Click edit to adjust time, teacher, or capacity.
            </p>
          </div>
        </div>

        {sessions.length === 0 ? (
          <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-slate-400 text-xs">
            No session slots configured yet. Click &quot;Add Session Slot&quot; to configure your first class.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {sessions.map((session) => {
              const isFull = session.enrolledCount >= session.capacity;

              return (
                <div
                  key={session.id}
                  className={`bg-white rounded-xl border p-4 shadow-xs flex flex-col justify-between transition-all hover:shadow-sm ${
                    isFull ? "border-rose-300 ring-1 ring-rose-300/30" : "border-slate-200"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                          session.dayOfWeek === "Saturday"
                            ? "bg-indigo-50 text-indigo-700"
                            : session.dayOfWeek === "Sunday"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {session.dayOfWeek}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-mono text-slate-400 mr-1">{session.room || "Lab 01"}</span>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => handleOpenEditSession(session)}
                              className="p-1 text-slate-400 hover:text-indigo-600 rounded hover:bg-slate-100 transition-colors"
                              title="Edit Session Slot"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenDeleteSession(session)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                              title="Delete Session Slot"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm mt-2">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span>{session.startTime} - {session.endTime}</span>
                    </div>

                    <p className="text-xs text-slate-500 mt-2 truncate">
                      Instructor: <strong className="text-slate-700">{session.teacherName || "Unassigned"}</strong>
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Capacity:</span>
                    <span
                      className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                        isFull
                          ? "bg-rose-50 text-rose-700 font-bold"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {session.enrolledCount} / {session.capacity} {isFull ? "(Full)" : "Seats"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Cohort Modal */}
      {isCohortModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Create New Cohort</h2>
              <button
                onClick={() => setIsCohortModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCohort} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Academic Course *
                </label>
                <select
                  required
                  value={cohortForm.courseId}
                  onChange={(e) => setCohortForm({ ...cohortForm, courseId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code} — {course.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cohort Code *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. DIT-2026-B2"
                  value={cohortForm.cohortCode}
                  onChange={(e) => setCohortForm({ ...cohortForm, cohortCode: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg uppercase focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Student Intake
                </label>
                <input
                  type="number"
                  min={1}
                  value={cohortForm.targetIntake}
                  onChange={(e) =>
                    setCohortForm({ ...cohortForm, targetIntake: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">Assumed default: ~20 students</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <DatePicker
                  label="Start Date"
                  required
                  value={cohortForm.startDate}
                  onChange={(date) => setCohortForm({ ...cohortForm, startDate: date })}
                />
                <DatePicker
                  label="End Date"
                  value={cohortForm.endDate}
                  onChange={(date) => setCohortForm({ ...cohortForm, endDate: date })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCohortModalOpen(false)}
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
                  <span>Create Cohort</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Cohort Modal */}
      {isEditCohortModalOpen && activeCohort && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Edit Cohort: {activeCohort.cohortCode}</h2>
              <button
                onClick={() => {
                  setIsEditCohortModalOpen(false);
                  setActiveCohort(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateCohort} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Academic Course *
                </label>
                <select
                  required
                  value={cohortForm.courseId}
                  onChange={(e) => setCohortForm({ ...cohortForm, courseId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code} — {course.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cohort Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={cohortForm.cohortCode}
                    onChange={(e) => setCohortForm({ ...cohortForm, cohortCode: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg uppercase focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={cohortForm.status}
                    onChange={(e) => setCohortForm({ ...cohortForm, status: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Student Intake
                </label>
                <input
                  type="number"
                  min={1}
                  value={cohortForm.targetIntake}
                  onChange={(e) =>
                    setCohortForm({ ...cohortForm, targetIntake: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <DatePicker
                  label="Start Date"
                  required
                  value={cohortForm.startDate}
                  onChange={(date) => setCohortForm({ ...cohortForm, startDate: date })}
                />
                <DatePicker
                  label="End Date"
                  value={cohortForm.endDate}
                  onChange={(date) => setCohortForm({ ...cohortForm, endDate: date })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditCohortModalOpen(false);
                    setActiveCohort(null);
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
                  <span>Update Cohort</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Session Group Modal */}
      {isSessionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Add Weekend Session Slot</h2>
              <button
                onClick={() => setIsSessionModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSession} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign to Cohort *
                </label>
                <select
                  value={sessionForm.cohortId}
                  onChange={(e) => setSessionForm({ ...sessionForm, cohortId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  {cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.cohortCode} - {c.courseTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Day of Week</label>
                  <select
                    value={sessionForm.dayOfWeek}
                    onChange={(e) => setSessionForm({ ...sessionForm, dayOfWeek: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                    <option value="Monday">Monday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Friday">Friday</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Seat Capacity *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={sessionForm.capacity}
                    onChange={(e) => setSessionForm({ ...sessionForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Assumed default: 5 seats</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <TimePicker
                  label="Start Time"
                  required
                  value={sessionForm.startTime}
                  onChange={(time) => setSessionForm({ ...sessionForm, startTime: time })}
                  placeholder="08:30 AM"
                />
                <TimePicker
                  label="End Time"
                  required
                  value={sessionForm.endTime}
                  onChange={(time) => setSessionForm({ ...sessionForm, endTime: time })}
                  placeholder="10:30 AM"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Instructor *
                  </label>
                  <select
                    value={sessionForm.teacherId}
                    onChange={(e) => setSessionForm({ ...sessionForm, teacherId: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lab / Room</label>
                  <input
                    type="text"
                    value={sessionForm.room}
                    onChange={(e) => setSessionForm({ ...sessionForm, room: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSessionModalOpen(false)}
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
                  <span>Save Session Slot</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Session Group Modal */}
      {isEditSessionModalOpen && activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">
                Edit Session: {activeSession.dayOfWeek} ({activeSession.startTime})
              </h2>
              <button
                onClick={() => {
                  setIsEditSessionModalOpen(false);
                  setActiveSession(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateSession} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Day of Week</label>
                  <select
                    value={sessionForm.dayOfWeek}
                    onChange={(e) => setSessionForm({ ...sessionForm, dayOfWeek: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                    <option value="Monday">Monday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Friday">Friday</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Seat Capacity *
                  </label>
                  <input
                    type="number"
                    min={Math.max(1, activeSession.enrolledCount)}
                    required
                    value={sessionForm.capacity}
                    onChange={(e) => setSessionForm({ ...sessionForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Currently enrolled: {activeSession.enrolledCount} students
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <TimePicker
                  label="Start Time"
                  required
                  value={sessionForm.startTime}
                  onChange={(time) => setSessionForm({ ...sessionForm, startTime: time })}
                  placeholder="08:30 AM"
                />
                <TimePicker
                  label="End Time"
                  required
                  value={sessionForm.endTime}
                  onChange={(time) => setSessionForm({ ...sessionForm, endTime: time })}
                  placeholder="10:30 AM"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Instructor *
                  </label>
                  <select
                    value={sessionForm.teacherId}
                    onChange={(e) => setSessionForm({ ...sessionForm, teacherId: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lab / Room</label>
                  <input
                    type="text"
                    value={sessionForm.room}
                    onChange={(e) => setSessionForm({ ...sessionForm, room: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditSessionModalOpen(false);
                    setActiveSession(null);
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
                  <span>Update Session Slot</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Cohort Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={isDeleteCohortModalOpen}
        onClose={() => {
          setIsDeleteCohortModalOpen(false);
          setActiveCohort(null);
        }}
        onConfirm={handleDeleteCohort}
        title="Delete Cohort"
        itemName={activeCohort ? `${activeCohort.cohortCode} (${activeCohort.courseTitle})` : ""}
        itemType="cohort batch"
        warningNote="If any students are enrolled in this cohort, the system will prevent deletion to ensure records are protected."
        isDeleting={deleting}
      />

      {/* Delete Session Slot Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={isDeleteSessionModalOpen}
        onClose={() => {
          setIsDeleteSessionModalOpen(false);
          setActiveSession(null);
        }}
        onConfirm={handleDeleteSession}
        title="Delete Weekend Session Slot"
        itemName={activeSession ? `${activeSession.dayOfWeek} (${activeSession.startTime} - ${activeSession.endTime})` : ""}
        itemType="session slot"
        warningNote="If any students are currently assigned to this session, the system will prevent deletion."
        isDeleting={deleting}
      />
    </div>
  );
}
