import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Cohort, SessionGroup, Enrollment, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const cohort = await Cohort.findById(params.id).populate("courseId").lean();
    if (!cohort) {
      return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, cohort });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch cohort" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can update cohorts." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { courseId, cohortCode, startDate, endDate, targetIntake, status } = body;

    await connectToDatabase();

    const cohort = await Cohort.findById(params.id);
    if (!cohort) {
      return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
    }

    if (cohortCode) {
      const normalizedCode = cohortCode.trim().toUpperCase();
      if (normalizedCode !== cohort.cohortCode) {
        const existing = await Cohort.findOne({
          cohortCode: normalizedCode,
          _id: { $ne: params.id },
        });
        if (existing) {
          return NextResponse.json(
            { error: `Cohort code "${normalizedCode}" already exists.` },
            { status: 400 }
          );
        }
        cohort.cohortCode = normalizedCode;
      }
    }

    if (courseId) cohort.courseId = courseId;
    if (startDate) cohort.startDate = new Date(startDate);
    if (endDate !== undefined) cohort.endDate = endDate ? new Date(endDate) : undefined;
    if (targetIntake !== undefined) cohort.targetIntake = Number(targetIntake) || 20;
    if (status) cohort.status = status;

    await cohort.save();

    await AuditLog.create({
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      action: "update",
      targetCollection: "cohorts",
      targetId: cohort._id,
      details: `Updated cohort "${cohort.cohortCode}"`,
    });

    return NextResponse.json({
      success: true,
      message: "Cohort updated successfully",
      cohort,
    });
  } catch (error: any) {
    console.error("PATCH /api/cohorts/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update cohort" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can delete cohorts." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const cohort = await Cohort.findById(params.id);
    if (!cohort) {
      return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
    }

    // CRASH PREVENTION: Check if any active students are enrolled in this cohort
    const enrolledCount = await Enrollment.countDocuments({
      cohortId: params.id,
      status: { $ne: "dropped" },
    });

    if (enrolledCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete cohort "${cohort.cohortCode}" because ${enrolledCount} active student(s) are currently enrolled in it. Please reassign or update student enrollments first.`,
        },
        { status: 400 }
      );
    }

    // Delete associated session groups for this cohort so no orphaned sessions exist
    await SessionGroup.deleteMany({ cohortId: params.id });

    // Delete cohort
    await Cohort.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      action: "delete",
      targetCollection: "cohorts",
      targetId: params.id,
      details: `Deleted cohort "${cohort.cohortCode}" and its associated session slots`,
    });

    return NextResponse.json({
      success: true,
      message: `Cohort "${cohort.cohortCode}" deleted successfully`,
    });
  } catch (error: any) {
    console.error("DELETE /api/cohorts/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete cohort" },
      { status: 500 }
    );
  }
}
