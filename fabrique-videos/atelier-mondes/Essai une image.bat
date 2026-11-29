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

if not exist "rendus\essai" mkdir "rendus\essai"
echo.
echo Essai : une seule image (la 300), en qualité finale. Regarde le temps affiché, puis multiplie-le par 979.
echo.
"!BLENDER!" -b --factory-startup --python-exit-code 1 -P "scripts\mondes_blender.py" -- --donnees "%~dp0donnees" --sortie "%~dp0rendus\essai" --qualite final --images 300
echo.
echo L'image d'essai est dans "%~dp0rendus\essai".
pause
