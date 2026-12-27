@echo off
cd /d "%~dp0"
echo [1/3] Building (check only)...
call npm run build
if errorlevel 1 (
  echo Build failed. Nothing was uploaded.
  pause
  exit /b 1
)
echo [2/3] Saving changes...
git add -A
git commit -m "update"
echo [3/3] Uploading to GitHub. Netlify redeploys in 1-2 minutes.
git push
pause
