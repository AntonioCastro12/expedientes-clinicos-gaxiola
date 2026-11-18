@echo off
echo Iniciando Angular en modo desarrollo...
cd /d "%~dp0frontend"
npx ng serve --open
pause
