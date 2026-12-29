@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed yet. Get it from https://nodejs.org and then open this file again.
  pause
  exit /b
)
node server.js
pause
