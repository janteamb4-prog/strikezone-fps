@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or 24 with npm, then open this file again.
  pause
  exit /b 1
)
if not exist "node_modules\socket.io\package.json" (
  echo Installing game dependencies. Internet access is needed on the first run.
  call npm ci --include=dev --no-audit --no-fund
  if errorlevel 1 goto failed
)
if not exist "dist\index.html" (
  call npm run build
  if errorlevel 1 goto failed
)
node server/index.js --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo Could not start the game. Review the error above.
pause
exit /b 1
