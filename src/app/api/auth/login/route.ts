import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/db/mongodb";
import { User, AuditLog } from "@/lib/models";
import { signAuthToken } from "@/lib/auth/jwt";
import { LoginSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parseResult = LoginSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: parseResult.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { email, password } = parseResult.data;

    await connectToDatabase();

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid credentials or inactive account" },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Create JWT Token
    const token = await signAuthToken({
      userId: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      assignedSessions: user.assignedSessions?.map((s) => s.toString()) || [],
    });

    // Audit log
    await AuditLog.create({
      userId: user._id,
      userName: user.name,
      userRole: user.role,
      action: "login",
      targetCollection: "users",
      targetId: user._id,
      details: `User logged in successfully from desktop client`,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user._id.toString(),
        userId: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

    // In desktop local environment (http://127.0.0.1:3000), secure: true causes Electron/Chromium to reject cookies.
    // Use secure only when actually on HTTPS.
    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https:");

    // Set HTTP-only session cookie (no maxAge/expires = ephemeral in-memory session only).
    // Automatically cleared and destroyed when the desktop app or browser is closed, or when the computer is shut down.
    response.cookies.set("tec_auth_token", token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
    });

    return response;
  } catch (error: any) {
    console.error("Login API Error:", error);
    let errorMessage = "Server error occurred during login. Please try again.";

    if (
      error?.name === "MongooseServerSelectionError" ||
      error?.name === "MongoServerSelectionError" ||
      error?.message?.includes("buffering timed out") ||
      error?.message?.includes("ENOTFOUND")
    ) {
      errorMessage =
        "Cannot connect to MongoDB Atlas Cloud Database. Please check your internet connection or MongoDB Atlas IP Access List (allow 0.0.0.0/0).";
    } else if (error?.message) {
      errorMessage = error.message;
    }

    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
