@echo off
rem Doble clic: corre todas las suites (ya instaladas) y abre el tablero.
rem Para la version rapida (sin Lighthouse ni segundo navegador): EJECUTAR-PRUEBAS.cmd rapido
cd /d "%~dp0"
if /i "%1"=="rapido" (
  node scripts\ejecutar-todo.js --rapido --abrir
) else (
  node scripts\ejecutar-todo.js --abrir
)
pause
