const { app, BrowserWindow, ipcMain, shell, session, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const http = require("http");
const { spawn, execSync } = require("child_process");
const dns = require("dns");

try {
  dns.setServers(["8.8.8.8", "1.1.1.1", "8.8.4.4"]);
} catch (e) {}

// Single-Instance Lock: prevents opening duplicate windows
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let nextProcess = null;

/**
 * Forcefully terminates any lingering process listening on the specified port.
 * Uses Windows taskkill tree-kill (/T /F) to ensure no child processes stay orphaned.
 */
function killProcessOnPort(port = 3000) {
  try {
    const stdout = execSync(`netstat -ano | findstr :${port} | findstr LISTENING`, { encoding: "utf8" });
    const lines = stdout.trim().split("\n");
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      const pid = parts[parts.length - 1];
      if (pid && !isNaN(pid) && Number(pid) > 0) {
        try {
          execSync(`taskkill /F /T /PID ${pid}`, { stdio: "ignore" });
        } catch (e) {}
      }
    }
  } catch (e) {
    // Port not in use, which is normal
  }
}

/**
 * Stops the Next.js server child process and cleans up port 3000
 */
function stopNextServer() {
  if (nextProcess && nextProcess.pid) {
    try {
      execSync(`taskkill /F /T /PID ${nextProcess.pid}`, { stdio: "ignore" });
    } catch (e) {}
    nextProcess = null;
  }
  killProcessOnPort(3000);
}

/**
 * Spawns the production Next.js server silently in the background
 */
function loadEnvFile(filePath) {
  if (fs.existsSync(filePath)) {
    try {
      const content = fs.readFileSync(filePath, "utf8");
      for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith("#")) {
          const eqIdx = trimmed.indexOf("=");
          if (eqIdx !== -1) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim();
            if (!process.env[key]) {
              process.env[key] = val;
            }
          }
        }
      }
    } catch (e) {}
  }
}

/**
 * Spawns the production Next.js server silently in the background
 */
function startNextServer() {
  if (process.env.APP_URL) return;

  // Free port 3000 before starting
  killProcessOnPort(3000);

  const isPackaged = app.isPackaged;
  const rootDir = isPackaged ? process.resourcesPath : path.resolve(__dirname, "..");

  // Attempt to load .env.local if present
  loadEnvFile(path.join(rootDir, "standalone", ".env.local"));
  loadEnvFile(path.join(rootDir, ".env.local"));

  const standaloneServer = isPackaged
    ? path.join(rootDir, "standalone", "server.js")
    : path.join(rootDir, ".next", "standalone", "server.js");

  const nextBin = path.join(rootDir, "node_modules", "next", "dist", "bin", "next");

  // Locate node executable: prefer bundled private bin\node.exe, otherwise system 'node'
  const bundledNode = path.join(rootDir, "bin", "node.exe");
  const nodeExecutable = fs.existsSync(bundledNode) ? bundledNode : "node";

  const defaultMongoUri =
    "mongodb+srv://sandunkumara163_db_user:s1UjWP7JCqaWgRAo@cluster0.t6r9kbr.mongodb.net/my_tec_db?retryWrites=true&w=majority";
  const defaultJwtSecret =
    "my-tec-learning-center-super-secure-jwt-secret-key-2026-xyz";

  const serverEnv = {
    ...process.env,
    NODE_ENV: "production",
    PORT: "3000",
    HOSTNAME: "127.0.0.1",
    MONGODB_URI: process.env.MONGODB_URI || defaultMongoUri,
    JWT_SECRET: process.env.JWT_SECRET || defaultJwtSecret,
    NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
    MYTEC_BACKUP_DIR: path.join(app.getPath("documents"), "My TEC Backups"),
  };

  if (fs.existsSync(standaloneServer)) {
    const standaloneCwd = isPackaged
      ? path.join(rootDir, "standalone")
      : path.join(rootDir, ".next", "standalone");

    nextProcess = spawn(nodeExecutable, [standaloneServer], {
      cwd: standaloneCwd,
      windowsHide: true,
      stdio: "ignore",
      env: serverEnv,
    });
  } else {
    nextProcess = spawn(nodeExecutable, [nextBin, "start", "-p", "3000", "-H", "127.0.0.1"], {
      cwd: rootDir,
      windowsHide: true,
      stdio: "ignore",
      env: serverEnv,
    });
  }

  nextProcess.on("error", (err) => {
    console.error("[Desktop Main] Failed to spawn Next.js process:", err);
  });
}

/**
 * Polls local server until port 3000 is ready, then transitions from splash screen to app
 */
function pollServerAndLoad(appUrl = "http://127.0.0.1:3000/login", maxAttempts = 80) {
  let attempts = 0;
  const probeUrl = "http://127.0.0.1:3000";

  const check = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;

    attempts++;
    const req = http.get(probeUrl, (res) => {
      res.resume();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.loadURL(appUrl).catch((err) => {
          console.error("[Desktop Main] Failed to load application URL:", err);
        });
      }
    });

    req.on("error", () => {
      if (attempts < maxAttempts) {
        setTimeout(check, 250);
      } else {
        console.error("[Desktop Main] Server start timeout reached.");
      }
    });

    req.setTimeout(1000, () => {
      req.destroy();
    });
  };

  check();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 720,
    title: "My TEC Center Manager — Desktop System",
    backgroundColor: "#090d16",
    show: true, // Show immediately on double click
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  // Load the sleek native splash screen instantly
  mainWindow.loadFile(path.join(__dirname, "splash.html"));

  // Open external links safely in user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http:") || url.startsWith("https:")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// Focus existing window if a second instance is attempted
app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// App Lifecycle
app.whenReady().then(() => {
  createWindow();

  const appUrl = process.env.APP_URL || "http://127.0.0.1:3000/login";

  if (!process.env.APP_URL) {
    startNextServer();
  }

  pollServerAndLoad(appUrl);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
      pollServerAndLoad(appUrl);
    }
  });
});

// IPC Handlers for desktop controls
ipcMain.on("window-minimize", () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.minimize();
  }
});

ipcMain.on("window-maximize", () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on("window-close", async () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      if (session && session.defaultSession) {
        await session.defaultSession.clearStorageData({ storages: ["cookies"] });
      }
    } catch (e) {}
    mainWindow.close();
  }
  stopNextServer();
});

ipcMain.on("print-page", (_event, options) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.print({
      silent: false,
      printBackground: true,
      landscape: options?.landscape ?? true,
      pageSize: options?.pageSize || "A4",
      margins: { marginType: "none" },
      ...options,
    });
  }
});

ipcMain.handle("save-pdf", async (_event, options) => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return { success: false, error: "Main window not available" };
  }
  try {
    const defaultFilename = options?.filename || "Certificate.pdf";
    const saveResult = await dialog.showSaveDialog(mainWindow, {
      title: "Save Certificate PDF",
      defaultPath: path.join(app.getPath("downloads"), defaultFilename),
      filters: [{ name: "PDF Documents (*.pdf)", extensions: ["pdf"] }],
    });

    if (saveResult.canceled || !saveResult.filePath) {
      return { canceled: true };
    }

    const pdfBuffer = await mainWindow.webContents.printToPDF({
      landscape: options?.landscape ?? true,
      pageSize: options?.pageSize || "A4",
      printBackground: true,
      margins: { marginType: "none" },
      preferCSSPageSize: true,
      ...options,
    });

    await fs.promises.writeFile(saveResult.filePath, pdfBuffer);
    return { success: true, filePath: saveResult.filePath };
  } catch (err) {
    console.error("Save PDF error:", err);
    return { success: false, error: err.message };
  }
});

ipcMain.on("open-external", (_event, url) => {
  if (typeof url === "string" && (url.startsWith("http://") || url.startsWith("https://"))) {
    shell.openExternal(url);
  }
});

// Clear session storage on app quit and clean up background processes
app.on("before-quit", async () => {
  try {
    if (session && session.defaultSession) {
      await session.defaultSession.clearStorageData({ storages: ["cookies"] });
    }
  } catch (err) {}
  stopNextServer();
});

app.on("window-all-closed", () => {
  stopNextServer();
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// Process exit signal safety handlers
process.on("exit", () => {
  stopNextServer();
});

process.on("SIGINT", () => {
  stopNextServer();
  process.exit(0);
});

process.on("SIGTERM", () => {
  stopNextServer();
  process.exit(0);
});
