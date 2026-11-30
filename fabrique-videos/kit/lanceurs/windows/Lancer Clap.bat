@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Double-clic : ouvre Clap dans sa fenêtre (et répare ce qui manque, s'il le faut). Même chose que l'icône Clap du Bureau.
if exist ".clap\lanceurs\lanceur.ps1" goto nouveau
if exist "lanceurs\lanceur.ps1" goto ancien
echo Clap n'est pas encore installé ici : double-clique d'abord sur « Installer Clap ».
pause
exit /b 1
:nouveau
powershell -NoProfile -ExecutionPolicy Bypass -File ".clap\lanceurs\lanceur.ps1" & exit /b
:ancien
powershell -NoProfile -ExecutionPolicy Bypass -File "lanceurs\lanceur.ps1" & exit /b
