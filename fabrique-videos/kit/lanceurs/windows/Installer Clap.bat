@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Double-clic : installe Clap (une seule fois). Tout est dans le dossier caché « .clap ».
if exist ".clap\installer.ps1" goto installer
if exist "lanceurs\lanceur.ps1" goto ancien
echo.
echo Il faut d'abord décompresser le fichier téléchargé.
echo Clic droit sur le fichier .zip, puis « Extraire tout… », puis « Extraire ».
echo Ensuite, ouvre le dossier Clap obtenu et double-clique sur « Installer Clap ».
echo.
pause
exit /b 1
:installer
powershell -NoProfile -ExecutionPolicy Bypass -File ".clap\installer.ps1" & exit /b
:ancien
powershell -NoProfile -ExecutionPolicy Bypass -File "lanceurs\lanceur.ps1" & exit /b
