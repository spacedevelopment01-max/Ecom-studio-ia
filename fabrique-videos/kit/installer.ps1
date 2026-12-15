# Installe Clap sous Windows, tout seul : rien à installer avant, aucune question, aucun droit d'administrateur.
# Lancé par « Installer Clap » (ou par « Lancer Clap » quand il manque quelque chose). On peut le relancer sans risque :
# ce qui est déjà là est gardé, et il reprend où il s'était arrêté.
# Depuis 2.33, « Installer Clap » contient tout Clap : il sort son archive dans un dossier temporaire et lance ce fichier depuis
# là (CLAP_PAQUET = le chemin de « Installer Clap », dans le dossier téléchargé). Clap est installé dans le dossier de
# l'utilisateur (C:\Users\<toi>\Clap) : hors de OneDrive et des Téléchargements, il ne bouge plus ; à la fin, l'installation
# propose de mettre le dossier téléchargé à la corbeille. Ce qu'il télécharge (Node, Python, Git, Claude Code, la transcription)
# va dans .clap\systeme. 3.29 : Clap a toujours ses outils à lui (Node, Python, Git, Claude Code), en 64 bits ; ceux qui
# traînent déjà sur l'ordinateur ne servent plus qu'en secours, quand celui de Clap ne peut pas être téléchargé (comme avant).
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
# 3.29 : une seule installation à la fois. Un deuxième double-clic sur « Installer Clap » lançait une seconde installation
# dans le même dossier : les deux s'arrachaient les mêmes fichiers, et l'une finissait sur « Un fichier est bloqué ».
# Si ce verrou ne peut pas se poser, l'installation continue comme avant.
$script:verrou = $null
try {
  $script:verrou = New-Object System.Threading.Mutex($false, "Local\ClapInstallation")
  $seule = $true
  try { $seule = $script:verrou.WaitOne(0) } catch { $seule = $true }   # l'installation d'avant a été fermée en route : le verrou est à nous
  if (-not $seule) {
    Write-Host ""
    Write-Host "  L'installation de Clap est déjà en cours dans une autre fenêtre : laisse-la finir." -ForegroundColor Yellow
    Write-Host "  (Si tu ne la vois pas, elle est dans la barre des tâches, en bas de l'écran.)"
    Write-Host ""
    Read-Host "Appuie sur Entrée pour fermer" | Out-Null
    exit 0
  }
} catch {}
function LacherVerrou { try { if ($script:verrou) { $script:verrou.ReleaseMutex(); $script:verrou.Dispose(); $script:verrou = $null } } catch { $script:verrou = $null } }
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
# 3.29 : Windows sur processeur ARM (ordinateurs « Snapdragon ») : le moteur vidéo et la transcription n'existent qu'en
# version Intel/AMD 64 bits, que Windows 11 sait faire tourner. Avant, Node et Python étaient pris en version ARM, et
# l'installation s'arrêtait à l'étape 4 (« le compositeur du moteur vidéo manque »), sans fin. Tous les outils de Clap sont
# donc pris en 64 bits Intel/AMD, sur tous les ordinateurs.
$SUR_ARM = ($env:PROCESSOR_ARCHITECTURE -eq "ARM64" -or $env:PROCESSOR_ARCHITEW6432 -eq "ARM64")
$ARCH = "x64"
# pour quel processeur un programme est fait ("x64", "arm64", "x86" ; "" si on ne sait pas) : lu dans son en-tête, sans le lancer
function Machine($f) {
  try {
    $s = [IO.File]::Open($f, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
    try { $r = New-Object IO.BinaryReader($s); $s.Position = 0x3C; $pe = $r.ReadInt32(); $s.Position = $pe + 4; $m = [int]$r.ReadUInt16() } finally { $s.Close() }
    if ($m -eq 0x8664) { return "x64" }
    if ($m -eq 0xAA64) { return "arm64" }
    if ($m -eq 0x14C) { return "x86" }
  } catch {}
  return ""
}
function Pour64($f) { $m = Machine $f; return ($m -eq "x64" -or $m -eq "") }
# lance un programme sans rien afficher, avec un temps limite : rend son code (0 = il marche), -1 s'il ne se lance pas,
# -2 s'il n'a pas répondu à temps (il est alors arrêté, avec tout ce qu'il a lancé)
function Essai([string]$exe, [string]$arguments, [int]$secondes) {
  $ErrorActionPreference = "Continue"
  try {
    $p = Start-Process -FilePath $exe -ArgumentList $arguments -WindowStyle Hidden -PassThru -ErrorAction Stop
    $null = $p.Handle   # sans cela, Windows PowerShell oublie le code de sortie
    if (-not $p.WaitForExit($secondes * 1000)) { try { & taskkill.exe /PID $p.Id /T /F 2>$null | Out-Null } catch {}; return -2 }
    return [int]$p.ExitCode
  } catch { return -1 }
}
# 3.29 : pendant une étape longue et muette (les pièces du moteur vidéo, le modèle de transcription…), une ligne toutes les
# 30 secondes dit que l'installation avance encore : sur une connexion lente, on croyait la fenêtre plantée et on la fermait.
# Un petit fil à part écrit ces lignes ; l'étape elle-même est lancée exactement comme avant. Avec un dossier, la ligne dit
# aussi combien de Mo y sont arrivés. Si ce fil ne peut pas démarrer, rien ne change.
function Patience([string]$dossier) {
  try {
    $etat = [hashtable]::Synchronized(@{ fini = $false; dossier = $dossier })
    $fil = [powershell]::Create()
    [void]$fil.AddScript({
      param($etat)
      function Taille($d) { $t = [long]0; try { foreach ($f in [IO.Directory]::GetFiles($d, "*", [IO.SearchOption]::AllDirectories)) { try { $t += (New-Object IO.FileInfo($f)).Length } catch {} } } catch {}; return $t }
      $depart = [long]0; if ($etat.dossier) { $depart = Taille $etat.dossier }
      $debut = Get-Date; $prochain = 30
      while (-not $etat.fini) {
        Start-Sleep -Milliseconds 400
        $s = ((Get-Date) - $debut).TotalSeconds
        if ($s -gt 5400) { break }
        if ($etat.fini -or $s -lt $prochain) { continue }
        $min = [int][math]::Floor($prochain / 60); $reste = $prochain % 60
        $ligne = "     … toujours en cours (depuis "; if ($min -gt 0) { $ligne += "$min min" }; if ($min -gt 0 -and $reste) { $ligne += " " }; if ($reste) { $ligne += "$reste s" }
        $prochain += 30
        if ($etat.dossier) { $mo = [int][math]::Floor(((Taille $etat.dossier) - $depart) / 1MB); if ($mo -gt 0) { $ligne += ", $mo Mo reçus" } }
        if (-not $etat.fini) { [Console]::WriteLine($ligne + ") : laisse cette fenêtre ouverte.") }
      }
    }).AddArgument($etat)
    $etat.fil = $fil; $etat.suivi = $fil.BeginInvoke()
    return $etat
  } catch { return $null }
}
function FinPatience($etat) {
  if (-not $etat) { return }
  try { $etat.fini = $true; if ($etat.suivi.AsyncWaitHandle.WaitOne(3000)) { $etat.fil.Dispose() } else { [void]$etat.fil.BeginStop($null, $null) } } catch {}
}
# 3.29 : un antivirus qui inspecte les connexions (Avast, AVG, Kaspersky, ESET, Bitdefender…) ou le réseau d'une entreprise
# signe les sites avec son propre certificat, que seul Windows connaît : Node, npm et l'outil qui relie Clap à ton compte
# Claude ont leur liste à eux et refusaient alors toute connexion (« Vérifie ta connexion à Internet », sans fin). Les
# certificats de confiance de Windows sont recopiés dans un fichier que Node lit EN PLUS de sa liste (NODE_EXTRA_CA_CERTS,
# connu de toutes les versions de Node) : rien n'est retiré, et sans ce fichier tout marche comme avant.
function ExporterRacines([string]$dest) {
  $vus = @{}; $sb = New-Object System.Text.StringBuilder; $n = 0; $maintenant = Get-Date
  foreach ($magasin in "Cert:\LocalMachine\Root", "Cert:\CurrentUser\Root") {
    foreach ($c in @(Get-ChildItem -Path $magasin -ErrorAction SilentlyContinue)) {
      try {
        if (-not $c.RawData -or $vus.ContainsKey($c.Thumbprint) -or $c.NotAfter -lt $maintenant -or $c.NotBefore -gt $maintenant) { continue }
        $vus[$c.Thumbprint] = $true
        $b64 = ([Convert]::ToBase64String($c.RawData) -replace '(.{64})', "`$1`n").TrimEnd()
        [void]$sb.Append("-----BEGIN CERTIFICATE-----`n").Append($b64).Append("`n-----END CERTIFICATE-----`n"); $n++
      } catch {}
    }
  }
  if ($n -lt 1) { return $false }
  [IO.File]::WriteAllText("$dest.tmp", $sb.ToString(), (New-Object System.Text.ASCIIEncoding))
  Move-Item -Force -LiteralPath "$dest.tmp" -Destination $dest
  return $true
}
# 3.29 : avant de dire « vérifie ta connexion », on regarde si Internet répond vraiment (un site utile à l'installation,
# puis l'adresse que Windows lui-même utilise pour le savoir)
function InternetRepond {
  foreach ($u in "https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt", "http://www.msftconnecttest.com/connecttest.txt") {
    try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 -Uri $u | Out-Null; return $true } catch {}
  }
  return $false
}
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
  try {
    Add-Type -AssemblyName System.Windows.Forms
    # 3.29 : la question passe devant les autres fenêtres (elle pouvait s'ouvrir derrière, sans que personne la voie) ;
    # si ce n'est pas possible, elle s'affiche comme avant
    $rep = $null
    try {
      $devant = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true; ShowInTaskbar = $false }
      try { $rep = [System.Windows.Forms.MessageBox]::Show($devant, $q, "Clap", [System.Windows.Forms.MessageBoxButtons]::YesNo, [System.Windows.Forms.MessageBoxIcon]::Question) } finally { $devant.Dispose() }
    } catch { $rep = [System.Windows.Forms.MessageBox]::Show($q, "Clap", "YesNo", "Question") }
    $oui = ("$rep" -eq "Yes")
  }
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
# 3.29 : sur un processeur ARM, il faut Windows 11 (Windows 10 ne sait pas faire tourner les programmes Intel/AMD 64 bits)
if ($SUR_ARM) {
  if ([Environment]::OSVersion.Version.Build -lt 22000) { $script:conseil = "arm10"; throw "processeur ARM avec Windows 10" }
  Info "Ton ordinateur a un processeur ARM : je prends les outils en version Intel/AMD, que Windows 11 sait faire tourner."
}
$base = if ($env:CLAP_DESTINATION) { $env:CLAP_DESTINATION } else { Join-Path $env:USERPROFILE "Clap" }
# 3.29 : un Clap déjà installé ailleurs que dans C:\Users\<toi>\Clap (une installation d'avant 2.33, ou un dossier choisi) :
# c'est celui-là qui est mis à jour. Avant, un second Clap, vide, était créé à côté, et le client croyait ses chaînes perdues.
# Son emplacement est noté à chaque installation (emplacement.txt, plus bas) ; à défaut, l'icône Clap le dit. Seulement
# quand il n'y a pas déjà un Clap à l'endroit habituel : sinon rien ne change.
if (-not $env:CLAP_DESTINATION -and -not (Test-Path (Join-Path $base ".clap\VERSION"))) {
  try {
    $deja = ""
    $f = Join-Path $env:LOCALAPPDATA "Clap\emplacement.txt"
    if (Test-Path -LiteralPath $f) { $deja = "$(Get-Content -LiteralPath $f -Encoding UTF8 -Raw)".Trim() }
    if (-not ($deja -and (Test-Path -LiteralPath (Join-Path $deja ".clap\VERSION")))) {
      $deja = ""
      $wsh = New-Object -ComObject WScript.Shell
      foreach ($lnk in (Join-Path ([Environment]::GetFolderPath("Desktop")) "Clap.lnk"), (Join-Path ([Environment]::GetFolderPath("Programs")) "Clap.lnk")) {
        if ($deja -or -not (Test-Path -LiteralPath $lnk)) { continue }
        $w = "$($wsh.CreateShortcut($lnk).WorkingDirectory)".TrimEnd('\')
        if ($w -and (Split-Path -Leaf $w) -eq ".clap" -and (Test-Path -LiteralPath (Join-Path $w "VERSION"))) { $deja = Split-Path -Parent $w }
      }
    }
    if ($deja -and (Test-Path -LiteralPath (Join-Path $deja ".clap\VERSION"))) { $base = $deja }
  } catch {}
}
if ((Pareil $SRC_CLIENT $base) -or (Test-Path (Join-Path $SRC "systeme"))) { $DEST = $SRC_CLIENT }   # déjà installé ici (ou ancienne installation rangée sur place) : on répare sur place
else {
  $DEST = $base; $k = 2
  # un dossier déjà là et pas à Clap : « Clap 2 »… (sauf le dossier où il vient d'être décompressé)
  while ((Test-Path $DEST) -and -not ($PAQUET -and (Pareil $DEST $PAQUET)) -and (Get-ChildItem -LiteralPath $DEST -Force | Select-Object -First 1) -and -not (Test-Path (Join-Path $DEST ".clap\VERSION")) -and -not (Test-Path (Join-Path $DEST "app\serveur.mjs"))) { $DEST = "$base $k"; $k++ }
}
$CLAP = Join-Path $DEST ".clap"
# 3.29 : les dossiers temporaires d'installations d'avant, fermées en route (tout Clap y était sorti), sont retirés : ils
# restaient pour toujours sur le disque. Seulement ceux de plus d'un jour, jamais celui de cette installation.
try {
  Get-ChildItem -LiteralPath $env:TEMP -Directory -Filter "clap-paquet-*" -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-1) -and -not (Pareil $_.FullName $SRC_CLIENT) -and -not (Pareil $_.FullName $DEST) -and ((Test-Path -LiteralPath (Join-Path $_.FullName ".clap\installer.ps1")) -or (Test-Path -LiteralPath (Join-Path $_.FullName "clap.zip"))) } |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
} catch {}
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
  # 3.29 : la liste des fichiers du Clap déjà là (elle sert, après la copie, à retirer ceux que la nouvelle version n'a plus)
  $avant = @(); try { $f = Join-Path $CLAP ".fichiers"; if (Test-Path -LiteralPath $f) { $avant = @([IO.File]::ReadAllLines($f, [Text.Encoding]::UTF8)) } } catch { $avant = @() }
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
  # 3.29 : les fichiers que la nouvelle version n'a plus sont retirés, comme le fait la mise à jour de Clap (la même liste
  # .fichiers, les mêmes dossiers jamais touchés : tes données, les outils téléchargés, tes nouveautés). Avant, « Installer
  # Clap » par-dessus un ancien Clap laissait ses vieux fichiers à côté des nouveaux. Un fichier n'est retiré que s'il était
  # dans l'ancienne liste, n'est plus dans la nouvelle et n'existe plus dans la nouvelle version ; s'il résiste, il reste.
  try {
    $fN = Join-Path $SRC ".fichiers"
    if ($avant.Count -gt 0 -and (Test-Path -LiteralPath $fN)) {
      $apres = @{}; foreach ($l in [IO.File]::ReadAllLines($fN, [Text.Encoding]::UTF8)) { $r = "$l".Trim(); if ($r) { $apres[$r] = $true } }
      $garder = "donnees/", "systeme/", "moteur/node_modules/", "moteur/public/courante/", "moteur/src/courante/style/", "modules/", "moteur/src/modules/", "moteur/public/modules/"
      $racine = [IO.Path]::GetFullPath($CLAP).TrimEnd('\') + '\'
      foreach ($l in $avant) {
        $r = "$l".Trim()
        if (-not $r -or $apres.ContainsKey($r) -or $r -match '(^|/)\.\.(/|$)' -or $r -match '[:\\]') { continue }
        $protege = $false; foreach ($g in $garder) { if ($r -ieq $g.TrimEnd('/') -or $r.StartsWith($g, [StringComparison]::OrdinalIgnoreCase)) { $protege = $true } }
        if ($protege) { continue }
        $w = $r -replace '/', '\'
        if (Test-Path -LiteralPath (Join-Path $SRC $w)) { continue }
        $ici = Join-Path $CLAP $w
        if (-not [IO.Path]::GetFullPath($ici).StartsWith($racine, [StringComparison]::OrdinalIgnoreCase)) { continue }
        if (Test-Path -LiteralPath $ici -PathType Leaf) { Remove-Item -LiteralPath $ici -Force -ErrorAction SilentlyContinue }
      }
    }
  } catch {}
  & robocopy.exe "$SRC\donnees" "$CLAP\donnees" /E /XC /XN /XO /NFL /NDL /NJH /NJS /NP /R:2 /W:1 | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "la copie des réglages de départ n'a pas marché (code $LASTEXITCODE)" }
  # 3.29 : le modèle d'un nouveau compte suit la version, comme à la mise à jour (avant, une réinstallation gardait l'ancien) ;
  # tes réglages, tes clés et tes chaînes ne sont jamais remplacés
  try { $f = Join-Path $SRC "donnees\etat-depart.json"; if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $CLAP "donnees\etat-depart.json") -Force } } catch {}
  # à la racine : « Lancer Clap » et « Lis-moi » (jamais l'installeur : tout Clap est déjà ici)
  foreach ($n in "Lancer Clap.bat", "Lis-moi.txt") { $f = Join-Path $SRC "lanceurs\windows\$n"; if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $DEST $n) -Force } }
}
# le « Lancer Clap » du dossier téléchargé sait ainsi où est Clap (il ouvre celui-ci)
try { $e = Join-Path $env:LOCALAPPDATA "Clap"; New-Item -ItemType Directory -Force -Path $e | Out-Null; [IO.File]::WriteAllText((Join-Path $e "emplacement.txt"), $DEST, (New-Object Text.UTF8Encoding $false)) } catch {}
# une installation d'avant 2.32 dans ce dossier (tout à la racine) : on la range d'abord, sans rien perdre
if (Test-Path (Join-Path $DEST "app\serveur.mjs")) { & (Join-Path $CLAP "lanceurs\migrer.ps1") -Client $DEST; if ($LASTEXITCODE) { throw "le rangement de l'ancienne installation n'a pas abouti" } }
# les fichiers téléchargés portent la marque d'Internet : on la retire (sinon Windows redemande à chaque ouverture)
# 3.29 : sans entrer dans systeme ni dans node_modules (des dizaines de milliers de fichiers que Clap a téléchargés lui-même :
# les parcourir un par un prenait plusieurs minutes, sans rien afficher, à chaque réparation)
function Debloquer([string]$d) {
  $tout = @(Get-ChildItem -LiteralPath $d -Force -ErrorAction SilentlyContinue)
  $tout | Where-Object { -not $_.PSIsContainer } | Unblock-File -ErrorAction SilentlyContinue
  foreach ($e in $tout) { if ($e.PSIsContainer -and $e.Name -ne "node_modules" -and $e.Name -ne "systeme" -and -not ($e.Attributes -band [IO.FileAttributes]::ReparsePoint)) { Debloquer $e.FullName } }
}
try { Debloquer $DEST } catch {}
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
set "UV_HTTP_TIMEOUT=120"
if exist "%S%git\bin\bash.exe" set "CLAUDE_CODE_GIT_BASH_PATH=%S%git\bin\bash.exe"
if not defined NODE_EXTRA_CA_CERTS if exist "%S%racines.pem" set "NODE_EXTRA_CA_CERTS=%S%racines.pem"
if exist "%S%certificats-windows.txt" set "UV_SYSTEM_CERTS=1"
'@ | Set-Content -Encoding ASCII "$SYS\env.cmd"
$env:PATH = "$SYS\bin;$SYS\python\Scripts;$SYS\node;$SYS\claude;$env:PATH"
$env:PYTHONUTF8 = "1"; $env:PYTHONIOENCODING = "utf-8"; $env:HF_HOME = "$SYS\modeles"; $env:UV_PYTHON_INSTALL_DIR = "$SYS\pythons"; $env:UV_CACHE_DIR = "$SYS\cache"
# 3.29 : sur une connexion lente, uv abandonnait un téléchargement resté 30 secondes sans rien recevoir : 2 minutes
$env:UV_HTTP_TIMEOUT = "120"
# 3.29 : les certificats de confiance de Windows, pour Node, npm et l'outil qui relie Clap à ton compte Claude (voir
# ExporterRacines). Un réglage NODE_EXTRA_CA_CERTS déjà fait sur l'ordinateur (par une entreprise) est respecté.
try { [void](ExporterRacines "$SYS\racines.pem") } catch {}
try {
  $dejaRegle = ($env:NODE_EXTRA_CA_CERTS -and (Test-Path -LiteralPath $env:NODE_EXTRA_CA_CERTS))
  if (-not $dejaRegle -and (Test-Path -LiteralPath "$SYS\racines.pem") -and (Get-Item -LiteralPath "$SYS\racines.pem").Length -gt 0) { $env:NODE_EXTRA_CA_CERTS = "$SYS\racines.pem" }
} catch {}
if (Test-Path -LiteralPath "$SYS\certificats-windows.txt") { $env:UV_SYSTEM_CERTS = "1" }
Ok "Clap $((Get-Content -LiteralPath (Join-Path $CLAP "VERSION") -Raw).Trim()) est rangé dans $DEST"

# ——— 2/6 Node et Python ———
Etape 2 "Node et Python" "1 à 3 minutes"
# 3.29 : Clap prend toujours son Node à lui, en 64 bits Intel/AMD. Avant, un Node déjà installé sur l'ordinateur (18 ou plus)
# servait à tout : une version 32 bits ou ARM, un Node géré par un autre outil ou désinstallé plus tard, et les pièces du
# moteur vidéo ne s'installaient plus ou Clap ne démarrait plus. Le Node de l'ordinateur ne sert plus qu'en secours, quand
# celui de Clap ne peut pas être téléchargé et qu'il convient (18 ou plus, 64 bits, avec npm) : dans ce cas, comme avant.
$script:nodeChange = $false
function NodeDeClap { return ((Test-Path "$SYS\node\node.exe") -and (Test-Path "$SYS\node\npm.cmd") -and (Pour64 "$SYS\node\node.exe")) }
function NodeOrdinateur {
  try {
    $n = @(Get-Command node -All -CommandType Application -ErrorAction SilentlyContinue | Where-Object { $_.Source -and -not $_.Source.StartsWith("$SYS\", [StringComparison]::OrdinalIgnoreCase) }) | Select-Object -First 1
    if (-not $n) { return $false }
    $v = "$(& $n.Source -p "process.versions.node.split('.')[0] + ' ' + process.arch" | Select-Object -Last 1)".Trim() -split ' '
    return ([int]$v[0] -ge 18 -and $v[1] -eq "x64" -and (Existe npm))
  } catch { return $false }
}
# un antivirus qui inspecte un dossier tout juste décompressé le tient quelques secondes : on réessaie avant d'abandonner
function Deplacer($de, $vers) { for ($i = 1; $i -le 5; $i++) { try { Move-Item -LiteralPath $de -Destination $vers -Force; return } catch { if ($i -eq 5) { throw }; Start-Sleep -Seconds 2 } } }
if (-not (NodeDeClap)) {
  Info "Node…"; $b = "https://nodejs.org/dist/latest-v22.x"
  if ((Test-Path "$SYS\node\node.exe") -and -not (Pour64 "$SYS\node\node.exe")) { $script:nodeChange = $true }   # un Node ARM d'avant 3.29 : remplacé
  try {
    $script:conseil = "internet"
    $sha = (Invoke-WebRequest -UseBasicParsing "$b/SHASUMS256.txt").Content -split "`n"
    $ligne = $sha | Where-Object { $_ -match "node-v[0-9.]+-win-$ARCH\.zip$" } | Select-Object -First 1
    $attendu, $nom = ($ligne -split "\s+")[0, 1]
    Telecharger "$b/$nom" "$SYS\node.zip"
    if ((Somme "$SYS\node.zip") -ne $attendu) { throw "le fichier de Node est abîmé" }
    if (Test-Path "$SYS\node-tmp") { Remove-Item -Recurse -Force "$SYS\node-tmp" }   # le reste d'une installation fermée en route
    Expand-Archive "$SYS\node.zip" "$SYS\node-tmp" -Force
    if (Test-Path "$SYS\node") { Remove-Item -Recurse -Force "$SYS\node" }
    Deplacer (Get-ChildItem "$SYS\node-tmp" | Select-Object -First 1).FullName "$SYS\node"
    Remove-Item -Recurse -Force "$SYS\node-tmp", "$SYS\node.zip"
    $script:conseil = ""
  } catch {
    $e = $_
    # le Node de Clap n'a pas pu être téléchargé : celui qui est déjà là (64 bits), sinon celui de l'ordinateur s'il convient
    if ((Test-Path "$SYS\node\node.exe") -and (Pour64 "$SYS\node\node.exe")) { Info "Je n'ai pas pu reprendre Node : je garde celui qui est déjà là." }
    elseif (-not (Test-Path "$SYS\node\node.exe") -and (NodeOrdinateur)) { Info "Je n'ai pas pu télécharger Node : je me sers de celui de ton ordinateur." }
    else { throw $e }
    $script:nodeChange = $false; $script:conseil = ""
  }
}
Ok "Node"
$py = "$SYS\python\Scripts\python.exe"
$uv = "$SYS\uv\uv.exe"
# pour quel processeur le Python de Clap est fait ("win-amd64" = 64 bits Intel/AMD ; "" si on ne sait pas)
function PlateformePython { try { return "$(& $py -c "import sysconfig; print(sysconfig.get_platform())" | Select-Object -Last 1)".Trim() } catch { return "" } }
# 3.29 : uv (qui installe Python et ses modules) a sa propre liste de certificats. S'il échoue, il est relancé une fois avec
# ceux de Windows (UV_SYSTEM_CERTS) : c'est ce qui débloque les ordinateurs dont l'antivirus ou l'entreprise inspecte les
# connexions. Quand c'est ce réglage qui a marché, il est noté (certificats-windows.txt) et « Lancer Clap » le remet pour
# la voix gratuite et les réparations. Sur les autres ordinateurs, rien ne change. Rend le code de sortie de uv.
function Uv {
  $ErrorActionPreference = "Continue"
  if (-not (Test-Path -LiteralPath $uv)) { return -1 }
  & $uv @args | Out-Host
  $code = $LASTEXITCODE
  if ($code -and -not $env:UV_SYSTEM_CERTS) {
    $env:UV_SYSTEM_CERTS = "1"
    & $uv @args | Out-Host
    $code = $LASTEXITCODE
    if ($code) { Remove-Item Env:UV_SYSTEM_CERTS -ErrorAction SilentlyContinue }
    else { try { [IO.File]::WriteAllText("$SYS\certificats-windows.txt", "1") } catch {} }
  }
  return $code
}
$pyOk = $false
if (Test-Path $py) { try { & $py -c "import sys"; $pyOk = ($LASTEXITCODE -eq 0) } catch { $pyOk = $false } }
# 3.29 : un Python d'avant 3.29 qui n'est pas en 64 bits Intel/AMD (pris en version ARM, ou repris d'un Python 32 bits de
# l'ordinateur) ne peut pas recevoir la transcription : il est refait
if ($pyOk) { $pf = PlateformePython; if ($pf -and $pf -ne "win-amd64") { $pyOk = $false } }
# uv, toujours en 64 bits Intel/AMD (un uv ARM d'avant 3.29 irait chercher un Python ARM)
if ((Test-Path $uv) -and -not (Pour64 $uv)) { try { Remove-Item -Recurse -Force "$SYS\uv" } catch {} }
if (-not (Test-Path $uv)) {
  if (-not $pyOk) { Info "Python…" }
  $script:conseil = "internet"
  $u = "https://github.com/astral-sh/uv/releases/latest/download/uv-x86_64-pc-windows-msvc.zip"
  Telecharger $u "$SYS\uv.zip"; Telecharger "$u.sha256" "$SYS\uv.sha"
  if ((Somme "$SYS\uv.zip") -ne ((Get-Content "$SYS\uv.sha" -Raw) -split "\s+")[0].ToLower()) { throw "le fichier de Python est abîmé" }
  Expand-Archive "$SYS\uv.zip" "$SYS\uv" -Force; Remove-Item "$SYS\uv.zip", "$SYS\uv.sha"
  $script:conseil = ""
} elseif (-not $pyOk) { Info "Python…" }
if (-not $pyOk) {
  if (Test-Path "$SYS\python") { Remove-Item -Recurse -Force "$SYS\python" }   # un Python déplacé ou abîmé : refait (rapide, rien n'est perdu)
  $script:conseil = "internet"
  # 3.29 : le Python de Clap, téléchargé pour lui dans systeme\pythons (UV_PYTHON_PREFERENCE=only-managed). Avant, un Python
  # 3.12 déjà installé sur l'ordinateur était repris : désinstallé ou mis à jour plus tard, Clap ne démarrait plus.
  $demande = "3.12"; if ($SUR_ARM) { $demande = "cpython-3.12-windows-x86_64-none" }
  $env:UV_PYTHON_PREFERENCE = "only-managed"
  try { $code = Uv venv --quiet --python $demande "$SYS\python" } finally { Remove-Item Env:UV_PYTHON_PREFERENCE -ErrorAction SilentlyContinue }
  if ($code -and -not $SUR_ARM) {
    # en secours seulement, comme avant 3.29 : avec le Python 3.12 de l'ordinateur, s'il y en a un
    Info "Je n'ai pas pu télécharger le Python de Clap : j'essaie avec celui de ton ordinateur."
    if (Test-Path "$SYS\python") { Remove-Item -Recurse -Force "$SYS\python" }
    $code = Uv venv --quiet --python "3.12" "$SYS\python"
  }
  if ($code) { throw "Python ne s'installe pas" }
  $script:conseil = ""
  $pf = PlateformePython
  if ($pf -and $pf -ne "win-amd64") {
    try { Remove-Item -Recurse -Force "$SYS\python" } catch {}
    throw "le Python trouvé sur ton ordinateur n'est pas en 64 bits ($pf), et celui de Clap n'a pas pu être téléchargé"
  }
}
Ok "Python"

# ——— 3/6 La transcription de la voix ———
Etape 3 "La transcription de la voix" "2 à 5 minutes, environ 500 Mo la première fois"
$script:conseil = "internet"
$pat = Patience "$SYS\cache"
try { $code = Uv pip install --quiet --python $py faster-whisper numpy pillow truststore } finally { FinPatience $pat }
if ($code) { throw "les modules Python ne s'installent pas" }
# 3.29 (chez un client : « le modèle de transcription ne se télécharge pas », sans autre détail) : outils\transcription.py
# essaie Hugging Face, puis la copie de secours de Clap, et dit en clair ce qui bloque ; en dernier recours, le
# téléchargement de Windows lui-même (ses certificats et ses réglages), puis un nouvel essai
$TR = Join-Path $CLAP "outils\transcription.py"
$env:PYTHONIOENCODING = "utf-8"   # les accents de ses messages arrivent tels quels dans cette fenêtre
function Transcription { $script:sortieTr = @(& $py -W ignore $TR --preparer | ForEach-Object { if ($_ -and $_ -notmatch '^(PRET|ERREUR)') { Info $_ }; $_ }); return $LASTEXITCODE }
# 3.29 : l'outil de transcription a besoin de deux fichiers de Microsoft (msvcp140.dll et msvcp140_1.dll, du « Visual C++
# Redistributable ») que le Python de Clap n'apporte pas. Sur un Windows tout neuf, ils manquent : la transcription ne se
# chargeait pas, l'installation s'arrêtait ici, et recommencer n'y changeait rien. Clap les pose à côté de son Python à lui
# (dans son dossier, sans droit d'administrateur, sans rien changer à Windows) : pris dans le paquet « msvc-runtime » de
# PyPI, dont l'empreinte est contrôlée, puis seulement si Windows y reconnaît la signature de Microsoft. Un fichier déjà là
# n'est jamais remplacé. Rend la liste de ce qui a été posé (vide si rien n'a pu l'être : tout reste comme avant).
function SigneMicrosoft($f) {
  if (-not (Test-Path -LiteralPath $f) -or (Machine $f) -ne "x64") { return $false }
  $s = Get-AuthenticodeSignature -LiteralPath $f
  return ("$($s.Status)" -eq "Valid" -and "$($s.SignerCertificate.Subject)" -match "O=Microsoft Corporation")
}
function PoserRuntime {
  $poses = @(); $conseilAvant = $script:conseil
  try {
    $d = "$SYS\runtime"; $noms = "msvcp140.dll", "msvcp140_1.dll"
    New-Item -ItemType Directory -Force -Path $d | Out-Null
    $prets = $true; foreach ($n in $noms) { if (-not (SigneMicrosoft "$d\$n")) { $prets = $false } }
    if (-not $prets) {
      $roue = "$SYS\runtime.zip"
      Telecharger "https://files.pythonhosted.org/packages/98/33/be9ef68901200813fc174a06758b4ae48ca4eb58fa783280dd879d5fd048/msvc_runtime-14.51.36231-cp312-cp312-win_amd64.whl" $roue
      if ((Somme $roue) -ne "89f70d1a37bb64164cdb09d02dd82d6b1400e1310be2995b4ed5a9f23efe2222") { throw "le paquet n'est pas celui attendu" }
      Add-Type -AssemblyName System.IO.Compression.FileSystem
      $z = [IO.Compression.ZipFile]::OpenRead($roue)
      try {
        foreach ($n in $noms) {
          $e = $z.Entries | Where-Object { $_.FullName -eq "msvc_runtime-14.51.36231.data/data/$n" } | Select-Object -First 1
          if (-not $e) { throw "$n n'est pas dans le paquet" }
          [IO.Compression.ZipFileExtensions]::ExtractToFile($e, "$d\$n", $true)
        }
      } finally { $z.Dispose() }
      Remove-Item -LiteralPath $roue -Force -ErrorAction SilentlyContinue
    }
    foreach ($n in $noms) { if (-not (SigneMicrosoft "$d\$n")) { throw "$n n'est pas signé par Microsoft" } }
    # à côté du Python de Clap (seulement s'il est dans le dossier de Clap : jamais dans un Python de l'ordinateur) et à
    # côté de l'outil de transcription et de son détecteur de voix
    $cibles = @()
    $racinePy = "$(& $py -c "import sys; print(sys.base_prefix)" | Select-Object -Last 1)".Trim()
    if ($racinePy -and $racinePy.StartsWith("$SYS\", [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath (Join-Path $racinePy "python.exe"))) { $cibles += $racinePy }
    foreach ($c in "$SYS\python\Lib\site-packages\ctranslate2", "$SYS\python\Lib\site-packages\onnxruntime\capi") { if (Test-Path -LiteralPath $c) { $cibles += $c } }
    foreach ($c in $cibles) { foreach ($n in $noms) { $v = Join-Path $c $n; if (-not (Test-Path -LiteralPath $v)) { Copy-Item -LiteralPath "$d\$n" -Destination $v -Force; $poses += $v } } }
  } catch { Info "Je n'ai pas pu poser les fichiers de Microsoft dont la transcription a besoin ($($_.Exception.Message))." }
  $script:conseil = $conseilAvant
  return , $poses
}
$dllWindows = Join-Path $env:SystemRoot "System32\msvcp140.dll"
$runtimePose = $null
if (-not (Test-Path -LiteralPath $dllWindows)) { $runtimePose = PoserRuntime }   # un Windows sans ces fichiers : posés avant le premier essai
$codeTr = Transcription
if ($codeTr -ne 0 -and $codeTr -ne 2 -and $null -eq $runtimePose) {
  # Windows a ces fichiers, mais la transcription ne se charge pas ou s'arrête net (des fichiers trop anciens le font) :
  # un essai avec ceux que Clap pose ; s'il ne change rien, ils sont retirés et tout reste comme avant
  $ligneErr = "$($script:sortieTr | Where-Object { $_ -match '^ERREUR' } | Select-Object -Last 1)"
  if (-not $ligneErr -or $ligneErr -match 'ne se charge pas|DLL|WinError 12[67]|MSVCP') {
    $runtimePose = PoserRuntime
    if ($runtimePose.Count -gt 0) {
      Info "Nouvel essai de la transcription…"
      $sortieAvant = $script:sortieTr; $code2 = Transcription
      if ($code2 -eq 0 -or $code2 -eq 2) { $codeTr = $code2 }
      else { foreach ($v in $runtimePose) { Remove-Item -LiteralPath $v -Force -ErrorAction SilentlyContinue }; $script:sortieTr = $sortieAvant }
    }
  }
}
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
  # 3.29 : la transcription ne se charge pas faute des fichiers de Microsoft, et Clap n'a pas pu les poser : le dire, avec quoi faire
  $sansEux = (-not (Test-Path -LiteralPath $dllWindows)) -and (-not $runtimePose)
  if ($codeTr -ne 2 -and $script:conseil -eq "" -and ($err -match 'DLL|WinError 12[67]|MSVCP' -or ($sansEux -and $err -match 'ne se charge pas|ne démarre pas \(code'))) { $script:conseil = "runtime" }
  throw $err
}
$script:conseil = ""
Ok "Transcription"

# ——— 4/6 Le moteur vidéo ———
Etape 4 "Le moteur vidéo" "2 à 5 minutes"
Push-Location moteur
# 3.29 : les pièces installées par un Node ARM d'avant 3.29 ne vont pas avec le Node 64 bits Intel/AMD : elles sont reprises
if ($script:nodeChange -and (Test-Path node_modules)) { try { & $env:ComSpec /d /c "rmdir /s /q node_modules" | Out-Null } catch {} }
$script:conseil = "internet"
$pat = Patience ""
try { npm install --silent --no-fund --no-audit; $code = $LASTEXITCODE } finally { FinPatience $pat }
if ($code) { throw "les pièces du moteur vidéo ne s'installent pas" }
$script:conseil = ""
Ok "Remotion"
$pat = Patience (Join-Path (Get-Location).Path "node_modules\.remotion")
try { npx remotion browser ensure | Out-Null; $code = $LASTEXITCODE } finally { FinPatience $pat }
if ($code) { Info "Le navigateur de rendu n'a pas pu se télécharger : Clap le refera tout seul." } else { Ok "Navigateur de rendu" }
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
# 3.29 : Clap a son Git à lui, même quand l'ordinateur en a un (celui de l'ordinateur n'a pas toujours le terminal dont
# Claude Code a besoin, et peut être désinstallé plus tard). Sa version est fixée, avec son empreinte : avant, la liste des
# versions était demandée à GitHub, qui la refuse aux adresses qui la demandent trop (réseau d'entreprise, d'école, box
# partagée), et l'installation s'arrêtait là. Cette liste ne sert plus qu'en secours. Et Git n'est plus dit « OK » sans avoir
# répondu : une décompression coupée laissait un Git cassé, et Claude Code ne démarrait jamais.
$GIT_ADRESSE = "https://github.com/git-for-windows/git/releases/download/v2.56.1.windows.2/PortableGit-2.56.1.2-64-bit.7z.exe"
$GIT_EMPREINTE = "61c3b2828a05e801c8b0f70abfd6df3d8af8c25dfd117d96aadb28f6f326f391"
# 0 = le Git de Clap répond ; -2 = il n'a pas répondu à temps (on ne sait pas) ; autre chose = absent ou cassé
function GitDeClap {
  if (-not ((Test-Path "$SYS\git\bin\bash.exe") -and (Test-Path "$SYS\git\cmd\git.exe"))) { return -1 }
  $c = Essai "$SYS\git\bin\bash.exe" "--version" 90; if ($c -ne 0) { return $c }
  return (Essai "$SYS\git\cmd\git.exe" "--version" 90)
}
function PoserGit {
  $exe = "$SYS\git.exe"; $bon = $false
  $script:conseil = "internet"
  try { Telecharger $GIT_ADRESSE $exe; $bon = ((Somme $exe) -eq $GIT_EMPREINTE) } catch { $bon = $false }
  if (-not $bon) {
    # en secours, comme avant 3.29 : la dernière version, d'après la liste de GitHub (trois essais)
    $a = $null
    for ($i = 1; $i -le 3 -and -not $a; $i++) {
      try { $r = Invoke-RestMethod -UseBasicParsing "https://api.github.com/repos/git-for-windows/git/releases/latest"; $a = $r.assets | Where-Object { $_.name -match "^PortableGit-.*-64-bit\.7z\.exe$" } | Select-Object -First 1 } catch { $a = $null }
      if (-not $a -and $i -lt 3) { Start-Sleep -Seconds (3 * $i) }
    }
    if (-not $a) { throw "Git ne se télécharge pas" }
    Telecharger $a.browser_download_url $exe
    if ("$($a.digest)" -match '^sha256:([0-9a-fA-F]{64})$' -and (Somme $exe) -ne $Matches[1].ToLower()) { throw "le fichier de Git est abîmé" }
  }
  $script:conseil = ""
  if (Test-Path "$SYS\git") { Remove-Item -Recurse -Force "$SYS\git" }   # le reste d'une décompression coupée
  $p = Start-Process -Wait -PassThru -WindowStyle Hidden -FilePath $exe -ArgumentList "-o`"$SYS\git`"", "-y"
  Remove-Item $exe
  if ($p.ExitCode) { throw "Git ne se décompresse pas (code $($p.ExitCode))" }
}
$git = GitDeClap
if ($git -ne 0 -and $git -ne -2) {
  Info "Git…"
  for ($essai = 1; $essai -le 2 -and $git -ne 0 -and $git -ne -2; $essai++) {
    try { PoserGit; $git = GitDeClap; $erreurGit = $null } catch { $erreurGit = $_; $git = -1 }
  }
  if ($git -ne 0 -and $git -ne -2) {
    if (Existe git) {
      # comme avant 3.29 : le Git de l'ordinateur ; celui de Clap, incomplet, est retiré pour que rien ne s'en serve
      try { if (Test-Path "$SYS\git") { Remove-Item -Recurse -Force "$SYS\git" } } catch {}
      Info "Je n'ai pas pu installer le Git de Clap : je me sers de celui de ton ordinateur."
    }
    elseif ($erreurGit) { throw $erreurGit }
    else { Info "Git est installé mais ne répond pas à ma vérification : si Clap n'arrive pas à travailler, écris-nous à shortsclap@gmail.com." }
  }
}
$script:conseil = ""
if (Test-Path "$SYS\git\bin\bash.exe") { $env:CLAUDE_CODE_GIT_BASH_PATH = "$SYS\git\bin\bash.exe" }
if ($git -eq 0) { Ok "Git" } elseif ($git -eq -2) { Info "Git est là (il met du temps à répondre : sans doute l'antivirus qui le regarde)." }
# 3.29 : Claude Code (l'outil qui relie Clap à ton compte Claude) est toujours celui de Clap, dans son dossier, et il est
# vérifié : avant, celui de l'ordinateur était repris tel quel (trop ancien, ou cassé), et un outil mal installé était dit
# « OK » puis ne démarrait jamais dans Clap. S'il ne répond pas, il est réinstallé une fois.
$claudeCmd = "$SYS\claude\claude.cmd"
# 0 = il répond ; -2 = pas de réponse à temps (on ne sait pas) ; autre chose = absent ou cassé
function ClaudeDeClap { if (-not (Test-Path $claudeCmd)) { return -1 }; return (Essai $env:ComSpec ('/d /c ""' + $claudeCmd + '" --version"') 120) }
function ClaudeOrdinateur {
  try {
    $c = @(Get-Command claude -All -CommandType Application -ErrorAction SilentlyContinue | Where-Object { $_.Source -and -not $_.Source.StartsWith("$SYS\", [StringComparison]::OrdinalIgnoreCase) }) | Select-Object -First 1
    if (-not $c) { return $false }
    return ((Essai $env:ComSpec ('/d /c ""' + $c.Source + '" --version"') 120) -eq 0)
  } catch { return $false }
}
$cl = ClaudeDeClap; $codeNpm = 0
for ($essai = 1; $essai -le 2 -and $cl -ne 0 -and $cl -ne -2; $essai++) {
  $script:conseil = "internet"
  $pat = Patience ""
  try {
    if ($essai -eq 1) { npm install -g --silent --no-fund --no-audit --prefix "$SYS\claude" "@anthropic-ai/claude-code"; $codeNpm = $LASTEXITCODE }
    else {
      # deuxième essai : dossier repris de zéro, et le programme d'installation du paquet lancé même si un réglage de npm sur l'ordinateur l'interdit
      try { if (Test-Path "$SYS\claude") { Remove-Item -Recurse -Force "$SYS\claude" } } catch {}
      npm install -g --silent --no-fund --no-audit --ignore-scripts=false --prefix "$SYS\claude" "@anthropic-ai/claude-code"; $codeNpm = $LASTEXITCODE
    }
  } finally { FinPatience $pat }
  $script:conseil = ""
  if ($codeNpm) { $cl = -1 } else { $cl = ClaudeDeClap }
}
if ($cl -eq 0) { Ok "Claude Code (la connexion à ton compte Claude se fera dans la page de Clap)" }
elseif ($cl -eq -2) { Info "L'outil qui relie Clap à ton compte Claude est là (il met du temps à répondre : sans doute l'antivirus qui le regarde). La connexion à ton compte se fera dans la page de Clap." }
elseif (ClaudeOrdinateur) {
  # comme avant 3.29 : celui de l'ordinateur ; celui de Clap, cassé, est retiré pour que Clap ne tombe pas dessus
  try { if (Test-Path "$SYS\claude") { Remove-Item -Recurse -Force "$SYS\claude" } } catch {}
  Info "Je n'ai pas pu installer l'outil qui relie Clap à ton compte Claude : je me sers de celui de ton ordinateur."
}
elseif ($codeNpm) { $script:conseil = "internet"; throw "Claude Code ne s'installe pas" }
else { Info "L'outil qui relie Clap à ton compte Claude est installé, mais il ne répond pas à ma vérification (code $cl). Si la connexion à ton compte Claude ne marche pas dans Clap, écris-nous à shortsclap@gmail.com." }

# ——— 6/6 La vérification et les icônes ———
Etape 6 "Vérification et icônes" "1 à 2 minutes"
& $py outils/comptes.py preparer | Out-Null; Ok "Ton premier compte"
Info "Vérification du moteur vidéo (une vraie vidéo d'essai d'une seconde)…"
$pat = Patience ""
try { & $py outils/moteur.py --reparer | Out-Null; $code = $LASTEXITCODE } finally { FinPatience $pat }
if ($code) { Info "Le moteur vidéo n'est pas encore prêt : Clap finira de le réparer tout seul à son ouverture, et ne paiera aucune voix avant." } else { Ok "Moteur vidéo vérifié (vidéo d'essai réussie)" }
# les icônes : Bureau, menu Démarrer (Clap s'ouvre sans fenêtre noire), et « Mes vidéos Clap » dans le dossier
try { & (Join-Path $CLAP "lanceurs\raccourcis.ps1") -Creer } catch { Info "Je n'ai pas pu créer les icônes de Clap ($($_.Exception.Message))." }
$sh = New-Object -ComObject WScript.Shell
New-Item -ItemType Directory -Force -Path "$CLAP\donnees\comptes" | Out-Null
try { $s = $sh.CreateShortcut((Join-Path $DEST "Mes vidéos Clap.lnk")); $s.TargetPath = Join-Path $CLAP "donnees\comptes"; $s.Description = "Tes chaînes et leurs vidéos"; $s.Save() } catch {}
# 3.29 : « OK » seulement pour les icônes qui existent vraiment (un Bureau protégé, par l'antivirus ou par OneDrive, les refuse)
$icBureau = $false; $icMenu = $false
try { $icBureau = Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath("Desktop")) "Clap.lnk"); $icMenu = Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath("Programs")) "Clap.lnk") } catch {}
if ($icBureau -and $icMenu) { Ok "Icône Clap sur le Bureau et dans le menu Démarrer" }
elseif ($icBureau) { Ok "Icône Clap sur le Bureau" }
elseif ($icMenu) { Ok "Icône Clap dans le menu Démarrer" }
else { Info "Pas d'icône Clap cette fois : pour ouvrir Clap, double-clique sur « Lancer Clap » dans le dossier $DEST" }
if (Test-Path (Join-Path $SYS "fenetre-clap\Clap.exe")) { Ok "La fenêtre de Clap (avec son icône dans la barre des tâches)" }
& $py outils/mise_a_jour.py --racine | Out-Null
& attrib.exe +h +s "$CLAP" | Out-Null
@{version = (Get-Content VERSION -Raw).Trim(); date = (Get-Date).ToString("s")} | ConvertTo-Json | Set-Content -Encoding UTF8 "$SYS\pret.json"
try { Stop-Transcript | Out-Null; Copy-Item $JOURNAL (Join-Path $CLAP "donnees\installation.log") -Force } catch {}

Write-Host ""
Write-Host "  C'est prêt : Clap s'ouvre dans sa fenêtre." -ForegroundColor Green
if ($icBureau -and $icMenu) { Write-Host "  La prochaine fois : l'icône Clap, sur le Bureau ou dans le menu Démarrer." }
elseif ($icBureau) { Write-Host "  La prochaine fois : l'icône Clap, sur le Bureau." }
elseif ($icMenu) { Write-Host "  La prochaine fois : l'icône Clap, dans le menu Démarrer." }
else { Write-Host "  La prochaine fois : « Lancer Clap », dans le dossier $DEST" }
try { Remove-Item -LiteralPath (Join-Path $env:LOCALAPPDATA "Clap\essais-installation.txt") -Force -ErrorAction SilentlyContinue } catch {}
LacherVerrou   # l'installation est finie : une autre peut commencer
# 3.29 : Clap s'ouvre d'abord, la question sur le dossier téléchargé vient ensuite. Avant, la question passait la première et
# pouvait s'ouvrir derrière les autres fenêtres : tant que personne n'y répondait, Clap ne s'ouvrait pas.
if (-not $SansLancer) {
  try { & (Join-Path $CLAP "lanceurs\lanceur.ps1") -Cache } catch { Info "Clap ne s'est pas ouvert tout seul : double-clique sur son icône (ou sur « Lancer Clap », dans le dossier $DEST)." }
  try { ProposerSuppression } catch { Info "Le dossier téléchargé est gardé : tu peux le supprimer quand tu veux, il ne sert plus." }
}
Start-Sleep -Seconds 8
exit 0
} catch {
  $err = $_; $msg = "$($err.Exception.Message)"
  try { FinPatience $pat } catch {}
  # 3.29 : le verrou est lâché tout de suite : « double-clique de nouveau » marche même si cette fenêtre reste ouverte
  LacherVerrou
  # 3.29 : dire ce qui bloque vraiment. Avant, toute erreur d'un téléchargement donnait « Vérifie ta connexion à Internet »,
  # même quand Internet marchait (un antivirus qui filtre, un site en panne), et le client recommençait sans fin. On regarde
  # donc si Internet répond ; et à partir du deuxième arrêt au même endroit pour la même raison, on ne dit plus de
  # recommencer : on dit de nous écrire.
  $genre = "autre"
  if ($script:conseil -eq "decompresser") { $genre = "decompresser" }
  elseif ($script:conseil -eq "disque") { $genre = "disque" }
  elseif ($script:conseil -eq "arm10") { $genre = "arm10" }
  elseif ($script:conseil -eq "runtime") { $genre = "runtime" }
  elseif ($script:conseil -eq "internet" -or $msg -match "réseau|network|remote|distant|connect|résoudre|resolve|SSL|TLS|timed out|délai") { $genre = "internet"; try { if (InternetRepond) { $genre = "filtre" } } catch {} }
  elseif ($msg -match "accès|access|denied|refusé|utilisé par un autre|being used") { $genre = "bloque" }
  # combien de fois de suite l'installation s'est arrêtée à cette étape, pour cette raison
  $fois = 1
  try {
    $dE = Join-Path $env:LOCALAPPDATA "Clap"; $fE = Join-Path $dE "essais-installation.txt"; $cle = "$script:etape|$genre"
    if (Test-Path -LiteralPath $fE) { $avantE = "$(Get-Content -LiteralPath $fE -Encoding UTF8 -Raw)".Trim() -split "`t"; if ($avantE.Count -eq 2 -and $avantE[0] -eq $cle) { $fois = [int]$avantE[1] + 1 } }
    New-Item -ItemType Directory -Force -Path $dE | Out-Null
    [IO.File]::WriteAllText($fE, "$cle`t$fois", (New-Object Text.UTF8Encoding $false))
  } catch {}
  $encore = "Double-clique de nouveau sur « Installer Clap » : je reprends où je me suis arrêté."
  Write-Host ""
  Write-Host "  Ça n'a pas marché à l'étape $script:etape." -ForegroundColor Red
  if ($genre -eq "decompresser") { Write-Host "  Décompresse d'abord le fichier téléchargé : clic droit sur le fichier .zip › « Extraire tout… », puis ouvre le dossier Clap et double-clique sur « Installer Clap »." }
  elseif ($genre -eq "disque") { Write-Host "  Il faut environ 2,5 Go libres sur ton disque ($msg). Fais de la place, puis double-clique de nouveau sur « Installer Clap »." }
  elseif ($genre -eq "arm10") { Write-Host "  Ton ordinateur a un processeur ARM et Windows 10 : Clap a besoin de Windows 11 sur ce type d'ordinateur. Mets Windows à jour (Paramètres › Windows Update), puis double-clique de nouveau sur « Installer Clap »." }
  elseif ($genre -eq "runtime") {
    Write-Host "  Il manque à ton Windows un composant de Microsoft dont la transcription a besoin, et je n'ai pas pu le poser moi-même."
    Write-Host "  Installe-le : ouvre cette adresse dans ton navigateur, lance le fichier téléchargé, puis double-clique de nouveau sur « Installer Clap »."
    Write-Host "      https://aka.ms/vs/17/release/vc_redist.x64.exe"
  }
  elseif ($genre -eq "internet") { Write-Host "  Vérifie ta connexion à Internet, puis double-clique de nouveau sur « Installer Clap » : je reprends où je me suis arrêté." }
  elseif ($fois -ge 2) {
    Write-Host "  C'est la $($fois)e fois que l'installation s'arrête ici : recommencer ne suffira pas."
    if ($genre -eq "filtre") { Write-Host "  Ta connexion à Internet marche : c'est sans doute ton antivirus, ou le réseau où tu es (entreprise, école, hôtel), qui bloque un téléchargement." }
    elseif ($genre -eq "bloque") { Write-Host "  Un fichier reste bloqué (souvent par l'antivirus, ou par OneDrive)." }
    Write-Host "  Écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre et le fichier $JOURNAL : on te dit quoi faire." -ForegroundColor Yellow
  }
  elseif ($genre -eq "filtre") {
    Write-Host "  Ta connexion à Internet marche, mais un téléchargement n'est pas passé : le site ne répondait pas, ou ton antivirus l'a bloqué."
    Write-Host "  $encore"
  }
  elseif ($genre -eq "bloque") { Write-Host "  Un fichier est bloqué (souvent par l'antivirus, ou par OneDrive). Attends une minute, puis double-clique de nouveau sur « Installer Clap » : je reprends où je me suis arrêté." }
  else { Write-Host "  $encore" }
  if (-not ($fois -ge 2 -and ($genre -eq "filtre" -or $genre -eq "bloque" -or $genre -eq "autre"))) {
    Write-Host "  Si ça recommence, écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre et le fichier $JOURNAL" -ForegroundColor Gray
  }
  Write-Host "  (Détail : $msg)" -ForegroundColor DarkGray
  # pour le support : ces lignes sont aussi dans le fichier du journal (elles sont écrites avant de le fermer)
  try {
    $vC = ""; try { $vC = (Get-Content -LiteralPath (Join-Path $SRC "VERSION") -Raw).Trim() } catch {}
    $os = [Environment]::OSVersion.Version
    Write-Host "  (Pour le support : Clap $vC, ligne $($err.InvocationInfo.ScriptLineNumber), essai $fois, Windows $($os.Major).$($os.Minor).$($os.Build)$(if ($SUR_ARM) { ' ARM' }), raison « $genre »)" -ForegroundColor DarkGray
  } catch {}
  try { Stop-Transcript | Out-Null } catch {}
  Write-Host ""
  Read-Host "Appuie sur Entrée pour fermer" | Out-Null
  exit 1
}
