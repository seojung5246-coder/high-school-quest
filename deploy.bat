@echo off
cd /d "%~dp0"
echo [1/2] Building...
call npm run build
if errorlevel 1 (
  echo Build failed. Nothing was uploaded.
  pause
  exit /b 1
)
echo [2/2] Uploading to Vercel...
call npx vercel --prod
pause
