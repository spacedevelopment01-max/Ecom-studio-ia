# Installe Bobine sous Windows : clic droit sur ce fichier > « Exécuter avec PowerShell »
# (ou, dans PowerShell ouvert dans ce dossier :  powershell -ExecutionPolicy Bypass -File installer.ps1 )
$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$erreur = $false
function Ok($t) { Write-Host "  [OK] $t" -ForegroundColor Green }
function Manque($t, $comment) { Write-Host "  [MANQUE] $t : $comment" -ForegroundColor Red; $script:erreur = $true }
function Existe($c) { return [bool](Get-Command $c -ErrorAction SilentlyContinue) }

Write-Host "Vérification…"
if (Existe node) { $v = [int](node -p "process.versions.node.split('.')[0]"); if ($v -ge 18) { Ok "Node $(node -v)" } else { Manque "Node" "version 18 ou plus : winget install OpenJS.NodeJS.LTS" } }
else { Manque "Node" "dans PowerShell : winget install OpenJS.NodeJS.LTS (puis rouvre PowerShell)" }
$py = $null
foreach ($c in @("python", "py")) { if (Existe $c) { try { & $c -c "import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)" 2>$null; if ($LASTEXITCODE -eq 0) { $py = $c; break } } catch {} } }
if ($py) { Ok "Python ($py)" } else { Manque "Python" "winget install Python.Python.3.12 (puis rouvre PowerShell)" }
if (Existe ffmpeg) { Ok "FFmpeg" } else { Manque "FFmpeg" "winget install Gyan.FFmpeg (puis rouvre PowerShell)" }
if (Existe git) { Ok "Git" } else { Write-Host "  [!] Git introuvable : Claude Code en a besoin sous Windows (winget install Git.Git)" -ForegroundColor Yellow }
if (Existe claude) { Ok "Claude Code" } else { Write-Host "  [!] Claude Code introuvable : https://claude.com/claude-code" -ForegroundColor Yellow }
if ($erreur) { Write-Host "Installe ce qui manque, ferme et rouvre PowerShell, puis relance ce script."; Read-Host "Entrée pour fermer"; exit 1 }

Write-Host "Moteur vidéo…"; Push-Location moteur; npm install --silent --no-fund --no-audit; Ok "Remotion"
Write-Host "Navigateur de rendu…"; try { npx remotion browser ensure | Out-Null; Ok "prêt" } catch { Write-Host "  [!] sera téléchargé au premier rendu" }; Pop-Location
Write-Host "Transcription (environ 500 Mo la première fois)…"
& $py -m pip install --quiet faster-whisper numpy; if ($LASTEXITCODE -ne 0) { & $py -m pip install --quiet --user faster-whisper numpy }
& $py -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')"; Ok "faster-whisper et son modèle"
Write-Host "Bruitages et musiques…"
if (-not (Test-Path moteur/public/sons/pop.wav)) { Push-Location outils; & $py sons.py ../moteur/public/sons | Out-Null; & $py musique_marche.py ../moteur/public/sons/marche.wav 120 | Out-Null; Pop-Location }
if (-not (Test-Path moteur/public/musiques/liste.json)) { & $py outils/musiques.py moteur/public/musiques 120 | Out-Null }
Ok "fabriqués"
New-Item -ItemType Directory -Force -Path donnees/musiques | Out-Null
& $py outils/comptes.py preparer | Out-Null; Ok "Ton premier compte est prêt"
if ($env:ELEVENLABS_API_KEY) { Ok "Clé ElevenLabs trouvée" } else { Write-Host '  [!] Pense à ta clé ElevenLabs : setx ELEVENLABS_API_KEY "ta-clé"  (puis rouvre PowerShell). Voir README.' -ForegroundColor Yellow }
Write-Host ""; Write-Host "C'est prêt. Ouvre PowerShell dans ce dossier, lance « claude », puis tape : /bobine"
Read-Host "Entrée pour fermer"
