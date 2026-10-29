const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const staticSrc = path.join(root, ".next", "static");
const staticDest = path.join(root, ".next", "standalone", ".next", "static");

console.log("[Prepare] Syncing static assets to standalone build...");

if (fs.existsSync(staticSrc)) {
  fs.cpSync(staticSrc, staticDest, { recursive: true, force: true });
  console.log("[Prepare] Static assets copied successfully.");
}

const envSrc = path.join(root, ".env.local");
const envDest = path.join(root, ".next", "standalone", ".env.local");

if (fs.existsSync(envSrc)) {
  fs.copyFileSync(envSrc, envDest);
  console.log("[Prepare] .env.local copied to standalone.");
}

const serverFile = path.join(root, ".next", "standalone", "server.js");
if (fs.existsSync(serverFile)) {
  const code = fs.readFileSync(serverFile, "utf8");
  if (!code.includes("setServers")) {
    const patchedCode = `try { require('dns').setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']); } catch (e) {}\n` + code;
    fs.writeFileSync(serverFile, patchedCode, "utf8");
    console.log("[Prepare] Patched standalone server.js with Google/Cloudflare public DNS fallback.");
  }
}
