import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { TeacherPayment, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const payment = await TeacherPayment.findById(params.id)
      .populate("teacherId", "name email phone")
      .lean();

    if (!payment) {
      return NextResponse.json({ error: "Teacher payment not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, payment });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch teacher payment" },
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
        { error: "Unauthorized. Only administrators can edit teacher payroll records." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      teacherId,
      periodDescription,
      amount,
      paymentDate,
      paymentMethod,
      referenceNumber,
      notes,
    } = body;

    await connectToDatabase();

    const payment = await TeacherPayment.findById(params.id);
    if (!payment) {
      return NextResponse.json({ error: "Teacher payment record not found" }, { status: 404 });
    }

    if (teacherId !== undefined) payment.teacherId = teacherId;
    if (periodDescription !== undefined) payment.periodDescription = periodDescription.trim();
    if (amount !== undefined) payment.amount = Number(amount);
    if (paymentDate !== undefined) payment.paymentDate = new Date(paymentDate);
    if (paymentMethod !== undefined) payment.paymentMethod = paymentMethod;
    if (referenceNumber !== undefined) payment.referenceNumber = referenceNumber.trim();
    if (notes !== undefined) payment.notes = notes.trim();

    await payment.save();

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "update",
      targetCollection: "teacher_payments",
      targetId: payment._id,
      details: `Updated teacher payroll record for period "${payment.periodDescription}" to LKR ${payment.amount}`,
    });

    return NextResponse.json({
      success: true,
      message: "Teacher payroll record updated successfully",
      payment,
    });
  } catch (error: any) {
    console.error("PATCH /api/teachers/payroll/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update teacher payroll record" },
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
        { error: "Unauthorized. Only administrators can delete teacher payroll records." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const payment = await TeacherPayment.findById(params.id);
    if (!payment) {
      return NextResponse.json({ error: "Teacher payment record not found" }, { status: 404 });
    }

    await TeacherPayment.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "delete",
      targetCollection: "teacher_payments",
      targetId: params.id,
      details: `Deleted teacher payroll record for amount LKR ${payment.amount} (${payment.periodDescription})`,
    });

    return NextResponse.json({
      success: true,
      message: "Teacher payroll record deleted successfully",
    });
  } catch (error: any) {
    console.error("DELETE /api/teachers/payroll/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete teacher payroll record" },
      { status: 500 }
    );
  }
}
