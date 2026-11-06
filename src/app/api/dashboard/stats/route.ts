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
import { calculateStudentFees } from "@/lib/calculations/fees";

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

    // 1. Fetch active students first so all financial calculations are scoped strictly to existing active students
    const activeStudents = await Student.find({ status: { $ne: "withdrawn" } })
      .select("_id fullName studentNumber status")
      .lean();

    const activeStudentIds = activeStudents.map((s) => s._id);
    const activeStudentsCount = activeStudents.filter((s) => s.status === "active").length;
    const totalStudentsCount = activeStudents.length;

    // 2. Parallel fetch of all collections concurrently for instant real-time response
    const [
      activeCohortsCount,
      allSessions,
      activeEnrollments,
      validPayments,
      expenses,
      recentPaymentsRaw,
    ] = await Promise.all([
      Cohort.countDocuments({ status: "active" }),
      SessionGroup.find({ isActive: true })
        .populate({
          path: "cohortId",
          select: "cohortCode courseId status",
          populate: { path: "courseId", select: "title code" },
        })
        .populate("teacherId", "name email")
        .lean(),
      Enrollment.find({
        studentId: { $in: activeStudentIds },
        status: { $ne: "dropped" },
      })
        .select("studentId sessionGroupId courseFullFee certificationFee isCertFeeIncludedInBalance")
        .lean(),
      FeePayment.find({
        status: "valid",
      })
        .select("amount studentId paymentType")
        .lean(),
      Expense.find().select("amount").lean(),
      FeePayment.find({ status: { $ne: "reversed" } })
        .sort({ paymentDate: -1, createdAt: -1 })
        .limit(6)
        .populate("studentId", "fullName studentNumber")
        .lean(),
    ]);

    // Map enrollment count per session group
    const sessionEnrollmentMap: Record<string, number> = {};
    activeEnrollments.forEach((enr: any) => {
      const sessId = enr.sessionGroupId?.toString();
      if (sessId) {
        sessionEnrollmentMap[sessId] = (sessionEnrollmentMap[sessId] || 0) + 1;
      }
    });

    // Group valid payments by student
    const studentPaymentsMap: Record<string, any[]> = {};
    let totalCollectedFees = 0;

    validPayments.forEach((p: any) => {
      const amt = Number(p.amount) || 0;
      const sId = p.studentId?.toString();
      const type = p.paymentType;

      if (type === "down_payment" || type === "monthly_payment") {
        totalCollectedFees += amt;
      }

      if (sId) {
        if (!studentPaymentsMap[sId]) {
          studentPaymentsMap[sId] = [];
        }
        studentPaymentsMap[sId].push({
          paymentType: p.paymentType,
          amount: amt,
          status: "valid",
        });
      }
    });

    // Calculate outstanding balances across active enrollments using the official fee calculation formula
    const enrollmentMap: Record<string, any> = {};
    activeEnrollments.forEach((e: any) => {
      const sId = e.studentId?.toString();
      if (sId) enrollmentMap[sId] = e;
    });

    let totalOutstandingBalance = 0;
    activeStudents.forEach((student: any) => {
      const sId = student._id.toString();
      const enr = enrollmentMap[sId];
      if (!enr) return; // Student not enrolled in a course, balance is 0

      const courseFullFee = Number(enr.courseFullFee) || 30000;
      const certFee = Number(enr.certificationFee) || 2500;
      const isCertIncluded = enr.isCertFeeIncludedInBalance || false;
      const stPayments = studentPaymentsMap[sId] || [];

      const feeSummary = calculateStudentFees(
        courseFullFee,
        certFee,
        stPayments,
        isCertIncluded
      );

      totalOutstandingBalance += feeSummary.courseBalance;
    });

    // Operating expenses
    const totalExpenses = expenses.reduce((sum, e: any) => sum + (Number(e.amount) || 0), 0);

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

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (error: any) {
    console.error("GET /api/dashboard/stats error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch dashboard live statistics" },
      { status: 500 }
    );
  }
}
