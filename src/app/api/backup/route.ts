import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongodb";
import { getSessionUser } from "@/lib/auth/jwt";
import { getBackupDirectory, getAllBackupDirectories } from "@/lib/backupStorage";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Administrator access required for database backups." },
        { status: 403 }
      );
    }

    const backupDir = getBackupDirectory();
    const searchDirs = getAllBackupDirectories();

    const { searchParams } = new URL(request.url);
    const filter = searchParams.get("filter") || "all"; // 'all' | 'daily' | 'weekly' | 'monthly'

    const backups: any[] = [];
    const seenFilenames = new Set<string>();
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const sevenDaysMs = 7 * oneDayMs;
    const thirtyDaysMs = 30 * oneDayMs;

    for (const dir of searchDirs) {
      if (!fs.existsSync(dir)) continue;

      let entries: string[] = [];
      try {
        entries = fs.readdirSync(dir);
      } catch (e) {
        continue;
      }

      for (const entry of entries) {
        if (seenFilenames.has(entry)) continue;

        const fullPath = path.join(dir, entry);
        let stat: fs.Stats;
        try {
          stat = fs.statSync(fullPath);
        } catch (e) {
          continue;
        }

        // Support standalone .json files
        if (entry.endsWith(".json") && !entry.startsWith(".")) {
          seenFilenames.add(entry);
          let meta: any = null;
          try {
            const raw = fs.readFileSync(fullPath, "utf8");
            const parsed = JSON.parse(raw);
            meta = {
              filename: entry,
              name: entry.replace(".json", ""),
              createdAt: parsed.backupDate || stat.mtime.toISOString(),
              scope: parsed.scope || "full",
              totalCollections: parsed.totalCollections || Object.keys(parsed.data || {}).length,
              totalDocuments: parsed.totalDocuments || 0,
              sizeBytes: stat.size,
              formattedSize: (stat.size / 1024).toFixed(1) + " KB",
              fullPath,
            };
          } catch (e) {
            meta = {
              filename: entry,
              name: entry.replace(".json", ""),
              createdAt: stat.mtime.toISOString(),
              scope: "full",
              totalCollections: 17,
              totalDocuments: 0,
              sizeBytes: stat.size,
              formattedSize: (stat.size / 1024).toFixed(1) + " KB",
              fullPath,
            };
          }

          const ageMs = now - new Date(meta.createdAt).getTime();
          const isDaily = ageMs <= oneDayMs;
          const isWeekly = ageMs <= sevenDaysMs;
          const isMonthly = ageMs <= thirtyDaysMs;

          meta.timeCategory = isDaily ? "daily" : isWeekly ? "weekly" : isMonthly ? "monthly" : "older";

          if (
            filter === "all" ||
            (filter === "daily" && isDaily) ||
            (filter === "weekly" && isWeekly) ||
            (filter === "monthly" && isMonthly)
          ) {
            backups.push(meta);
          }
        }
        // Support legacy folder archives
        else if (stat.isDirectory() && entry.startsWith("backup_")) {
          seenFilenames.add(entry);
          const infoPath = path.join(fullPath, "_backup_info.json");
          let info: any = {};
          if (fs.existsSync(infoPath)) {
            try {
              info = JSON.parse(fs.readFileSync(infoPath, "utf8"));
            } catch (e) {}
          }

          const createdAt = info.backupDate || stat.mtime.toISOString();
          const ageMs = now - new Date(createdAt).getTime();
          const isDaily = ageMs <= oneDayMs;
          const isWeekly = ageMs <= sevenDaysMs;
          const isMonthly = ageMs <= thirtyDaysMs;

          const meta = {
            filename: entry,
            name: entry,
            isFolder: true,
            createdAt,
            scope: "full",
            totalCollections: info.totalCollections || 17,
            totalDocuments: info.totalDocuments || 0,
            sizeBytes: 0,
            formattedSize: "Folder Archive",
            timeCategory: isDaily ? "daily" : isWeekly ? "weekly" : isMonthly ? "monthly" : "older",
            fullPath,
          };

          if (
            filter === "all" ||
            (filter === "daily" && isDaily) ||
            (filter === "weekly" && isWeekly) ||
            (filter === "monthly" && isMonthly)
          ) {
            backups.push(meta);
          }
        }
      }
    }

    // Sort newest first
    backups.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return NextResponse.json({
      success: true,
      totalBackups: backups.length,
      lastBackupDate: backups.length > 0 ? backups[0].createdAt : null,
      backupDirectory: backupDir,
      backups,
    });
  } catch (error: any) {
    console.error("GET /api/backup error:", error);
    return NextResponse.json({ error: error.message || "Failed to load backups" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized. Administrator access required for database backups." },
        { status: 403 }
      );
    }

    const backupDir = getBackupDirectory();
    await connectToDatabase();

    const body = await request.json().catch(() => ({}));
    const scope = body.scope || "full"; // 'full' | 'daily' | 'weekly' | 'monthly'

    const db = mongoose.connection.db;
    if (!db) {
      return NextResponse.json({ error: "Database connection not ready" }, { status: 500 });
    }
    const collections = await db.listCollections().toArray();

    if (collections.length === 0) {
      return NextResponse.json({ error: "No collections found in database" }, { status: 400 });
    }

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
    const filename = `MyTEC_Backup_${dateStr}_${timeStr}_${scope}.json`;
    const filePath = path.join(backupDir, filename);

    const payload = {
      system: "My TEC Center Manager",
      version: "1.0",
      backupDate: now.toISOString(),
      scope,
      databaseName: db.databaseName,
      totalCollections: Object.keys(data).length,
      totalDocuments: totalDocs,
      data,
    };

    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), "utf8");

    const stat = fs.statSync(filePath);

    return NextResponse.json({
      success: true,
      message: `Database backup created successfully (${scope.toUpperCase()}) in Documents\\My TEC Backups`,
      backup: {
        filename,
        name: filename.replace(".json", ""),
        createdAt: now.toISOString(),
        scope,
        totalCollections: Object.keys(data).length,
        totalDocuments: totalDocs,
        sizeBytes: stat.size,
        formattedSize: (stat.size / 1024).toFixed(1) + " KB",
        directory: backupDir,
      },
    });
  } catch (error: any) {
    console.error("POST /api/backup error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate backup" }, { status: 500 });
  }
}
