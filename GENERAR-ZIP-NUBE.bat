@echo off
chcp 65001 >nul
title Generador de Paquetes ZIP para la Nube - Dr. Gaxiola
echo =======================================================================
echo   EMPAQUETANDO SISTEMA DEL DR. GAXIOLA PARA SUBIR A LA NUBE (MonsterASP)
echo =======================================================================
echo.

echo [1/4] Compilando interfaz web (Angular)...
cd /d "%~dp0frontend"
call npm run build
if errorlevel 1 (
    echo Error al compilar Angular.
    pause
    exit /b 1
)
xcopy /E /Y "dist\expedientes-frontend\browser\*" "..\src\ExpedientesMedicos.API\wwwroot\" >nul

echo [2/4] Publicando servidor .NET en modo Release...
cd /d "%~dp0"
if exist "publish" rmdir /s /q "publish"
dotnet publish "src\ExpedientesMedicos.API\ExpedientesMedicos.API.csproj" -c Release -o ".\publish"

echo [3/4] Creando ACTUALIZACION-SIN-BD-DR-GAXIOLA.zip (para actualizar diseno/codigo sin borrar datos nuevos)...
del /q ".\publish\expedientes_medicos.db*" 2>nul
if exist "ACTUALIZACION-SIN-BD-DR-GAXIOLA.zip" del /q "ACTUALIZACION-SIN-BD-DR-GAXIOLA.zip"
powershell -NoProfile -Command "Compress-Archive -Path '.\publish\*' -DestinationPath '.\ACTUALIZACION-SIN-BD-DR-GAXIOLA.zip' -CompressionLevel Optimal"

echo [4/4] Creando SUBIDA-INICIAL-DR-GAXIOLA.zip (incluye base de datos completa de 3,620 pacientes)...
copy /Y "src\ExpedientesMedicos.API\expedientes_medicos.db" ".\publish\expedientes_medicos.db" >nul
if exist "SUBIDA-INICIAL-DR-GAXIOLA.zip" del /q "SUBIDA-INICIAL-DR-GAXIOLA.zip"
powershell -NoProfile -Command "Compress-Archive -Path '.\publish\*' -DestinationPath '.\SUBIDA-INICIAL-DR-GAXIOLA.zip' -CompressionLevel Optimal"

echo.
echo =======================================================================
echo   LISTO. Se generaron los 2 archivos ZIP en esta carpeta:
echo   1. SUBIDA-INICIAL-DR-GAXIOLA.zip       (Usar la primera vez)
echo   2. ACTUALIZACION-SIN-BD-DR-GAXIOLA.zip (Usar para futuras mejoras)
echo =======================================================================
pause
