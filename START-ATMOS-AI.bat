@echo off
title Atmos AI Weather App
cd /d "%~dp0"
set PORT=3001
echo.
echo Starting Atmos AI v2.1...
echo Open http://localhost:3001 in your browser.
echo Keep this window open while using the app.
echo.
node server.js
pause
