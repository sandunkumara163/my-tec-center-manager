import fs from "fs";
import path from "path";
import os from "os";

/**
 * Resolves the primary writable directory for storing database backups.
 * 
 * On Windows, desktop apps installed under 'C:\Program Files' do NOT have write permission
 * to their installation directory without elevated Administrator privileges.
 * 
 * Therefore, backups are safely stored in the user's personal Documents folder:
 * -> C:\Users\<Username>\Documents\My TEC Backups
 * 
 * This is 100% writable, permanent across app updates, and easily accessible to the user.
 */
export function getBackupDirectory(): string {
  // 1. Check environment variable from Electron if set
  if (process.env.MYTEC_BACKUP_DIR) {
    try {
      if (!fs.existsSync(process.env.MYTEC_BACKUP_DIR)) {
        fs.mkdirSync(process.env.MYTEC_BACKUP_DIR, { recursive: true });
      }
      return process.env.MYTEC_BACKUP_DIR;
    } catch (e) {}
  }

  // 2. Standard user Documents directory: C:\Users\<Username>\Documents\My TEC Backups
  const docsBackupDir = path.join(os.homedir(), "Documents", "My TEC Backups");
  try {
    if (!fs.existsSync(docsBackupDir)) {
      fs.mkdirSync(docsBackupDir, { recursive: true });
    }
    // Test write access
    const testFile = path.join(docsBackupDir, ".write-test");
    fs.writeFileSync(testFile, "ok", "utf8");
    fs.unlinkSync(testFile);
    return docsBackupDir;
  } catch (err) {
    // 3. Fallback to AppData/Roaming/My TEC Center Manager/backups
    try {
      const appDataDir = path.join(
        process.env.APPDATA || os.homedir(),
        "My TEC Center Manager",
        "backups"
      );
      if (!fs.existsSync(appDataDir)) {
        fs.mkdirSync(appDataDir, { recursive: true });
      }
      return appDataDir;
    } catch (err2) {
      // 4. Fallback to system Temp folder
      const tempDir = path.join(os.tmpdir(), "My TEC Backups");
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      return tempDir;
    }
  }
}

/**
 * Returns all directories that may contain backups (Documents + legacy workspace backups)
 */
export function getAllBackupDirectories(): string[] {
  const primary = getBackupDirectory();
  const dirs = [primary];

  // Also check workspace backups folder if it exists, is readable, and is different
  const workspaceBackups = path.resolve(process.cwd(), "backups");
  if (
    fs.existsSync(workspaceBackups) &&
    workspaceBackups !== primary
  ) {
    dirs.push(workspaceBackups);
  }

  return dirs;
}
