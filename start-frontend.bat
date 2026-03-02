@echo off
title GrowNova OS — Frontend Dashboard
cd /d "%~dp0"
echo.
echo  ==========================================
echo   GrowNova OS — Starting Frontend Dashboard
echo  ==========================================
echo.
echo [INFO] Starting frontend on http://localhost:3001
echo.
cd frontend
npm run dev
pause
