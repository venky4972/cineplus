@echo off
title CinePlus Movie Booking Server
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  ERROR: Node.js is not installed. Please install Node.js LTS from https://nodejs.org
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing dependencies...
  call npm install
)
if not exist dist (
  echo Building production frontend...
  call npm run build
)

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel%==0 (
  echo CinePlus server is already running on http://localhost:4000
  start "" "http://localhost:4000"
  exit /b 0
)

echo.
echo  Starting CinePlus Full-Stack Server...
echo  Browser will open automatically at http://localhost:4000
echo  (Keep this black window open while using CinePlus.)
echo.
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4000"
node server/server.js
pause
