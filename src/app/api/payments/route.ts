import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { FeePayment, Enrollment, Student, SessionGroup, AuditLog, Notification } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";
import { generateNextReceiptNumber } from "@/lib/sequences";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized. Please log in first." }, { status: 401 });
    }

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const type = searchParams.get("type") || "all";
    const status = searchParams.get("status") || "all";
    const studentIdParam = searchParams.get("studentId");

    // 1. Role-based scoping: If teacher, find students in their assigned sessions
    let allowedStudentIds: string[] | null = null;

    if (sessionUser.role === "teacher") {
      const assignedSessions = await SessionGroup.find({
        $or: [
          { teacherId: sessionUser.userId },
          { _id: { $in: sessionUser.assignedSessions || [] } },
        ],
      }).select("_id");

      const sessionIds = assignedSessions.map((s) => s._id);

      const enrollments = await Enrollment.find({
        sessionGroupId: { $in: sessionIds },
        status: { $ne: "dropped" },
      }).select("studentId");

      allowedStudentIds = enrollments.map((e) => e.studentId.toString());
    }

    // 2. Build Query
    const query: any = {};

    if (allowedStudentIds !== null) {
      query.studentId = { $in: allowedStudentIds };
    }

    if (studentIdParam) {
      query.studentId = studentIdParam;
    }

    if (type !== "all") {
      query.paymentType = type;
    }

    if (status !== "all") {
      query.status = status;
    }

    const payments = await FeePayment.find(query)
      .populate("studentId", "fullName callingName studentNumber phone")
      .populate("enrollmentId", "courseFullFee certificationFee")
      .sort({ paymentDate: -1, createdAt: -1 })
      .lean();

    // Text search filter in memory for populated student fields
    const filteredPayments = payments.filter((p: any) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      const studentName = p.studentId?.fullName?.toLowerCase() || "";
      const studentNumber = p.studentId?.studentNumber?.toLowerCase() || "";
      const receiptNumber = p.receiptNumber?.toLowerCase() || "";
      const ref = p.referenceNumber?.toLowerCase() || "";
      return (
        studentName.includes(s) ||
        studentNumber.includes(s) ||
        receiptNumber.includes(s) ||
        ref.includes(s)
      );
    });

    const enriched = filteredPayments.map((p: any) => ({
      id: p._id.toString(),
      receiptNumber: p.receiptNumber,
      studentId: p.studentId?._id?.toString() || "",
      studentName: p.studentId?.fullName || "Unknown Student",
      studentNumber: p.studentId?.studentNumber || "TEC-000",
      paymentType: p.paymentType,
      targetMonth: p.targetMonth,
      amount: p.amount,
      paymentDate: p.paymentDate ? p.paymentDate.toISOString().split("T")[0] : "",
      paymentMethod: p.paymentMethod,
      referenceNumber: p.referenceNumber,
      notes: p.notes,
      recordedBy: p.recordedBy,
      status: p.status,
      reversalReason: p.reversalReason,
    }));

    // Financial totals
    const validPayments = enriched.filter((p) => p.status === "valid");
    const totalCollected = validPayments.reduce((acc, p) => acc + p.amount, 0);
    const downPaymentTotal = validPayments
      .filter((p) => p.paymentType === "down_payment")
      .reduce((acc, p) => acc + p.amount, 0);
    const monthlyTotal = validPayments
      .filter((p) => p.paymentType === "monthly_payment")
      .reduce((acc, p) => acc + p.amount, 0);
    const certFeeTotal = validPayments
      .filter((p) => p.paymentType === "certification_payment")
      .reduce((acc, p) => acc + p.amount, 0);

    return NextResponse.json({
      success: true,
      payments: enriched,
      metrics: {
        totalCollected,
        downPaymentTotal,
        monthlyTotal,
        certFeeTotal,
        reversedCount: enriched.filter((p) => p.status === "reversed").length,
      },
    });
  } catch (error: any) {
    console.error("GET /api/payments error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch payments" }, { status: 500 });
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
      studentId,
      paymentType,
      targetMonth,
      amount,
      paymentDate,
      paymentMethod,
      referenceNumber,
      notes,
    } = body;

    if (!studentId || !paymentType || !amount || Number(amount) <= 0) {
      return NextResponse.json(
        { error: "Student, payment type, and a valid amount greater than 0 are required." },
        { status: 400 }
      );
    }

    if (paymentType === "monthly_payment" && !targetMonth) {
      return NextResponse.json(
        { error: "Target month (e.g. YYYY-MM) is required for monthly installment payments." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // 1. Fetch Student & Active Enrollment
    const student = await Student.findById(studentId);
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const enrollment = await Enrollment.findOne({ studentId, status: { $ne: "dropped" } });
    if (!enrollment) {
      return NextResponse.json({ error: "Active enrollment not found for this student" }, { status: 400 });
    }

    // 2. Role Check: If Teacher, verify student is in an assigned session
    if (sessionUser.role === "teacher") {
      const sessionGroup = await SessionGroup.findById(enrollment.sessionGroupId);
      const isAssigned =
        sessionGroup &&
        (sessionGroup.teacherId.toString() === sessionUser.userId ||
          sessionUser.assignedSessions?.includes(sessionGroup._id.toString()));

      if (!isAssigned) {
        return NextResponse.json(
          { error: "Access denied. You can only record payments for students in your assigned sessions." },
          { status: 403 }
        );
      }
    }

    // 3. Overpayment Limit Validation
    const existingValidPayments = await FeePayment.find({
      studentId,
      enrollmentId: enrollment._id,
      status: "valid",
    }).lean();

    if (paymentType === "down_payment" || paymentType === "monthly_payment") {
      const currentPaid = existingValidPayments
        .filter((p) => p.paymentType === "down_payment" || p.paymentType === "monthly_payment")
        .reduce((sum, p) => sum + p.amount, 0);

      const courseFullFee = enrollment.courseFullFee || 30000;
      const remainingBalance = Math.max(0, courseFullFee - currentPaid);

      if (remainingBalance <= 0) {
        return NextResponse.json(
          {
            error: `Course fee of LKR ${courseFullFee.toLocaleString()} is already fully settled. No additional course fee can be accepted.`,
          },
          { status: 400 }
        );
      }

      if (Number(amount) > remainingBalance) {
        return NextResponse.json(
          {
            error: `Payment amount of LKR ${Number(amount).toLocaleString()} exceeds the remaining course balance of LKR ${remainingBalance.toLocaleString()}. Maximum payable amount is LKR ${remainingBalance.toLocaleString()}.`,
          },
          { status: 400 }
        );
      }
    } else if (paymentType === "certification_payment") {
      const currentCertPaid = existingValidPayments
        .filter((p) => p.paymentType === "certification_payment")
        .reduce((sum, p) => sum + p.amount, 0);

      const certFee = enrollment.certificationFee || 2500;
      const remainingCert = Math.max(0, certFee - currentCertPaid);

      if (remainingCert <= 0) {
        return NextResponse.json(
          {
            error: `Certification fee of LKR ${certFee.toLocaleString()} is already fully paid.`,
          },
          { status: 400 }
        );
      }

      if (Number(amount) > remainingCert) {
        return NextResponse.json(
          {
            error: `Certification payment of LKR ${Number(amount).toLocaleString()} exceeds the remaining certification fee of LKR ${remainingCert.toLocaleString()}.`,
          },
          { status: 400 }
        );
      }
    }

    // 5. Generate Collision-Proof Sequential Receipt Number with Auto-Retry
    const currentYear = new Date().getFullYear();
    let receiptNumber = await generateNextReceiptNumber(currentYear);

    // 4. Create Payment Record (immune to duplicate key collisions)
    let newPayment: any = null;
    let attempts = 0;
    while (!newPayment && attempts < 5) {
      try {
        attempts++;
        newPayment = await FeePayment.create({
          receiptNumber,
          studentId,
          enrollmentId: enrollment._id,
          paymentType,
          targetMonth: paymentType === "monthly_payment" ? targetMonth : undefined,
          amount: Number(amount),
          paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
          paymentMethod: paymentMethod || "cash",
          referenceNumber: referenceNumber ? referenceNumber.trim() : undefined,
          notes: notes ? notes.trim() : undefined,
          recordedBy: {
            userId: sessionUser.userId,
            userName: sessionUser.name,
            role: sessionUser.role,
          },
          status: "valid",
        });
      } catch (err: any) {
        if (err.code === 11000 || (err.message && err.message.includes("E11000"))) {
          receiptNumber = await generateNextReceiptNumber(currentYear);
        } else {
          throw err;
        }
      }
    }

    if (!newPayment) {
      throw new Error("Unable to allocate a unique receipt number. Please try again.");
    }

    // 5. Audit Log
    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "create",
      targetCollection: "feepayments",
      targetId: newPayment._id,
      details: `Recorded ${paymentType} of LKR ${amount} for ${student.fullName} (${student.studentNumber}). Receipt: ${receiptNumber}`,
    });

    // 6. Notify Admin if recorded by Teacher
    if (sessionUser.role === "teacher") {
      try {
        await Notification.create({
          title: "Student Payment Collected",
          message: `Teacher ${sessionUser.name} collected LKR ${amount} (${paymentType.replace("_", " ")}) from student ${student.fullName} (${student.studentNumber}). Receipt #${receiptNumber}`,
          type: "payment_added",
          actorId: sessionUser.userId,
          actorName: sessionUser.name,
          actorRole: "teacher",
          targetId: newPayment._id.toString(),
          targetType: "payment",
        });
      } catch (notifErr) {
        console.error("Failed to create admin notification:", notifErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Payment recorded successfully",
      payment: newPayment,
    });
  } catch (error: any) {
    console.error("POST /api/payments error:", error);
    return NextResponse.json({ error: error.message || "Failed to record payment" }, { status: 500 });
  }
}
