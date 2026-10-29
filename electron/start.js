const { spawn } = require("child_process");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const electronPath = require("electron");

console.log("[Launcher] Starting My TEC Center Desktop Application...");

const electronProcess = spawn(electronPath, ["."], {
  cwd: rootDir,
  stdio: "inherit",
  env: { ...process.env },
});

electronProcess.on("close", (code) => {
  process.exit(code || 0);
});

electronProcess.on("error", (err) => {
  console.error("[Launcher] Failed to start Electron:", err);
  process.exit(1);
});
