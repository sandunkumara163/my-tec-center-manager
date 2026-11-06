import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { getSessionUser } from "@/lib/auth/jwt";
import { getAllBackupDirectories } from "@/lib/backupStorage";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Administrator access required to download database backups." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const fileParam = searchParams.get("file");

    // If a specific saved backup file is requested
    if (fileParam) {
      const safeFilename = path.basename(fileParam);
      const searchDirs = getAllBackupDirectories();

      let targetPath: string | null = null;
      for (const dir of searchDirs) {
        const candidate = path.join(dir, safeFilename);
        if (fs.existsSync(candidate)) {
          targetPath = candidate;
          break;
        }
      }

      if (!targetPath) {
        return NextResponse.json({ error: `Backup file "${safeFilename}" not found on disk` }, { status: 404 });
      }

      const fileBuffer = fs.readFileSync(targetPath);
      return new Response(fileBuffer, {
        status: 200,
        headers: {
          "Content-Disposition": `attachment; filename="${safeFilename}"`,
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      });
    }

    // Otherwise, generate a live fresh backup download directly on the fly
    await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) {
      return NextResponse.json({ error: "Database connection not ready" }, { status: 500 });
    }
    const collections = await db.listCollections().toArray();

    const data: Record<string, any[]> = {};
    let totalDocs = 0;

    for (const collInfo of collections) {
      const collName = collInfo.name;
      if (collName.startsWith("system.")) continue;

      const coll = db.collection(collName);
      const docs = await coll.find({}).toArray();
      data[collName] = docs;
      totalDocs += docs.length;
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const timeStr = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
    const downloadFilename = `MyTEC_Database_Backup_${dateStr}_${timeStr}.json`;

    const payload = {
      system: "My TEC Center Manager",
      version: "1.0",
      backupDate: now.toISOString(),
      scope: "full",
      databaseName: db.databaseName,
      totalCollections: Object.keys(data).length,
      totalDocuments: totalDocs,
      data,
    };

    const jsonString = JSON.stringify(payload, null, 2);

    return new Response(jsonString, {
      status: 200,
      headers: {
        "Content-Disposition": `attachment; filename="${downloadFilename}"`,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error: any) {
    console.error("GET /api/backup/download error:", error);
    return NextResponse.json({ error: error.message || "Failed to download backup" }, { status: 500 });
  }
}
