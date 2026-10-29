import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Expense, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const expense = await Expense.findById(params.id).lean();
    if (!expense) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, expense });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch expense" },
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
        { error: "Unauthorized. Only administrators can edit operating expenses." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      title,
      category,
      amount,
      expenseDate,
      vendorName,
      paymentMethod,
      receiptReference,
      notes,
    } = body;

    await connectToDatabase();

    const expense = await Expense.findById(params.id);
    if (!expense) {
      return NextResponse.json({ error: "Expense record not found" }, { status: 404 });
    }

    if (title !== undefined) expense.title = title.trim();
    if (category !== undefined) expense.category = category;
    if (amount !== undefined) expense.amount = Number(amount);
    if (expenseDate !== undefined) expense.expenseDate = new Date(expenseDate);
    if (vendorName !== undefined) expense.vendorName = vendorName.trim();
    if (paymentMethod !== undefined) expense.paymentMethod = paymentMethod;
    if (receiptReference !== undefined) expense.receiptReference = receiptReference.trim();
    if (notes !== undefined) expense.notes = notes.trim();

    await expense.save();

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "update",
      targetCollection: "expenses",
      targetId: expense._id,
      details: `Updated operating expense "${expense.title}" (${expense.category}) to LKR ${expense.amount}`,
    });

    return NextResponse.json({
      success: true,
      message: `Expense "${expense.title}" updated successfully`,
      expense,
    });
  } catch (error: any) {
    console.error("PATCH /api/expenses/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update expense record" },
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
        { error: "Unauthorized. Only administrators can delete operating expenses." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const expense = await Expense.findById(params.id);
    if (!expense) {
      return NextResponse.json({ error: "Expense record not found" }, { status: 404 });
    }

    await Expense.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "delete",
      targetCollection: "expenses",
      targetId: params.id,
      details: `Deleted operating expense "${expense.title}" for amount LKR ${expense.amount}`,
    });

    return NextResponse.json({
      success: true,
      message: `Operating expense "${expense.title}" deleted successfully`,
    });
  } catch (error: any) {
    console.error("DELETE /api/expenses/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete expense record" },
      { status: 500 }
    );
  }
}
