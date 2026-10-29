import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Cohort, Course, SessionGroup, Enrollment, User } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export async function GET() {
  try {
    await connectToDatabase();

    // Fetch cohorts, sessions, enrollments, courses, and teachers in parallel
    const [cohorts, sessionGroups, enrollments, courses, teachers] = await Promise.all([
      Cohort.find().populate("courseId").sort({ createdAt: -1 }).lean(),
      SessionGroup.find().populate("teacherId", "name email").lean(),
      Enrollment.find({ status: { $ne: "dropped" } }).select("sessionGroupId cohortId").lean(),
      Course.find({ isActive: true }).select("title code defaultFeeMinorUnits").lean(),
      User.find({ role: "teacher", isActive: true }).select("name email").lean(),
    ]);

    const enrollmentCountsBySession: Record<string, number> = {};
    const enrollmentCountsByCohort: Record<string, number> = {};

    enrollments.forEach((e: any) => {
      const sessId = e.sessionGroupId?.toString();
      const cohId = e.cohortId?.toString();
      if (sessId) enrollmentCountsBySession[sessId] = (enrollmentCountsBySession[sessId] || 0) + 1;
      if (cohId) enrollmentCountsByCohort[cohId] = (enrollmentCountsByCohort[cohId] || 0) + 1;
    });

    const enrichedSessions = sessionGroups.map((s: any) => ({
      id: s._id.toString(),
      cohortId: s.cohortId.toString(),
      dayOfWeek: s.dayOfWeek,
      startTime: s.startTime,
      endTime: s.endTime,
      teacherId: s.teacherId?._id?.toString() || s.teacherId?.toString(),
      teacherName: s.teacherId?.name || "Unassigned",
      capacity: s.capacity || 5,
      enrolledCount: enrollmentCountsBySession[s._id.toString()] || 0,
      room: s.room || "Lab 01",
      isActive: s.isActive,
    }));

    const enrichedCohorts = cohorts.map((c: any) => ({
      id: c._id.toString(),
      courseId: c.courseId?._id?.toString(),
      courseTitle: c.courseId?.title || "Computer Course",
      cohortCode: c.cohortCode,
      startDate: c.startDate ? c.startDate.toISOString().split("T")[0] : "",
      endDate: c.endDate ? c.endDate.toISOString().split("T")[0] : "",
      targetCapacity: c.targetIntake || 20,
      enrolledCount: enrollmentCountsByCohort[c._id.toString()] || 0,
      status: c.status,
    }));

    return NextResponse.json({
      success: true,
      cohorts: enrichedCohorts,
      sessions: enrichedSessions,
      teachers: teachers.map((t: any) => ({ id: t._id.toString(), name: t.name, email: t.email })),
      courses: courses.map((c: any) => ({ id: c._id.toString(), title: c.title, code: c.code })),
    });
  } catch (error: any) {
    console.error("GET /api/cohorts error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch cohorts" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Only administrators can create cohorts" }, { status: 403 });
    }

    const body = await request.json();
    const { courseId, cohortCode, startDate, endDate, targetIntake } = body;

    if (!courseId || !cohortCode || !startDate) {
      return NextResponse.json({ error: "Course, cohort code, and start date are required" }, { status: 400 });
    }

    await connectToDatabase();

    const existing = await Cohort.findOne({ cohortCode: cohortCode.trim().toUpperCase() });
    if (existing) {
      return NextResponse.json({ error: `Cohort with code "${cohortCode}" already exists` }, { status: 400 });
    }

    const newCohort = await Cohort.create({
      courseId,
      cohortCode: cohortCode.trim().toUpperCase(),
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : undefined,
      targetIntake: Number(targetIntake) || 20,
      status: "active",
    });

    return NextResponse.json({
      success: true,
      cohort: newCohort,
    });
  } catch (error: any) {
    console.error("POST /api/cohorts error:", error);
    return NextResponse.json({ error: error.message || "Failed to create cohort" }, { status: 500 });
  }
}
