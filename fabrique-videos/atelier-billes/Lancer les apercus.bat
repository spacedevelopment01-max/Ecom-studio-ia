@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
title Clap - apercus des billes musicales
echo.
echo  ==================================================
echo   Clap - deux apercus de 10 s (univers 3, tubes neon)
echo  ==================================================
echo.

rem ---- 1. Trouver Blender tout seul (la version la plus recente) ---------------
set "BLENDER="
for /f "delims=" %%D in ('dir /b /ad /on "C:\Program Files\Blender Foundation\Blender *" 2^>nul') do (
  if exist "C:\Program Files\Blender Foundation\%%D\blender.exe" set "BLENDER=C:\Program Files\Blender Foundation\%%D\blender.exe"
)
if not defined BLENDER (
  for /f "delims=" %%B in ('where blender.exe 2^>nul') do if not defined BLENDER set "BLENDER=%%B"
)
if not defined BLENDER (
  if exist "C:\Program Files (x86)\Steam\steamapps\common\Blender\blender.exe" set "BLENDER=C:\Program Files (x86)\Steam\steamapps\common\Blender\blender.exe"
)
if not defined BLENDER (
  if exist "C:\Program Files\Steam\steamapps\common\Blender\blender.exe" set "BLENDER=C:\Program Files\Steam\steamapps\common\Blender\blender.exe"
)
if not defined BLENDER (
  echo  Je ne trouve pas Blender sur cet ordinateur.
  echo  Installez-le depuis blender.org, puis relancez ce fichier.
  echo.
  pause
  exit /b 1
)
"%BLENDER%" --version > "%TEMP%\clap_blender_version.txt" 2>nul
set "VERSION="
for /f "usebackq delims=" %%V in ("%TEMP%\clap_blender_version.txt") do if not defined VERSION set "VERSION=%%V"
echo  Blender trouve : !VERSION!
echo  Emplacement    : !BLENDER!
echo.
echo  D'abord les verifications (musique et synchronisation), puis les images, puis les videos.
echo  Si vous fermez la fenetre, relancez ce fichier : les images deja faites sont gardees.
echo.

rem ---- 2. Tout se fait dans Blender : calculs, verifications, images, videos -----
if exist "%~dp0rendus\ETAT.txt" del "%~dp0rendus\ETAT.txt"
"%BLENDER%" --factory-startup -b -P "%~dp0moteur\lancer_apercus.py" 2>&1 | findstr /b /c:"ETAPE" /c:"REGLE" /c:"CALCUL" /c:"IMAGE" /c:"TEMPS" /c:"VIDEO" /c:"OK" /c:"ERREUR" /c:"Traceback" /c:"  File" /c:"Error"

rem ---- 3. Le resultat -----------------------------------------------------------
echo.
if not exist "%~dp0rendus\ETAT.txt" (
  echo  Blender s'est arrete sans donner de resultat. Envoyez une photo de cette fenetre a l'equipe Clap.
  echo.
  pause
  exit /b 1
)
set "RESULTAT="
for /f "usebackq delims=" %%L in ("%~dp0rendus\ETAT.txt") do if not defined RESULTAT set "RESULTAT=%%L"
if /i "!RESULTAT!"=="OK" (
  echo  Termine. Les deux videos sont dans le dossier rendus :
  echo    univers3-shape-of-you.mp4
  echo    univers3-seven-nation-army.mp4
  echo  Les controles de synchronisation sont a cote, dans les fichiers *-synchro.txt.
) else (
  echo  ARRET : voici la raison.
  type "%~dp0rendus\ETAT.txt"
  echo.
  echo  Envoyez une photo de cette fenetre a l'equipe Clap.
)
echo.
pause
