import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { Expense, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Access denied. Center operating expenses are restricted to administrators." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || "all";
    const search = searchParams.get("search") || "";

    const query: any = {};
    if (category !== "all") {
      query.category = category;
    }
    if (search.trim()) {
      const reg = new RegExp(search.trim(), "i");
      query.$or = [{ title: reg }, { vendorName: reg }, { receiptReference: reg }];
    }

    const expenses = await Expense.find(query).sort({ expenseDate: -1 }).lean();

    const enriched = expenses.map((e: any) => ({
      id: e._id.toString(),
      title: e.title,
      category: e.category,
      amount: e.amount,
      date: e.expenseDate ? e.expenseDate.toISOString().split("T")[0] : "",
      vendor: e.vendorName || "General Vendor",
      method: e.paymentMethod,
      reference: e.receiptReference,
      notes: e.notes,
    }));

    // Category breakdown totals
    const categoryTotals: Record<string, number> = {
      electricity: 0,
      internet: 0,
      rent: 0,
      supplies: 0,
      equipment: 0,
      maintenance: 0,
      other: 0,
    };

    let grandTotal = 0;
    expenses.forEach((e: any) => {
      grandTotal += e.amount;
      if (categoryTotals[e.category] !== undefined) {
        categoryTotals[e.category] += e.amount;
      } else {
        categoryTotals.other += e.amount;
      }
    });

    return NextResponse.json({
      success: true,
      expenses: enriched,
      grandTotal,
      categoryTotals,
    });
  } catch (error: any) {
    console.error("GET /api/expenses error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch expenses" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json({ error: "Access denied. Only administrators can record expenses." }, { status: 403 });
    }

    const body = await request.json();
    const { title, category, amount, expenseDate, vendorName, paymentMethod, receiptReference, notes } = body;

    if (!title || !category || !amount || Number(amount) <= 0) {
      return NextResponse.json(
        { error: "Title, category, and an amount greater than 0 are required." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const newExpense = await Expense.create({
      title: title.trim(),
      category,
      amount: Number(amount),
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
      vendorName: vendorName ? vendorName.trim() : undefined,
      paymentMethod: paymentMethod || "cash",
      receiptReference: receiptReference ? receiptReference.trim() : undefined,
      notes: notes ? notes.trim() : undefined,
      recordedBy: sessionUser.userId,
    });

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "create",
      targetCollection: "expenses",
      targetId: newExpense._id,
      details: `Recorded operating expense: ${newExpense.title} (LKR ${newExpense.amount}) under ${newExpense.category}`,
    });

    return NextResponse.json({
      success: true,
      message: "Operating expense recorded successfully",
      expense: newExpense,
    });
  } catch (error: any) {
    console.error("POST /api/expenses error:", error);
    return NextResponse.json({ error: error.message || "Failed to record expense" }, { status: 500 });
  }
}
