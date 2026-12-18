@echo off
setlocal
title Talky v3 - Build Windows EXE
echo.
echo   ========================================
echo     Talky v3 - Windows EXE Builder
echo   ========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js is required to build the .exe installer.
  echo     Download Node.js LTS from https://nodejs.org and run this file again.
  echo.
  pause
  exit /b 1
)

echo [1/2] Installing Electron and packaging tools...
call npm install
if errorlevel 1 (
  echo [!] npm install failed. Check your internet connection and try again.
  pause
  exit /b 1
)

echo.
echo [2/2] Building Talky-v3-Portable.exe and Talky v3 Setup.exe...
call npm run build:win
if errorlevel 1 (
  echo [!] Build failed.
  pause
  exit /b 1
)

echo.
echo [OK] Done! Your Windows .exe files are inside the "dist" folder.
if exist dist start "" dist
pause
