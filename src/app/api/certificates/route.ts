import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import {
  Certificate,
  Student,
  Enrollment,
  FeePayment,
  ExamResult,
  Cohort,
  SessionGroup,
} from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";
import { calculateStudentFees } from "@/lib/calculations/fees";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search") || "";

    // 1. Fetch all active enrollments to evaluate certificates (scoped if teacher)
    const isTeacher = sessionUser.role === "teacher";
    let enrollmentQuery: any = { status: { $ne: "dropped" } };

    if (isTeacher) {
      const assignedSessions = await SessionGroup.find({
        $or: [
          { teacherId: sessionUser.userId },
          { _id: { $in: sessionUser.assignedSessions || [] } },
        ],
      }).select("_id cohortId");

      const sessionIds = assignedSessions.map((s) => s._id);
      const cohortIds = assignedSessions.map((s) => s.cohortId).filter(Boolean);

      enrollmentQuery.$or = [
        { sessionGroupId: { $in: sessionIds } },
        { cohortId: { $in: cohortIds } },
      ];
    }

    const enrollments = await Enrollment.find(enrollmentQuery)
      .populate("studentId")
      .populate({
        path: "cohortId",
        select: "cohortCode courseId",
        populate: { path: "courseId", select: "title code" },
      })
      .lean();

    const studentIds = enrollments
      .filter((e: any) => Boolean(e.studentId))
      .map((e: any) => e.studentId._id);

    // 2. Fetch payments, exam results, and certificates in parallel for these students
    const [payments, passedExams, existingCerts] = await Promise.all([
      FeePayment.find({
        studentId: { $in: studentIds },
        status: "valid",
      }).select("studentId paymentType amount status").lean(),
      ExamResult.find({
        studentId: { $in: studentIds },
        status: "pass",
      }).select("studentId").lean(),
      Certificate.find().lean(),
    ]);

    const paymentsByStudent: Record<string, any[]> = {};
    payments.forEach((p) => {
      const sid = p.studentId.toString();
      if (!paymentsByStudent[sid]) paymentsByStudent[sid] = [];
      paymentsByStudent[sid].push(p);
    });

    const passedStudentIds = new Set(passedExams.map((e: any) => e.studentId.toString()));

    const certByStudentAndCohort: Record<string, any> = {};
    existingCerts.forEach((c) => {
      const key = `${c.studentId.toString()}_${c.cohortId.toString()}`;
      certByStudentAndCohort[key] = c;
    });

    // 5. Evaluate Eligibility Engine for each enrolled student
    const evaluatedList = [];

    for (const enr of enrollments as any[]) {
      if (!enr.studentId) continue;

      const sid = enr.studentId._id.toString();
      const cohId = enr.cohortId?._id?.toString() || "";
      const certKey = `${sid}_${cohId}`;
      const existingCert = certByStudentAndCohort[certKey];

      // Calculate Fees
      const studentPayments = paymentsByStudent[sid] || [];
      const feeSummary = calculateStudentFees(
        enr.courseFullFee || 30000,
        enr.certificationFee || 2500,
        studentPayments,
        enr.isCertFeeIncludedInBalance || false
      );

      // Automated Eligibility Rules
      const examPassed = passedStudentIds.has(sid);
      const courseFeeSettled = feeSummary.courseBalance === 0;
      const certFeePaid = feeSummary.certFeePaid;
      const isEligible = examPassed && courseFeeSettled && certFeePaid;

      let certStatus = existingCert?.status || (isEligible ? "eligible" : "not_eligible");
      // If was not_eligible but now meets all 3 criteria, auto-upgrade to eligible
      if (existingCert && existingCert.status === "not_eligible" && isEligible) {
        certStatus = "eligible";
      }

      evaluatedList.push({
        id: existingCert?._id?.toString() || `pending-${sid}`,
        studentId: sid,
        studentName: enr.studentId.fullName,
        studentNumber: enr.studentId.studentNumber,
        phone: enr.studentId.phone,
        cohortId: cohId,
        cohortCode: enr.cohortId?.cohortCode || "Cohort",
        courseTitle: enr.cohortId?.courseId?.title || "Information & Communication Technology",
        certificateRecordId: existingCert?._id?.toString() || null,
        certificateNumber: existingCert?.certificateNumber || null,
        issueDate: existingCert?.issueDate
          ? existingCert.issueDate.toISOString().split("T")[0]
          : null,
        status: certStatus,
        remarks: existingCert?.remarks || "",
        eligibilityCheck: {
          examPassed,
          courseFeeSettled,
          certFeePaid,
          isEligible,
        },
        feeSummary: {
          courseBalance: feeSummary.courseBalance,
          certFeePaid: feeSummary.certFeePaid,
        },
      });
    }

    // Apply Filter & Search
    const filtered = evaluatedList.filter((c) => {
      if (status !== "all" && c.status !== status) return false;
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        c.studentName.toLowerCase().includes(s) ||
        c.studentNumber.toLowerCase().includes(s) ||
        (c.certificateNumber && c.certificateNumber.toLowerCase().includes(s))
      );
    });

    return NextResponse.json({
      success: true,
      certificates: filtered,
    });
  } catch (error: any) {
    console.error("GET /api/certificates error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch certificates" }, { status: 500 });
  }
}
