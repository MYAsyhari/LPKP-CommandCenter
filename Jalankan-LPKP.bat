@echo off
title LPKP Command & Data Center - UNIPMA
echo ======================================================
echo   LPKP Command & Data Center - Universitas PGRI Madiun
echo   Server berjalan di http://localhost:3001
echo ======================================================
echo.
start "" http://localhost:3001
node server/index.mjs
pause
