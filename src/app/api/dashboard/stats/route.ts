import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import {
  Student,
  Cohort,
  SessionGroup,
  Enrollment,
  FeePayment,
  Expense,
  TeacherPayment,
  Exam,
  User,
} from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized. Please log in first." }, { status: 401 });
    }

    await connectToDatabase();

    const isTeacher = sessionUser.role === "teacher";
    const currentUserId = sessionUser.userId;

    // Parallel fetch of all collections concurrently for instant dashboard response
    const [
      totalStudentsCount,
      activeStudentsCount,
      activeCohortsCount,
      allSessions,
      activeEnrollments,
      validPayments,
      expenses,
      recentPaymentsRaw,
    ] = await Promise.all([
      Student.countDocuments({ status: { $ne: "withdrawn" } }),
      Student.countDocuments({ status: "active" }),
      Cohort.countDocuments({ status: "active" }),
      SessionGroup.find({ isActive: true })
        .populate({
          path: "cohortId",
          select: "cohortCode courseId status",
          populate: { path: "courseId", select: "title code" },
        })
        .populate("teacherId", "name email")
        .lean(),
      Enrollment.find({ status: { $ne: "dropped" } }).select("studentId sessionGroupId courseFullFee").lean(),
      FeePayment.find({ status: { $ne: "reversed" } }).select("amount studentId").lean(),
      Expense.find().select("amount").lean(),
      FeePayment.find({ status: { $ne: "reversed" } })
        .sort({ paymentDate: -1, createdAt: -1 })
        .limit(6)
        .populate("studentId", "fullName studentNumber")
        .lean(),
    ]);

    // Map enrollment count per session group
    const sessionEnrollmentMap: Record<string, number> = {};
    const studentPaidMap: Record<string, number> = {};

    activeEnrollments.forEach((enr: any) => {
      const sessId = enr.sessionGroupId?.toString();
      if (sessId) {
        sessionEnrollmentMap[sessId] = (sessionEnrollmentMap[sessId] || 0) + 1;
      }
    });

    // Financial calculations (Fees, Outstanding balances, Expenses)
    let totalCollectedFees = 0;
    validPayments.forEach((p: any) => {
      const amt = p.amount || 0;
      totalCollectedFees += amt;
      const sId = p.studentId?.toString();
      if (sId) {
        studentPaidMap[sId] = (studentPaidMap[sId] || 0) + amt;
      }
    });

    // Calculate outstanding balances across active enrollments
    let totalOutstandingBalance = 0;
    activeEnrollments.forEach((enr: any) => {
      const sId = enr.studentId?.toString();
      const courseFee = enr.courseFullFee || 30000;
      const paidSoFar = studentPaidMap[sId] || 0;
      const balance = Math.max(0, courseFee - paidSoFar);
      totalOutstandingBalance += balance;
    });

    // Operating expenses
    const totalExpenses = expenses.reduce((sum, e: any) => sum + (e.amount || 0), 0);

    const recentPayments = recentPaymentsRaw.map((p: any) => ({
      id: p._id.toString(),
      studentName: p.studentId?.fullName || "Student",
      studentNumber: p.studentId?.studentNumber || "TEC-000",
      receiptNumber: p.receiptNumber,
      paymentType: p.paymentType,
      amount: p.amount || 0,
      paymentDate: p.paymentDate ? new Date(p.paymentDate).toISOString().split("T")[0] : "",
      recordedByName: p.recordedBy?.userName || "Staff",
    }));

    // Format Sessions for Frontend
    const formattedSessions = allSessions.map((s: any) => {
      const cohort = s.cohortId as any;
      const teacher = s.teacherId as any;
      const sessId = s._id.toString();

      return {
        id: sessId,
        cohortId: cohort?._id?.toString() || "",
        cohortCode: cohort?.cohortCode || "General Batch",
        courseTitle: cohort?.courseId?.title || "IT Training",
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        teacherId: teacher?._id?.toString() || "",
        teacherName: teacher?.name || "Instructor",
        capacity: s.capacity || 5,
        enrolledCount: sessionEnrollmentMap[sessId] || 0,
        room: s.room || "Lab 01",
        isActive: s.isActive,
      };
    });

    // 4. Role-specific computations for Teacher vs Admin
    let teacherEnrolledStudents = 0;
    let teacherAssignedCohortsCount = 0;
    let teacherWeeklySessionsCount = 0;
    let teacherExamsCount = 0;

    if (isTeacher) {
      // Find sessions taught by this teacher
      const teacherSessions = formattedSessions.filter(
        (s) => s.teacherId === currentUserId || s.teacherName === sessionUser.name
      );

      teacherWeeklySessionsCount = teacherSessions.length;
      const teacherCohortIds = Array.from(new Set(teacherSessions.map((s) => s.cohortId).filter(Boolean)));
      teacherAssignedCohortsCount = teacherCohortIds.length || activeCohortsCount;

      // Find enrollments in teacher's sessions
      const teacherSessionIds = teacherSessions.map((s) => s.id);
      const teacherEnrollments = activeEnrollments.filter((e: any) =>
        teacherSessionIds.includes(e.sessionGroupId?.toString())
      );

      teacherEnrolledStudents = new Set(teacherEnrollments.map((e: any) => e.studentId?.toString())).size;
      if (teacherEnrolledStudents === 0 && teacherSessions.length === 0) {
        // If teacher is newly created or general instructor, show center active students
        teacherEnrolledStudents = activeStudentsCount;
      }

      // Count exams
      teacherExamsCount = await Exam.countDocuments({
        $or: [
          { cohortId: { $in: teacherCohortIds } },
          {}, // General exams count if unassigned
        ],
      });
    }

    const payload = {
      timestamp: new Date().toISOString(),
      role: sessionUser.role,
      user: {
        id: sessionUser.userId,
        name: sessionUser.name,
        role: sessionUser.role,
      },
      // Admin Metrics
      adminMetrics: {
        totalStudents: activeStudentsCount || totalStudentsCount,
        allRegisteredStudents: totalStudentsCount,
        activeCohorts: activeCohortsCount,
        totalCollectedFees,
        totalOutstandingBalance,
        totalExpenses,
      },
      // Teacher Metrics
      teacherMetrics: {
        enrolledStudents: teacherEnrolledStudents || activeStudentsCount,
        activeCohorts: teacherAssignedCohortsCount || activeCohortsCount,
        weeklySessionsCount: teacherWeeklySessionsCount || formattedSessions.length,
        activeExamsCount: teacherExamsCount || (await Exam.countDocuments()),
      },
      // Shared Real-Time Data
      sessions: formattedSessions,
      recentPayments,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error: any) {
    console.error("GET /api/dashboard/stats error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch dashboard live statistics" },
      { status: 500 }
    );
  }
}
