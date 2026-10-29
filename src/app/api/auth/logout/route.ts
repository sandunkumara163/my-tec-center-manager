import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https:");

  const response = NextResponse.json({ success: true, message: "Logged out successfully" });
  response.cookies.set("tec_auth_token", "", {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
  return response;
}
