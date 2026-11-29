@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

rem ---- trouver Blender : la version la plus récente dans C:\Program Files\Blender Foundation
set "BLENDER="
for /f "delims=" %%D in ('dir /b /ad /on "C:\Program Files\Blender Foundation\Blender *" 2^>nul') do (
  if exist "C:\Program Files\Blender Foundation\%%D\blender.exe" set "BLENDER=C:\Program Files\Blender Foundation\%%D\blender.exe"
)
if not defined BLENDER (
  for /f "delims=" %%B in ('where blender 2^>nul') do if not defined BLENDER set "BLENDER=%%B"
)
if not defined BLENDER (
  echo.
  echo Blender est introuvable dans "C:\Program Files\Blender Foundation".
  echo Ouvre ce fichier avec le Bloc-notes et écris le chemin de blender.exe sur la ligne qui commence par set "BLENDER=".
  echo.
  pause
  exit /b 1
)
echo Blender utilisé : "!BLENDER!"

if not exist "rendus\images" mkdir "rendus\images"
echo.
echo 1/2 - Rendu des 979 images (1080 x 1920). Le temps de chaque image s'affiche.
echo       On peut fermer la fenêtre et relancer plus tard : le rendu reprend où il s'était arrêté.
echo.
"!BLENDER!" -b --factory-startup --python-exit-code 1 -P "scripts\mondes_blender.py" -- --donnees "%~dp0donnees" --sortie "%~dp0rendus\images" --qualite final --garder
if errorlevel 1 (
  echo.
  echo Le rendu s'est arrêté sur une erreur. Envoie le texte ci-dessus à Claude.
  pause
  exit /b 1
)
echo.
echo 2/2 - Montage : phrases, voile blanc, son, vidéo MP4.
"!BLENDER!" -b --factory-startup --python-exit-code 1 -P "scripts\monter_blender.py" -- --donnees "%~dp0donnees" --images "%~dp0rendus\images" --sortie "%~dp0rendus\monde-etrange.mp4"
if errorlevel 1 (
  echo.
  echo Le montage s'est arrêté. Envoie le texte ci-dessus à Claude.
  pause
  exit /b 1
)
echo.
echo Terminé : "%~dp0rendus\monde-etrange.mp4"
pause
