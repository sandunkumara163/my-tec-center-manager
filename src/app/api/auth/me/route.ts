import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: sessionUser.userId,
      userId: sessionUser.userId,
      name: sessionUser.name,
      email: sessionUser.email,
      role: sessionUser.role,
      assignedSessions: sessionUser.assignedSessions || [],
    },
  });
}
