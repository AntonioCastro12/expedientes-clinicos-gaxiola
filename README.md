# Expedientes Médicos — Dr. Gaxiola (Nivel 1: Rescate y Consulta Rápida)

Sistema local de rescate de datos y consulta rápida de expedientes médicos migrados desde OpenOffice (`.odt`) y Microsoft Word (`.docx`, `.doc`).

## Inicio Rápido

1. Ejecuta `INICIAR-TODO-LOCAL.bat` para levantar simultáneamente el servidor API (`http://localhost:5001`) y la interfaz web (`http://localhost:4200`).
2. También puedes iniciarlos por separado con `INICIAR-SISTEMA.bat` (API) y `DESARROLLO-FRONTEND.bat` (Frontend).
3. La base de datos SQLite se almacena de forma persistente en `src/ExpedientesMedicos.API/expedientes_medicos.db`.

## Alcance Nivel 1 Implementado

- **Migración Segura de Datos (OpenOffice / Word):**
  - Soporta archivos `.odt` (extracción directa XML en UTF-8 sin pérdida de caracteres), `.docx` y `.doc` de hasta 150 MB.
  - Reconoce nombres con iniciales y abreviaturas (`Ma.`, `J.`, `M.`), edades, fechas de consulta, fechas de nacimiento/cumpleaños, teléfonos, signos vitales (`T/A`, `Peso`), diagnósticos (`IDx`), medicamentos/indicaciones y notas clínicas (`Cita`, `Favor de realizar`).
  - Previene duplicados automáticamente si se vuelve a importar un mismo archivo.
- **Motor de Búsqueda Local (< 1 segundo):**
  - Búsqueda indexada en SQLite por **nombre completo** o **teléfono** (con o sin guiones/espacios).
- **Modalidad de Lectura:**
  - Visualización estructurada del historial de cada paciente (signos vitales, diagnóstico, tratamiento y notas clínicas) más el **Texto Original Migrado (Íntegro)** para garantizar 0% pérdida de información.
  - Opción rápida para asignar o actualizar el teléfono de contacto del paciente.
