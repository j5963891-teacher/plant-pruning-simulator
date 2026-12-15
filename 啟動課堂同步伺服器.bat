@echo off
chcp 65001 >nul
powershell -ExecutionPolicy Bypass -File "%~dp0start-classroom-server.ps1"
pause
