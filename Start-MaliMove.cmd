@echo off
cd /d "%~dp0"
node scripts/local-kiosk.mjs
if errorlevel 1 pause
