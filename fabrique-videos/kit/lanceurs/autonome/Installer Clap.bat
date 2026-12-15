@echo off
chcp 65001 >nul
rem Double-clic : installe Clap (une seule fois). Tout Clap est rangé DANS ce fichier, à la suite de ces lignes :
rem rien d'autre à décompresser ni à ouvrir. Clap s'installe dans le dossier de l'utilisateur (C:\Users\toi\Clap).
rem Une seule commande PowerShell fait tout : elle sort l'archive de ce fichier (après le repère de la dernière ligne
rem lisible) dans un dossier temporaire qu'elle crée pour elle seule, lance installer.ps1, attend sa fin, retire ce
rem dossier-là (jamais un autre) et rend le code de l'installation. Chaque chemin finit par exit /b : cmd ne lit jamais
rem la suite (l'archive).
rem 3.29 : le code rendu est lu ici. 0 = Clap est installé ; 3 = l'installation s'est arrêtée et l'a expliqué dans la
rem fenêtre ; 7 = l'archive n'a pas pu sortir, ou Windows n'accepte ici que les programmes signés, et la fenêtre l'a dit.
rem Tout autre code : PowerShell ou l'installation n'a pas pu se lancer, ou s'est arrêtée d'un coup (antivirus, réglage
rem de Windows). Avant, le code de l'installation n'était pas lu : la fenêtre se fermait alors sans un mot. Et le dossier
rem temporaire était nommé ici, au hasard de l'heure : deux double-clics à la même seconde prenaient le même, et la
rem fin de l'un effaçait le dossier de l'autre.
set "CLAP_PAQUET=%~f0"
echo.
echo   CLAP · je sors Clap de ce fichier (quelques secondes)…
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $lm=('{0}' -f $ExecutionContext.SessionState.LanguageMode); if ($lm -and $lm -ne 'FullLanguage') { Write-Host ''; Write-Host '  Windows bloque sur cet ordinateur les programmes qui n''ont pas de signature reconnue, et Clap en fait partie :' -ForegroundColor Yellow; Write-Host '  il ne peut pas s''installer ici pour l''instant.' -ForegroundColor Yellow; Write-Host '  C''est une protection de Windows 11 (le « Contrôle intelligent des applications »), ou une règle de ton entreprise ou de ton école.'; Write-Host ''; Write-Host '  - Sur ton ordinateur personnel : ouvre « Sécurité Windows », puis « Contrôle des applications et du navigateur »,'; Write-Host '    puis les paramètres du « Contrôle intelligent des applications », et choisis « Désactivé ». Ensuite, double-clique'; Write-Host '    de nouveau sur « Installer Clap ». À savoir avant de le faire : Windows ne permet pas toujours de le rallumer ensuite.'; Write-Host '  - Sur un ordinateur d''entreprise ou d''école : seule la personne qui s''en occupe peut autoriser Clap ;'; Write-Host '    sinon, installe Clap sur un ordinateur personnel.'; Write-Host ''; Write-Host '  Une question ? Écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre.'; Write-Host ''; Read-Host 'Appuie sur Entrée pour fermer' | Out-Null; exit 7 }; $d=$null; try { $s=[IO.File]::OpenRead($env:CLAP_PAQUET); try { $n=[int][Math]::Min($s.Length,262144); $b=New-Object byte[] $n; $lu=0; while ($lu -lt $n) { $r=$s.Read($b,$lu,$n-$lu); if ($r -le 0) { break }; $lu+=$r }; $t=[Text.Encoding]::GetEncoding(28591).GetString($b,0,$lu); $m=[string][char]13+[char]10+'::CLAP'+'-ARCHIVE::'+[char]13+[char]10; $k=$t.IndexOf($m,[StringComparison]::Ordinal); if ($k -lt 0) { throw 'le repère de l''archive est introuvable' }; $s.Position=$k+$m.Length; for ($i=0; $i -lt 5 -and -not $d; $i++) { $x=Join-Path $env:TEMP ('clap-paquet-'+[IO.Path]::GetRandomFileName().Replace('.','')); try { New-Item -ItemType Directory -Path $x | Out-Null; $d=$x } catch { } }; if (-not $d) { throw 'le dossier temporaire ne peut pas être créé' }; $z=Join-Path $d 'clap.zip'; $o=[IO.File]::Create($z); try { $s.CopyTo($o) } finally { $o.Close() } } finally { $s.Close() }; Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($z,$d); Remove-Item -LiteralPath $z; $f=Join-Path $d '.clap\installer.ps1'; if (-not (Test-Path -LiteralPath $f)) { throw 'l''archive est incomplète' } } catch { Write-Host ''; Write-Host ('  Je n''ai pas pu sortir Clap de ce fichier ('+$_.Exception.Message+').') -ForegroundColor Red; Write-Host '  Vérifie qu''il reste de la place sur ton disque, puis double-clique de nouveau sur « Installer Clap ». Si ça recommence, télécharge Clap de nouveau.'; if ($d) { Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction SilentlyContinue }; Write-Host ''; Read-Host 'Appuie sur Entrée pour fermer' | Out-Null; exit 7 }; $c=1; $ErrorActionPreference='Continue'; try { & (Join-Path $PSHOME 'powershell.exe') -NoProfile -ExecutionPolicy Bypass -File $f; if ($null -ne $LASTEXITCODE) { $c=$LASTEXITCODE } } catch { $c=1 }; Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction SilentlyContinue; exit $c"
set "CLAP_CODE=%ERRORLEVEL%"
if "%CLAP_CODE%"=="0" exit /b 0
if "%CLAP_CODE%"=="3" exit /b 3
if "%CLAP_CODE%"=="7" exit /b 7
echo.
echo   L'installation n'a pas pu démarrer, ou s'est arrêtée d'un coup : Windows ou ton antivirus l'a sans doute bloquée.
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
