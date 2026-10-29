import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/db/mongodb";
import { User, SessionGroup, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";
import { isValidEmail, isValidSriLankanPhone } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectToDatabase();

    const teachers = await User.find({ role: "teacher" })
      .select("-passwordHash")
      .sort({ createdAt: -1 })
      .lean();

    // Find assigned sessions count for each teacher
    const sessions = await SessionGroup.find({ isActive: true }).lean();
    const sessionCountMap: Record<string, number> = {};
    const sessionDaysMap: Record<string, Set<string>> = {};

    sessions.forEach((s) => {
      const tid = s.teacherId?.toString();
      if (tid) {
        sessionCountMap[tid] = (sessionCountMap[tid] || 0) + 1;
        if (!sessionDaysMap[tid]) sessionDaysMap[tid] = new Set();
        sessionDaysMap[tid].add(s.dayOfWeek);
      }
    });

    const enriched = teachers.map((t: any) => ({
      id: t._id.toString(),
      name: t.name,
      email: t.email,
      phone: t.phone || "",
      isActive: t.isActive,
      assignedSessionsCount: sessionCountMap[t._id.toString()] || 0,
      assignedDays: Array.from(sessionDaysMap[t._id.toString()] || []).join(", ") || "None",
      createdAt: t.createdAt ? t.createdAt.toISOString().split("T")[0] : "",
    }));

    return NextResponse.json({
      success: true,
      teachers: enriched,
    });
  } catch (error: any) {
    console.error("GET /api/teachers error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch teachers" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can add teacher accounts." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, email, phone, password } = body;

    if (!name?.trim() || !email?.trim() || !password?.trim()) {
      return NextResponse.json(
        { error: "Name, email, and password are required fields." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address (e.g. teacher@mytec.lk)." },
        { status: 400 }
      );
    }

    if (phone && phone.trim() && !isValidSriLankanPhone(phone)) {
      return NextResponse.json(
        { error: "Contact Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567 or 0112345678)." },
        { status: 400 }
      );
    }
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return NextResponse.json(
        { error: `A user with email "${normalizedEmail}" already exists.` },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password.trim(), 10);

    const newTeacher = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone?.trim() || "",
      passwordHash,
      role: "teacher",
      isActive: true,
    });

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "create",
      targetCollection: "users",
      targetId: newTeacher._id,
      details: `Created new teacher account for "${newTeacher.name}" (${newTeacher.email})`,
    });

    return NextResponse.json({
      success: true,
      message: "Teacher added successfully",
      teacher: {
        id: newTeacher._id.toString(),
        name: newTeacher.name,
        email: newTeacher.email,
        phone: newTeacher.phone,
        role: newTeacher.role,
        isActive: newTeacher.isActive,
      },
    });
  } catch (error: any) {
    console.error("POST /api/teachers error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create teacher account" },
      { status: 500 }
    );
  }
}
