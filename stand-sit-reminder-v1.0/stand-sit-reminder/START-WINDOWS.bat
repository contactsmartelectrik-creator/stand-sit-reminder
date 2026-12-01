@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  start "Stand Sit local server" /min py -3 -m http.server 8000 --bind 127.0.0.1
) else (
  where python >nul 2>nul
  if not errorlevel 1 (
    start "Stand Sit local server" /min python -m http.server 8000 --bind 127.0.0.1
  ) else (
    echo Python 3 was not found. Install Python from https://www.python.org/downloads/ and run this file again.
    pause
    exit /b 1
  )
)
timeout /t 2 /nobreak >nul
start "" http://localhost:8000
echo Stand / Sit is running at http://localhost:8000
echo To stop the local server, close its minimized command window.
