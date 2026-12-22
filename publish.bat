@echo off
chcp 65001 >nul
setlocal

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERROR] Node.js is not installed. Please install Node.js from https://nodejs.org/
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing required tools...
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERROR] Failed to install tools. Check your internet connection and try again.
    echo.
    pause
    exit /b 1
  )
)

node scripts\publish.mjs %*
set EXIT_CODE=%errorlevel%

echo.
pause
exit /b %EXIT_CODE%
