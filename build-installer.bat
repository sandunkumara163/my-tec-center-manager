@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title My TEC Center Manager - Installer Builder

echo =====================================================================
echo         BUILDING WINDOWS SETUP INSTALLER (.EXE)
echo         My TEC Learning Center Management System
echo =====================================================================
echo.
echo [1/3] Compiling optimized Next.js Standalone Production Server...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Next.js build failed.
    pause
    exit /b 1
)

echo.
echo [2/3] Preparing standalone assets and environment...
call npm run prepare:standalone
if %errorlevel% neq 0 (
    echo [ERROR] Asset preparation failed.
    pause
    exit /b 1
)

echo.
echo [3/3] Packaging into Windows Setup Installer (.exe) with Electron Builder...
echo (This may take 1-3 minutes. Please wait...)
call npx electron-builder --win

if %errorlevel% equ 0 (
    echo.
    echo =====================================================================
    echo [SUCCESS] Windows Setup Installer generated successfully!
    echo.
    echo You can find the setup file here:
    echo Folder: dist\
    echo File  : My TEC Center Manager Setup 0.1.0.exe
    echo.
    echo HOW TO DELIVER TO CLIENT:
    echo 1. Copy only 'My TEC Center Manager Setup 0.1.0.exe' to your USB drive.
    echo 2. Plug the USB into the Client PC and run the Setup.exe file.
    echo 3. It will install the application automatically on the Client PC.
    echo 4. Remove your USB drive. The client will NOT see any of your source code!
    echo =====================================================================
) else (
    echo.
    echo [ERROR] Electron builder encountered an error.
)

echo.
pause
