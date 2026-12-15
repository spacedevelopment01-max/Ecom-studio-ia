@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Double-clic : ouvre Clap dans sa fenêtre (et répare ce qui manque, s'il le faut). Même chose que l'icône Clap du Bureau.
rem Dans le dossier téléchargé : ouvre Clap s'il est déjà installé, sinon lance « Installer Clap ».
if exist ".clap\lanceurs\lanceur.ps1" goto ici
if exist "lanceurs\lanceur.ps1" goto ancien
set "CLAP_ICI="
if exist "%LOCALAPPDATA%\Clap\emplacement.txt" set /p CLAP_ICI=<"%LOCALAPPDATA%\Clap\emplacement.txt"
if defined CLAP_ICI if exist "%CLAP_ICI%\.clap\lanceurs\lanceur.ps1" goto ailleurs
set "CLAP_ICI=%USERPROFILE%\Clap"
if exist "%CLAP_ICI%\.clap\lanceurs\lanceur.ps1" goto ailleurs
if exist "Installer Clap.bat" goto installer
echo Clap n'est pas installé sur cet ordinateur, et « Installer Clap » n'est pas dans ce dossier.
echo Télécharge Clap de nouveau avec le lien de ton e-mail de commande, puis double-clique sur « Installer Clap ».
echo Une question ? Écris-nous à shortsclap@gmail.com
pause
exit /b 1
:ici
powershell -NoProfile -ExecutionPolicy Bypass -File ".clap\lanceurs\lanceur.ps1" & exit /b
:ancien
powershell -NoProfile -ExecutionPolicy Bypass -File "lanceurs\lanceur.ps1" & exit /b
:ailleurs
powershell -NoProfile -ExecutionPolicy Bypass -File "%CLAP_ICI%\.clap\lanceurs\lanceur.ps1" & exit /b
:installer
call "Installer Clap.bat" & exit /b
