import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Certificate, Student, Cohort, Enrollment, FeePayment, ExamResult, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";
import { calculateStudentFees } from "@/lib/calculations/fees";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Access denied. Only administrators can issue certificates." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { studentId, cohortId, certificateNumber, issueDate, status, remarks } = body;

    if (!studentId || !cohortId) {
      return NextResponse.json(
        { error: "Student ID and Cohort ID are required." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const student = await Student.findById(studentId);
    const cohort = await Cohort.findById(cohortId);
    if (!student || !cohort) {
      return NextResponse.json({ error: "Student or Cohort not found" }, { status: 404 });
    }

    // 1. Strict Eligibility Validation (Check all 3 graduation requirements)
    const enrollment = await Enrollment.findOne({
      studentId,
      cohortId,
      status: { $ne: "dropped" },
    });

    if (!enrollment) {
      return NextResponse.json(
        { error: "Cannot issue certificate: Active enrollment not found for this student in this cohort." },
        { status: 400 }
      );
    }

    const [payments, passedExam] = await Promise.all([
      FeePayment.find({ studentId, status: "valid" }).lean(),
      ExamResult.findOne({ studentId, status: "pass" }).lean(),
    ]);

    const feeSummary = calculateStudentFees(
      enrollment.courseFullFee || 30000,
      enrollment.certificationFee || 2500,
      payments as any,
      enrollment.isCertFeeIncludedInBalance || false
    );

    const examPassed = Boolean(passedExam);
    const courseFeeSettled = feeSummary.courseBalance === 0;
    const certFeePaid = feeSummary.certFeePaid;

    if (!examPassed || !courseFeeSettled || !certFeePaid) {
      const pendingReasons: string[] = [];
      if (!examPassed) pendingReasons.push("Final Exam not passed");
      if (!courseFeeSettled)
        pendingReasons.push(`Course fee unsettled (LKR ${feeSummary.courseBalance.toLocaleString()} remaining)`);
      if (!certFeePaid) pendingReasons.push("Certification fee unpaid");

      return NextResponse.json(
        {
          error: `Cannot issue certificate: Student is ineligible. Pending requirements: ${pendingReasons.join(", ")}.`,
        },
        { status: 400 }
      );
    }

    // Auto-generate certificate serial number if not manually provided
    let serialNum = certificateNumber ? certificateNumber.trim() : "";
    if (!serialNum) {
      const count = await Certificate.countDocuments({ status: "issued" });
      const currentYear = new Date().getFullYear();
      serialNum = `MYTEC-${cohort.cohortCode}-${currentYear}-${String(count + 1).padStart(4, "0")}`;
    }

    // Upsert Certificate
    const cert = await Certificate.findOneAndUpdate(
      { studentId, cohortId },
      {
        $set: {
          studentId,
          cohortId,
          certificateNumber: serialNum,
          issueDate: issueDate ? new Date(issueDate) : new Date(),
          status: status || "issued",
          remarks: remarks !== undefined ? remarks.trim() : "",
          issuedBy: sessionUser.userId,
          eligibilityCheck: {
            examPassed: true,
            courseFeeSettled: true,
            certFeePaid: true,
          },
        },
      },
      { upsert: true, new: true }
    );

    // Audit Log
    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "create",
      targetCollection: "certificates",
      targetId: cert._id,
      details: `Issued Certificate #${cert.certificateNumber} to ${student.fullName} (${student.studentNumber}) for cohort ${cohort.cohortCode}`,
    });

    return NextResponse.json({
      success: true,
      message: `Certificate #${cert.certificateNumber} successfully issued to ${student.fullName}!`,
      certificate: cert,
    });
  } catch (error: any) {
    console.error("POST /api/certificates/issue error:", error);
    return NextResponse.json({ error: error.message || "Failed to issue certificate" }, { status: 500 });
  }
}
