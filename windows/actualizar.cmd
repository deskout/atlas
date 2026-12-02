@echo off
rem Actualiza Atlas a la ultima version de GitHub (doble clic). Ver windows\actualizar.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0actualizar.ps1"
echo.
pause
