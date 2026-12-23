@echo off
setlocal EnableExtensions EnableDelayedExpansion
title THE RIDERS MENS WEAR - Project Launcher

set "PROJECT_ROOT=%~dp0"
if "%PROJECT_ROOT:~-1%"=="\" set "PROJECT_ROOT=%PROJECT_ROOT:~0,-1%"
set "BACKEND_DIR=%PROJECT_ROOT%\backend"
set "FRONTEND_DIR=%PROJECT_ROOT%\frontend"

echo ====================================================================
echo   THE RIDERS MENS WEAR - Full Stack POS Startup
echo   Project Directory: %PROJECT_ROOT%
echo ====================================================================
echo.

:: Verify project folders exist
if not exist "%BACKEND_DIR%\pom.xml" (
    echo [ERROR] Backend folder not found at "%BACKEND_DIR%"
    echo Please run this script from the project root directory.
    pause
    exit /b 1
)
if not exist "%FRONTEND_DIR%\package.json" (
    echo [ERROR] Frontend folder not found at "%FRONTEND_DIR%"
    echo Please run this script from the project root directory.
    pause
    exit /b 1
)

:: 1. Check / auto-detect Java 21
echo [1/6] Checking Java installation...
set "JAVA_OK="
if defined JAVA_HOME (
    if exist "%JAVA_HOME%\bin\java.exe" set "JAVA_OK=1"
)
if not defined JAVA_OK (
    for /d %%D in ("C:\Program Files\Java\jdk-21*" "C:\Program Files\Eclipse Adoptium\jdk-21*" "C:\Program Files\Microsoft\jdk-21*" "C:\Program Files\Zulu\zulu-21*") do (
        if exist "%%~fD\bin\java.exe" (
            set "JAVA_HOME=%%~fD"
            set "JAVA_OK=1"
        )
    )
)
if defined JAVA_OK (
    set "PATH=%JAVA_HOME%\bin;%PATH%"
    echo       Using JAVA_HOME: %JAVA_HOME%
) else (
    where java >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Java is not installed or not in PATH.
        echo Please install Java 21 LTS ^(JDK 21^) and try again.
        pause
        exit /b 1
    )
    echo       Using Java from PATH.
)

for /f "tokens=*" %%V in ('java -version 2^>^&1 ^| findstr /i "version"') do (
    echo       %%V
    goto :java_done
)
:java_done
echo.

:: 2. Check Node.js and npm
echo [2/6] Checking Node.js and npm...
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js LTS from https://nodejs.org/ and try again.
    pause
    exit /b 1
)
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm is not installed or not in PATH.
    pause
    exit /b 1
)
for /f "tokens=*" %%V in ('node -v') do echo       Node.js: %%V
for /f "tokens=*" %%V in ('npm -v') do echo       npm:     %%V
echo.

:: 3. Check MySQL 8 is running on port 3306
echo [3/6] Checking MySQL database ^(localhost:3306^)...
call :check_port 3306
if errorlevel 1 (
    echo [WARN] MySQL is not listening on port 3306.
    echo       Attempting to start MySQL80 service...
    net start MySQL80 >nul 2>&1
    timeout /t 3 /nobreak >nul
    call :check_port 3306
    if errorlevel 1 (
        echo [ERROR] MySQL is NOT running on port 3306.
        echo       Please start the MySQL80 service in Windows Services ^(services.msc^)
        echo       or run this script as Administrator, then try again.
        echo       Required DB: elitewear_pos  ^(user: eliteuser / pass: password123^)
        pause
        exit /b 1
    )
)
echo       MySQL is running and accepting connections on port 3306.
echo.

:: Check if backend/frontend ports are already occupied
call :check_port 8080
if not errorlevel 1 (
    echo [INFO] Port 8080 is already in use. Backend may already be running.
    set "BACKEND_ALREADY_RUNNING=1"
)
call :check_port 3000
if not errorlevel 1 (
    echo [INFO] Port 3000 is already in use. Frontend may already be running.
    set "FRONTEND_ALREADY_RUNNING=1"
)

:: 4. Start Spring Boot Backend
echo [4/6] Starting Spring Boot backend ^(port 8080^)...
if defined BACKEND_ALREADY_RUNNING (
    echo       Skipping launch because port 8080 is already active.
) else (
    if exist "%BACKEND_DIR%\mvnw.cmd" (
        start "THE-RIDERS-BACKEND" /D "%BACKEND_DIR%" cmd /k "call mvnw.cmd spring-boot:run"
    ) else (
        where mvn >nul 2>&1
        if errorlevel 1 (
            echo [ERROR] Neither mvnw.cmd nor global mvn was found.
            pause
            exit /b 1
        )
        start "THE-RIDERS-BACKEND" /D "%BACKEND_DIR%" cmd /k "mvn spring-boot:run"
    )
    echo       Waiting for backend to start on http://localhost:8080 ...
    set /a WAIT_COUNT=0
    :wait_backend
    call :check_port 8080
    if not errorlevel 1 goto :backend_ready
    set /a WAIT_COUNT+=1
    if !WAIT_COUNT! GEQ 60 (
        echo [ERROR] Backend did not start within 120 seconds.
        echo       Please check the "THE-RIDERS-BACKEND" window for error details.
        pause
        exit /b 1
    )
    timeout /t 2 /nobreak >nul
    goto :wait_backend
    :backend_ready
    echo       Backend is UP on http://localhost:8080 !
)
echo.

:: 5. Ensure frontend dependencies & start Vite dev server
echo [5/6] Starting React frontend ^(port 3000^)...
if not exist "%FRONTEND_DIR%\node_modules" (
    echo       node_modules not found. Running npm install...
    pushd "%FRONTEND_DIR%"
    call npm install
    if errorlevel 1 (
        popd
        echo [ERROR] npm install failed. Check your internet connection and try again.
        pause
        exit /b 1
    )
    popd
)

if defined FRONTEND_ALREADY_RUNNING (
    echo       Skipping launch because port 3000 is already active.
) else (
    start "THE-RIDERS-FRONTEND" /D "%FRONTEND_DIR%" cmd /k "npm run dev"
    echo       Waiting for frontend to start on http://localhost:3000 ...
    set /a WAIT_COUNT=0
    :wait_frontend
    call :check_port 3000
    if not errorlevel 1 goto :frontend_ready
    set /a WAIT_COUNT+=1
    if !WAIT_COUNT! GEQ 30 (
        echo [ERROR] Frontend did not start within 60 seconds.
        echo       Please check the "THE-RIDERS-FRONTEND" window for error details.
        pause
        exit /b 1
    )
    timeout /t 2 /nobreak >nul
    goto :wait_frontend
    :frontend_ready
    echo       Frontend is UP on http://localhost:3000 !
)
echo.

:: 6. Open browser
echo [6/6] Opening application in default browser...
start "" "http://localhost:3000"

echo.
echo ====================================================================
echo   THE RIDERS MENS WEAR is now running!
echo   Frontend UI:   http://localhost:3000
echo   Backend API:   http://localhost:8080/api
echo.
echo   Default Login Credentials:
echo     Admin:    admin    / password123
echo     Manager:  manager  / password123
echo     Cashier:  cashier  / password123
echo.
echo   To stop both servers safely, run: stop-project.bat
echo ====================================================================
echo.
pause
exit /b 0

:check_port
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', %1); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
exit /b %errorlevel%
