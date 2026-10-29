import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongodb";
import { TeacherPayment, User, SessionGroup, AuditLog, ClassMeeting } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Unauthorized. Please log in first." },
        { status: 401 }
      );
    }

    await connectToDatabase();

    const isTeacher = sessionUser.role === "teacher";
    let paymentQuery: any = {};

    if (isTeacher) {
      const matchIds: any[] = [sessionUser.userId];
      if (mongoose.Types.ObjectId.isValid(sessionUser.userId)) {
        matchIds.push(new mongoose.Types.ObjectId(sessionUser.userId));
      }
      paymentQuery = { teacherId: { $in: matchIds } };
    }

    // 1. Fetch Teacher Payments (filtered if teacher)
    const payments = await TeacherPayment.find(paymentQuery)
      .populate("teacherId", "name email phone")
      .sort({ paymentDate: -1 })
      .lean();

    // 2. Fetch Active Teachers with their assigned sessions count
    const teachers = isTeacher
      ? await User.find({ _id: sessionUser.userId }).select("name email phone assignedSessions").lean()
      : await User.find({ role: "teacher", isActive: true })
          .select("name email phone assignedSessions")
          .lean();

    const sessions = await SessionGroup.find({ isActive: true }).lean();

    // 3. Calculate Teaching Hours for the teacher
    let teachingHours = 0;
    let completedSessionsCount = 0;

    if (isTeacher) {
      const matchIds: any[] = [sessionUser.userId];
      if (mongoose.Types.ObjectId.isValid(sessionUser.userId)) {
        matchIds.push(new mongoose.Types.ObjectId(sessionUser.userId));
      }

      const meetings = await ClassMeeting.find({
        teacherId: { $in: matchIds },
        isCompleted: true,
      })
        .populate("sessionGroupId", "startTime endTime")
        .lean();

      completedSessionsCount = meetings.length;

      // Calculate total hours from completed meetings (default ~2.5 hrs per session)
      meetings.forEach(() => {
        teachingHours += 2.5;
      });

      // If meetings logged is 0, estimate from assigned sessions
      const assigned = sessions.filter(
        (s) => s.teacherId?.toString() === sessionUser.userId
      );
      if (completedSessionsCount === 0 && assigned.length > 0) {
        completedSessionsCount = assigned.length * 4;
        teachingHours = completedSessionsCount * 2.5;
      }

      // Also parse any explicit hours recorded in payroll notes (e.g. "32 teaching hours completed")
      payments.forEach((p: any) => {
        if (p.notes) {
          const match = p.notes.match(/(\d+(?:\.\d+)?)\s*(?:teaching\s*)?hours?/i);
          if (match && Number(match[1]) > teachingHours) {
            teachingHours = Number(match[1]);
          }
        }
      });
    }

    const teacherProfiles = teachers.map((t: any) => {
      const assigned = sessions.filter(
        (s) => s.teacherId?.toString() === t._id.toString()
      );
      return {
        id: t._id.toString(),
        name: t.name,
        email: t.email,
        phone: t.phone || "—",
        assignedSessionsCount: assigned.length,
        assignedDays: Array.from(new Set(assigned.map((s) => s.dayOfWeek))).join(" & ") || "None",
      };
    });

    const enrichedPayments = payments.map((p: any) => ({
      id: p._id.toString(),
      teacherId: p.teacherId?._id?.toString() || "",
      teacherName: p.teacherId?.name || "Teacher",
      period: p.periodDescription,
      amount: p.amount,
      date: p.paymentDate ? p.paymentDate.toISOString().split("T")[0] : "",
      method: p.paymentMethod,
      reference: p.referenceNumber,
      notes: p.notes,
    }));

    const totalPaid = enrichedPayments.reduce((acc, p) => acc + p.amount, 0);

    return NextResponse.json({
      success: true,
      payments: enrichedPayments,
      teachers: teacherProfiles,
      totalPaid,
      teachingHours: Math.round(teachingHours * 10) / 10,
      completedSessionsCount,
      role: sessionUser.role,
    });
  } catch (error: any) {
    console.error("GET /api/teachers/payroll error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch teacher payroll" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Access denied. Only administrators can record teacher payments." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { teacherId, periodDescription, amount, paymentDate, paymentMethod, referenceNumber, notes } = body;

    if (!teacherId || !periodDescription || !amount || Number(amount) <= 0) {
      return NextResponse.json(
        { error: "Teacher, covered period, and amount are required." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const teacher = await User.findById(teacherId);
    if (!teacher) {
      return NextResponse.json({ error: "Teacher not found" }, { status: 404 });
    }

    const newPayment = await TeacherPayment.create({
      teacherId,
      periodDescription: periodDescription.trim(),
      amount: Number(amount),
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      paymentMethod: paymentMethod || "bank_transfer",
      referenceNumber: referenceNumber ? referenceNumber.trim() : undefined,
      notes: notes ? notes.trim() : undefined,
      recordedBy: sessionUser.userId,
    });

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "create",
      targetCollection: "teacherpayments",
      targetId: newPayment._id,
      details: `Disbursed payroll payment of LKR ${amount} to ${teacher.name} for ${periodDescription}`,
    });

    return NextResponse.json({
      success: true,
      message: "Teacher payroll payment recorded successfully",
      payment: newPayment,
    });
  } catch (error: any) {
    console.error("POST /api/teachers/payroll error:", error);
    return NextResponse.json({ error: error.message || "Failed to record teacher payment" }, { status: 500 });
  }
}
