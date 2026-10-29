import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Course, Cohort, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const course = await Course.findById(params.id).lean();
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, course });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch course" },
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
        { error: "Unauthorized. Only administrators can update courses." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      title,
      code,
      description,
      defaultFeeMinorUnits,
      defaultCertificationFeeMinorUnits,
      durationWeeks,
      isActive,
    } = body;

    await connectToDatabase();

    const course = await Course.findById(params.id);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    if (code) {
      const normalizedCode = code.trim().toUpperCase();
      if (normalizedCode !== course.code) {
        const existing = await Course.findOne({
          code: normalizedCode,
          _id: { $ne: params.id },
        });
        if (existing) {
          return NextResponse.json(
            { error: `Course code "${normalizedCode}" already exists on another course.` },
            { status: 400 }
          );
        }
        course.code = normalizedCode;
      }
    }

    if (title !== undefined) course.title = title.trim();
    if (description !== undefined) course.description = description.trim();
    if (defaultFeeMinorUnits !== undefined)
      course.defaultFeeMinorUnits = Number(defaultFeeMinorUnits);
    if (defaultCertificationFeeMinorUnits !== undefined)
      course.defaultCertificationFeeMinorUnits = Number(defaultCertificationFeeMinorUnits);
    if (durationWeeks !== undefined)
      course.durationWeeks = Number(durationWeeks);
    if (isActive !== undefined) course.isActive = Boolean(isActive);

    await course.save();

    await AuditLog.create({
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      action: "update",
      targetCollection: "courses",
      targetId: course._id,
      details: `Updated course "${course.title}" (${course.code})`,
    });

    return NextResponse.json({
      success: true,
      message: "Course updated successfully",
      course,
    });
  } catch (error: any) {
    console.error("PATCH /api/courses/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update course" },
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
        { error: "Unauthorized. Only administrators can delete courses." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const course = await Course.findById(params.id);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    // CRASH PREVENTION: Check if any cohorts reference this course
    const linkedCohortsCount = await Cohort.countDocuments({ courseId: params.id });
    if (linkedCohortsCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete course "${course.title}" because it has ${linkedCohortsCount} associated cohort(s). Please delete or reassign those cohorts first.`,
        },
        { status: 400 }
      );
    }

    await Course.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      action: "delete",
      targetCollection: "courses",
      targetId: params.id,
      details: `Deleted course "${course.title}" (${course.code})`,
    });

    return NextResponse.json({
      success: true,
      message: `Course "${course.title}" deleted successfully`,
    });
  } catch (error: any) {
    console.error("DELETE /api/courses/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete course" },
      { status: 500 }
    );
  }
}
