@echo off
rem Doble clic: instala todo lo necesario y corre todas las pruebas.
rem Si el repo ya esta descargado, lo usa en esta misma carpeta.
set "KIMJU_DESTINO=%~dp0."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalar.ps1"
pause
