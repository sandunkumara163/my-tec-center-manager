import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Exam, ExamResult, Enrollment, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();

    const exam = await Exam.findById(params.id).populate("cohortId", "cohortCode");
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    // Find all enrolled students in this exam's cohort
    const enrollments = await Enrollment.find({
      cohortId: exam.cohortId,
      status: { $ne: "dropped" },
    }).populate("studentId", "fullName studentNumber");

    if (!enrollments || enrollments.length === 0) {
      return NextResponse.json({
        success: false,
        message: `No active enrolled students found in cohort ${(exam.cohortId as any)?.cohortCode || "Cohort"}. Please enroll students in this cohort first or use "+ Add Student Result" to add any candidate.`,
        syncedCount: 0,
      });
    }

    // Find existing results for this exam
    const existingResults = await ExamResult.find({ examId: exam._id }).select("studentId").lean();
    const existingStudentIds = new Set(existingResults.map((r) => r.studentId.toString()));

    const newCandidates = [];
    for (const enr of enrollments) {
      if (enr.studentId && !existingStudentIds.has(enr.studentId._id.toString())) {
        newCandidates.push({
          examId: exam._id,
          studentId: enr.studentId._id,
          status: "pending",
          updatedBy: sessionUser.userId,
        });
      }
    }

    if (newCandidates.length > 0) {
      await ExamResult.insertMany(newCandidates);
    }

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "create",
      targetCollection: "examresults",
      targetId: exam._id,
      details: `Synced ${newCandidates.length} students into exam "${exam.title}" (Total enrolled in cohort: ${enrollments.length})`,
    });

    return NextResponse.json({
      success: true,
      message:
        newCandidates.length > 0
          ? `Successfully synced ${newCandidates.length} enrolled student(s) into "${exam.title}"!`
          : `All ${enrollments.length} enrolled student(s) are already registered in this exam.`,
      syncedCount: newCandidates.length,
      totalCohortStudents: enrollments.length,
    });
  } catch (error: any) {
    console.error("POST /api/exams/[id]/sync error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to sync cohort students to exam" },
      { status: 500 }
    );
  }
}
