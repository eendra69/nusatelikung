@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Pasang Node.js 22.12 atau lebih baru terlebih dahulu.
  pause
  exit /b 1
)
if not exist "node_modules\vite\bin\vite.js" (
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo Buka http://127.0.0.1:5188. Tutup jendela ini untuk menghentikan server.
call npm run dev -- --open
