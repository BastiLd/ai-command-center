@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (
  echo Node.js fehlt. Bitte Node.js 24 oder neuer installieren: https://nodejs.org
  pause
  exit /b 1
)
node scripts\launcher.mjs start %*
if errorlevel 1 pause
