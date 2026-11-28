@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Double-clic : ouvre Clap. La page s'ouvre dans le navigateur ; Claude travaille dans cette fenêtre.
if not exist "systeme\env.cmd" (
  echo Clap n'est pas encore installé : double-clique d'abord sur « Installer Clap ».
  pause
  exit /b 1
)
call "systeme\env.cmd"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://localhost:4317/api/etat -TimeoutSec 1 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 start "Clap - la page (ne pas fermer)" /min node app\serveur.mjs
powershell -NoProfile -Command "for ($i = 0; $i -lt 40; $i++) { try { Invoke-WebRequest -UseBasicParsing http://localhost:4317/api/etat -TimeoutSec 1 | Out-Null; break } catch { Start-Sleep -Milliseconds 250 } }"
start "" http://localhost:4317
cls
echo Clap est ouvert dans ton navigateur (http://localhost:4317).
echo Laisse cette fenêtre ouverte : c'est ici que Claude travaille. Pour arrêter Clap, ferme-la.
echo.
call claude "/clap"
