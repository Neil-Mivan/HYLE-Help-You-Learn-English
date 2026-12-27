@echo off
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1"
set "result=%errorlevel%"
if errorlevel 1 pause
exit /b %result%
