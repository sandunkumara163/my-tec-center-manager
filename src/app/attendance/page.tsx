"use client";

import { useState, useEffect } from "react";
import { useRole } from "@/components/layout/AppShell";
import { formatDate } from "@/lib/utils";
import { DatePicker } from "@/components/ui/DatePicker";
import {
  UserCheck,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  Save,
  Users,
  Loader2,
  BookOpen,
  History,
  FileCheck2,
} from "lucide-react";
import { AttendanceStatus } from "@/types";

interface EnrolledStudentItem {
  id: string;
  studentNumber: string;
  fullName: string;
  callingName: string;
  phone: string;
  status: AttendanceStatus;
  remarks: string;
  isRecorded: boolean;
}

interface SessionOption {
  id: string;
  cohortCode: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room: string;
  teacherId?: string;
  teacherName: string;
  capacity: number;
  enrolledCount: number;
}

interface MeetingHistoryItem {
  id: string;
  date: string;
  lessonTopic: string;
  cohortCode: string;
  dayOfWeek: string;
  time: string;
  room: string;
  teacherName: string;
  stats: {
    present: number;
    absent: number;
    late: number;
    excused: number;
  };
}

export default function AttendancePage() {
  const { role, user } = useRole();
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [students, setStudents] = useState<EnrolledStudentItem[]>([]);
  const [lessonTopic, setLessonTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [activeTab, setActiveTab] = useState<"register" | "history">("register");

  // Loading & State
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [historyMeetings, setHistoryMeetings] = useState<MeetingHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // 1. Fetch available sessions from MongoDB
  const fetchSessions = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/cohorts");
      const data = await res.json();
      if (data.success && data.sessions) {
        let availableSessions = data.sessions;

        // If teacher, filter to only their assigned sessions
        if (role === "teacher" && user) {
          availableSessions = data.sessions.filter(
            (s: any) => s.teacherId === user.id || s.teacherName.includes(user.name)
          );
        }

        setSessions(availableSessions);
        if (availableSessions.length > 0 && !selectedSessionId) {
          setSelectedSessionId(availableSessions[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to load sessions:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [role, user]);

  // 2. Fetch attendance for selected session & date
  const fetchAttendanceRegister = async () => {
    if (!selectedSessionId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/attendance?sessionId=${selectedSessionId}&date=${selectedDate}`);
      const data = await res.json();
      if (data.success) {
        setStudents(data.students);
        setLessonTopic(data.meeting?.lessonTopic || "");
        setNotes(data.meeting?.notes || "");
      } else {
        setStudents([]);
      }
    } catch (err) {
      console.error("Failed to load attendance register:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSessionId) {
      fetchAttendanceRegister();
    }
  }, [selectedSessionId, selectedDate]);

  // 3. Fetch History when switching to history tab
  const fetchHistory = async () => {
    try {
      setHistoryLoading(true);
      const res = await fetch("/api/attendance/summary");
      const data = await res.json();
      if (data.success) {
        setHistoryMeetings(data.recentMeetings);
      }
    } catch (err) {
      console.error("Failed to load history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "history") {
      fetchHistory();
    }
  }, [activeTab]);

  // Handle individual status toggle
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, status } : s))
    );
  };

  // Handle individual remarks change
  const handleRemarksChange = (studentId: string, remarks: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, remarks } : s))
    );
  };

  // Mark all present
  const handleMarkAllPresent = () => {
    setStudents((prev) => prev.map((s) => ({ ...s, status: "present" })));
  };

  // Save register
  const handleSave = async () => {
    try {
      setSaving(true);
      setFeedback(null);

      const records = students.map((s) => ({
        studentId: s.id,
        status: s.status,
        remarks: s.remarks,
      }));

      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: selectedSessionId,
          classDate: selectedDate,
          lessonTopic,
          notes,
          records,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save register");

      setFeedback("Attendance register saved to MongoDB Atlas! Audit log updated.");
      fetchAttendanceRegister();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const selectedSession = sessions.find((s) => s.id === selectedSessionId);

  // Status counts
  const counts = {
    present: students.filter((s) => s.status === "present").length,
    absent: students.filter((s) => s.status === "absent").length,
    late: students.filter((s) => s.status === "late").length,
    excused: students.filter((s) => s.status === "excused").length,
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Attendance Register</h1>
            <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
              Live Database
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            {role === "admin"
              ? "Review, mark, and audit weekend class attendance across all batches."
              : `Mark daily attendance for your assigned sessions (${user?.name || "Teacher"}).`}
          </p>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
          <button
            onClick={() => setActiveTab("register")}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === "register"
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <UserCheck className="w-4 h-4" />
            Class Register
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === "history"
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <History className="w-4 h-4" />
            Class History Log
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          {feedback}
        </div>
      )}

      {activeTab === "register" ? (
        <>
          {/* Session & Date Selector Card */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div>
              <DatePicker
                label="Class Meeting Date"
                value={selectedDate}
                onChange={(date) => setSelectedDate(date)}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Weekend Class Session Group
              </label>
              <select
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-medium"
              >
                {sessions.length === 0 ? (
                  <option value="">No sessions assigned to this role</option>
                ) : (
                  sessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.dayOfWeek} • {session.startTime} - {session.endTime} • {session.cohortCode} ({session.teacherName}) - {session.enrolledCount}/{session.capacity} Enrolled
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Lesson Topic & Quick Controls */}
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex-1 w-full">
              <div className="relative">
                <BookOpen className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Enter lesson topic covered today (e.g. MS Excel Formulas & Lookup functions)..."
                  value={lessonTopic}
                  onChange={(e) => setLessonTopic(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 self-end sm:self-auto flex-shrink-0">
              <button
                onClick={handleMarkAllPresent}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Mark All Present
              </button>

              <button
                onClick={handleSave}
                disabled={saving || students.length === 0}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {saving ? "Saving..." : "Save Register"}
              </button>
            </div>
          </div>

          {/* Status Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-emerald-50/70 border border-emerald-200/80 p-3.5 rounded-xl text-center">
              <span className="text-[11px] font-bold text-emerald-700 uppercase">Present</span>
              <p className="text-2xl font-black text-emerald-800 mt-1">{counts.present}</p>
            </div>
            <div className="bg-rose-50/70 border border-rose-200/80 p-3.5 rounded-xl text-center">
              <span className="text-[11px] font-bold text-rose-700 uppercase">Absent</span>
              <p className="text-2xl font-black text-rose-800 mt-1">{counts.absent}</p>
            </div>
            <div className="bg-amber-50/70 border border-amber-200/80 p-3.5 rounded-xl text-center">
              <span className="text-[11px] font-bold text-amber-700 uppercase">Late</span>
              <p className="text-2xl font-black text-amber-800 mt-1">{counts.late}</p>
            </div>
            <div className="bg-indigo-50/70 border border-indigo-200/80 p-3.5 rounded-xl text-center">
              <span className="text-[11px] font-bold text-indigo-700 uppercase">Excused</span>
              <p className="text-2xl font-black text-indigo-800 mt-1">{counts.excused}</p>
            </div>
          </div>

          {/* Enrolled Students Attendance List */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <h3 className="font-bold text-sm text-slate-800">
                  Enrolled Students in this Session Slot ({students.length} Students)
                </h3>
              </div>
              <span className="text-xs text-slate-500 font-medium">
                Room: {selectedSession?.room || "Lab 01"}
              </span>
            </div>

            {loading ? (
              <div className="py-12 text-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                <span>Loading class register...</span>
              </div>
            ) : students.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <p className="font-semibold text-slate-700">No students enrolled in this session group yet.</p>
                <p className="text-xs mt-1">Enroll students via the Students registration page.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {students.map((student, idx) => (
                  <div
                    key={student.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 font-bold text-xs flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{student.fullName}</p>
                        <p className="text-xs text-slate-400 font-mono">
                          {student.studentNumber} • {student.phone}
                        </p>
                      </div>
                    </div>

                    {/* Status Toggle Buttons */}
                    <div className="flex items-center gap-1.5 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => handleStatusChange(student.id, "present")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                          student.status === "present"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Present
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(student.id, "absent")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                          student.status === "absent"
                            ? "bg-rose-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Absent
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(student.id, "late")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                          student.status === "late"
                            ? "bg-amber-500 text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Late
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(student.id, "excused")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                          student.status === "excused"
                            ? "bg-indigo-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        Excused
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        /* History & Audit Log Tab */
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <h3 className="font-bold text-sm text-slate-800">Completed Class Meetings & Audit Trail</h3>
          </div>

          {historyLoading ? (
            <div className="py-12 text-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
              <span>Loading meeting logs...</span>
            </div>
          ) : historyMeetings.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <p className="font-semibold text-slate-700">No completed class meetings found yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500 tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Class Date & Time</th>
                    <th className="px-4 py-3.5">Cohort & Room</th>
                    <th className="px-4 py-3.5">Lesson Topic</th>
                    <th className="px-4 py-3.5">Teacher</th>
                    <th className="px-4 py-3.5 text-center">Attendance Breakdown</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-normal">
                  {historyMeetings.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-3.5">
                        <span className="font-semibold text-slate-900">{m.date}</span>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {m.dayOfWeek} • {m.time}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                          {m.cohortCode}
                        </span>
                        <p className="text-xs text-slate-400 mt-0.5">{m.room}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-800 font-medium">{m.lessonTopic}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">{m.teacherName}</td>
                      <td className="px-4 py-3.5 text-center">
                        <div className="inline-flex items-center gap-2 text-xs">
                          <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">
                            {m.stats.present} Present
                          </span>
                          <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded">
                            {m.stats.absent} Absent
                          </span>
                          {m.stats.late > 0 && (
                            <span className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded">
                              {m.stats.late} Late
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
