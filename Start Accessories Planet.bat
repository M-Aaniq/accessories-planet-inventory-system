@echo off
title Accessories Planet Launcher
echo ===============================================
echo Starting Accessories Planet Inventory Software...
echo ===============================================

echo [0/3] Cleaning up old processes...
taskkill /F /IM node.exe 2>NUL

echo [1/3] Checking Database Connection...
tasklist /FI "IMAGENAME eq mysqld.exe" 2>NUL | find /I /N "mysqld.exe">NUL
if "%ERRORLEVEL%"=="1" (
    echo - Starting XAMPP MySQL Database automatically...
    start /B "" "C:\xampp\mysql\bin\mysqld.exe"
    timeout /t 1 /nobreak > nul
) else (
    echo - Database is already running.
)

echo [2/3] Starting Backend Server (Running in background)...
cd backend
echo - Verifying database tables...
node init_db.js
start /min cmd /k "title AP-Backend && node server.js"
cd ..

echo [3/3] Starting Frontend Interface (Running in background)...
cd frontend
start /min cmd /k "title AP-Frontend && npm run dev"
cd ..

echo Waiting for servers to initialize...
timeout /t 1 /nobreak > nul

echo Opening Accessories Planet in your browser...
start http://localhost:5173

echo ===============================================
echo Software is now running smoothly! 
echo The server windows are MINIMIZED in your taskbar.
echo To close the software completely, just close the two minimized command windows.
echo ===============================================
timeout /t 2 > nul
exit
