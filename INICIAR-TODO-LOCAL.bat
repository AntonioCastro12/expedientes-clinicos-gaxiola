@echo off
setlocal
echo Iniciando API y frontend localmente...
taskkill /F /IM ExpedientesMedicos.API.exe >nul 2>&1

start "API - Expedientes Medicos" /D "%~dp0src\ExpedientesMedicos.API" dotnet run -c Release --urls "http://localhost:5001"
start "Frontend - Expedientes Medicos" /D "%~dp0frontend" npm start -- --host localhost --port 4200

echo Esperando que Angular inicie...
timeout /t 8 /nobreak >nul
start "" "http://localhost:4200"

echo Se abrieron ventanas separadas para el API y Angular.
echo Dejalas abiertas mientras uses el sistema.
endlocal
