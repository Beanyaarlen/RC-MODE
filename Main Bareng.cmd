@echo off
setlocal
title Yoru Drive - Main Bareng
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js tidak ditemukan di PC host.
  echo Pasang Node.js LTS dari https://nodejs.org/ pada PC host saja.
  echo Jika kamu diundang, buka tautan teman langsung di browser.
  pause
  exit /b 1
)
node.exe -e "process.exit(Number(process.versions.node.split('.')[0])>=20?0:1)"
if errorlevel 1 (
  echo Gunakan Node.js LTS versi 20 atau lebih baru di PC host.
  pause
  exit /b 1
)
node.exe "%~dp0host.cjs" --open
if errorlevel 1 pause
endlocal
