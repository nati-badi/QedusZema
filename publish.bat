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

where git >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERROR] Git is not installed. Please install Git from https://git-scm.com/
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

echo.
echo [1/4] Syncing latest changes from GitHub (preserving all phone edits)...
git fetch origin
if errorlevel 1 (
  echo.
  echo [ERROR] Could not reach GitHub. Check your internet connection and try again.
  echo No local files were overwritten.
  echo.
  pause
  exit /b 1
)

git pull --rebase --autostash
if errorlevel 1 (
  echo.
  echo [ERROR] Could not cleanly merge newer changes from GitHub.
  echo Stopping now so changes made on the phone are NEVER overwritten.
  echo Resolve the git conflict manually or contact support, then re-run publish.bat.
  echo.
  pause
  exit /b 1
)

echo.
echo [2/4] Converting new audio and rebuilding catalog (never overwriting phone edits)...
node scripts\publish.mjs --merge-into-repo %*
set EXIT_CODE=%errorlevel%
if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] Publish script reported an error. Nothing was pushed to GitHub.
  echo.
  pause
  exit /b %EXIT_CODE%
)

echo.
echo [3/4] Staging content, compressed audio, and catalog (never deleting phone files)...
git add content/ public/audio/ public/catalog.json

git diff --cached --quiet
if errorlevel 1 (
  git commit -m "Publish muzmur content from PC"
  if errorlevel 1 (
    echo.
    echo [ERROR] Failed to commit changes.
    echo.
    pause
    exit /b 1
  )
) else (
  echo No new changes to commit.
  echo.
  pause
  exit /b 0
)

echo.
echo [4/4] Pushing to GitHub (safe fast-forward only, never force-pushing)...
git push
if errorlevel 1 (
  echo.
  echo [NOTICE] Newer changes arrived on GitHub (possibly from your phone).
  echo Pulling latest changes and retrying safely...
  git pull --rebase --autostash
  if errorlevel 1 (
    echo.
    echo [ERROR] Conflict with newer phone changes. Stopping so nothing is overwritten.
    echo.
    pause
    exit /b 1
  )
  git push
  if errorlevel 1 (
    echo.
    echo [ERROR] Push failed. Your changes are safe locally; please try again shortly.
    echo.
    pause
    exit /b 1
  )
)

echo.
echo Done! GitHub will rebuild and publish the updated app automatically.
echo.
pause
exit /b 0
