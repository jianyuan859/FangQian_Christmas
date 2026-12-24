@echo off
setlocal
cd /d "%~dp0"
set PORT=8137
set URL=http://127.0.0.1:%PORT%/index.html

echo ============================================
echo   Christmas Demo - Local Server
echo   %URL%
echo   Keep this window open while using the demo.
echo   Close this window to stop the server.
echo ============================================
echo.

rem if the port is already listening, just open the browser
netstat -ano | findstr /C:"127.0.0.1:%PORT%" | findstr /C:"LISTENING" >nul
if %errorlevel%==0 (
  echo Server already running on port %PORT% - opening browser...
  start "" "%URL%"
  timeout /t 2 >nul
  exit /b 0
)

echo Server starting, the browser will open in 2 seconds...
echo.
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process '%URL%'"

where py >nul 2>nul
if %errorlevel%==0 (
  py -m http.server %PORT% --bind 127.0.0.1 --directory .
) else (
  where python >nul 2>nul
  if %errorlevel%==0 (
    python -m http.server %PORT% --bind 127.0.0.1 --directory .
  ) else (
    echo Python not found. Please install Python 3 and run this file again.
    pause
    exit /b 1
  )
)

echo.
echo Server stopped.
pause