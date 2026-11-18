@echo off
echo ============================================
echo   Sistema de Expedientes Medicos - Dr. Gaxiola
echo ============================================
echo.
echo Liberando puerto 5001 si habia una instancia previa...
taskkill /F /IM ExpedientesMedicos.API.exe >nul 2>&1
echo Iniciando servidor API en http://localhost:5001...
cd /d "%~dp0src\ExpedientesMedicos.API"
dotnet run -c Release --urls "http://localhost:5001"
pause
