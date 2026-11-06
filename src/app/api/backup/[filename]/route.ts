import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/jwt";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const BACKUP_DIR = path.resolve(process.cwd(), "backups");

export async function DELETE(
  _request: Request,
  { params }: { params: { filename: string } }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Administrator access required to delete backups." },
        { status: 403 }
      );
    }

    const safeFilename = path.basename(params.filename);
    const targetPath = path.join(BACKUP_DIR, safeFilename);

    if (!fs.existsSync(targetPath)) {
      return NextResponse.json({ error: "Backup item not found" }, { status: 404 });
    }

    const stat = fs.statSync(targetPath);
    if (stat.isDirectory()) {
      fs.rmSync(targetPath, { recursive: true, force: true });
    } else {
      fs.unlinkSync(targetPath);
    }

    return NextResponse.json({
      success: true,
      message: `Backup ${safeFilename} deleted successfully`,
    });
  } catch (error: any) {
    console.error("DELETE /api/backup/[filename] error:", error);
    return NextResponse.json({ error: error.message || "Failed to delete backup" }, { status: 500 });
  }
}
