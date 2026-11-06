@echo off
title My TEC Center Manager - Database Backup
color 0A
echo ========================================================
echo   My TEC Center Manager - One-Click Database Backup
echo ========================================================
echo.
node scripts\backup-db.js
echo.
echo ========================================================
echo Backup process complete. Press any key to close this window.
echo ========================================================
pause
