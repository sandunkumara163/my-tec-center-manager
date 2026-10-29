import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { FeePayment, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized. Please log in first." }, { status: 401 });
    }

    if (sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Access denied. Only administrators can perform payment reversals." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { paymentId, reason } = body;

    if (!paymentId || !reason || !reason.trim()) {
      return NextResponse.json(
        { error: "Payment ID and a mandatory audit reason are required for a reversal." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const payment = await FeePayment.findById(paymentId);
    if (!payment) {
      return NextResponse.json({ error: "Payment record not found" }, { status: 404 });
    }

    if (payment.status === "reversed") {
      return NextResponse.json({ error: "This payment has already been reversed." }, { status: 400 });
    }

    payment.status = "reversed";
    payment.reversalReason = reason.trim();
    payment.reversedBy = sessionUser.userId as any;
    payment.reversedAt = new Date();
    await payment.save();

    // Audit Log
    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "reverse",
      targetCollection: "feepayments",
      targetId: payment._id,
      details: `Reversed payment ${payment.receiptNumber} (LKR ${payment.amount}) by Admin ${sessionUser.name}. Reason: ${reason.trim()}`,
    });

    return NextResponse.json({
      success: true,
      message: `Payment ${payment.receiptNumber} successfully reversed.`,
      payment,
    });
  } catch (error: any) {
    console.error("POST /api/payments/reverse error:", error);
    return NextResponse.json({ error: error.message || "Failed to reverse payment" }, { status: 500 });
  }
}
