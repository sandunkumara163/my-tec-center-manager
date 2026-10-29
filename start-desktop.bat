@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title My TEC Center Manager Launcher

:: Check for Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not found in system PATH.
    echo Please install Node.js v18 or v20 from https://nodejs.org/
    pause
    exit /b 1
)

:: Ensure dependencies exist
if not exist "node_modules" (
    echo [Setup] Installing dependencies for first-time setup...
    call npm install
)

:: Ensure production build exists
if not exist ".next\BUILD_ID" (
    echo [Setup] Generating production build...
    call npm run build
    if not exist ".next\BUILD_ID" (
        echo [ERROR] Build failed. Please inspect errors above.
        pause
        exit /b 1
    )
)

:: Launch the desktop application silently and exit the terminal window immediately
if exist "Launch My TEC Center.vbs" (
    start "" wscript.exe "Launch My TEC Center.vbs"
    exit /b 0
)

if exist "node_modules\electron\dist\electron.exe" (
    start "" "node_modules\electron\dist\electron.exe" .
    exit /b 0
)

start "" npm run electron
exit /b 0
