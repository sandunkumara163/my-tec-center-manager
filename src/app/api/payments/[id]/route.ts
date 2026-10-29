import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { FeePayment, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const payment = await FeePayment.findById(params.id)
      .populate("studentId", "fullName studentNumber phone")
      .lean();

    if (!payment) {
      return NextResponse.json({ error: "Payment record not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, payment });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch payment" },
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
        { error: "Unauthorized. Only administrators can edit payment records." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      amount,
      paymentType,
      targetMonth,
      paymentDate,
      paymentMethod,
      referenceNumber,
      notes,
      status,
    } = body;

    await connectToDatabase();

    const payment = await FeePayment.findById(params.id);
    if (!payment) {
      return NextResponse.json({ error: "Payment record not found" }, { status: 404 });
    }

    if (amount !== undefined) payment.amount = Number(amount);
    if (paymentType !== undefined) payment.paymentType = paymentType;
    if (targetMonth !== undefined) payment.targetMonth = targetMonth;
    if (paymentDate !== undefined) payment.paymentDate = new Date(paymentDate);
    if (paymentMethod !== undefined) payment.paymentMethod = paymentMethod;
    if (referenceNumber !== undefined) payment.referenceNumber = referenceNumber.trim();
    if (notes !== undefined) payment.notes = notes.trim();
    if (status !== undefined) payment.status = status;

    await payment.save();

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "update",
      targetCollection: "fee_payments",
      targetId: payment._id,
      details: `Updated payment ${payment.receiptNumber} (${payment.paymentType}) to LKR ${payment.amount}`,
    });

    return NextResponse.json({
      success: true,
      message: `Payment ${payment.receiptNumber} updated successfully`,
      payment,
    });
  } catch (error: any) {
    console.error("PATCH /api/payments/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update payment record" },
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
        { error: "Unauthorized. Only administrators can delete payment records." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const payment = await FeePayment.findById(params.id);
    if (!payment) {
      return NextResponse.json({ error: "Payment record not found" }, { status: 404 });
    }

    await FeePayment.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "delete",
      targetCollection: "fee_payments",
      targetId: params.id,
      details: `Deleted payment receipt ${payment.receiptNumber} for amount LKR ${payment.amount}`,
    });

    return NextResponse.json({
      success: true,
      message: `Payment receipt ${payment.receiptNumber} deleted successfully`,
    });
  } catch (error: any) {
    console.error("DELETE /api/payments/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete payment record" },
      { status: 500 }
    );
  }
}
