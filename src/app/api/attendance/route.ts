import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import {
  ClassMeeting,
  Attendance,
  SessionGroup,
  Enrollment,
  Student,
  AuditLog,
} from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized. Please log in first." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");
    const dateParam = searchParams.get("date"); // YYYY-MM-DD

    if (!sessionId) {
      return NextResponse.json({ error: "Session ID is required" }, { status: 400 });
    }

    const classDate = dateParam ? new Date(dateParam) : new Date();
    // Normalize date to midnight UTC to ensure reliable matching
    const startOfDay = new Date(classDate.getFullYear(), classDate.getMonth(), classDate.getDate());
    const endOfDay = new Date(classDate.getFullYear(), classDate.getMonth(), classDate.getDate(), 23, 59, 59, 999);

    await connectToDatabase();

    // 1. Fetch Session Group & verify access
    const sessionGroup = await SessionGroup.findById(sessionId)
      .populate("cohortId", "cohortCode courseId")
      .populate("teacherId", "name email")
      .lean();

    if (!sessionGroup) {
      return NextResponse.json({ error: "Session group not found" }, { status: 404 });
    }

    // Role check: If teacher, verify that this session is assigned to them
    if (sessionUser.role === "teacher") {
      const isAssigned =
        sessionGroup.teacherId?._id?.toString() === sessionUser.userId ||
        sessionUser.assignedSessions?.includes(sessionId);

      if (!isAssigned) {
        return NextResponse.json(
          { error: "Access denied. You can only view and mark attendance for your assigned sessions." },
          { status: 403 }
        );
      }
    }

    // 2. Fetch ClassMeeting and active enrollments concurrently in parallel
    const [meeting, enrollments] = await Promise.all([
      ClassMeeting.findOne({
        sessionGroupId: sessionId,
        classDate: { $gte: startOfDay, $lte: endOfDay },
      }).lean(),
      Enrollment.find({
        sessionGroupId: sessionId,
        status: { $ne: "dropped" },
      })
        .populate("studentId")
        .lean(),
    ]);

    const enrolledStudents = enrollments
      .filter((e: any) => Boolean(e.studentId))
      .map((e: any) => ({
        id: (e.studentId as any)._id.toString(),
        studentNumber: (e.studentId as any).studentNumber,
        fullName: (e.studentId as any).fullName,
        callingName: (e.studentId as any).callingName,
        phone: (e.studentId as any).phone,
      }));

    // 4. Fetch existing attendance records if meeting already exists
    const attendanceMap: Record<string, { status: string; remarks?: string }> = {};
    if (meeting) {
      const existingRecords = await Attendance.find({
        classMeetingId: meeting._id,
      }).lean();

      existingRecords.forEach((r: any) => {
        attendanceMap[r.studentId.toString()] = {
          status: r.status,
          remarks: r.remarks,
        };
      });
    }

    // Combine student list with their attendance status
    const studentsWithStatus = enrolledStudents.map((s) => ({
      ...s,
      status: attendanceMap[s.id]?.status || "present", // default to present for quick marking
      remarks: attendanceMap[s.id]?.remarks || "",
      isRecorded: Boolean(attendanceMap[s.id]),
    }));

    return NextResponse.json({
      success: true,
      session: {
        id: sessionGroup._id.toString(),
        cohortCode: (sessionGroup.cohortId as any)?.cohortCode || "Cohort",
        dayOfWeek: sessionGroup.dayOfWeek,
        startTime: sessionGroup.startTime,
        endTime: sessionGroup.endTime,
        room: sessionGroup.room,
        teacherName: (sessionGroup.teacherId as any)?.name || "Instructor",
        capacity: sessionGroup.capacity,
        enrolledCount: enrolledStudents.length,
      },
      meeting: meeting
        ? {
            id: meeting._id.toString(),
            lessonTopic: meeting.lessonTopic || "",
            notes: meeting.notes || "",
            isCompleted: meeting.isCompleted,
          }
        : null,
      classDate: startOfDay.toISOString().split("T")[0],
      students: studentsWithStatus,
    });
  } catch (error: any) {
    console.error("GET /api/attendance error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch attendance" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized. Please log in first." }, { status: 401 });
    }

    const body = await request.json();
    const { sessionId, classDate, lessonTopic, notes, records } = body;

    if (!sessionId || !classDate || !records || !Array.isArray(records)) {
      return NextResponse.json(
        { error: "Session ID, date, and attendance records are required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // 1. Verify Session & Access
    const sessionGroup = await SessionGroup.findById(sessionId).lean();
    if (!sessionGroup) {
      return NextResponse.json({ error: "Session group not found" }, { status: 404 });
    }

    if (sessionUser.role === "teacher") {
      const isAssigned =
        sessionGroup.teacherId.toString() === sessionUser.userId ||
        sessionUser.assignedSessions?.includes(sessionId);

      if (!isAssigned) {
        return NextResponse.json(
          { error: "Access denied. You can only mark attendance for your assigned sessions." },
          { status: 403 }
        );
      }
    }

    // 2. Normalize class date to midnight UTC
    const dateObj = new Date(classDate);
    const startOfDay = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    const endOfDay = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 23, 59, 59, 999);

    // 3. Find or create ClassMeeting
    let meeting = await ClassMeeting.findOne({
      sessionGroupId: sessionId,
      classDate: { $gte: startOfDay, $lte: endOfDay },
    });

    const isNewMeeting = !meeting;

    if (!meeting) {
      meeting = await ClassMeeting.create({
        sessionGroupId: sessionId,
        teacherId: sessionGroup.teacherId,
        classDate: startOfDay,
        lessonTopic: lessonTopic ? lessonTopic.trim() : undefined,
        notes: notes ? notes.trim() : undefined,
        isCompleted: true,
      });
    } else {
      if (lessonTopic !== undefined) meeting.lessonTopic = lessonTopic.trim();
      if (notes !== undefined) meeting.notes = notes.trim();
      meeting.isCompleted = true;
      await meeting.save();
    }

    // 4. Upsert Attendance Records (Bulk Write prevents duplicates)
    const bulkOps = records.map(
      (r: { studentId: string; status: string; remarks?: string }) => ({
        updateOne: {
          filter: { classMeetingId: meeting._id, studentId: r.studentId },
          update: {
            $set: {
              status: r.status,
              markedBy: sessionUser.userId,
              markedAt: new Date(),
              remarks: r.remarks ? r.remarks.trim() : undefined,
            },
          },
          upsert: true,
        },
      })
    );

    await Attendance.bulkWrite(bulkOps);

    // 5. Audit Log
    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: isNewMeeting ? "create" : "update",
      targetCollection: "attendance",
      targetId: meeting._id,
      details: `${isNewMeeting ? "Marked" : "Updated"} attendance register for session ${sessionGroup.dayOfWeek} (${sessionGroup.startTime}) on ${classDate} with ${records.length} students.`,
    });

    return NextResponse.json({
      success: true,
      message: "Attendance register saved successfully. Audit trail recorded.",
      meetingId: meeting._id.toString(),
    });
  } catch (error: any) {
    console.error("POST /api/attendance error:", error);
    return NextResponse.json({ error: error.message || "Failed to save attendance" }, { status: 500 });
  }
}
