import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Exam, ExamResult, Cohort, Course, Student, Enrollment, User, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get("courseId") || "all";
    const cohortId = searchParams.get("cohortId") || "all";
    const examId = searchParams.get("examId") || "all";
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search") || "";

    // 1. Fetch all active Courses
    const courses = await Course.find({ isActive: true }).select("title code").lean();

    // 2. Build Exam Query based on Course, Cohort, Exam filters
    const examQuery: any = {};

    if (examId !== "all") {
      examQuery._id = examId;
    }

    if (cohortId !== "all") {
      examQuery.cohortId = cohortId;
    } else if (courseId !== "all") {
      const courseCohorts = await Cohort.find({ courseId }).select("_id").lean();
      const courseCohortIds = courseCohorts.map((c) => c._id);
      examQuery.cohortId = { $in: courseCohortIds };
    }

    const exams = await Exam.find(examQuery)
      .populate({
        path: "cohortId",
        populate: { path: "courseId", select: "title code" },
      })
      .sort({ examDate: -1 })
      .lean();

    const examIds = exams.map((e) => e._id);

    // 3. Fetch Results for these exams
    const resultQuery: any = { examId: { $in: examIds } };
    if (status !== "all") {
      resultQuery.status = status;
    }

    const results = await ExamResult.find(resultQuery)
      .populate("studentId", "fullName callingName studentNumber phone")
      .populate({
        path: "examId",
        populate: {
          path: "cohortId",
          populate: { path: "courseId", select: "title code" },
        },
      })
      .sort({ updatedAt: -1 })
      .lean();

    // Text search filter
    const filteredResults = results.filter((r: any) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      const studentName = r.studentId?.fullName?.toLowerCase() || "";
      const studentNumber = r.studentId?.studentNumber?.toLowerCase() || "";
      const examTitle = (r.examId as any)?.title?.toLowerCase() || "";
      const cohortCode = (r.examId as any)?.cohortId?.cohortCode?.toLowerCase() || "";
      const courseTitle = (r.examId as any)?.cohortId?.courseId?.title?.toLowerCase() || "";
      return (
        studentName.includes(s) ||
        studentNumber.includes(s) ||
        examTitle.includes(s) ||
        cohortCode.includes(s) ||
        courseTitle.includes(s)
      );
    });

    const enriched = filteredResults.map((r: any) => {
      const exam = r.examId as any;
      const cohort = exam?.cohortId as any;
      const course = cohort?.courseId as any;

      return {
        id: r._id.toString(),
        examId: exam?._id?.toString() || "",
        title: exam?.title || "Assessment",
        cohortId: cohort?._id?.toString() || "",
        cohortCode: cohort?.cohortCode || "Cohort",
        courseId: course?._id?.toString() || "",
        courseTitle: course?.title || "Computer Course",
        courseCode: course?.code || "COURSE",
        date: exam?.examDate ? exam.examDate.toISOString().split("T")[0] : "",
        maxMarks: exam?.maxMarks || 100,
        passMarks: exam?.passMarks || 50,
        studentId: r.studentId?._id?.toString() || "",
        studentName: r.studentId?.fullName || "Student",
        studentNumber: r.studentId?.studentNumber || "TEC-000",
        phone: r.studentId?.phone || "",
        marks: r.marksObtained ?? null,
        status: r.status,
        remarks: r.remarks || "",
      };
    });

    // Fetch cohort enrollment counts to help UI display candidate readiness
    const allCohortEnrollments = await Enrollment.find({ status: { $ne: "dropped" } }).select("cohortId").lean();
    const cohortEnrollmentCounts: Record<string, number> = {};
    allCohortEnrollments.forEach((en: any) => {
      const cid = en.cohortId?.toString();
      if (cid) cohortEnrollmentCounts[cid] = (cohortEnrollmentCounts[cid] || 0) + 1;
    });

    return NextResponse.json({
      success: true,
      courses: courses.map((c: any) => ({
        id: c._id.toString(),
        title: c.title,
        code: c.code,
      })),
      exams: exams.map((e: any) => {
        const eid = e._id.toString();
        const cid = (e.cohortId as any)?._id?.toString() || e.cohortId?.toString() || "";
        const courseObj = (e.cohortId as any)?.courseId;
        const cCount = results.filter((r: any) => (r.examId?._id?.toString() || r.examId?.toString()) === eid).length;
        return {
          id: eid,
          title: e.title,
          cohortId: cid,
          cohortCode: (e.cohortId as any)?.cohortCode || "Cohort",
          courseId: courseObj?._id?.toString() || "",
          courseTitle: courseObj?.title || "Course",
          courseCode: courseObj?.code || "",
          date: e.examDate ? e.examDate.toISOString().split("T")[0] : "",
          maxMarks: e.maxMarks,
          passMarks: e.passMarks,
          candidateCount: cCount,
          enrolledCohortCount: cohortEnrollmentCounts[cid] || 0,
        };
      }),
      results: enriched,
    });
  } catch (error: any) {
    console.error("GET /api/exams error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch exams" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json({ error: "Access denied. Only administrators can schedule exams." }, { status: 403 });
    }

    const body = await request.json();
    const { cohortId, title, examDate, maxMarks, passMarks } = body;

    if (!cohortId || !title || !examDate) {
      return NextResponse.json({ error: "Cohort, exam title, and exam date are required." }, { status: 400 });
    }

    await connectToDatabase();

    // 1. Create Exam
    const newExam = await Exam.create({
      cohortId,
      title: title.trim(),
      examDate: new Date(examDate),
      maxMarks: Number(maxMarks) || 100,
      passMarks: Number(passMarks) || 50,
    });

    // 2. Initialize Pending ExamResult entries for all students currently enrolled in this cohort
    const enrollments = await Enrollment.find({
      cohortId,
      status: { $ne: "dropped" },
    }).select("studentId");

    if (enrollments.length > 0) {
      const initialResults = enrollments.map((e) => ({
        examId: newExam._id,
        studentId: e.studentId,
        status: "pending",
        updatedBy: sessionUser.userId,
      }));

      await ExamResult.insertMany(initialResults);
    }

    // 3. Audit Log
    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "create",
      targetCollection: "exams",
      targetId: newExam._id,
      details: `Scheduled new exam "${newExam.title}" for cohort ${cohortId} with ${enrollments.length} candidate students.`,
    });

    return NextResponse.json({
      success: true,
      message: "Exam scheduled successfully",
      exam: newExam,
    });
  } catch (error: any) {
    console.error("POST /api/exams error:", error);
    return NextResponse.json({ error: error.message || "Failed to schedule exam" }, { status: 500 });
  }
}
