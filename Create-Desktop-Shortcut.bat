@echo off
setlocal
cd /d "%~dp0"
title Create Desktop Shortcut - My TEC Center Manager

echo =====================================================================
echo       CREATING DESKTOP SHORTCUT FOR MY TEC CENTER MANAGER
echo =====================================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut([System.IO.Path]::Combine([Environment]::GetFolderPath('Desktop'), 'My TEC Center Manager.lnk')); $s.TargetPath = 'wscript.exe'; $s.Arguments = '\"%~dp0Launch-My-TEC-Center.vbs\"'; $s.WorkingDirectory = '%~dp0'; $s.Description = 'My TEC Learning Center Management System'; $s.IconLocation = '%SystemRoot%\System32\shell32.dll,13'; $s.Save();"

if %errorlevel% equ 0 (
    echo [SUCCESS] Shortcut 'My TEC Center Manager' created on your Desktop!
    echo You can now launch the system directly from your Windows Desktop.
) else (
    echo [ERROR] Failed to create shortcut.
)

echo.
pause
