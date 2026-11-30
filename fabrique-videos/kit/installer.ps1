# Installe Clap tout seul sous Windows : rien à installer avant, aucun droit d'administrateur.
# Lancé par « Installer Clap.bat ». Ce qu'il télécharge (Node, Python, Git, Claude Code, la transcription) va dans le
# dossier « systeme » de Clap ; ce qui existe déjà sur l'ordinateur est réutilisé. On peut le relancer sans risque.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Set-Location -Path $PSScriptRoot
$ICI = (Get-Location).Path; $SYS = Join-Path $ICI "systeme"
New-Item -ItemType Directory -Force -Path "$SYS\bin" | Out-Null
$script:etape = "la préparation"
function Ok($t) { Write-Host "  [OK] $t" -ForegroundColor Green }
function Existe($c) { return [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Telecharger($url, $dest) { Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $dest }
function Somme($f) { return (Get-FileHash -Algorithm SHA256 $f).Hash.ToLower() }
$ARCH = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "arm64" } else { "x64" }

try {
Write-Host "Installation de Clap : 5 à 15 minutes, environ 1 Go à télécharger la première fois. Ne ferme pas cette fenêtre."
Write-Host ""
# Les outils de Clap passent avant ceux de l'ordinateur ; le lanceur relit ce fichier.
@'
@echo off
set "S=%~dp0"
set "PATH=%S%bin;%S%python\Scripts;%S%node;%S%claude;%PATH%"
set "HF_HOME=%S%modeles"
set "UV_PYTHON_INSTALL_DIR=%S%pythons"
set "UV_CACHE_DIR=%S%cache"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"
if exist "%S%git\bin\bash.exe" set "CLAUDE_CODE_GIT_BASH_PATH=%S%git\bin\bash.exe"
'@ | Set-Content -Encoding ASCII "$SYS\env.cmd"
$env:PATH = "$SYS\bin;$SYS\python\Scripts;$SYS\node;$SYS\claude;$env:PATH"
$env:PYTHONUTF8 = "1"; $env:PYTHONIOENCODING = "utf-8"; $env:HF_HOME = "$SYS\modeles"; $env:UV_PYTHON_INSTALL_DIR = "$SYS\pythons"; $env:UV_CACHE_DIR = "$SYS\cache"

$script:etape = "Node (le moteur de la page et des vidéos)"
$nodeOk = $false
if (Test-Path "$SYS\node\node.exe") { $nodeOk = $true }
elseif (Existe node) { try { $nodeOk = [int](node -p "process.versions.node.split('.')[0]") -ge 18 } catch {} }
if (-not $nodeOk) {
  Write-Host "Node…"; $base = "https://nodejs.org/dist/latest-v22.x"
  $sha = (Invoke-WebRequest -UseBasicParsing "$base/SHASUMS256.txt").Content -split "`n"
  $ligne = $sha | Where-Object { $_ -match "node-v[0-9.]+-win-$ARCH\.zip$" } | Select-Object -First 1
  $attendu, $nom = ($ligne -split "\s+")[0, 1]
  Telecharger "$base/$nom" "$SYS\node.zip"
  if ((Somme "$SYS\node.zip") -ne $attendu) { throw "Le fichier de Node est abîmé : relance l'installation." }
  if (Test-Path "$SYS\node") { Remove-Item -Recurse -Force "$SYS\node" }
  Expand-Archive "$SYS\node.zip" "$SYS\node-tmp" -Force
  Move-Item (Get-ChildItem "$SYS\node-tmp" | Select-Object -First 1).FullName "$SYS\node"
  Remove-Item -Recurse -Force "$SYS\node-tmp", "$SYS\node.zip"
}
Ok "Node"

$script:etape = "Python"
if (-not (Test-Path "$SYS\python\Scripts\python.exe")) {
  Write-Host "Python…"
  $t = if ($ARCH -eq "arm64") { "aarch64-pc-windows-msvc" } else { "x86_64-pc-windows-msvc" }
  $u = "https://github.com/astral-sh/uv/releases/latest/download/uv-$t.zip"
  Telecharger $u "$SYS\uv.zip"; Telecharger "$u.sha256" "$SYS\uv.sha"
  if ((Somme "$SYS\uv.zip") -ne ((Get-Content "$SYS\uv.sha" -Raw) -split "\s+")[0].ToLower()) { throw "Le fichier de Python est abîmé : relance l'installation." }
  Expand-Archive "$SYS\uv.zip" "$SYS\uv" -Force; Remove-Item "$SYS\uv.zip", "$SYS\uv.sha"
  & "$SYS\uv\uv.exe" venv --quiet --python 3.12 "$SYS\python"; if ($LASTEXITCODE) { throw "Python" }
}
Ok "Python"

$script:etape = "la transcription (faster-whisper) et les images (Pillow)"
Write-Host "Transcription (environ 500 Mo la première fois)…"
& "$SYS\uv\uv.exe" pip install --quiet --python "$SYS\python\Scripts\python.exe" faster-whisper numpy pillow; if ($LASTEXITCODE) { throw "pip" }
& "$SYS\python\Scripts\python.exe" -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')"; if ($LASTEXITCODE) { throw "modèle" }
Ok "Transcription"

$script:etape = "Git (Claude Code en a besoin sous Windows)"
if (-not (Existe git) -and -not (Test-Path "$SYS\git\bin\bash.exe")) {
  Write-Host "Git…"
  $r = Invoke-RestMethod -UseBasicParsing "https://api.github.com/repos/git-for-windows/git/releases/latest"
  $a = $r.assets | Where-Object { $_.name -match "^PortableGit-.*-64-bit\.7z\.exe$" } | Select-Object -First 1
  Telecharger $a.browser_download_url "$SYS\git.exe"
  Start-Process -Wait -FilePath "$SYS\git.exe" -ArgumentList "-o`"$SYS\git`"", "-y"
  Remove-Item "$SYS\git.exe"
}
if (Test-Path "$SYS\git\bin\bash.exe") { $env:CLAUDE_CODE_GIT_BASH_PATH = "$SYS\git\bin\bash.exe" }
Ok "Git"

$script:etape = "le moteur vidéo (Remotion)"
Write-Host "Moteur vidéo…"; Push-Location moteur
npm install --silent --no-fund --no-audit; if ($LASTEXITCODE) { throw "npm" }
Ok "Remotion"
npx remotion browser ensure | Out-Null
if ($LASTEXITCODE) { Write-Host "  [!] Le navigateur de rendu n'a pas pu se télécharger : Clap le refera tout seul." } else { Ok "Navigateur de rendu" }
Pop-Location
if (-not (Existe ffmpeg) -or (Test-Path "$SYS\bin\ffmpeg.cmd")) {
  # le moteur vidéo fournit FFmpeg : un raccourci suffit
  $comp = (Get-ChildItem "moteur\node_modules\@remotion" -Directory | Where-Object { $_.Name -like "compositor-*" } | Select-Object -First 1).Name
  if (-not $comp) {
    # un défaut connu de npm : la pièce propre à Windows (le compositeur, qui contient FFmpeg) n'est pas toujours installée
    $v = (Get-Content "moteur\package-lock.json" -Raw | ConvertFrom-Json).packages."node_modules/@remotion/compositor-win32-x64-msvc".version
    Push-Location moteur; npm install --no-save --silent --no-fund --no-audit "@remotion/compositor-win32-x64-msvc@$v"; Pop-Location
    $comp = (Get-ChildItem "moteur\node_modules\@remotion" -Directory | Where-Object { $_.Name -like "compositor-*" } | Select-Object -First 1).Name
  }
  if (-not $comp) { throw "le compositeur du moteur vidéo manque" }
  foreach ($n in "ffmpeg", "ffprobe") { "@`"%~dp0..\..\moteur\node_modules\@remotion\$comp\$n.exe`" %*" | Set-Content -Encoding ASCII "$SYS\bin\$n.cmd" }
  Ok "FFmpeg (fourni par le moteur vidéo)"
} else { Ok "FFmpeg de ton ordinateur" }

$script:etape = "Claude Code"
if (-not (Existe claude)) { Write-Host "Claude Code…"; npm install -g --silent --no-fund --no-audit --prefix "$SYS\claude" "@anthropic-ai/claude-code"; if ($LASTEXITCODE) { throw "claude" } }
Ok "Claude Code"

$script:etape = "les bruitages et les musiques"
$py = "$SYS\python\Scripts\python.exe"
if (-not (Test-Path moteur/public/sons/pop.wav)) { Push-Location outils; & $py sons.py ../moteur/public/sons | Out-Null; & $py musique_marche.py ../moteur/public/sons/marche.wav 120 | Out-Null; Pop-Location }
if (-not (Test-Path moteur/public/musiques/liste.json)) { & $py outils/musiques.py moteur/public/musiques 120 | Out-Null }
if (-not ((Test-Path moteur/public/sons/vent.wav) -and (Test-Path moteur/public/sons/vagues.wav))) { & $py outils/ambiances.py moteur/public/sons | Out-Null }
New-Item -ItemType Directory -Force -Path donnees/musiques | Out-Null
Ok "Bruitages et 6 musiques"
$script:etape = "ton premier compte"
& $py outils/comptes.py preparer | Out-Null; Ok "Ton premier compte"
$script:etape = "la vérification du moteur vidéo"
Write-Host "Vérification du moteur vidéo (une vraie vidéo d'essai d'une seconde)…"
& $py outils/moteur.py --reparer | Out-Null
if ($LASTEXITCODE) { Write-Host "  [!] Le moteur vidéo n'est pas encore prêt : Clap finira de le réparer tout seul à son ouverture, et ne paiera aucune voix avant." } else { Ok "Moteur vidéo vérifié (vidéo d'essai réussie)" }
Write-Host ""; Write-Host "C'est prêt. Double-clique sur « Lancer Clap » (tu peux fermer cette fenêtre)." -ForegroundColor Green
} catch {
  Write-Host ""; Write-Host "Ça n'a pas marché pendant : $script:etape." -ForegroundColor Red
  Write-Host "Vérifie ta connexion à Internet et relance « Installer Clap ». Si ça recommence, fais une capture de cette fenêtre."
  Write-Host ("Détail : " + $_.Exception.Message)
  exit 1
}
