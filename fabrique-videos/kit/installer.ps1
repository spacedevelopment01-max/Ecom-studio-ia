# Installe Clap sous Windows, tout seul : rien à installer avant, aucune question, aucun droit d'administrateur.
# Lancé par « Installer Clap » (ou par « Lancer Clap » quand il manque quelque chose). On peut le relancer sans risque :
# ce qui est déjà là est gardé, et il reprend où il s'était arrêté.
# Depuis 2.33, « Installer Clap » contient tout Clap : il sort son archive dans un dossier temporaire et lance ce fichier depuis
# là (CLAP_PAQUET = le chemin de « Installer Clap », dans le dossier téléchargé). Clap est installé dans le dossier de
# l'utilisateur (C:\Users\<toi>\Clap) : hors de OneDrive et des Téléchargements, il ne bouge plus ; à la fin, l'installation
# propose de mettre le dossier téléchargé à la corbeille. Ce qu'il télécharge (Node, Python, Git, Claude Code, la transcription)
# va dans .clap\systeme ; ce qui existe déjà sur l'ordinateur (Node, Git, Claude Code) est réutilisé.
param([switch]$SansLancer)
$ErrorActionPreference = "Stop"
# une installation d'avant 2.32 (tout à la racine du dossier) : le lanceur la range d'abord dans « .clap », puis relance l'installation
if ((Split-Path -Leaf $PSScriptRoot) -ne ".clap" -and (Test-Path (Join-Path $PSScriptRoot "app\serveur.mjs")) -and (Test-Path (Join-Path $PSScriptRoot "lanceurs\lanceur.ps1"))) {
  & (Join-Path $PSScriptRoot "lanceurs\lanceur.ps1"); exit $LASTEXITCODE
}
# le dossier où l'utilisateur a décompressé Clap (« Installer Clap » autonome) : il ne sert plus après l'installation
$PAQUET = $null
if ($env:CLAP_PAQUET) { try { $PAQUET = Split-Path -Parent ([IO.Path]::GetFullPath($env:CLAP_PAQUET)) } catch {} }
Remove-Item Env:CLAP_PAQUET, Env:CLAP_TEMP -ErrorAction SilentlyContinue   # Clap, lancé à la fin, n'en hérite pas
$ProgressPreference = "SilentlyContinue"
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls13 } catch { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 }
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $Host.UI.RawUI.WindowTitle = "Installation de Clap" } catch {}
# un clic dans la fenêtre noire la met en « Sélection » : Windows suspend alors l'installation sans rien dire, jusqu'à la
# touche Échap. On coupe ce mode (« Modification rapide ») pour cette fenêtre : un clic n'arrête plus rien.
try {
  Add-Type -Namespace ClapConsole -Name Mode -MemberDefinition '[DllImport("kernel32.dll")] public static extern System.IntPtr GetStdHandle(int h); [DllImport("kernel32.dll")] public static extern bool GetConsoleMode(System.IntPtr h, out uint m); [DllImport("kernel32.dll")] public static extern bool SetConsoleMode(System.IntPtr h, uint m);'
  $entree = [ClapConsole.Mode]::GetStdHandle(-10); $m = [uint32]0
  if ([ClapConsole.Mode]::GetConsoleMode($entree, [ref]$m)) { [void][ClapConsole.Mode]::SetConsoleMode($entree, [uint32](($m -band (-bnot 0x40)) -bor 0x80)) }
} catch {}
$JOURNAL = Join-Path $env:TEMP "clap-installation.log"
try { Start-Transcript -Path $JOURNAL -Force | Out-Null } catch {}
$SRC = $PSScriptRoot                       # le dossier « .clap » sorti d'« Installer Clap » (ou celui de Clap installé)
$SRC_CLIENT = Split-Path -Parent $SRC      # son dossier parent (temporaire, ou le dossier Clap installé)
$script:etape = "1/6 (la préparation)"; $script:conseil = ""
function Etape($n, $titre, $duree) { Write-Host ""; Write-Host "$n/6  $titre" -ForegroundColor Yellow -NoNewline; if ($duree) { Write-Host "   ($duree)" -ForegroundColor DarkGray } else { Write-Host "" }; $script:etape = "$n/6 ($titre)"; $script:conseil = "" }
function Ok($t) { Write-Host "     [OK] $t" -ForegroundColor Green }
function Info($t) { Write-Host "     $t" -ForegroundColor Gray }
function Existe($c) { return [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Telecharger($url, $dest) {
  for ($i = 1; $i -le 3; $i++) { try { Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $dest; return } catch { if ($i -eq 3) { $script:conseil = "internet"; throw } ; Start-Sleep -Seconds (3 * $i) } }
}
function Somme($f) { return (Get-FileHash -Algorithm SHA256 $f).Hash.ToLower() }
function Pareil($a, $b) { try { return ([IO.Path]::GetFullPath($a).TrimEnd('\') -ieq [IO.Path]::GetFullPath($b).TrimEnd('\')) } catch { return $false } }
$ARCH = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64" -or $env:PROCESSOR_ARCHITEW6432 -eq "ARM64") { "arm64" } else { "x64" }
function ProposerSuppression {
  # le dossier téléchargé ne sert plus : on propose de le mettre à la corbeille, jamais d'office ; seulement s'il ne contient que
  # ce que Clap y a mis (et le dossier « clap-… » qui l'entoure, si « Extraire tout » l'a créé et qu'il ne contient rien d'autre)
  if (-not $PAQUET -or -not (Test-Path -LiteralPath $PAQUET) -or (Pareil $PAQUET $DEST)) { return }
  $cible = [IO.Path]::GetFullPath($PAQUET).TrimEnd('\')
  $permis = "Installer Clap.bat", "Lancer Clap.bat", "Lis-moi.txt", "desktop.ini", "Thumbs.db"
  foreach ($e in @(Get-ChildItem -LiteralPath $cible -Force)) { if ($permis -notcontains $e.Name) { return } }
  $parent = Split-Path -Parent $cible
  if ($parent -and (Split-Path -Leaf $parent) -like "clap-*") {
    if (@(Get-ChildItem -LiteralPath $parent -Force | Where-Object { $_.Name -ne "desktop.ini" }).Count -eq 1) { $cible = $parent }
  }
  $d = [IO.Path]::GetFullPath($DEST).TrimEnd('\') + '\'
  if ($d.StartsWith($cible + '\', [StringComparison]::OrdinalIgnoreCase) -or (Pareil $cible $env:USERPROFILE)) { return }
  $q = "Clap est installé dans $DEST.`n`nLe dossier téléchargé ne sert plus :`n$cible`n`nJe le mets à la corbeille ?"
  $oui = $false
  try { Add-Type -AssemblyName System.Windows.Forms; $oui = ([System.Windows.Forms.MessageBox]::Show($q, "Clap", "YesNo", "Question") -eq "Yes") }
  catch { $r = Read-Host "  Le dossier téléchargé ($cible) ne sert plus. Je le mets à la corbeille ? Tape O puis Entrée (ou seulement Entrée pour le garder)"; $oui = ($r -match '^\s*(o|oui)\s*$') }
  if (-not $oui) { Info "Le dossier téléchargé est gardé : tu peux le supprimer quand tu veux, il ne sert plus."; return }
  # cette fenêtre l'utilise encore : il part à la corbeille dès qu'elle se ferme (un petit script, caché, qui attend)
  $pp = 0; try { $pp = [int](Get-CimInstance Win32_Process -Filter "ProcessId = $PID").ParentProcessId } catch {}
  $c = $cible.Replace("'", "''")
  $f = Join-Path $env:TEMP ("clap-ranger-" + [guid]::NewGuid().ToString("N") + ".ps1")
  @(
    "`$ErrorActionPreference = 'SilentlyContinue'",
    "if ($pp) { Wait-Process -Id $pp -Timeout 900 }",
    "Start-Sleep -Seconds 2",
    "Add-Type -AssemblyName Microsoft.VisualBasic",
    "for (`$i = 0; `$i -lt 30 -and (Test-Path -LiteralPath '$c'); `$i++) {",
    "  try { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory('$c', 'OnlyErrorDialogs', 'SendToRecycleBin') } catch { Start-Sleep -Seconds 2 }",
    "}",
    "Remove-Item -LiteralPath `$PSCommandPath -Force"
  ) | Set-Content -Encoding UTF8 -LiteralPath $f
  $psExe = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
  Start-Process -FilePath $psExe -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$f`"" -WindowStyle Hidden -WorkingDirectory $env:TEMP | Out-Null
  Ok "Le dossier téléchargé part à la corbeille dès que cette fenêtre se ferme"
}

try {
Write-Host ""
Write-Host "  CLAP · installation" -ForegroundColor Yellow
Write-Host "  5 à 15 minutes la première fois (environ 1 Go à télécharger). Laisse cette fenêtre ouverte : je m'occupe de tout."

# ——— 1/6 La préparation : Clap s'installe dans le dossier de l'utilisateur ———
Etape 1 "Préparation" "quelques secondes"
if (-not (Test-Path (Join-Path $SRC "VERSION"))) { $script:conseil = "decompresser"; throw "le dossier .clap est incomplet" }
$base = if ($env:CLAP_DESTINATION) { $env:CLAP_DESTINATION } else { Join-Path $env:USERPROFILE "Clap" }
if ((Pareil $SRC_CLIENT $base) -or (Test-Path (Join-Path $SRC "systeme"))) { $DEST = $SRC_CLIENT }   # déjà installé ici (ou ancienne installation rangée sur place) : on répare sur place
else {
  $DEST = $base; $k = 2
  # un dossier déjà là et pas à Clap : « Clap 2 »… (sauf le dossier où il vient d'être décompressé)
  while ((Test-Path $DEST) -and -not ($PAQUET -and (Pareil $DEST $PAQUET)) -and (Get-ChildItem -LiteralPath $DEST -Force | Select-Object -First 1) -and -not (Test-Path (Join-Path $DEST ".clap\VERSION")) -and -not (Test-Path (Join-Path $DEST "app\serveur.mjs"))) { $DEST = "$base $k"; $k++ }
}
$CLAP = Join-Path $DEST ".clap"
# un Clap déjà ouvert (une version d'avant) : il est fermé avant d'être remplacé ; sinon il continuerait de tourner avec son
# ancien code et servirait la nouvelle page (qui resterait bloquée sur « Clap s'ouvre… »). Sa demande en cours reprendra.
function PortClap { try { $c = New-Object Net.Sockets.TcpClient; $ok = $c.ConnectAsync("127.0.0.1", 4317).Wait(500); $c.Close(); return $ok } catch { return $false } }
if (PortClap) {
  Info "Je ferme le Clap ouvert le temps de l'installation…"
  try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 -Method Post -Uri "http://127.0.0.1:4317/api/quitter" | Out-Null } catch {}
  for ($i = 0; $i -lt 40 -and (PortClap); $i++) { Start-Sleep -Milliseconds 500 }
  if (PortClap) {
    try { Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like "*serveur.mjs*--chef*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } } catch {}
    for ($i = 0; $i -lt 20 -and (PortClap); $i++) { Start-Sleep -Milliseconds 500 }
  }
}
try { $libre = (Get-PSDrive -Name ([IO.Path]::GetPathRoot($DEST).Substring(0, 1))).Free } catch { $libre = $null }
if ($libre -and $libre -lt 2.5GB -and -not (Test-Path (Join-Path $CLAP "systeme\pret.json"))) { $script:conseil = "disque"; throw "il reste $([math]::Round($libre / 1GB, 1)) Go libres" }
if (-not (Pareil $DEST $SRC_CLIENT)) {
  Info "Je range Clap dans $DEST"
  New-Item -ItemType Directory -Force -Path $CLAP | Out-Null
  & attrib.exe +h +s "$CLAP" | Out-Null   # caché dès sa création
  # le code : remplacé ; tes données (si Clap était déjà là) : jamais écrasées. /IS /IT : TOUT fichier est recopié, même de
  # même taille et de même date que l'ancien (les paquets donnent la même date à tous leurs fichiers : sans eux, un fichier
  # modifié sans changer de taille, comme VERSION « 2.37 » → « 2.71 », n'était jamais remplacé ; vu le 3 décembre 2026)
  & robocopy.exe "$SRC" "$CLAP" /E /IS /IT /XD "$SRC\donnees" "$SRC\systeme" /NFL /NDL /NJH /NJS /NP /R:2 /W:1 | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "la copie de Clap n'a pas marché (code $LASTEXITCODE)" }
  # la preuve que la nouvelle version a bien remplacé l'ancienne (3 décembre 2026 : après une installation « réussie », le disque
  # disait encore 2.37) : sinon tout le code est recopié une seconde fois, dossier par dossier, et l'installation s'arrête si
  # l'ancienne version reste en place, au lieu de dire que tout va bien
  $vNouvelle = (Get-Content -LiteralPath (Join-Path $SRC "VERSION") -Raw).Trim()
  $vIci = ""; try { $vIci = (Get-Content -LiteralPath (Join-Path $CLAP "VERSION") -Raw).Trim() } catch {}
  if ($vIci -ne $vNouvelle) {
    Info "La copie a laissé Clap $vIci : je recopie tout le code de Clap $vNouvelle…"
    Get-ChildItem -LiteralPath $SRC -Force | Where-Object { @("donnees", "systeme") -notcontains $_.Name } | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $CLAP -Recurse -Force }
    $vIci = ""; try { $vIci = (Get-Content -LiteralPath (Join-Path $CLAP "VERSION") -Raw).Trim() } catch {}
    if ($vIci -ne $vNouvelle) { throw "Clap $vNouvelle n'a pas pu remplacer Clap $vIci dans $CLAP" }
  }
  & robocopy.exe "$SRC\donnees" "$CLAP\donnees" /E /XC /XN /XO /NFL /NDL /NJH /NJS /NP /R:2 /W:1 | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "la copie des réglages de départ n'a pas marché (code $LASTEXITCODE)" }
  # à la racine : « Lancer Clap » et « Lis-moi » (jamais l'installeur : tout Clap est déjà ici)
  foreach ($n in "Lancer Clap.bat", "Lis-moi.txt") { $f = Join-Path $SRC "lanceurs\windows\$n"; if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $DEST $n) -Force } }
}
# le « Lancer Clap » du dossier téléchargé sait ainsi où est Clap (il ouvre celui-ci)
try { $e = Join-Path $env:LOCALAPPDATA "Clap"; New-Item -ItemType Directory -Force -Path $e | Out-Null; [IO.File]::WriteAllText((Join-Path $e "emplacement.txt"), $DEST, (New-Object Text.UTF8Encoding $false)) } catch {}
# une installation d'avant 2.32 dans ce dossier (tout à la racine) : on la range d'abord, sans rien perdre
if (Test-Path (Join-Path $DEST "app\serveur.mjs")) { & (Join-Path $CLAP "lanceurs\migrer.ps1") -Client $DEST; if ($LASTEXITCODE) { throw "le rangement de l'ancienne installation n'a pas abouti" } }
# les fichiers téléchargés portent la marque d'Internet : on la retire (sinon Windows redemande à chaque ouverture)
Get-ChildItem -LiteralPath $DEST -Recurse -Force -File -ErrorAction SilentlyContinue | Where-Object { $_.FullName -notlike "*\node_modules\*" -and $_.FullName -notlike "*\systeme\*" } | Unblock-File -ErrorAction SilentlyContinue
& attrib.exe +h +s "$CLAP" | Out-Null
Set-Location -LiteralPath $CLAP
$SYS = Join-Path $CLAP "systeme"
New-Item -ItemType Directory -Force -Path "$SYS\bin" | Out-Null
# Les outils de Clap passent avant ceux de l'ordinateur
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
Ok "Clap $((Get-Content -LiteralPath (Join-Path $CLAP "VERSION") -Raw).Trim()) est rangé dans $DEST"

# ——— 2/6 Node et Python ———
Etape 2 "Node et Python" "1 à 3 minutes"
$nodeOk = $false
if (Test-Path "$SYS\node\node.exe") { $nodeOk = $true }
elseif (Existe node) { try { $nodeOk = [int](node -p "process.versions.node.split('.')[0]") -ge 18 } catch {} }
if (-not $nodeOk) {
  Info "Node…"; $b = "https://nodejs.org/dist/latest-v22.x"
  $script:conseil = "internet"
  $sha = (Invoke-WebRequest -UseBasicParsing "$b/SHASUMS256.txt").Content -split "`n"
  $ligne = $sha | Where-Object { $_ -match "node-v[0-9.]+-win-$ARCH\.zip$" } | Select-Object -First 1
  $attendu, $nom = ($ligne -split "\s+")[0, 1]
  Telecharger "$b/$nom" "$SYS\node.zip"
  if ((Somme "$SYS\node.zip") -ne $attendu) { throw "le fichier de Node est abîmé" }
  if (Test-Path "$SYS\node") { Remove-Item -Recurse -Force "$SYS\node" }
  Expand-Archive "$SYS\node.zip" "$SYS\node-tmp" -Force
  Move-Item (Get-ChildItem "$SYS\node-tmp" | Select-Object -First 1).FullName "$SYS\node"
  Remove-Item -Recurse -Force "$SYS\node-tmp", "$SYS\node.zip"
  $script:conseil = ""
}
Ok "Node"
$py = "$SYS\python\Scripts\python.exe"
$pyOk = $false
if (Test-Path $py) { try { & $py -c "import sys"; $pyOk = ($LASTEXITCODE -eq 0) } catch { $pyOk = $false } }
if (-not $pyOk) {
  Info "Python…"
  if (-not (Test-Path "$SYS\uv\uv.exe")) {
    $t = if ($ARCH -eq "arm64") { "aarch64-pc-windows-msvc" } else { "x86_64-pc-windows-msvc" }
    $u = "https://github.com/astral-sh/uv/releases/latest/download/uv-$t.zip"
    Telecharger $u "$SYS\uv.zip"; Telecharger "$u.sha256" "$SYS\uv.sha"
    if ((Somme "$SYS\uv.zip") -ne ((Get-Content "$SYS\uv.sha" -Raw) -split "\s+")[0].ToLower()) { throw "le fichier de Python est abîmé" }
    Expand-Archive "$SYS\uv.zip" "$SYS\uv" -Force; Remove-Item "$SYS\uv.zip", "$SYS\uv.sha"
  }
  if (Test-Path "$SYS\python") { Remove-Item -Recurse -Force "$SYS\python" }   # un Python déplacé ou abîmé : refait (rapide, rien n'est perdu)
  $script:conseil = "internet"
  & "$SYS\uv\uv.exe" venv --quiet --python 3.12 "$SYS\python"; if ($LASTEXITCODE) { throw "Python ne s'installe pas" }
  $script:conseil = ""
}
Ok "Python"

# ——— 3/6 La transcription de la voix ———
Etape 3 "La transcription de la voix" "2 à 5 minutes, environ 500 Mo la première fois"
$script:conseil = "internet"
& "$SYS\uv\uv.exe" pip install --quiet --python $py faster-whisper numpy pillow truststore; if ($LASTEXITCODE) { throw "les modules Python ne s'installent pas" }
# 3.29 (chez un client : « le modèle de transcription ne se télécharge pas », sans autre détail) : outils\transcription.py
# essaie Hugging Face, puis la copie de secours de Clap, et dit en clair ce qui bloque ; en dernier recours, le
# téléchargement de Windows lui-même (ses certificats et ses réglages), puis un nouvel essai
$TR = Join-Path $CLAP "outils\transcription.py"
$env:PYTHONIOENCODING = "utf-8"   # les accents de ses messages arrivent tels quels dans cette fenêtre
function Transcription { $script:sortieTr = @(& $py -W ignore $TR --preparer | ForEach-Object { if ($_ -and $_ -notmatch '^(PRET|ERREUR)') { Info $_ }; $_ }); return $LASTEXITCODE }
$codeTr = Transcription
if ($codeTr -eq 2) {
  Info "J'essaie avec le téléchargement de Windows…"
  try {
    $dos = "$(@(& $py -W ignore $TR --dossier) | Select-Object -Last 1)".Trim()
    New-Item -ItemType Directory -Force -Path $dos | Out-Null
    $mir = "https://pub-066b1bdc0c904999acde699755f654ab.r2.dev/modeles/faster-whisper-small/536b0662742c02347bc0e980a01041f333bce120/"
    foreach ($f in @("config.json", "tokenizer.json", "vocabulary.txt")) { Telecharger ($mir + $f) (Join-Path $dos $f) }
    $sortie = [IO.File]::Create((Join-Path $dos "model.bin.partiel"))
    try { foreach ($i in 1..4) { $m = Join-Path $dos "model.bin.$i"; Telecharger ($mir + "model.bin.$i") $m; $e = [IO.File]::OpenRead($m); try { $e.CopyTo($sortie) } finally { $e.Close() }; Remove-Item -LiteralPath $m -Force } } finally { $sortie.Close() }
    Move-Item -Force -LiteralPath (Join-Path $dos "model.bin.partiel") -Destination (Join-Path $dos "model.bin")
  } catch { Info "Le téléchargement de Windows n'a pas abouti non plus." }
  $codeTr = Transcription
}
if ($codeTr) {
  $err = "$($script:sortieTr | Where-Object { $_ -match '^ERREUR' } | Select-Object -Last 1)" -replace '^ERREUR : ', ''
  if (-not $err) { $err = "le modèle de transcription ne démarre pas (code $codeTr)" }
  if ($codeTr -eq 2 -and $err -notmatch 'space|espace') { $script:conseil = "internet" } elseif ($err -match 'space|espace') { $script:conseil = "disque" } else { $script:conseil = "" }
  throw $err
}
$script:conseil = ""
Ok "Transcription"

# ——— 4/6 Le moteur vidéo ———
Etape 4 "Le moteur vidéo" "2 à 5 minutes"
Push-Location moteur
$script:conseil = "internet"
npm install --silent --no-fund --no-audit; if ($LASTEXITCODE) { throw "les pièces du moteur vidéo ne s'installent pas" }
$script:conseil = ""
Ok "Remotion"
npx remotion browser ensure | Out-Null
if ($LASTEXITCODE) { Info "Le navigateur de rendu n'a pas pu se télécharger : Clap le refera tout seul." } else { Ok "Navigateur de rendu" }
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
  # le même raccourci pour le terminal de Claude (Git Bash), qui ne lance pas un .cmd tapé sans son extension
  foreach ($n in "ffmpeg", "ffprobe") { $sh = '#!/bin/sh' + "`n" + 'D="$(cd "$(dirname "$0")/../.." && pwd)"' + "`n" + ('exec "$D/moteur/node_modules/@remotion/{0}/{1}.exe" "$@"' -f $comp, $n) + "`n"; [IO.File]::WriteAllText("$SYS\bin\$n", $sh, (New-Object Text.UTF8Encoding $false)) }
  Ok "FFmpeg (fourni par le moteur vidéo)"
} else { Ok "FFmpeg de ton ordinateur" }
if (-not (Test-Path moteur/public/sons/pop.wav)) { Push-Location outils; & $py sons.py ../moteur/public/sons | Out-Null; & $py musique_marche.py ../moteur/public/sons/marche.wav 120 | Out-Null; Pop-Location }
if (-not (Test-Path moteur/public/musiques/liste.json)) { & $py outils/musiques.py moteur/public/musiques 120 | Out-Null }
if (-not ((Test-Path moteur/public/sons/vent.wav) -and (Test-Path moteur/public/sons/vagues.wav))) { & $py outils/ambiances.py moteur/public/sons | Out-Null }
New-Item -ItemType Directory -Force -Path donnees/musiques | Out-Null
Ok "Bruitages et 6 musiques"

# ——— 5/6 Claude Code (et Git, dont il a besoin sous Windows) ———
Etape 5 "Claude Code" "1 à 2 minutes"
if (-not (Existe git) -and -not (Test-Path "$SYS\git\bin\bash.exe")) {
  Info "Git…"
  $script:conseil = "internet"
  $r = Invoke-RestMethod -UseBasicParsing "https://api.github.com/repos/git-for-windows/git/releases/latest"
  $a = $r.assets | Where-Object { $_.name -match "^PortableGit-.*-64-bit\.7z\.exe$" } | Select-Object -First 1
  Telecharger $a.browser_download_url "$SYS\git.exe"
  Start-Process -Wait -WindowStyle Hidden -FilePath "$SYS\git.exe" -ArgumentList "-o`"$SYS\git`"", "-y"
  Remove-Item "$SYS\git.exe"
  $script:conseil = ""
}
if (Test-Path "$SYS\git\bin\bash.exe") { $env:CLAUDE_CODE_GIT_BASH_PATH = "$SYS\git\bin\bash.exe" }
Ok "Git"
if (-not (Existe claude)) {
  $script:conseil = "internet"
  npm install -g --silent --no-fund --no-audit --prefix "$SYS\claude" "@anthropic-ai/claude-code"; if ($LASTEXITCODE) { throw "Claude Code ne s'installe pas" }
  $script:conseil = ""
}
Ok "Claude Code (la connexion à ton compte Claude se fera dans la page de Clap)"

# ——— 6/6 La vérification et les icônes ———
Etape 6 "Vérification et icônes" "1 à 2 minutes"
& $py outils/comptes.py preparer | Out-Null; Ok "Ton premier compte"
Info "Vérification du moteur vidéo (une vraie vidéo d'essai d'une seconde)…"
& $py outils/moteur.py --reparer | Out-Null
if ($LASTEXITCODE) { Info "Le moteur vidéo n'est pas encore prêt : Clap finira de le réparer tout seul à son ouverture, et ne paiera aucune voix avant." } else { Ok "Moteur vidéo vérifié (vidéo d'essai réussie)" }
# les icônes : Bureau, menu Démarrer (Clap s'ouvre sans fenêtre noire), et « Mes vidéos Clap » dans le dossier
try { & (Join-Path $CLAP "lanceurs\raccourcis.ps1") -Creer } catch { Info "Je n'ai pas pu créer les icônes de Clap ($($_.Exception.Message))." }
$sh = New-Object -ComObject WScript.Shell
New-Item -ItemType Directory -Force -Path "$CLAP\donnees\comptes" | Out-Null
try { $s = $sh.CreateShortcut((Join-Path $DEST "Mes vidéos Clap.lnk")); $s.TargetPath = Join-Path $CLAP "donnees\comptes"; $s.Description = "Tes chaînes et leurs vidéos"; $s.Save() } catch {}
Ok "Icône Clap sur le Bureau et dans le menu Démarrer"
if (Test-Path (Join-Path $SYS "fenetre-clap\Clap.exe")) { Ok "La fenêtre de Clap (avec son icône dans la barre des tâches)" }
& $py outils/mise_a_jour.py --racine | Out-Null
& attrib.exe +h +s "$CLAP" | Out-Null
@{version = (Get-Content VERSION -Raw).Trim(); date = (Get-Date).ToString("s")} | ConvertTo-Json | Set-Content -Encoding UTF8 "$SYS\pret.json"
try { Stop-Transcript | Out-Null; Copy-Item $JOURNAL (Join-Path $CLAP "donnees\installation.log") -Force } catch {}

Write-Host ""
Write-Host "  C'est prêt : Clap s'ouvre dans sa fenêtre." -ForegroundColor Green
Write-Host "  La prochaine fois : l'icône Clap, sur le Bureau ou dans le menu Démarrer."
if (-not $SansLancer) { try { ProposerSuppression } catch { Info "Le dossier téléchargé est gardé : tu peux le supprimer quand tu veux, il ne sert plus." } }
if (-not $SansLancer) { & (Join-Path $CLAP "lanceurs\lanceur.ps1") -Cache }
Start-Sleep -Seconds 8
exit 0
} catch {
  try { Stop-Transcript | Out-Null } catch {}
  Write-Host ""
  Write-Host "  Ça n'a pas marché à l'étape $script:etape." -ForegroundColor Red
  $msg = "$($_.Exception.Message)"
  if ($script:conseil -eq "decompresser") { Write-Host "  Décompresse d'abord le fichier téléchargé : clic droit sur le fichier .zip › « Extraire tout… », puis ouvre le dossier Clap et double-clique sur « Installer Clap »." }
  elseif ($script:conseil -eq "disque") { Write-Host "  Il faut environ 2,5 Go libres sur ton disque ($msg). Fais de la place, puis double-clique de nouveau sur « Installer Clap »." }
  elseif ($script:conseil -eq "internet" -or $msg -match "réseau|network|remote|distant|connect|résoudre|resolve|SSL|TLS|timed out|délai") { Write-Host "  Vérifie ta connexion à Internet, puis double-clique de nouveau sur « Installer Clap » : je reprends où je me suis arrêté." }
  elseif ($msg -match "accès|access|denied|refusé|utilisé par un autre|being used") { Write-Host "  Un fichier est bloqué (souvent par l'antivirus, ou par OneDrive). Attends une minute, puis double-clique de nouveau sur « Installer Clap » : je reprends où je me suis arrêté." }
  else { Write-Host "  Double-clique de nouveau sur « Installer Clap » : je reprends où je me suis arrêté." }
  Write-Host "  Si ça recommence, écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre et le fichier $JOURNAL" -ForegroundColor Gray
  Write-Host "  (Détail : $msg)" -ForegroundColor DarkGray
  Write-Host ""
  Read-Host "Appuie sur Entrée pour fermer" | Out-Null
  exit 1
}
