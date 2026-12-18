@echo off
setlocal
cd /d "%~dp0"
title Accessories Planet Launcher

cls
echo ==================================================
echo        Accessories Planet - One-Click Launcher
echo ==================================================

set "NODE_DIR=C:\Program Files\nodejs"
set "MYSQL_EXE=C:\xampp\mysql\bin\mysqld.exe"

if exist "%NODE_DIR%\node.exe" set "PATH=%NODE_DIR%;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo Installing Node.js runtime...
  where winget >nul 2>nul
  if errorlevel 1 (
    echo Node.js is required. Please install Node.js LTS and run this launcher again.
    pause
    exit /b 1
  )
  winget install --id OpenJS.NodeJS.LTS --exact --accept-package-agreements --accept-source-agreements --disable-interactivity
  if exist "%NODE_DIR%\node.exe" set "PATH=%NODE_DIR%;%PATH%"
)

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js could not be found. Restart Windows and try again.
  pause
  exit /b 1
)

if exist "%MYSQL_EXE%" (
  tasklist /FI "IMAGENAME eq mysqld.exe" 2>nul | find /I "mysqld.exe" >nul
  if errorlevel 1 (
    echo Starting MySQL automatically...
    start /b "" "%MYSQL_EXE%"
  ) else (
    echo MySQL is already running.
  )

  set "MYSQL_READY="
  powershell.exe -NoProfile -Command "$deadline=(Get-Date).AddSeconds(30); while ((Get-Date) -lt $deadline) { $client=New-Object Net.Sockets.TcpClient; try { $client.Connect('127.0.0.1',3306); if ($client.Connected) { exit 0 } } catch {} finally { $client.Close() }; Start-Sleep -Milliseconds 250 }; exit 1" >nul 2>nul
  if errorlevel 1 (
    echo MySQL did not become ready. Start XAMPP once to inspect MySQL, or confirm the C:\xampp MySQL installation.
    pause
    exit /b 1
  )
) else (
  echo XAMPP MySQL was not found at C:\xampp. Install XAMPP or update MYSQL_EXE in this launcher.
  pause
  exit /b 1
)

if not exist "backend\node_modules" (
  echo Installing backend dependencies...
  pushd backend
  call npm ci --omit=dev
  if errorlevel 1 (
    popd
    echo Backend dependency installation failed.
    pause
    exit /b 1
  )
  popd
)

if not exist "frontend\node_modules" (
  echo Installing frontend dependencies...
  pushd frontend
  call npm ci
  if errorlevel 1 (
    popd
    echo Frontend dependency installation failed.
    pause
    exit /b 1
  )
  popd
)

node backend\init_db.js
if errorlevel 1 (
  echo Database initialization failed.
  pause
  exit /b 1
)

node backend\migrate.js
if errorlevel 1 (
  echo Database migration failed.
  pause
  exit /b 1
)

powershell.exe -NoProfile -Command "$listeners = Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue; foreach ($listenerPid in @($listeners | Select-Object -ExpandProperty OwningProcess -Unique)) { $process = Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -eq $listenerPid }; if ($process.Name -ne 'node.exe' -or $process.CommandLine -notmatch '(?i)(^|\s)server\.js(\s|$)') { Write-Error 'Port 5000 is occupied by a process that is not the Accessories Planet backend.'; exit 1 }; Stop-Process -Id $listenerPid -Force }"
if errorlevel 1 (
  echo Port 5000 is being used by another application. Close that application and try again.
  pause
  exit /b 1
)

start "Accessories Planet Backend" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '%~dp0backend'; & 'node.exe' server.js"
start "Accessories Planet Frontend" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '%~dp0frontend'; & 'npm.cmd' run dev"

echo Waiting for the application servers...
powershell.exe -NoProfile -Command "function Test-Port($port) { $client=New-Object Net.Sockets.TcpClient; try { $client.Connect('127.0.0.1',$port); return $client.Connected } catch { return $false } finally { $client.Close() } }; $deadline=(Get-Date).AddSeconds(30); while ((Get-Date) -lt $deadline) { if ((Test-Port 5000) -and (Test-Port 5173)) { exit 0 }; Start-Sleep -Milliseconds 250 }; exit 1" >nul 2>nul
if errorlevel 1 (
  echo The application servers did not become ready in time.
  pause
  exit /b 1
)

start "" "http://localhost:5173"

echo.
echo Accessories Planet is ready at http://localhost:5173
echo Database, backend, and frontend are running.
endlocal
exit /b 0
