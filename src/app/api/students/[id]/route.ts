import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import {
  Student,
  Enrollment,
  FeePayment,
  Attendance,
  ExamResult,
  Certificate,
  SessionGroup,
  Cohort,
  AuditLog,
  Notification,
} from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";
import { calculateStudentFees } from "@/lib/calculations/fees";
import { isValidSriLankanPhone } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();

    const student = await Student.findById(params.id).lean();
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Fetch enrollment
    const enrollment = await Enrollment.findOne({ studentId: params.id })
      .populate("cohortId", "cohortCode startDate endDate targetIntake status")
      .populate("sessionGroupId", "dayOfWeek startTime endTime capacity room")
      .lean();

    // Fetch fee payments
    const payments = await FeePayment.find({
      studentId: params.id,
      status: "valid",
    })
      .sort({ paymentDate: -1 })
      .lean();

    const courseFullFee = enrollment?.courseFullFee || 30000;
    const certFee = enrollment?.certificationFee || 2500;
    const isCertIncluded = enrollment?.isCertFeeIncludedInBalance || false;

    const feeSummary = calculateStudentFees(
      courseFullFee,
      certFee,
      payments,
      isCertIncluded
    );

    // Fetch attendance
    const attendanceRecords = await Attendance.find({ studentId: params.id })
      .populate("classMeetingId")
      .sort({ markedAt: -1 })
      .lean();

    // Fetch exam results
    const examResults = await ExamResult.find({ studentId: params.id })
      .populate("examId")
      .lean();

    // Fetch certificate
    const certificate = await Certificate.findOne({ studentId: params.id }).lean();

    const formattedStudent = {
      id: student._id.toString(),
      studentNumber: student.studentNumber,
      fullName: student.fullName,
      callingName: student.callingName,
      phone: student.phone,
      whatsappPhone: student.whatsappPhone || "",
      nic: student.nic || "",
      guardianName: student.guardianName || "",
      guardianPhone: student.guardianPhone || "",
      address: student.address || "",
      status: student.status,
      registrationDate: student.registrationDate
        ? student.registrationDate.toISOString().split("T")[0]
        : "",
      notes: student.notes || "",
      cohortId: enrollment?.cohortId?._id?.toString() || "",
      cohortCode: (enrollment?.cohortId as any)?.cohortCode || "Unassigned",
      cohort: enrollment?.cohortId
        ? {
            code: (enrollment?.cohortId as any)?.cohortCode || "Unassigned",
            startDate: (enrollment?.cohortId as any)?.startDate,
          }
        : null,
      sessionId: enrollment?.sessionGroupId?._id?.toString() || "",
      sessionDay: (enrollment?.sessionGroupId as any)?.dayOfWeek || "Weekend",
      sessionTime: (enrollment?.sessionGroupId as any)
        ? `${(enrollment?.sessionGroupId as any)?.startTime || ""} - ${(enrollment?.sessionGroupId as any)?.endTime || ""}`
        : "TBD",
      session: enrollment?.sessionGroupId
        ? {
            dayOfWeek: (enrollment?.sessionGroupId as any)?.dayOfWeek,
            startTime: (enrollment?.sessionGroupId as any)?.startTime,
            endTime: (enrollment?.sessionGroupId as any)?.endTime,
            room: (enrollment?.sessionGroupId as any)?.room || "Lab 01",
            teacherName: "Assigned Teacher",
          }
        : null,
      courseFullFee: feeSummary.courseFullFee,
      certificationFee: feeSummary.certificationFee,
      downPaymentPaid: feeSummary.downPaymentPaid,
      monthlyPaymentsTotal: feeSummary.monthlyPaymentsTotal,
      totalCourseFeePaid: feeSummary.totalCourseFeePaid,
      courseBalance: feeSummary.courseBalance,
      certFeePaid: feeSummary.certFeePaid,
      feeSummary,
      payments: payments.map((p: any) => ({
        id: p._id.toString(),
        receiptNumber: p.receiptNumber,
        paymentType: p.paymentType,
        amount: p.amount,
        targetMonth: p.targetMonth || "N/A",
        date: p.paymentDate ? p.paymentDate.toISOString().split("T")[0] : "",
        method: p.paymentMethod,
        reference: p.referenceNumber || "",
        notes: p.notes || "",
        recordedBy: p.recordedBy?.userName || "Staff",
      })),
      attendanceCount: attendanceRecords.length,
      examResultsCount: examResults.length,
      exams: examResults.map((r: any) => ({
        examName: r.examId?.name || "Exam",
        result: r.result,
        marks: r.marks,
      })),
      certificate: certificate
        ? {
            status: certificate.status,
            certificateNumber: certificate.certificateNumber,
            issueDate: certificate.issueDate
              ? certificate.issueDate.toISOString().split("T")[0]
              : "",
          }
        : null,
      certificateStatus: certificate?.status || "not_eligible",
    };

    return NextResponse.json({
      success: true,
      student: formattedStudent,
    });
  } catch (error: any) {
    console.error("GET /api/students/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch student details" },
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
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. Please log in first." },
        { status: 401 }
      );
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
      address,
      status,
      notes,
      cohortId,
      sessionGroupId,
      courseFullFee,
      certificationFee,
    } = body;

    await connectToDatabase();

    const student = await Student.findById(params.id);
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    if (nic && nic.trim()) {
      const existingWithNic = await Student.findOne({
        nic: nic.trim(),
        _id: { $ne: params.id },
      });
      if (existingWithNic) {
        return NextResponse.json(
          { error: `NIC ${nic} is already used by student ${existingWithNic.fullName}` },
          { status: 400 }
        );
      }
      student.nic = nic.trim();
    }

    if (fullName !== undefined) student.fullName = fullName.trim();
    if (callingName !== undefined) student.callingName = callingName.trim();
    if (phone !== undefined) {
      if (!isValidSriLankanPhone(phone)) {
        return NextResponse.json(
          { error: "Contact Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567 or 0112345678)." },
          { status: 400 }
        );
      }
      student.phone = phone.trim();
    }

    if (whatsappPhone !== undefined) {
      if (whatsappPhone.trim() && !isValidSriLankanPhone(whatsappPhone)) {
        return NextResponse.json(
          { error: "WhatsApp Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567)." },
          { status: 400 }
        );
      }
      student.whatsappPhone = whatsappPhone.trim();
    }

    if (guardianPhone !== undefined) {
      if (guardianPhone.trim() && !isValidSriLankanPhone(guardianPhone)) {
        return NextResponse.json(
          { error: "Guardian Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567)." },
          { status: 400 }
        );
      }
      student.guardianPhone = guardianPhone.trim();
    }
    if (address !== undefined) student.address = address.trim();
    if (status !== undefined) student.status = status;
    if (notes !== undefined) student.notes = notes.trim();

    await student.save();

    // Update Enrollment if cohort, session, or fees changed
    const enrollment = await Enrollment.findOne({ studentId: params.id });
    if (enrollment) {
      if (sessionGroupId && sessionGroupId !== enrollment.sessionGroupId?.toString()) {
        // Check capacity of new session
        const targetSession = await SessionGroup.findById(sessionGroupId);
        if (targetSession) {
          const currentCount = await Enrollment.countDocuments({
            sessionGroupId,
            status: { $ne: "dropped" },
            _id: { $ne: enrollment._id },
          });
          if (currentCount >= targetSession.capacity) {
            return NextResponse.json(
              {
                error: `Target session group is full (${currentCount}/${targetSession.capacity} seats). Please pick another session.`,
              },
              { status: 400 }
            );
          }
          enrollment.sessionGroupId = sessionGroupId;
        }
      }

      if (cohortId) enrollment.cohortId = cohortId;
      if (courseFullFee !== undefined) enrollment.courseFullFee = Number(courseFullFee);
      if (certificationFee !== undefined)
        enrollment.certificationFee = Number(certificationFee);
      if (status !== undefined) {
        if (status === "withdrawn") enrollment.status = "dropped";
        else if (status === "paused") enrollment.status = "paused";
        else if (status === "completed") enrollment.status = "completed";
        else enrollment.status = "active";
      }

      await enrollment.save();
    }

    await AuditLog.create({
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      action: "update",
      targetCollection: "students",
      targetId: student._id,
      details: `Updated student record for "${student.fullName}" (${student.studentNumber})`,
    });

    if (user.role === "teacher") {
      try {
        await Notification.create({
          title: "Student Record Updated",
          message: `Teacher ${user.name} updated student profile for ${student.fullName} (${student.studentNumber}).`,
          type: "student_updated",
          actorId: user.userId,
          actorName: user.name,
          actorRole: "teacher",
          targetId: student._id.toString(),
          targetType: "student",
        });
      } catch (notifErr) {
        console.error("Failed to create student update notification:", notifErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Student record updated successfully",
      student,
    });
  } catch (error: any) {
    console.error("PATCH /api/students/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update student" },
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
        { error: "Unauthorized. Only administrators can delete student records." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const student = await Student.findById(params.id);
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Cleanly cascade-delete student associated records
    await Promise.all([
      Enrollment.deleteMany({ studentId: params.id }),
      Attendance.deleteMany({ studentId: params.id }),
      FeePayment.deleteMany({ studentId: params.id }),
      ExamResult.deleteMany({ studentId: params.id }),
      Certificate.deleteMany({ studentId: params.id }),
      Student.findByIdAndDelete(params.id),
    ]);

    await AuditLog.create({
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      action: "delete",
      targetCollection: "students",
      targetId: params.id,
      details: `Deleted student "${student.fullName}" (${student.studentNumber}) and associated enrollment records`,
    });

    return NextResponse.json({
      success: true,
      message: `Student "${student.fullName}" (${student.studentNumber}) deleted successfully`,
    });
  } catch (error: any) {
    console.error("DELETE /api/students/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete student" },
      { status: 500 }
    );
  }
}
