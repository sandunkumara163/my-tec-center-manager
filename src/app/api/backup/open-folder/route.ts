import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/jwt";
import { getBackupDirectory } from "@/lib/backupStorage";
import { exec } from "child_process";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const backupDir = getBackupDirectory();

    // Open directory in Windows File Explorer
    if (process.platform === "win32") {
      exec(`explorer.exe "${backupDir}"`);
    } else if (process.platform === "darwin") {
      exec(`open "${backupDir}"`);
    } else {
      exec(`xdg-open "${backupDir}"`);
    }

    return NextResponse.json({
      success: true,
      message: "Opened backup directory in file explorer",
      path: backupDir,
    });
  } catch (error: any) {
    console.error("POST /api/backup/open-folder error:", error);
    return NextResponse.json({ error: error.message || "Failed to open folder" }, { status: 500 });
  }
}
