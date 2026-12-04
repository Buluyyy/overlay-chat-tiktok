@echo off
title LayarChat - Build LayarChat-Overlay.exe
echo ============================================
echo   LayarChat - Build File Portable .EXE
echo ============================================
echo.

echo [1/4] Memasang dependensi web (npm install)...
call npm install --legacy-peer-deps
if errorlevel 1 (
  echo Gagal memasang dependensi web. Pastikan Node.js sudah terinstal.
  pause
  exit /b 1
)

echo.
echo [2/4] Membangun aplikasi web (npm run build)...
call npm run build
if errorlevel 1 (
  echo Gagal membuild aplikasi web.
  pause
  exit /b 1
)

echo.
echo [3/4] Memasang Electron dan Electron Builder...
pushd electron
call npm install
if errorlevel 1 (
  popd
  echo Gagal memasang Electron.
  pause
  exit /b 1
)

echo.
echo [4/4] Membungkus menjadi LayarChat-Overlay.exe...
call npm run build:win
if errorlevel 1 (
  popd
  echo Gagal membuat file .exe.
  pause
  exit /b 1
)
popd

echo.
echo ============================================
echo   BERHASIL! File tersedia di folder:
echo   release\LayarChat-Overlay.exe
echo ============================================
pause
