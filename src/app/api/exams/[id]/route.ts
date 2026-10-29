import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Exam, ExamResult, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const exam = await Exam.findById(params.id).populate("cohortId", "cohortCode").lean();
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, exam });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch exam" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can edit exam assessments." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { title, cohortId, examDate, maxMarks, passMarks } = body;

    await connectToDatabase();

    const exam = await Exam.findById(params.id);
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    if (title !== undefined) exam.title = title.trim();
    if (cohortId !== undefined) exam.cohortId = cohortId;
    if (examDate !== undefined) exam.examDate = new Date(examDate);
    if (maxMarks !== undefined) exam.maxMarks = Number(maxMarks);
    if (passMarks !== undefined) exam.passMarks = Number(passMarks);

    await exam.save();

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "update",
      targetCollection: "exams",
      targetId: exam._id,
      details: `Updated exam assessment "${exam.title}"`,
    });

    return NextResponse.json({
      success: true,
      message: `Exam "${exam.title}" updated successfully`,
      exam,
    });
  } catch (error: any) {
    console.error("PATCH /api/exams/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update exam" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can delete exam assessments." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const exam = await Exam.findById(params.id);
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    // Delete associated exam results to maintain clean DB
    await ExamResult.deleteMany({ examId: params.id });

    // Delete exam
    await Exam.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "delete",
      targetCollection: "exams",
      targetId: params.id,
      details: `Deleted exam assessment "${exam.title}" and its associated student results`,
    });

    return NextResponse.json({
      success: true,
      message: `Exam "${exam.title}" deleted successfully`,
    });
  } catch (error: any) {
    console.error("DELETE /api/exams/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete exam" },
      { status: 500 }
    );
  }
}
