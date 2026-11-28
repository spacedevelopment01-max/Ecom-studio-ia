@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Double-clic : ouvre Clap. La page s'ouvre dans le navigateur ; Claude travaille en coulisses dans cette fenêtre.
if not exist "systeme\env.cmd" goto pas_installe
call "systeme\env.cmd"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"
rem Claude travaille avec le forfait Claude de l'utilisateur, jamais avec une clé d'API facturée à l'usage
set "ANTHROPIC_API_KEY="
set "ANTHROPIC_AUTH_TOKEN="
set "CLAUDE_CODE_USE_BEDROCK="
set "CLAUDE_CODE_USE_VERTEX="
cls
call :connecte
if not errorlevel 1 goto ouvrir
echo Une seule fois : on relie Clap à ton compte Claude.
echo.
echo   1. Ton navigateur va s'ouvrir : connecte-toi à ton compte Claude, puis clique sur « Autoriser ».
echo   2. Si la page t'affiche un code : copie-le, reviens dans cette fenêtre, colle-le avec un clic droit et appuie sur Entrée.
echo.
echo Appuie sur une touche pour ouvrir le navigateur.
pause >nul
call claude auth login --claudeai
call :connecte
if errorlevel 1 goto pas_connecte
cls
:ouvrir
node app\serveur.mjs --chef
exit /b 0
:connecte
powershell -NoProfile -Command "try { $j = (& claude auth status --json | Out-String | ConvertFrom-Json); if ($j.loggedIn) { exit 0 } else { exit 1 } } catch { exit 1 }"
exit /b %errorlevel%
:pas_connecte
echo.
echo La connexion n'a pas abouti. Relance « Lancer Clap » pour réessayer.
pause
exit /b 1
:pas_installe
echo Clap n'est pas encore installé : double-clique d'abord sur « Installer Clap ».
pause
exit /b 1
