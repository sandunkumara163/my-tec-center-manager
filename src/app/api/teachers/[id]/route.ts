import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/db/mongodb";
import { User, SessionGroup, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";
import { isValidEmail, isValidSriLankanPhone } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const teacher = await User.findById(params.id).select("-passwordHash").lean();
    if (!teacher || teacher.role !== "teacher") {
      return NextResponse.json({ error: "Teacher not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, teacher });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch teacher" },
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
        { error: "Unauthorized. Only administrators can update teachers." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, email, phone, isActive, password } = body;

    await connectToDatabase();

    const teacher = await User.findById(params.id);
    if (!teacher || teacher.role !== "teacher") {
      return NextResponse.json({ error: "Teacher not found" }, { status: 404 });
    }

    if (email) {
      const normalizedEmail = email.trim().toLowerCase();
      if (!isValidEmail(normalizedEmail)) {
        return NextResponse.json(
          { error: "Please enter a valid email address (e.g. teacher@mytec.lk)." },
          { status: 400 }
        );
      }
      if (normalizedEmail !== teacher.email) {
        const existing = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: params.id },
        });
        if (existing) {
          return NextResponse.json(
            { error: `Email "${normalizedEmail}" is already used by another account.` },
            { status: 400 }
          );
        }
        teacher.email = normalizedEmail;
      }
    }

    if (name !== undefined) teacher.name = name.trim();
    if (phone !== undefined) {
      if (phone.trim() && !isValidSriLankanPhone(phone)) {
        return NextResponse.json(
          { error: "Contact Phone must be a valid 10-digit Sri Lankan phone number (e.g. 0771234567 or 0112345678)." },
          { status: 400 }
        );
      }
      teacher.phone = phone.trim();
    }
    if (isActive !== undefined) teacher.isActive = Boolean(isActive);

    if (password && password.trim().length >= 6) {
      teacher.passwordHash = await bcrypt.hash(password.trim(), 10);
    }

    await teacher.save();

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "update",
      targetCollection: "users",
      targetId: teacher._id,
      details: `Updated teacher account for "${teacher.name}" (${teacher.email})`,
    });

    return NextResponse.json({
      success: true,
      message: "Teacher updated successfully",
      teacher: {
        id: teacher._id.toString(),
        name: teacher.name,
        email: teacher.email,
        phone: teacher.phone,
        isActive: teacher.isActive,
      },
    });
  } catch (error: any) {
    console.error("PATCH /api/teachers/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update teacher" },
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
        { error: "Unauthorized. Only administrators can delete teacher accounts." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const teacher = await User.findById(params.id);
    if (!teacher || teacher.role !== "teacher") {
      return NextResponse.json({ error: "Teacher not found" }, { status: 404 });
    }

    // CRASH PREVENTION: Check if teacher is assigned to active sessions
    const assignedSessions = await SessionGroup.find({
      teacherId: params.id,
      isActive: true,
    }).lean();

    if (assignedSessions.length > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete teacher "${teacher.name}" because they are currently assigned to ${assignedSessions.length} active session slot(s). Please reassign those sessions first.`,
        },
        { status: 400 }
      );
    }

    await User.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: sessionUser.userId,
      userName: sessionUser.name,
      userRole: sessionUser.role,
      action: "delete",
      targetCollection: "users",
      targetId: params.id,
      details: `Deleted teacher account "${teacher.name}" (${teacher.email})`,
    });

    return NextResponse.json({
      success: true,
      message: `Teacher account "${teacher.name}" deleted successfully`,
    });
  } catch (error: any) {
    console.error("DELETE /api/teachers/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete teacher" },
      { status: 500 }
    );
  }
}
