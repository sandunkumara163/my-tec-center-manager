import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { ExamResult, Exam, Student, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { resultId, examId, studentId, marks, remarks, status } = body;

    if (!resultId && (!examId || !studentId)) {
      return NextResponse.json(
        { error: "Either Result ID or both Exam ID and Student ID are required." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    let examResult: any = null;

    if (resultId) {
      examResult = await ExamResult.findById(resultId).populate("examId").populate("studentId");
      if (!examResult) {
        return NextResponse.json({ error: "Exam result record not found" }, { status: 404 });
      }
    } else {
      // Find or create
      examResult = await ExamResult.findOne({ examId, studentId }).populate("examId").populate("studentId");
      if (!examResult) {
        const targetExam = await Exam.findById(examId);
        const targetStudent = await Student.findById(studentId);
        if (!targetExam || !targetStudent) {
          return NextResponse.json({ error: "Exam or Student not found" }, { status: 404 });
        }
        examResult = new ExamResult({
          examId,
          studentId,
          status: "pending",
          updatedBy: sessionUser.userId,
        });
        examResult.examId = targetExam;
        examResult.studentId = targetStudent;
      }
    }

    const exam = examResult.examId as any;
    const student = examResult.studentId as any;

    if (marks !== null && marks !== undefined && marks !== "") {
      const numericMarks = Number(marks);
      if (numericMarks < 0 || numericMarks > (exam.maxMarks || 100)) {
        return NextResponse.json(
          { error: `Marks must be between 0 and ${exam.maxMarks || 100}` },
          { status: 400 }
        );
      }

      examResult.marksObtained = numericMarks;
      examResult.status = numericMarks >= (exam.passMarks || 50) ? "pass" : "fail";
    } else {
      examResult.marksObtained = undefined;
      examResult.status = "pending";
    }

    if (status && ["pass", "fail", "pending"].includes(status)) {
      examResult.status = status;
    }

    if (remarks !== undefined) {
      examResult.remarks = remarks.trim();
    }

    examResult.updatedBy = sessionUser.userId as any;
    await examResult.save();

    // Audit Log
    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: resultId ? "update" : "create",
      targetCollection: "examresults",
      targetId: examResult._id,
      details: `${resultId ? "Updated" : "Added"} marks for ${student?.fullName || "student"} on "${exam?.title}": ${marks ?? "Pending"} (${examResult.status})`,
    });

    return NextResponse.json({
      success: true,
      message: `Exam result ${resultId ? "updated" : "recorded"} successfully for ${student?.fullName || "student"}`,
      result: {
        id: examResult._id.toString(),
        examId: examResult.examId?._id ? examResult.examId._id.toString() : examResult.examId?.toString(),
        studentId: examResult.studentId?._id ? examResult.studentId._id.toString() : examResult.studentId?.toString(),
        marks: examResult.marksObtained,
        status: examResult.status,
        remarks: examResult.remarks,
      },
    });
  } catch (error: any) {
    console.error("POST /api/exams/marks error:", error);
    return NextResponse.json({ error: error.message || "Failed to update marks" }, { status: 500 });
  }
}
