@echo off
title GrowNova OS — Backend
cd /d "%~dp0"
echo.
echo  ==========================================
echo   GrowNova OS — Starting Backend API
echo  ==========================================
echo.

REM Check if .env exists
if not exist "backend\.env" (
  if not exist ".env" (
    echo [WARN] No .env file found. Copying from .env.example...
    copy ".env.example" ".env" >nul
    echo [INFO] .env created. Edit it before going to production!
  )
) else (
  copy "backend\.env" ".env" >nul 2>&1
)

echo [INFO] Starting backend on http://localhost:4000
echo [INFO] Swagger docs: http://localhost:4000/api/docs
echo [INFO] Health check: http://localhost:4000/health
echo.
cd backend
npm run dev
pause
