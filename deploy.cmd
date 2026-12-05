@echo off
setlocal
cd /d "%~dp0"
echo.
echo   Deploying KISEKI to https://kiseki.surge.sh
echo.
npx --yes surge . kiseki.surge.sh
endlocal
