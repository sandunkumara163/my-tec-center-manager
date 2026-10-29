import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { ClassMeeting, Attendance, SessionGroup } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();

    // Query filter: If teacher, show only their assigned sessions' meetings
    const meetingQuery: any = {};
    if (sessionUser.role === "teacher") {
      const assignedSessions = await SessionGroup.find({
        $or: [{ teacherId: sessionUser.userId }, { _id: { $in: sessionUser.assignedSessions || [] } }],
      }).select("_id");
      meetingQuery.sessionGroupId = { $in: assignedSessions.map((s) => s._id) };
    }

    // Fetch recent 15 meetings
    const meetings = await ClassMeeting.find(meetingQuery)
      .populate({
        path: "sessionGroupId",
        populate: { path: "cohortId", select: "cohortCode" },
      })
      .populate("teacherId", "name")
      .sort({ classDate: -1 })
      .limit(15)
      .lean();

    const meetingIds = meetings.map((m) => m._id);

    // Fetch attendance records for these meetings to calculate present/absent stats
    const records = await Attendance.find({ classMeetingId: { $in: meetingIds } }).lean();

    const statsByMeeting: Record<string, { present: number; absent: number; late: number; excused: number }> = {};
    records.forEach((r) => {
      const mid = r.classMeetingId.toString();
      if (!statsByMeeting[mid]) {
        statsByMeeting[mid] = { present: 0, absent: 0, late: 0, excused: 0 };
      }
      if (r.status === "present") statsByMeeting[mid].present++;
      else if (r.status === "absent") statsByMeeting[mid].absent++;
      else if (r.status === "late") statsByMeeting[mid].late++;
      else if (r.status === "excused") statsByMeeting[mid].excused++;
    });

    const enrichedMeetings = meetings.map((m: any) => ({
      id: m._id.toString(),
      date: m.classDate ? m.classDate.toISOString().split("T")[0] : "",
      lessonTopic: m.lessonTopic || "Regular Class Session",
      cohortCode: m.sessionGroupId?.cohortId?.cohortCode || "Cohort",
      dayOfWeek: m.sessionGroupId?.dayOfWeek || "Weekend",
      time: m.sessionGroupId ? `${m.sessionGroupId.startTime} - ${m.sessionGroupId.endTime}` : "",
      room: m.sessionGroupId?.room || "Lab 01",
      teacherName: m.teacherId?.name || "Instructor",
      stats: statsByMeeting[m._id.toString()] || { present: 0, absent: 0, late: 0, excused: 0 },
    }));

    // Overall aggregate stats
    const totalRecords = records.length;
    const totalPresent = records.filter((r) => r.status === "present" || r.status === "late").length;
    const overallRate = totalRecords > 0 ? Math.round((totalPresent / totalRecords) * 100) : 100;

    return NextResponse.json({
      success: true,
      meetingsCount: meetings.length,
      overallAttendanceRate: overallRate,
      recentMeetings: enrichedMeetings,
    });
  } catch (error: any) {
    console.error("GET /api/attendance/summary error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch attendance summary" }, { status: 500 });
  }
}
