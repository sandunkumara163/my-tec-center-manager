import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { SessionGroup, Enrollment, AuditLog } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const session = await SessionGroup.findById(params.id)
      .populate("teacherId", "name email")
      .populate("cohortId", "cohortCode")
      .lean();

    if (!session) {
      return NextResponse.json({ error: "Session slot not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, session });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch session slot" },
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
    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Only administrators can edit session slots." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { dayOfWeek, startTime, endTime, teacherId, capacity, room, isActive } = body;

    await connectToDatabase();

    const session = await SessionGroup.findById(params.id);
    if (!session) {
      return NextResponse.json({ error: "Session slot not found" }, { status: 404 });
    }

    if (dayOfWeek) session.dayOfWeek = dayOfWeek;
    if (startTime) session.startTime = startTime.trim();
    if (endTime) session.endTime = endTime.trim();
    if (teacherId) session.teacherId = teacherId;
    if (capacity !== undefined) {
      const cap = Number(capacity);
      if (cap < 1) {
        return NextResponse.json(
          { error: "Session capacity must be at least 1." },
          { status: 400 }
        );
      }
      session.capacity = cap;
    }
    if (room !== undefined) session.room = room.trim();
    if (isActive !== undefined) session.isActive = Boolean(isActive);

    await session.save();

    await AuditLog.create({
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      action: "update",
      targetCollection: "sessions",
      targetId: session._id,
      details: `Updated session slot ${session.dayOfWeek} (${session.startTime} - ${session.endTime})`,
    });

    return NextResponse.json({
      success: true,
      message: "Session slot updated successfully",
      session,
    });
  } catch (error: any) {
    console.error("PATCH /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update session slot" },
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
        { error: "Unauthorized. Only administrators can delete session slots." },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const session = await SessionGroup.findById(params.id);
    if (!session) {
      return NextResponse.json({ error: "Session slot not found" }, { status: 404 });
    }

    // CRASH PREVENTION: Check if any active students are enrolled in this session
    const enrolledInSession = await Enrollment.countDocuments({
      sessionGroupId: params.id,
      status: { $ne: "dropped" },
    });

    if (enrolledInSession > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete session slot because ${enrolledInSession} student(s) are currently enrolled in it. Please reassign those students to another session group first.`,
        },
        { status: 400 }
      );
    }

    await SessionGroup.findByIdAndDelete(params.id);

    await AuditLog.create({
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      action: "delete",
      targetCollection: "sessions",
      targetId: params.id,
      details: `Deleted session slot ${session.dayOfWeek} (${session.startTime} - ${session.endTime})`,
    });

    return NextResponse.json({
      success: true,
      message: "Session slot deleted successfully",
    });
  } catch (error: any) {
    console.error("DELETE /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete session slot" },
      { status: 500 }
    );
  }
}
