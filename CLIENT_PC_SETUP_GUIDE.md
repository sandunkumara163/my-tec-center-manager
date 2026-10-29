# My TEC Center Manager — Windows Setup & Deployment Guide

> **Official Release Installer**: `dist\My TEC Center Manager Setup 0.1.0.exe`  
> **Database**: Connected to MongoDB Atlas Cloud Database (`cluster0.t6r9kbr.mongodb.net/my_tec_db`)  
> **Architecture**: Electron Desktop Subsystem + Next.js 14 Standalone Engine + MongoDB Atlas

---

## 🏆 Method: Deliver as a Professional Windows Setup Installer (.exe)

This is the standard, commercial way to deliver the software to your client:
* **Zero Source Code**: All TypeScript, React JSX, and models are compiled, minified, and packed inside `app.asar`.
* **No Node.js Required on Client PC**: The installer packages the complete Electron runtime engine.
* **1-Click Installation Wizard**: Standard Windows NSIS installer with Desktop and Start Menu shortcuts.
* **Control Panel Uninstaller**: Automatically registers in Windows "Installed apps" / "Add or Remove Programs".

---

### Step 1: Generate / Find Your Installer File
The ready-to-deliver installer has already been compiled for you:
* **Location**: `dist\My TEC Center Manager Setup 0.1.0.exe`
* **File Size**: ~166 MB (Single self-contained file)

*(If you ever modify your code in the future, simply double-click `build-installer.bat` to rebuild a fresh installer!)*

---

### Step 2: Deliver to Client (USB or Google Drive)
1. Copy **ONLY** the file `dist\My TEC Center Manager Setup 0.1.0.exe` onto your USB pen drive (or upload to Google Drive).
2. You do **NOT** need to copy any project folders, source code, or node_modules!

---

### Step 3: Install on the Client's Computer
1. Plug your USB into the Client's PC.
2. Double-click `My TEC Center Manager Setup 0.1.0.exe`.
3. The Windows Setup Wizard will open:
   - Click **Next**.
   - Choose whether to install for "Anyone using this computer" or "Only for me".
   - Click **Install**.
4. Once installation finishes:
   - A desktop shortcut named **"My TEC Center Manager"** will appear automatically on their Windows Desktop.
   - Click **Finish** (with "Run My TEC Center Manager" checked).

---

### Step 4: Clean Up & Finish
* Unplug and take back your USB drive (or delete the Setup `.exe` from their Downloads folder).
* The client now only has the installed program on their computer.
* They can open the system anytime by double-clicking the desktop icon!
