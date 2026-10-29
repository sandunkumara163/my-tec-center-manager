import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Course, Cohort, Enrollment, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectToDatabase();

    const [courses, cohorts] = await Promise.all([
      Course.find().sort({ createdAt: -1 }).lean(),
      Cohort.find().select("courseId").lean(),
    ]);

    const cohortCountsByCourse: Record<string, number> = {};
    cohorts.forEach((c) => {
      const cid = c.courseId?.toString();
      if (cid) {
        cohortCountsByCourse[cid] = (cohortCountsByCourse[cid] || 0) + 1;
      }
    });

    const enriched = courses.map((course: any) => ({
      id: course._id.toString(),
      title: course.title,
      code: course.code,
      description: course.description || "",
      defaultFeeMinorUnits: course.defaultFeeMinorUnits,
      defaultCertificationFeeMinorUnits: course.defaultCertificationFeeMinorUnits,
      durationWeeks: course.durationWeeks,
      isActive: course.isActive,
      cohortsCount: cohortCountsByCourse[course._id.toString()] || 0,
      createdAt: course.createdAt ? course.createdAt.toISOString().split("T")[0] : "",
    }));

    return NextResponse.json({
      success: true,
      courses: enriched,
    });
  } catch (error: any) {
    console.error("GET /api/courses error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch courses" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can create courses." },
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

    if (!title?.trim() || !code?.trim()) {
      return NextResponse.json(
        { error: "Course title and course code are required." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const normalizedCode = code.trim().toUpperCase();
    const existing = await Course.findOne({ code: normalizedCode });
    if (existing) {
      return NextResponse.json(
        { error: `Course code "${normalizedCode}" already exists.` },
        { status: 400 }
      );
    }

    const newCourse = await Course.create({
      title: title.trim(),
      code: normalizedCode,
      description: description?.trim() || "",
      defaultFeeMinorUnits: Number(defaultFeeMinorUnits) || 30000,
      defaultCertificationFeeMinorUnits: Number(defaultCertificationFeeMinorUnits) || 2500,
      durationWeeks: Number(durationWeeks) || 16,
      isActive: isActive !== false,
    });

    await AuditLog.create({
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      action: "create",
      targetCollection: "courses",
      targetId: newCourse._id,
      details: `Created new course "${newCourse.title}" (${newCourse.code}) with fee LKR ${newCourse.defaultFeeMinorUnits}`,
    });

    return NextResponse.json({
      success: true,
      message: "Course created successfully",
      course: newCourse,
    });
  } catch (error: any) {
    console.error("POST /api/courses error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create course" },
      { status: 500 }
    );
  }
}
