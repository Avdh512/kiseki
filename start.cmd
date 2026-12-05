@echo off
setlocal
cd /d "%~dp0"
echo.
echo   KISEKI - Trace Atelier
echo   Serving at http://127.0.0.1:4173
echo   Press Ctrl+C to stop.
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:4173"
python -m http.server 4173 --bind 127.0.0.1
endlocal
