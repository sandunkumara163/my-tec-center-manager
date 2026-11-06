import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import {
  Student,
  Enrollment,
  FeePayment,
  SessionGroup,
  Cohort,
  AuditLog,
  Notification,
} from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";
import { calculateStudentFees } from "@/lib/calculations/fees";
import { isValidSriLankanPhone } from "@/lib/utils";
import { generateNextStudentNumber, generateNextReceiptNumber } from "@/lib/sequences";

export async function GET(request: Request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const cohortId = searchParams.get("cohortId") || "";
    const status = searchParams.get("status") || "";

    // 1. Role-based scoping: If Teacher, only retrieve students in their assigned sessions
    const sessionUser = await getSessionUser();
    let teacherStudentIds: any[] | null = null;

    if (sessionUser?.role === "teacher") {
      const assignedSessions = await SessionGroup.find({
        $or: [
          { teacherId: sessionUser.userId },
          { _id: { $in: sessionUser.assignedSessions || [] } },
        ],
      }).select("_id");
      const assignedSessionIds = assignedSessions.map((s) => s._id);

      const teacherEnrollments = await Enrollment.find({
        sessionGroupId: { $in: assignedSessionIds },
        status: { $ne: "dropped" },
      }).select("studentId");

      teacherStudentIds = teacherEnrollments.map((e) => e.studentId);
    }

    // 2. Fetch Students
    const studentQuery: any = {};
    if (teacherStudentIds !== null) {
      studentQuery._id = { $in: teacherStudentIds };
    }
    if (status && status !== "all") {
      studentQuery.status = status;
    }
    if (search.trim()) {
      const reg = new RegExp(search.trim(), "i");
      studentQuery.$or = [
        { fullName: reg },
        { callingName: reg },
        { studentNumber: reg },
        { phone: reg },
      ];
    }

    const students = await Student.find(studentQuery).sort({ createdAt: -1 }).lean();

    // 2. Fetch Enrollments & Payments in parallel for these students
    const studentIds = students.map((s) => s._id);
    const enrollmentQuery: any = { studentId: { $in: studentIds } };
    if (cohortId && cohortId !== "all") {
      enrollmentQuery.cohortId = cohortId;
    }

    const [enrollments, payments] = await Promise.all([
      Enrollment.find(enrollmentQuery)
        .populate("cohortId", "cohortCode courseId")
        .populate("sessionGroupId", "dayOfWeek startTime endTime capacity room")
        .lean(),
      FeePayment.find({
        studentId: { $in: studentIds },
        status: "valid",
      })
        .select("studentId paymentType amount status")
        .lean(),
    ]);

    // Map enrollments by studentId
    const enrollmentMap: Record<string, any> = {};
    enrollments.forEach((e: any) => {
      enrollmentMap[e.studentId.toString()] = e;
    });

    const paymentsByStudent: Record<string, any[]> = {};
    payments.forEach((p) => {
      const sid = p.studentId.toString();
      if (!paymentsByStudent[sid]) paymentsByStudent[sid] = [];
      paymentsByStudent[sid].push(p);
    });

    // 4. Enrich students list with session and financial calculations
    const enrichedStudents = students
      .filter((s) => {
        // If filtering by cohort, only keep if student has enrollment in that cohort
        if (cohortId && cohortId !== "all") {
          return Boolean(enrollmentMap[s._id.toString()]);
        }
        return true;
      })
      .map((s: any) => {
        const enr = enrollmentMap[s._id.toString()];
        const studentPayments = paymentsByStudent[s._id.toString()] || [];

        const courseFullFee = enr?.courseFullFee || 30000;
        const certFee = enr?.certificationFee || 2500;
        const isCertIncluded = enr?.isCertFeeIncludedInBalance || false;

        const feeSummary = calculateStudentFees(
          courseFullFee,
          certFee,
          studentPayments,
          isCertIncluded
        );

        return {
          id: s._id.toString(),
          studentNumber: s.studentNumber,
          fullName: s.fullName,
          callingName: s.callingName,
          phone: s.phone,
          whatsappPhone: s.whatsappPhone,
          nic: s.nic,
          status: s.status,
          registrationDate: s.registrationDate
            ? s.registrationDate.toISOString().split("T")[0]
            : "",
          cohortId: enr?.cohortId?._id?.toString() || "",
          cohortCode: enr?.cohortId?.cohortCode || "Unassigned",
          sessionId: enr?.sessionGroupId?._id?.toString() || "",
          sessionDay: enr?.sessionGroupId?.dayOfWeek || "Weekend",
          sessionTime: enr?.sessionGroupId
            ? `${enr.sessionGroupId.startTime} - ${enr.sessionGroupId.endTime}`
            : "TBD",
          courseFullFee: feeSummary.courseFullFee,
          certificationFee: feeSummary.certificationFee,
          downPaymentPaid: feeSummary.downPaymentPaid,
          monthlyPaymentsTotal: feeSummary.monthlyPaymentsTotal,
          totalCourseFeePaid: feeSummary.totalCourseFeePaid,
          courseBalance: feeSummary.courseBalance,
          certFeePaid: feeSummary.certFeePaid,
        };
      });

    return NextResponse.json({
      success: true,
      students: enrichedStudents,
    });
  } catch (error: any) {
    console.error("GET /api/students error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch students" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized. Please log in first." }, { status: 401 });
    }

    const body = await request.json();
    const {
      fullName,
      callingName,
      phone,
      whatsappPhone,
      nic,
      guardianName,
      guardianPhone,
      cohortId,
      sessionGroupId,
      courseFullFee,
      certificationFee,
      initialDownPayment,
    } = body;

    if (!fullName || !phone || !cohortId || !sessionGroupId) {
      return NextResponse.json(
        { error: "Full Name, Phone, Cohort, and Session Group are required fields." },
        { status: 400 }
      );
    }

    if (!isValidSriLankanPhone(phone)) {
      return NextResponse.json(
        { error: "Contact Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567 or 0112345678)." },
        { status: 400 }
      );
    }

    if (whatsappPhone && whatsappPhone.trim() && !isValidSriLankanPhone(whatsappPhone)) {
      return NextResponse.json(
        { error: "WhatsApp Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567)." },
        { status: 400 }
      );
    }

    if (guardianPhone && guardianPhone.trim() && !isValidSriLankanPhone(guardianPhone)) {
      return NextResponse.json(
        { error: "Guardian Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567)." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // 1. Capacity Enforcement Check!
    const sessionGroup = await SessionGroup.findById(sessionGroupId);
    if (!sessionGroup) {
      return NextResponse.json({ error: "Selected session group does not exist" }, { status: 404 });
    }

    const activeEnrollmentsCount = await Enrollment.countDocuments({
      sessionGroupId,
      status: { $ne: "dropped" },
    });

    if (activeEnrollmentsCount >= sessionGroup.capacity) {
      return NextResponse.json(
        {
          error: `Session slot is full! (${activeEnrollmentsCount}/${sessionGroup.capacity} seats occupied). Please choose another session group or increase capacity.`,
        },
        { status: 400 }
      );
    }

    // 2. Prevent duplicate student registration by NIC or Contact Phone
    if (nic && nic.trim()) {
      const existingStudentWithNic = await Student.findOne({ nic: nic.trim() });
      if (existingStudentWithNic) {
        return NextResponse.json(
          { error: `A student with NIC ${nic} is already registered (${existingStudentWithNic.fullName})` },
          { status: 400 }
        );
      }
    }

    const existingStudentWithPhone: any = await Student.findOne({
      phone: phone.trim(),
      status: { $ne: "withdrawn" },
    });
    if (existingStudentWithPhone) {
      return NextResponse.json(
        {
          error: `A student with phone number ${phone} is already registered (${existingStudentWithPhone.fullName}). Duplicate registration is not permitted.`,
        },
        { status: 400 }
      );
    }

    // 3. Generate collision-proof sequential student number (e.g. TEC-2026-004)
    const currentYear = new Date().getFullYear();
    const studentNumber = await generateNextStudentNumber(currentYear);

    // 4. Create Student
    const newStudent = await Student.create({
      studentNumber,
      fullName: fullName.trim(),
      callingName: (callingName || fullName.split(" ")[0]).trim(),
      phone: phone.trim(),
      whatsappPhone: (whatsappPhone || phone).trim(),
      nic: nic ? nic.trim() : undefined,
      guardianName: guardianName ? guardianName.trim() : undefined,
      guardianPhone: guardianPhone ? guardianPhone.trim() : undefined,
      status: "active",
      registrationDate: new Date(),
    });

    // 5. Create Enrollment
    const newEnrollment = await Enrollment.create({
      studentId: newStudent._id,
      cohortId,
      sessionGroupId,
      courseFullFee: Number(courseFullFee) || 30000,
      certificationFee: Number(certificationFee) || 2500,
      isCertFeeIncludedInBalance: false,
      status: "active",
    });

    // 6. Record Initial Down Payment if paid upon registration
    let createdPayment = null;
    const downPaymentAmount = Number(initialDownPayment) || 0;
    if (downPaymentAmount > 0) {
      let receiptNumber = await generateNextReceiptNumber(currentYear);
      let attempts = 0;
      while (!createdPayment && attempts < 5) {
        try {
          attempts++;
          createdPayment = await FeePayment.create({
            receiptNumber,
            studentId: newStudent._id,
            enrollmentId: newEnrollment._id,
            paymentType: "down_payment",
            amount: downPaymentAmount,
            paymentDate: new Date(),
            paymentMethod: "cash",
            referenceNumber: `INIT-${studentNumber}`,
            notes: "Registration Down Payment",
            recordedBy: {
              userId: sessionUser.userId,
              userName: sessionUser.name,
              role: sessionUser.role,
            },
            status: "valid",
          });
        } catch (payErr: any) {
          if (payErr.code === 11000 || (payErr.message && payErr.message.includes("E11000"))) {
            receiptNumber = await generateNextReceiptNumber(currentYear);
          } else {
            throw payErr;
          }
        }
      }
    }

    // 7. Audit Log
    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "create",
      targetCollection: "students",
      targetId: newStudent._id,
      details: `Registered new student ${newStudent.fullName} (${newStudent.studentNumber}) into cohort ${cohortId}. Down payment: LKR ${downPaymentAmount}`,
    });

    if (sessionUser.role === "teacher") {
      try {
        await Notification.create({
          title: "New Student Registered",
          message: `Teacher ${sessionUser.name} registered new student ${newStudent.fullName} (${newStudent.studentNumber}).`,
          type: "student_created",
          actorId: sessionUser.userId,
          actorName: sessionUser.name,
          actorRole: "teacher",
          targetId: newStudent._id.toString(),
          targetType: "student",
        });
      } catch (notifErr) {
        console.error("Failed to create student notification:", notifErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Student registered successfully",
      student: newStudent,
      enrollment: newEnrollment,
      payment: createdPayment,
    });
  } catch (error: any) {
    console.error("POST /api/students error:", error);
    return NextResponse.json({ error: error.message || "Failed to register student" }, { status: 500 });
  }
}
