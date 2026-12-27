@echo off
setlocal
cd /d "%~dp0"

call "portable\configure-api.cmd" -ConfigDirectory "%CD%"
exit /b %errorlevel%
