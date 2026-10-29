import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { ExamResult, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can edit exam results." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { marks, status, remarks } = body;

    await connectToDatabase();

    const result = await ExamResult.findById(params.id).populate("examId").populate("studentId");
    if (!result) {
      return NextResponse.json({ error: "Exam result record not found" }, { status: 404 });
    }

    const exam = result.examId as any;

    if (marks !== null && marks !== undefined && marks !== "") {
      const numericMarks = Number(marks);
      if (numericMarks < 0 || numericMarks > (exam?.maxMarks || 100)) {
        return NextResponse.json(
          { error: `Marks must be between 0 and ${exam?.maxMarks || 100}` },
          { status: 400 }
        );
      }
      result.marksObtained = numericMarks;
      result.status = numericMarks >= (exam?.passMarks || 50) ? "pass" : "fail";
    } else {
      result.marksObtained = undefined;
      result.status = "pending";
    }

    if (status && ["pass", "fail", "pending"].includes(status)) {
      result.status = status;
    }

    if (remarks !== undefined) {
      result.remarks = remarks.trim();
    }

    result.updatedBy = sessionUser.userId as any;
    await result.save();

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "update",
      targetCollection: "examresults",
      targetId: result._id,
      details: `Updated exam result for student ${(result.studentId as any)?.fullName || "Unknown"} (Marks: ${result.marksObtained ?? "N/A"}, Status: ${result.status})`,
    });

    return NextResponse.json({
      success: true,
      message: "Student exam result updated successfully",
      result: {
        id: result._id.toString(),
        marks: result.marksObtained,
        status: result.status,
        remarks: result.remarks,
      },
    });
  } catch (error: any) {
    console.error("PATCH /api/exams/marks/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update exam result" },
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
        { error: "Unauthorized. Only administrators can delete exam result records." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const result = await ExamResult.findById(params.id);
    if (!result) {
      return NextResponse.json({ error: "Exam result record not found" }, { status: 404 });
    }

    await ExamResult.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "delete",
      targetCollection: "examresults",
      targetId: params.id,
      details: `Deleted student exam result record ID ${params.id}`,
    });

    return NextResponse.json({
      success: true,
      message: "Student exam result record deleted successfully",
    });
  } catch (error: any) {
    console.error("DELETE /api/exams/marks/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete exam result record" },
      { status: 500 }
    );
  }
}
