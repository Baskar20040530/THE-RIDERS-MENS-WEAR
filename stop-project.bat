@echo off
setlocal EnableExtensions
title THE RIDERS MENS WEAR - Stop Services

echo ====================================================================
echo   Stopping THE RIDERS MENS WEAR Services
echo ====================================================================
echo.

echo Stopping Backend ^(port 8080^)...
call :kill_port 8080

echo Stopping Frontend ^(port 3000^)...
call :kill_port 3000

echo Closing launcher terminal windows if still open...
taskkill /FI "WINDOWTITLE eq THE-RIDERS-BACKEND*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq THE-RIDERS-FRONTEND*" /T /F >nul 2>&1

echo.
echo [DONE] Backend and Frontend services have been stopped safely.
echo        Note: MySQL80 service was left running so your data stays intact.
echo.
pause
exit /b 0

:kill_port
set "FOUND_PID="
for /f "tokens=5" %%P in ('netstat -aon ^| findstr /R /C:":%1 .*LISTENING"') do (
    if not "%%P"=="0" (
        set "FOUND_PID=%%P"
        echo       Killing PID %%P on port %1...
        taskkill /PID %%P /T /F >nul 2>&1
    )
)
if not defined FOUND_PID (
    echo       No process listening on port %1.
)
exit /b 0
