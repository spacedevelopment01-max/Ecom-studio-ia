@echo off
chcp 65001 >nul
rem Double-clic : installe Clap (une seule fois). Tout Clap est rangé DANS ce fichier, à la suite de ces lignes :
rem rien d'autre à décompresser ni à ouvrir. Clap s'installe dans le dossier de l'utilisateur (C:\Users\toi\Clap).
rem PowerShell sort l'archive de ce fichier (après le repère de la dernière ligne lisible) dans un dossier temporaire, puis
rem installer.ps1 fait l'installation. Chaque chemin finit par exit /b : cmd ne lit jamais la suite (l'archive).
rem 3.29 : la sortie de l'archive rend 0 (réussie) ou 7 (ratée : elle l'a dit elle-même, dans la fenêtre). Tout autre code :
rem PowerShell n'a pas pu se lancer du tout (bloqué par l'antivirus ou par un réglage de Windows). Avant, la fenêtre se
rem fermait alors sans un mot ; maintenant elle le dit, avec quoi faire.
set "CLAP_PAQUET=%~f0"
set "CLAP_TEMP=%TEMP%\clap-paquet-%RANDOM%%RANDOM%"
echo.
echo   CLAP · je sors Clap de ce fichier (quelques secondes)…
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; try { $s=[IO.File]::OpenRead($env:CLAP_PAQUET); try { $n=[int][Math]::Min($s.Length,262144); $b=New-Object byte[] $n; $lu=0; while ($lu -lt $n) { $r=$s.Read($b,$lu,$n-$lu); if ($r -le 0) { break }; $lu+=$r }; $t=[Text.Encoding]::GetEncoding(28591).GetString($b,0,$lu); $m=[string][char]13+[char]10+'::CLAP'+'-ARCHIVE::'+[char]13+[char]10; $k=$t.IndexOf($m,[StringComparison]::Ordinal); if ($k -lt 0) { throw 'le repère de l''archive est introuvable' }; $s.Position=$k+$m.Length; New-Item -ItemType Directory -Force -Path $env:CLAP_TEMP | Out-Null; $z=Join-Path $env:CLAP_TEMP 'clap.zip'; $o=[IO.File]::Create($z); try { $s.CopyTo($o) } finally { $o.Close() } } finally { $s.Close() }; Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($z,$env:CLAP_TEMP); Remove-Item -LiteralPath $z; if (-not (Test-Path -LiteralPath (Join-Path $env:CLAP_TEMP '.clap\installer.ps1'))) { throw 'l''archive est incomplète' } } catch { Write-Host ''; Write-Host ('  Je n''ai pas pu sortir Clap de ce fichier ('+$_.Exception.Message+').') -ForegroundColor Red; Write-Host '  Vérifie qu''il reste de la place sur ton disque, puis double-clique de nouveau sur « Installer Clap ». Si ça recommence, télécharge Clap de nouveau.'; Write-Host ''; Read-Host 'Appuie sur Entrée pour fermer' | Out-Null; exit 7 }"
if "%ERRORLEVEL%"=="0" powershell -NoProfile -ExecutionPolicy Bypass -File "%CLAP_TEMP%\.clap\installer.ps1" & rmdir /s /q "%CLAP_TEMP%" 2>nul & exit /b
if "%ERRORLEVEL%"=="7" rmdir /s /q "%CLAP_TEMP%" 2>nul & exit /b
set "CLAP_CODE=%ERRORLEVEL%"
rmdir /s /q "%CLAP_TEMP%" 2>nul
echo.
echo   L'installation n'a pas pu démarrer : Windows ou ton antivirus l'a bloquée.
echo.
echo   1. Si ton antivirus a affiché une alerte : autorise Clap, ou mets l'antivirus en pause le temps de l'installation.
echo   2. Clic droit sur le fichier .zip que tu as téléchargé, puis Propriétés : en bas, coche « Débloquer », puis OK.
echo   3. Clic droit sur le fichier .zip, puis « Extraire tout… », et double-clique de nouveau sur « Installer Clap ».
echo.
echo   Sur un ordinateur d'entreprise ou d'école, c'est peut-être interdit par ses réglages.
echo   Toujours bloqué : écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre (code %CLAP_CODE%).
echo.
pause
exit /b
::CLAP-ARCHIVE::
