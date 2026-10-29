import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { SessionGroup } from "@/lib/models";
import { getSessionUser } from "@/lib/auth/jwt";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Only administrators can configure session groups" }, { status: 403 });
    }

    const body = await request.json();
    const { cohortId, dayOfWeek, startTime, endTime, teacherId, capacity, room } = body;

    if (!cohortId || !dayOfWeek || !startTime || !endTime || !teacherId) {
      return NextResponse.json({ error: "All session parameters are required" }, { status: 400 });
    }

    await connectToDatabase();

    const newSession = await SessionGroup.create({
      cohortId,
      dayOfWeek,
      startTime,
      endTime,
      teacherId,
      capacity: Number(capacity) || 5,
      room: room || "Lab 01",
      isActive: true,
    });

    return NextResponse.json({
      success: true,
      session: newSession,
    });
  } catch (error: any) {
    console.error("POST /api/sessions error:", error);
    return NextResponse.json({ error: error.message || "Failed to create session group" }, { status: 500 });
  }
}
