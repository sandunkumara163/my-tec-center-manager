import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Student, Certificate, SessionGroup, Enrollment, Exam } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        {
          success: false,
          authenticated: false,
          counts: { students: 0, certificates: 0, todaySessions: 0, exams: 0 },
        },
        { status: 401 }
      );
    }

    await connectToDatabase();

    const isTeacher = sessionUser.role === "teacher";
    const currentUserId = sessionUser.userId;

    // Determine current day of week (e.g. "Saturday", "Sunday")
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const todayName = days[new Date().getDay()];

    const [
      allStudentsCount,
      allCertsCount,
      todaySessionsCount,
      allExamsCount,
      activeSessions,
      activeEnrollments,
    ] = await Promise.all([
      Student.countDocuments({ status: { $ne: "withdrawn" } }),
      Certificate.countDocuments({ status: { $in: ["eligible", "prepared", "issued"] } }),
      SessionGroup.countDocuments({ isActive: true, dayOfWeek: todayName as any }),
      Exam.countDocuments(),
      isTeacher
        ? SessionGroup.find({ isActive: true }).select("_id teacherId").lean()
        : Promise.resolve([]),
      isTeacher
        ? Enrollment.find({ status: { $ne: "dropped" } }).select("studentId sessionGroupId").lean()
        : Promise.resolve([]),
    ]);

    let teacherStudentCount = 0;
    if (isTeacher) {
      // Find session IDs for this teacher
      const mySessionIds = activeSessions
        .filter((s: any) => s.teacherId?.toString() === currentUserId)
        .map((s: any) => s._id.toString());

      const myEnrollments = activeEnrollments.filter((e: any) =>
        mySessionIds.includes(e.sessionGroupId?.toString())
      );
      const uniqueStudentIds = new Set(myEnrollments.map((e: any) => e.studentId?.toString()));
      teacherStudentCount = uniqueStudentIds.size;

      // If teacher has no specific assigned sessions yet, show all active center students
      if (teacherStudentCount === 0 && mySessionIds.length === 0) {
        teacherStudentCount = allStudentsCount;
      }
    }

    return NextResponse.json({
      success: true,
      counts: {
        students: isTeacher ? teacherStudentCount : allStudentsCount,
        certificates: allCertsCount,
        todaySessions: todaySessionsCount,
        exams: allExamsCount,
      },
    });
  } catch (err: any) {
    console.error("GET /api/sidebar/counts error:", err);
    return NextResponse.json(
      {
        success: false,
        counts: { students: 0, certificates: 0, todaySessions: 0, exams: 0 },
      },
      { status: 500 }
    );
  }
}
