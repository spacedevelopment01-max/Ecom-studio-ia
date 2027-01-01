# Installe Clap sous Windows, tout seul : rien à installer avant, aucune question, aucun droit d'administrateur.
# Lancé par « Installer Clap » (ou par « Lancer Clap » quand il manque quelque chose). On peut le relancer sans risque :
# ce qui est déjà là est gardé, et il reprend où il s'était arrêté.
# Depuis 2.33, « Installer Clap » contient tout Clap : il sort son archive dans un dossier temporaire et lance ce fichier depuis
# là (CLAP_PAQUET = le chemin de « Installer Clap », dans le dossier téléchargé). Clap est installé dans le dossier de
# l'utilisateur (C:\Users\<toi>\Clap) : hors de OneDrive et des Téléchargements, il ne bouge plus ; à la fin, l'installation
# propose de mettre le dossier téléchargé à la corbeille. Ce qu'il télécharge (Node, Python, Git, Claude Code, la transcription)
# va dans .clap\systeme. 3.29 : Clap a toujours ses outils à lui (Node, Python, Git, Claude Code), en 64 bits ; ceux qui
# traînent déjà sur l'ordinateur ne servent plus qu'en secours, quand celui de Clap ne peut pas être téléchargé (comme avant).
#   -Outils : (3.29) lancé par « Lancer Clap » sur un Clap déjà installé qui n'a pas encore tous ses outils à lui (un Clap
#             mis à jour depuis Clap, par exemple de 3.28 à 3.29) : pose seulement Node, Git, Claude Code, le composant de
#             Microsoft et les raccourcis FFmpeg, pendant que Clap tourne. Ne touche ni au code de Clap ni aux données, ne
#             ferme pas Clap, ne pose aucune question et ne laisse jamais une fenêtre en attente. Codes de sortie de ce
#             fichier : 0 = fini ; 3 = arrêt déjà expliqué dans la fenêtre ; 4 = (-Outils) pas fini, à retenter un autre jour.
param([switch]$SansLancer, [switch]$Outils)
$ErrorActionPreference = "Stop"
# 3.29 : sur certains ordinateurs, Windows ne laisse tourner que les programmes signés (le « Contrôle intelligent des
# applications » de Windows 11, ou une règle d'entreprise) : PowerShell passe alors en mode restreint, où presque tout ce
# que fait ce fichier est refusé. Avant, l'installation s'arrêtait sur un conseil sans rapport (« libère de la place »), sans
# fin. On le dit donc tout de suite, avant la première ligne que ce mode refuse (rien, au-dessus, n'appelle .NET).
$modeLangage = "$($ExecutionContext.SessionState.LanguageMode)"
if ($modeLangage -and $modeLangage -ne "FullLanguage") {
  if ($Outils) { exit 4 }
  Write-Host ""
  Write-Host "  Windows bloque sur cet ordinateur les programmes qui n'ont pas de signature reconnue, et Clap en fait partie :" -ForegroundColor Yellow
  Write-Host "  il ne peut pas s'installer ici pour l'instant." -ForegroundColor Yellow
  Write-Host "  C'est une protection de Windows 11 (le « Contrôle intelligent des applications »), ou une règle de ton entreprise ou de ton école."
  Write-Host ""
  Write-Host "  - Sur ton ordinateur personnel : ouvre « Sécurité Windows », puis « Contrôle des applications et du navigateur »,"
  Write-Host "    puis les paramètres du « Contrôle intelligent des applications », et choisis « Désactivé ». Ensuite, double-clique"
  Write-Host "    de nouveau sur « Installer Clap ». À savoir avant de le faire : Windows ne permet pas toujours de le rallumer ensuite."
  Write-Host "  - Sur un ordinateur d'entreprise ou d'école : seule la personne qui s'en occupe peut autoriser Clap ;"
  Write-Host "    sinon, installe Clap sur un ordinateur personnel."
  Write-Host ""
  Write-Host "  Une question ? Écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre."
  Write-Host ""
  Read-Host "Appuie sur Entrée pour fermer" | Out-Null
  exit 3
}
# une installation d'avant 2.32 (tout à la racine du dossier) : le lanceur la range d'abord dans « .clap », puis relance l'installation
if ((Split-Path -Leaf $PSScriptRoot) -ne ".clap" -and (Test-Path (Join-Path $PSScriptRoot "app\serveur.mjs")) -and (Test-Path (Join-Path $PSScriptRoot "lanceurs\lanceur.ps1"))) {
  & (Join-Path $PSScriptRoot "lanceurs\lanceur.ps1"); exit $LASTEXITCODE
}
# le dossier où l'utilisateur a décompressé Clap (« Installer Clap » autonome) : il ne sert plus après l'installation
$PAQUET = $null
if ($env:CLAP_PAQUET) { try { $PAQUET = Split-Path -Parent ([IO.Path]::GetFullPath($env:CLAP_PAQUET)) } catch {} }
Remove-Item Env:CLAP_PAQUET, Env:CLAP_TEMP -ErrorAction SilentlyContinue   # Clap, lancé à la fin, n'en hérite pas
# 3.29 : quand c'est l'icône de Clap (ou « Lancer Clap ») qui répare une installation, il n'y a plus d'« Installer Clap » : le
# client l'a mis à la corbeille avec le dossier téléchargé. On ne le cite donc que s'il est là.
$relance = "rouvre Clap (ou double-clique sur « Lancer Clap », dans le dossier de Clap)"; $relanceMaj = "Rouvre Clap (ou double-clique sur « Lancer Clap », dans le dossier de Clap)"
try { if ($PAQUET -and (Test-Path -LiteralPath (Join-Path $PAQUET "Installer Clap.bat"))) { $relance = "double-clique de nouveau sur « Installer Clap »"; $relanceMaj = "Double-clique de nouveau sur « Installer Clap »" } } catch {}
$ProgressPreference = "SilentlyContinue"
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls13 } catch { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 }
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $Host.UI.RawUI.WindowTitle = $(if ($Outils) { "Clap : mise à niveau" } else { "Installation de Clap" }) } catch {}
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
    if ($Outils) { exit 4 }   # une installation est en cours : la mise à niveau attendra un autre jour, sans rien demander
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
function Etape($n, $titre, $duree) {
  $script:etape = "$n/6 ($titre)"; $script:conseil = ""
  if ($Outils) { return }   # la mise à niveau des outils n'affiche pas les six étapes de l'installation
  Write-Host ""; Write-Host "$n/6  $titre" -ForegroundColor Yellow -NoNewline; if ($duree) { Write-Host "   ($duree)" -ForegroundColor DarkGray } else { Write-Host "" }
}
function Ok($t) { Write-Host "     [OK] $t" -ForegroundColor Green }
function Info($t) { Write-Host "     $t" -ForegroundColor Gray }
function Existe($c) { return [bool](Get-Command $c -ErrorAction SilentlyContinue) }
# 3.29 : pendant un téléchargement, une ligne toutes les 30 secondes dit où il en est (voir Patience, plus bas) : Node, Git ou
# le modèle de transcription arrivaient sans un mot, et la fenêtre semblait plantée sur une connexion lente.
function Telecharger($url, $dest) {
  $suivi = Patience $dest
  try {
    for ($i = 1; $i -le 3; $i++) { try { Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $dest; return } catch { if ($i -eq 3) { $script:conseil = "internet"; throw } ; Start-Sleep -Seconds (3 * $i) } }
  } finally { FinPatience $suivi }
}
function Somme($f) { return (Get-FileHash -Algorithm SHA256 $f).Hash.ToLower() }
function Pareil($a, $b) { try { return ([IO.Path]::GetFullPath($a).TrimEnd('\') -ieq [IO.Path]::GetFullPath($b).TrimEnd('\')) } catch { return $false } }
# « $chemin » est-il « $dossier » ou dedans ? Comparaison sur les chemins réels (« . », « .. », barres en double ou à l'envers)
function Dedans($chemin, $dossier) {
  try {
    $s = [IO.Path]::DirectorySeparatorChar
    $d = [IO.Path]::GetFullPath($dossier).TrimEnd($s) + $s
    return (([IO.Path]::GetFullPath($chemin).TrimEnd($s) + $s).StartsWith($d, [StringComparison]::OrdinalIgnoreCase))
  } catch { return $false }
}
# 3.29 : la place libre sur le disque d'un dossier, en octets ($null si on ne peut pas la lire). Mesurée avant de commencer,
# puis de nouveau quand quelque chose échoue : un disque plein en route était annoncé comme un blocage de l'antivirus.
function PlaceLibre([string]$chemin) {
  try { return [long](Get-PSDrive -Name ([IO.Path]::GetPathRoot([IO.Path]::GetFullPath($chemin)).Substring(0, 1)) -ErrorAction Stop).Free } catch { return $null }
}
# la place qu'il faut : 5 Go pour une première installation (tout Clap, ses outils, le modèle de transcription, le moteur
# vidéo et de quoi travailler), 1,5 Go pour réparer ou compléter un Clap déjà installé. Une installation reprise après un
# arrêt a déjà une partie de ces 5 Go sur le disque ($dejaLa) : elle n'est pas redemandée.
function PlaceVoulue([bool]$dejaInstalle, [long]$dejaLa = 0) {
  if ($dejaInstalle) { return [long]1.5GB }
  return [long][math]::Max(1.5GB, 5GB - $dejaLa)
}
function TailleDossier([string]$d) {
  $t = [long]0
  try { Get-ChildItem -LiteralPath $d -Recurse -File -Force -ErrorAction SilentlyContinue | ForEach-Object { $t += $_.Length } } catch {}
  return $t
}
function EnGo($octets) { return (("{0:0.0}" -f ($octets / 1GB)).Replace(".", ",") -replace ",0$", "") }
# 3.29 : ce qui a vraiment arrêté l'installation, d'après le conseil noté par l'étape, le message et la place qui reste.
# Le disque plein passe avant tout le reste : pendant un téléchargement, il ressemble à une panne d'Internet.
#   "disque" "decompresser" "arm10" "runtime" : une cause sûre, avec sa solution
#   "internet" : Internet ne répond pas ; "filtre" : Internet répond, mais un téléchargement n'est pas passé
#   "bloque" : un fichier tenu par un autre programme ; "autre" : le reste
function GenreEchec([string]$conseil, [string]$msg, $libre) {
  if ($conseil -eq "decompresser" -or $conseil -eq "arm10") { return $conseil }
  if ($conseil -eq "disque" -or ($null -ne $libre -and $libre -lt 500MB) -or $msg -match "ENOSPC|no space left|not enough space|disk full|disk is full|espace insuffisant|pas assez d'espace|disque (est )?plein") { return "disque" }
  if ($conseil -eq "runtime") { return "runtime" }
  if ($conseil -eq "internet" -or $msg -match "réseau|network|remote|distant|connect|résoudre|resolve|SSL|TLS|timed out|délai") {
    try { if (InternetRepond) { return "filtre" } } catch {}
    return "internet"
  }
  if ($msg -match "accès|access|denied|refusé|utilisé par un autre|en cours d'utilisation|being used") { return "bloque" }
  return "autre"
}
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
# 3.33 : arrête un programme et ceux qu'il a lancés. « taskkill /T » suit les numéros, que Windows redonne à d'autres programmes :
# il pouvait arrêter un Clap ouvert, ou un autre logiciel. Un programme né avant son « parent » n'est pas son enfant.
function ArreterArbre([int]$id) {
  try {
    $tous = @(Get-CimInstance Win32_Process -ErrorAction Stop | Select-Object ProcessId, ParentProcessId, CreationDate)
    $file = @($tous | Where-Object { $_.ProcessId -eq $id }); $L = @()
    while ($file.Count) {
      $x = $file[0]; $file = @($file | Select-Object -Skip 1); $L += [int]$x.ProcessId
      $file += @($tous | Where-Object { $_.ParentProcessId -eq $x.ProcessId -and $_.ProcessId -ne $id -and $L -notcontains [int]$_.ProcessId -and $_.CreationDate -and $_.CreationDate -ge $x.CreationDate })
    }
    foreach ($n in $L) { Stop-Process -Id $n -Force -ErrorAction SilentlyContinue }
  } catch {}
  Stop-Process -Id $id -Force -ErrorAction SilentlyContinue
}
# lance un programme sans rien afficher, avec un temps limite : rend son code (0 = il marche), -1 s'il ne se lance pas,
# -2 s'il n'a pas répondu à temps (il est alors arrêté, avec tout ce qu'il a lancé)
function Essai([string]$exe, [string]$arguments, [int]$secondes) {
  $ErrorActionPreference = "Continue"
  try {
    $p = Start-Process -FilePath $exe -ArgumentList $arguments -WindowStyle Hidden -PassThru -ErrorAction Stop
    $null = $p.Handle   # sans cela, Windows PowerShell oublie le code de sortie
    if (-not $p.WaitForExit($secondes * 1000)) { ArreterArbre $p.Id; return -2 }
    return [int]$p.ExitCode
  } catch { return -1 }
}
# 3.29 : pendant une étape longue et muette (les pièces du moteur vidéo, le modèle de transcription…), une ligne toutes les
# 30 secondes dit que l'installation avance encore : sur une connexion lente, on croyait la fenêtre plantée et on la fermait.
# Un petit fil à part écrit ces lignes ; l'étape elle-même est lancée exactement comme avant. Avec un dossier, la ligne dit
# aussi combien de Mo y sont arrivés (un dossier, ou le fichier qu'on télécharge). Si ce fil ne peut pas démarrer, rien ne change.
function Patience([string]$dossier, [int]$pas = 30) {
  try {
    $etat = [hashtable]::Synchronized(@{ fini = $false; dossier = $dossier; pas = $pas; debut = (Get-Date) })
    $fil = [powershell]::Create()
    [void]$fil.AddScript({
      param($etat)
      # la taille d'un dossier (tout ce qu'il contient) ou d'un fichier en train d'arriver
      function Taille($d) {
        try { if ([IO.File]::Exists($d)) { return [long](New-Object IO.FileInfo($d)).Length } } catch {}
        $t = [long]0; try { foreach ($f in [IO.Directory]::GetFiles($d, "*", [IO.SearchOption]::AllDirectories)) { try { $t += (New-Object IO.FileInfo($f)).Length } catch {} } } catch {}; return $t
      }
      # « 30 s », « 1 min », « 1 min 30 s » : le dernier palier franchi après $s secondes
      function Depuis([double]$s, [int]$pas) {
        $t = [int]([math]::Floor($s / $pas) * $pas); $min = [int][math]::Floor($t / 60); $reste = $t % 60; $m = ""
        if ($min -gt 0) { $m = "$min min" }; if ($min -gt 0 -and $reste) { $m += " " }; if ($reste) { $m += "$reste s" }
        return $m
      }
      $depart = [long]0; if ($etat.dossier) { $depart = Taille $etat.dossier }
      $prochain = $etat.pas; $lignes = 0
      while (-not $etat.fini) {
        Start-Sleep -Milliseconds 400
        $s = ((Get-Date) - $etat.debut).TotalSeconds
        if ($etat.fini -or $s -lt $prochain) { continue }
        $ligne = "     … toujours en cours (depuis " + (Depuis $s $etat.pas)
        # 3.29 : le palier suivant part de l'heure qu'il est. Avant, il avançait de 30 secondes par ligne : après une mise en
        # veille d'une heure, 120 lignes sortaient d'un coup, chacune avec une durée fausse, puis plus rien après 1 h 30.
        $prochain = [math]::Floor($s / $etat.pas) * $etat.pas + $etat.pas
        if ($etat.dossier) { $mo = [int][math]::Floor(((Taille $etat.dossier) - $depart) / 1MB); if ($mo -gt 0) { $ligne += ", $mo Mo reçus" } }
        if (-not $etat.fini) { [Console]::WriteLine($ligne + ") : laisse cette fenêtre ouverte."); $lignes++ }
        if ($lignes -ge 720) { break }   # six heures de lignes : on se tait, l'étape continue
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
  # 3.29 : un certificat que Windows a rangé parmi les « non autorisés » n'est jamais donné à Node, même s'il est aussi
  # resté dans les certificats de confiance (Windows, lui, le refuse)
  $interdits = @{}
  foreach ($magasin in "Cert:\LocalMachine\Disallowed", "Cert:\CurrentUser\Disallowed") {
    foreach ($c in @(Get-ChildItem -Path $magasin -ErrorAction SilentlyContinue)) { try { if ($c.Thumbprint) { $interdits[$c.Thumbprint] = $true } } catch {} }
  }
  foreach ($magasin in "Cert:\LocalMachine\Root", "Cert:\CurrentUser\Root") {
    foreach ($c in @(Get-ChildItem -Path $magasin -ErrorAction SilentlyContinue)) {
      try {
        if (-not $c.RawData -or $vus.ContainsKey($c.Thumbprint) -or $interdits.ContainsKey($c.Thumbprint) -or $c.NotAfter -lt $maintenant -or $c.NotBefore -gt $maintenant) { continue }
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
# 3.35 : l'outil qui relie Clap à ton compte Claude ne sait pas ouvrir un fichier dont le chemin porte un accent (un nom
# d'utilisateur Windows comme « Société ») : il écartait ces certificats (« Ignoring extra certs … No such file or directory »),
# et un antivirus qui inspecte les connexions bloquait alors tout travail. Il reçoit le nom court de Windows, sans accent, du
# même fichier ; sur un disque sans noms courts, une copie rangée dans ProgramData, à toi, et relue avant de servir.
function NomCourt([string]$f) { return (New-Object -ComObject Scripting.FileSystemObject).GetFile($f).ShortPath }
function EstAMoi([string]$f) {
  $p = (Get-Acl -LiteralPath $f).GetOwner([Security.Principal.SecurityIdentifier]).Value
  return ($p -eq [Security.Principal.WindowsIdentity]::GetCurrent().User.Value -or $p -eq "S-1-5-32-544")
}
function CheminSansAccent([string]$f) {
  if ($f -notmatch '[^\x20-\x7E]') { return $f }
  try { $court = NomCourt $f; if ($court -and $court -notmatch '[^\x20-\x7E]' -and (Test-Path -LiteralPath $court)) { return $court } } catch {}
  try {
    $octets = [IO.File]::ReadAllBytes($f); $dossier = Join-Path $env:ProgramData "Clap"
    New-Item -ItemType Directory -Force -Path $dossier -ErrorAction Stop | Out-Null
    $h = -join ([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($f))[0..7] | ForEach-Object { $_.ToString("x2") })
    $copie = Join-Path $dossier "racines-$h.pem"
    # un fichier déjà là qui n'est pas à toi n'est ni écrit ni lu : un autre compte de l'ordinateur aurait pu l'y mettre
    if ((Test-Path -LiteralPath $copie) -and -not (EstAMoi $copie)) { return $f }
    [IO.File]::WriteAllBytes($copie, $octets)
    if ((EstAMoi $copie) -and [Convert]::ToBase64String([IO.File]::ReadAllBytes($copie)) -eq [Convert]::ToBase64String($octets)) { return $copie }
  } catch {}
  return $f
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
  # 3.29 : « Installer Clap » lancé depuis l'aperçu du fichier .zip, sans l'extraire : Windows l'a sorti dans son dossier
  # temporaire, qu'il vide lui-même. On ne propose pas de mettre ce dossier-là à la corbeille.
  if ($env:TEMP -and (Dedans $cible $env:TEMP)) { return }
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

# 3.29 : la « génération » des outils de Clap, notée dans systeme\pret.json (« outils ») quand Clap a bien tous ses outils à
# lui : Node, Git, Claude Code, le composant de Microsoft et les raccourcis FFmpeg. « Lancer Clap » la compare à la sienne :
# un Clap mis à jour depuis Clap (de 3.28 à 3.29) n'a pas ce numéro, et reçoit alors ses outils (installer.ps1 -Outils).
# À augmenter, ici et dans lanceur.ps1, chaque fois qu'un outil s'ajoute à cette liste.
$GENERATION_OUTILS = 1
# la trace d'une mise à niveau en cours (systeme\outils-en-cours.txt) : les outils de Clap (« git », « claude ») qui n'étaient
# pas là avant elle et qu'elle n'a pas encore vérifiés. Si elle s'arrête en route (fenêtre fermée, ordinateur éteint), ces
# dossiers à moitié faits sont retirés : Clap retrouve les outils de l'ordinateur, exactement comme avant. Jamais un autre
# dossier que ces deux-là. (La même fonction est dans lanceur.ps1.)
function RetirerInacheves([string]$sys) {
  $f = Join-Path $sys "outils-en-cours.txt"
  if (-not (Test-Path -LiteralPath $f)) { return }
  $reste = $false
  foreach ($l in @(Get-Content -LiteralPath $f -ErrorAction SilentlyContinue)) {
    $n = "$l".Trim()
    if ($n -ne "git" -and $n -ne "claude") { continue }
    $d = Join-Path $sys $n
    if (Test-Path -LiteralPath $d) { try { Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction Stop } catch {}; if (Test-Path -LiteralPath $d) { $reste = $true } }
  }
  if (-not $reste) { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue }
}
function NoterInacheves([string]$sys, [string[]]$noms) {
  $f = Join-Path $sys "outils-en-cours.txt"
  try { if ($noms.Count -gt 0) { Set-Content -LiteralPath $f -Value $noms -Encoding ASCII } else { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue } } catch {}
}
# le carnet des essais de la mise à niveau (systeme\outils-essai.txt : le jour du dernier essai, puis leur nombre), lu par
# « Lancer Clap » : jamais deux essais le même jour, et une fois par semaine seulement après trois essais ratés
function CompterEssaiOutils([string]$sys) {
  $f = Join-Path $sys "outils-essai.txt"; $n = 0
  try { $l = "$(Get-Content -LiteralPath $f -Raw -ErrorAction Stop)".Trim() -split "`t"; if ($l.Count -ge 2) { $n = [int]$l[1] } } catch { $n = 0 }
  try { Set-Content -LiteralPath $f -Value ((Get-Date).ToString("yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture) + "`t" + ($n + 1)) -Encoding ASCII } catch {}
}
# écrit la génération des outils dans pret.json, sans changer la version ni la date de l'installation
function NoterGeneration([string]$sys, [int]$generation) {
  $f = Join-Path $sys "pret.json"; $v = ""; $d = ""
  try { $j = Get-Content -LiteralPath $f -Raw -Encoding UTF8 | ConvertFrom-Json; $v = "$($j.version)"; if ($j.date -is [datetime]) { $d = $j.date.ToString("s") } else { $d = "$($j.date)" } } catch {}
  @{version = $v; date = $d; outils = $generation} | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath "$f.tmp"
  Move-Item -Force -LiteralPath "$f.tmp" -Destination $f
}
# la mise à niveau des outils n'a pas pu finir : elle ne demande rien et ne laisse aucune fenêtre en attente. Clap marche
# comme avant, et « Lancer Clap » réessaiera un autre jour. Ce qu'elle avait commencé à poser sans le finir est retiré.
function EchecOutils([string]$genre, [string]$msg, [string]$sys) {
  try { if ($sys) { RetirerInacheves $sys } } catch {}
  $raisons = @{ disque = " : il reste trop peu de place sur ton disque"; internet = " : Internet ne répond pas"; filtre = " : un téléchargement n'est pas passé"; bloque = " : un fichier est tenu par un autre programme" }
  $raison = ""; if ($raisons.ContainsKey($genre)) { $raison = $raisons[$genre] }
  Write-Host ""
  Write-Host "  Je n'ai pas pu finir cette fois$raison."
  Write-Host "  Ce n'est pas grave : Clap marche comme avant, et je réessaierai un autre jour. Cette fenêtre se ferme toute seule."
  Write-Host "  (Détail : $msg)" -ForegroundColor DarkGray
  try { Stop-Transcript | Out-Null } catch {}
  Start-Sleep -Seconds 8
  exit 4
}

try {
Write-Host ""
if ($Outils) {
  Write-Host "  CLAP · mise à niveau" -ForegroundColor Yellow
  Write-Host "  Clap a maintenant ses outils à lui, pour ne plus dépendre de ceux de ton ordinateur : je les installe."
  Write-Host "  Quelques minutes, selon ta connexion. Tu peux te servir de Clap pendant ce temps : cette fenêtre se ferme toute seule."
  $script:etape = "la mise à niveau des outils"
  # 3.29 : au démarrage de l'ordinateur, le Wi-Fi n'est souvent pas encore là, et le seul essai du jour était perdu : on attend
  # Internet (dix minutes au plus, comme sur Mac) avant de renoncer. Rien n'attend cette fenêtre : Clap est déjà ouvert.
  $internet = InternetRepond
  for ($i = 0; -not $internet -and $i -lt 5; $i++) {
    if ($i -eq 0) { Write-Host "  Internet ne répond pas encore : j'attends un peu (dix minutes au plus)." }
    Start-Sleep -Seconds 100; $internet = InternetRepond
  }
  if (-not $internet) { $script:conseil = "internet"; throw "Internet ne répond pas pour l'instant" }
  CompterEssaiOutils (Join-Path $SRC "systeme")   # l'essai commence vraiment : il compte
} else {
  Write-Host "  CLAP · installation" -ForegroundColor Yellow
  Write-Host "  10 à 30 minutes la première fois, selon ta connexion (plus de 1 Go à télécharger). Laisse cette fenêtre ouverte : je m'occupe de tout."
}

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
if (-not $Outils -and (PortClap)) {
  Info "Je ferme le Clap ouvert le temps de l'installation…"
  try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 -Method Post -Uri "http://127.0.0.1:4317/api/quitter" | Out-Null } catch {}
  for ($i = 0; $i -lt 40 -and (PortClap); $i++) { Start-Sleep -Milliseconds 500 }
  if (PortClap) {
    try { Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like "*serveur.mjs*--chef*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } } catch {}
    for ($i = 0; $i -lt 20 -and (PortClap); $i++) { Start-Sleep -Milliseconds 500 }
  }
}
# 3.29 : la place sur le disque. Avant : 2,5 Go demandés, une seule fois, et rien du tout pour un Clap déjà installé (qui
# télécharge pourtant, depuis 3.29, son Node, son Git et son Claude Code) : le disque se remplissait en route, et l'arrêt
# était mis sur le compte de l'antivirus ou d'Internet. Voir PlaceVoulue ; la place est mesurée de nouveau à chaque arrêt.
$dejaInstalle = Test-Path (Join-Path $CLAP "systeme\pret.json")
$libre = PlaceLibre $DEST
$dejaLa = [long]0
if ($null -ne $libre -and -not $dejaInstalle -and $libre -lt 5GB -and (Test-Path (Join-Path $CLAP "systeme"))) { $dejaLa = TailleDossier $CLAP }   # une installation reprise
$voulue = PlaceVoulue $dejaInstalle $dejaLa
if ($null -ne $libre -and $libre -lt $voulue) { $script:conseil = "disque"; $script:placeDite = "il reste $(EnGo $libre) Go libres, et il en faut environ $(EnGo $voulue)"; throw $script:placeDite }
if (-not (Pareil $DEST $SRC_CLIENT)) {
  Info "Je range Clap dans $DEST"
  New-Item -ItemType Directory -Force -Path $CLAP | Out-Null
  & attrib.exe +h +s "$CLAP" | Out-Null   # caché dès sa création
  # 3.29 : la liste des fichiers du Clap déjà là (elle sert, après la copie, à retirer ceux que la nouvelle version n'a plus)
  $avant = @(); try { $f = Join-Path $CLAP ".fichiers"; if (Test-Path -LiteralPath $f) { $avant = @([IO.File]::ReadAllLines($f, [Text.Encoding]::UTF8)) } } catch { $avant = @() }
  # le code : remplacé ; tes données (si Clap était déjà là) : jamais écrasées. /IS /IT : TOUT fichier est recopié, même de
  # même taille et de même date que l'ancien (les paquets donnent la même date à tous leurs fichiers : sans eux, un fichier
  # modifié sans changer de taille, comme VERSION « 2.37 » → « 2.71 », n'était jamais remplacé ; vu le 3 décembre 2026)
  $pat = Patience ""
  try { & robocopy.exe "$SRC" "$CLAP" /E /IS /IT /XD "$SRC\donnees" "$SRC\systeme" /NFL /NDL /NJH /NJS /NP /R:2 /W:1 | Out-Null; $codeCopie = $LASTEXITCODE } finally { FinPatience $pat }
  if ($codeCopie -ge 8) { throw "la copie de Clap n'a pas marché (code $codeCopie)" }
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
        $w = $r -replace '/', '\'
        if (Test-Path -LiteralPath (Join-Path $SRC $w)) { continue }
        $ici = Join-Path $CLAP $w
        if (-not [IO.Path]::GetFullPath($ici).StartsWith($racine, [StringComparison]::OrdinalIgnoreCase)) { continue }
        # 3.29 : les dossiers jamais touchés se reconnaissent sur le chemin réel du fichier, pas sur la ligne telle qu'elle
        # est écrite : « ./donnees/… », « /donnees/… » ou « donnees//… » passaient à côté de la protection
        $reel = [IO.Path]::GetFullPath($ici).Substring($racine.Length) -replace '\\', '/'
        if (-not $reel -or $apres.ContainsKey($reel)) { continue }
        $protege = $false; foreach ($g in $garder) { if ($reel -ieq $g.TrimEnd('/') -or $reel.StartsWith($g, [StringComparison]::OrdinalIgnoreCase)) { $protege = $true } }
        if ($protege) { continue }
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
if (-not $Outils) { try { Debloquer $DEST } catch {} }   # la mise à niveau ne parcourt pas tes données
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
if not defined NODE_EXTRA_CA_CERTS if exist "%S%racines.pem" for %%I in ("%S%racines.pem") do set "NODE_EXTRA_CA_CERTS=%%~fsI"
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
  if (-not $dejaRegle -and (Test-Path -LiteralPath "$SYS\racines.pem") -and (Get-Item -LiteralPath "$SYS\racines.pem").Length -gt 0) { $env:NODE_EXTRA_CA_CERTS = CheminSansAccent "$SYS\racines.pem" }
} catch {}
if (Test-Path -LiteralPath "$SYS\certificats-windows.txt") { $env:UV_SYSTEM_CERTS = "1" }
if (-not $Outils) { Ok "Clap $((Get-Content -LiteralPath (Join-Path $CLAP "VERSION") -Raw).Trim()) est rangé dans $DEST" }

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
# la mise à niveau des outils ne remplace jamais un Node de Clap déjà là : Clap tourne avec lui en ce moment
if ($Outils -and (Test-Path "$SYS\node\node.exe")) { }
elseif (-not (NodeDeClap)) {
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
    $pat = Patience ""
    try { Expand-Archive "$SYS\node.zip" "$SYS\node-tmp" -Force } finally { FinPatience $pat }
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
# 3.29 : uv est décompressé à côté, puis mis en place d'un coup (comme Node). Avant, il était décompressé sur place : une
# décompression coupée en route laissait un dossier « uv » incomplet, que l'installation suivante prenait pour bon.
function PoserUv {
  $script:conseil = "internet"
  $u = "https://github.com/astral-sh/uv/releases/latest/download/uv-x86_64-pc-windows-msvc.zip"
  Telecharger $u "$SYS\uv.zip"; Telecharger "$u.sha256" "$SYS\uv.sha"
  if ((Somme "$SYS\uv.zip") -ne ((Get-Content "$SYS\uv.sha" -Raw) -split "\s+")[0].ToLower()) { throw "le fichier de Python est abîmé" }
  if (Test-Path "$SYS\uv-tmp") { Remove-Item -Recurse -Force "$SYS\uv-tmp" }   # le reste d'une installation fermée en route
  Expand-Archive "$SYS\uv.zip" "$SYS\uv-tmp" -Force
  $sorti = "$SYS\uv-tmp"
  if (-not (Test-Path "$sorti\uv.exe")) {
    # rangé dans un sous-dossier de l'archive : c'est ce sous-dossier qui est mis en place
    $sous = @(Get-ChildItem "$SYS\uv-tmp" -Directory | Where-Object { Test-Path (Join-Path $_.FullName "uv.exe") }) | Select-Object -First 1
    if (-not $sous) { throw "le fichier de Python est incomplet" }
    $sorti = $sous.FullName
  }
  if (Test-Path "$SYS\uv") { Remove-Item -Recurse -Force "$SYS\uv" }
  Deplacer $sorti "$SYS\uv"
  Remove-Item -Recurse -Force "$SYS\uv-tmp", "$SYS\uv.zip", "$SYS\uv.sha" -ErrorAction SilentlyContinue
  $script:conseil = ""
}
if (-not $Outils) {   # la mise à niveau des outils ne touche pas au Python de Clap (« Lancer Clap » a vérifié qu'il répond)
$pyOk = $false
if (Test-Path $py) { try { & $py -c "import sys"; $pyOk = ($LASTEXITCODE -eq 0) } catch { $pyOk = $false } }
# 3.29 : un Python d'avant 3.29 qui n'est pas en 64 bits Intel/AMD (pris en version ARM, ou repris d'un Python 32 bits de
# l'ordinateur) ne peut pas recevoir la transcription : il est refait
if ($pyOk) { $pf = PlateformePython; if ($pf -and $pf -ne "win-amd64") { $pyOk = $false } }
# uv, toujours en 64 bits Intel/AMD (un uv ARM d'avant 3.29 irait chercher un Python ARM)
if ((Test-Path $uv) -and -not (Pour64 $uv)) { try { Remove-Item -Recurse -Force "$SYS\uv" } catch {} }
if (-not (Test-Path $uv)) {
  if (-not $pyOk) { Info "Python…" }
  PoserUv
} elseif (-not $pyOk) { Info "Python…" }
if (-not $pyOk) {
  if (Test-Path "$SYS\python") { Remove-Item -Recurse -Force "$SYS\python" }   # un Python déplacé ou abîmé : refait (rapide, rien n'est perdu)
  $script:conseil = "internet"
  # 3.29 : le Python de Clap, téléchargé pour lui dans systeme\pythons (UV_PYTHON_PREFERENCE=only-managed). Avant, un Python
  # 3.12 déjà installé sur l'ordinateur était repris : désinstallé ou mis à jour plus tard, Clap ne démarrait plus.
  $demande = "3.12"; if ($SUR_ARM) { $demande = "cpython-3.12-windows-x86_64-none" }
  $env:UV_PYTHON_PREFERENCE = "only-managed"
  $pat = Patience "$SYS\pythons"
  try {
    try { $code = Uv venv --quiet --python $demande "$SYS\python" } finally { Remove-Item Env:UV_PYTHON_PREFERENCE -ErrorAction SilentlyContinue }
  } finally { FinPatience $pat }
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
}

# ——— 3/6 La transcription de la voix ———
Etape 3 "La transcription de la voix" "2 à 5 minutes, environ 500 Mo la première fois"
if (-not $Outils) {
$script:conseil = "internet"
# 3.29 : numpy reste sous la version 2.4 : à partir de celle-ci, il s'arrête net (« Illegal instruction ») sur les processeurs
# anciens, et la transcription avec lui
$pat = Patience "$SYS\cache"
try { $code = Uv pip install --quiet --python $py faster-whisper "numpy<2.4" pillow truststore } finally { FinPatience $pat }
if ($code) { throw "les modules Python ne s'installent pas" }
}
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
    $script:runtimeOk = $true
  } catch { Info "Je n'ai pas pu poser les fichiers de Microsoft dont la transcription a besoin ($($_.Exception.Message))." }
  $script:conseil = $conseilAvant
  return , $poses
}
$dllWindows = Join-Path $env:SystemRoot "System32\msvcp140.dll"
$runtimePose = $null
$script:runtimeOk = (Test-Path -LiteralPath $dllWindows)   # Windows les a déjà, ou Clap a pu les poser (noté par PoserRuntime)
if (-not (Test-Path -LiteralPath $dllWindows)) { $runtimePose = PoserRuntime }   # un Windows sans ces fichiers : posés avant le premier essai
if (-not $Outils) {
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
}

# ——— 4/6 Le moteur vidéo ———
Etape 4 "Le moteur vidéo" "2 à 5 minutes"
if (-not $Outils) {
Push-Location moteur
# 3.29 : les pièces installées par un Node ARM d'avant 3.29 ne vont pas avec le Node 64 bits Intel/AMD : elles sont reprises
if ($script:nodeChange -and (Test-Path node_modules)) { try { & $env:ComSpec /d /c "rmdir /s /q node_modules" | Out-Null } catch {} }
$script:conseil = "internet"
# 3.29 : sur une connexion lente ou qui coupe, npm réessaie 5 fois (au lieu de 2) et attend 10 minutes une réponse (au lieu de 5)
$pat = Patience ""
try { npm install --silent --no-fund --no-audit --fetch-retries 5 --fetch-timeout 600000; $code = $LASTEXITCODE } finally { FinPatience $pat }
if ($code) { throw "les pièces du moteur vidéo ne s'installent pas" }
$script:conseil = ""
Ok "Remotion"
$pat = Patience (Join-Path (Get-Location).Path "node_modules\.remotion")
try { npx remotion browser ensure | Out-Null; $code = $LASTEXITCODE } finally { FinPatience $pat }
if ($code) { Info "Le navigateur de rendu n'a pas pu se télécharger : Clap le refera tout seul." } else { Ok "Navigateur de rendu" }
Pop-Location
}
# 3.29 : Clap se sert toujours du FFmpeg de son moteur vidéo, par ses raccourcis à lui (systeme\bin\ffmpeg.cmd et ffprobe.cmd).
# Avant, un FFmpeg déjà présent sur l'ordinateur était pris tel quel, sans même être lancé : une vieille version, une
# version 32 bits ou cassée, et les montages échouaient sans que la réparation puisse le remplacer.
# le dossier du moteur vidéo qui contient FFmpeg pour cet ordinateur ("" s'il n'y en a pas)
function Compositeur([string]$moteur) {
  $c = @(Get-ChildItem -LiteralPath (Join-Path $moteur "node_modules\@remotion") -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like "compositor-*" -and (Test-Path -LiteralPath (Join-Path $_.FullName "ffmpeg.exe")) } |
    Sort-Object { $_.Name -ne "compositor-win32-x64-msvc" }, Name) | Select-Object -First 1
  if ($c) { return $c.Name }
  return ""
}
# 3.29 : la version de cette pièce, lue dans package-lock.json sans le convertir en entier : ce fichier a une entrée au nom
# vide, que la conversion refuse, et l'installation s'arrêtait là au lieu de remettre la pièce. À défaut, la version du
# moteur de rendu déjà installé (elles vont toujours ensemble). "" si on ne trouve ni l'une ni l'autre.
function VersionCompositeur([string]$moteur) {
  $v = ""
  try { if ((Get-Content -LiteralPath (Join-Path $moteur "package-lock.json") -Raw) -match '"node_modules/@remotion/compositor-win32-x64-msvc":\s*\{\s*"version":\s*"([^"]+)"') { $v = $Matches[1] } } catch {}
  if (-not $v) {
    try {
      $paquet = Get-Content -LiteralPath (Join-Path $moteur "node_modules\@remotion\renderer\package.json") -Raw
      try { $v = "$(($paquet | ConvertFrom-Json).version)" } catch { $v = "" }
      if (-not $v -and $paquet -match '"name":\s*"@remotion/renderer",\s*"version":\s*"([^"]+)"') { $v = $Matches[1] }
    } catch {}
  }
  if ($v -notmatch '^[0-9]+\.[0-9]+\.[0-9]+[0-9A-Za-z.+-]*$') { return "" }
  return $v
}
function RaccourcisFfmpeg([string]$comp) {
  # un raccourci déjà bon n'est pas réécrit (pendant la mise à niveau des outils, Clap peut être en train de s'en servir)
  foreach ($n in "ffmpeg", "ffprobe") {
    $ligne = "@`"%~dp0..\..\moteur\node_modules\@remotion\$comp\$n.exe`" %*"; $deja = ""
    try { if (Test-Path -LiteralPath "$SYS\bin\$n.cmd") { $deja = "$(Get-Content -LiteralPath "$SYS\bin\$n.cmd" -Raw)".Trim() } } catch {}
    if ($deja -ne $ligne) { $ligne | Set-Content -Encoding ASCII "$SYS\bin\$n.cmd" }
  }
  # le même raccourci pour le terminal de Claude (Git Bash), qui ne lance pas un .cmd tapé sans son extension
  foreach ($n in "ffmpeg", "ffprobe") { $sh = '#!/bin/sh' + "`n" + 'D="$(cd "$(dirname "$0")/../.." && pwd)"' + "`n" + ('exec "$D/moteur/node_modules/@remotion/{0}/{1}.exe" "$@"' -f $comp, $n) + "`n"; [IO.File]::WriteAllText("$SYS\bin\$n", $sh, (New-Object Text.UTF8Encoding $false)) }
}
$comp = Compositeur "moteur"
if (-not $comp -and -not $Outils) {
  # un défaut connu de npm : la pièce propre à Windows (le compositeur, qui contient FFmpeg) n'est pas toujours installée
  $v = VersionCompositeur "moteur"
  if ($v) {
    Info "Il manque une pièce du moteur vidéo : je la remets…"
    $script:conseil = "internet"; $codeComp = 1
    Push-Location moteur
    $pat = Patience ""
    try { npm install --no-save --silent --no-fund --no-audit --fetch-retries 5 --fetch-timeout 600000 "@remotion/compositor-win32-x64-msvc@$v"; $codeComp = $LASTEXITCODE } finally { FinPatience $pat; Pop-Location }
    $comp = Compositeur "moteur"
    if ($comp -or -not $codeComp) { $script:conseil = "" }
  }
}
if ($comp) { RaccourcisFfmpeg $comp; Ok "FFmpeg (fourni par le moteur vidéo)" }
elseif (-not $Outils) { throw "le compositeur du moteur vidéo manque" }
if (-not $Outils) {
if (-not (Test-Path moteur/public/sons/pop.wav)) { Push-Location outils; & $py sons.py ../moteur/public/sons | Out-Null; & $py musique_marche.py ../moteur/public/sons/marche.wav 120 | Out-Null; Pop-Location }
if (-not (Test-Path moteur/public/musiques/liste.json)) { & $py outils/musiques.py moteur/public/musiques 120 | Out-Null }
if (-not ((Test-Path moteur/public/sons/vent.wav) -and (Test-Path moteur/public/sons/vagues.wav))) { & $py outils/ambiances.py moteur/public/sons | Out-Null }
New-Item -ItemType Directory -Force -Path donnees/musiques | Out-Null
Ok "Bruitages et 6 musiques"
}

# ——— 5/6 Claude Code (et Git, dont il a besoin sous Windows) ———
Etape 5 "Claude Code" "2 à 15 minutes selon ta connexion, environ 230 Mo la première fois"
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
    # 3.29 : jamais un programme qu'on ne peut pas contrôler. Avant, sans l'empreinte que GitHub donne avec le fichier, il
    # était téléchargé et lancé quand même. Sans elle, il n'est ni téléchargé ni lancé : l'installation réessaie la version
    # fixée, puis se sert du Git de l'ordinateur s'il y en a un, ou s'arrête en le disant.
    $attendue = ""; if ("$($a.digest)" -match '^sha256:([0-9a-fA-F]{64})$') { $attendue = $Matches[1].ToLower() }
    if (-not $attendue) { Remove-Item -LiteralPath $exe -Force -ErrorAction SilentlyContinue; throw "Git ne se télécharge pas (la version prévue n'est pas passée, et je ne peux pas contrôler celle que GitHub propose à la place)" }
    Telecharger $a.browser_download_url $exe
    if ((Somme $exe) -ne $attendue) { Remove-Item -LiteralPath $exe -Force -ErrorAction SilentlyContinue; throw "le fichier de Git est abîmé" }
  }
  $script:conseil = ""
  if (Test-Path "$SYS\git") { Remove-Item -Recurse -Force "$SYS\git" }   # le reste d'une décompression coupée
  $pat = Patience ""
  try { $p = Start-Process -Wait -PassThru -WindowStyle Hidden -FilePath $exe -ArgumentList "-o`"$SYS\git`"", "-y" } finally { FinPatience $pat }
  Remove-Item $exe
  if ($p.ExitCode) { throw "Git ne se décompresse pas (code $($p.ExitCode))" }
}
# la mise à niveau des outils note ce qui n'était pas là avant elle (voir RetirerInacheves)
# 3.29 : l'installation complète, elle, efface d'abord la trace d'une mise à niveau coupée en route (et ce qu'elle avait posé à
# moitié). Sinon la trace restait : à l'ouverture suivante, « Lancer Clap » retirait Git et l'outil de liaison tout neufs.
if (-not $Outils) { try { RetirerInacheves $SYS } catch {} }
$inacheves = @()
$git = GitDeClap
# Git : absent, ou là mais cassé (il va être refait) ; Claude Code : seulement s'il n'y a pas encore de dossier
if ($Outils) {
  if ($git -ne 0 -and $git -ne -2) { $inacheves += "git" }
  if (-not (Test-Path -LiteralPath "$SYS\claude")) { $inacheves += "claude" }
  NoterInacheves $SYS $inacheves
}
if ($git -ne 0 -and $git -ne -2) {
  Info "Git…"
  for ($essai = 1; $essai -le 2 -and $git -ne 0 -and $git -ne -2; $essai++) {
    if ($Outils -and $essai -gt 1) { break }   # la mise à niveau n'insiste pas : elle réessaiera un autre jour
    try { PoserGit; $git = GitDeClap; $erreurGit = $null } catch { $erreurGit = $_; $git = -1 }
  }
  if ($git -ne 0 -and $git -ne -2) {
    if (Existe git) {
      # comme avant 3.29 : le Git de l'ordinateur ; celui de Clap, incomplet, est retiré pour que rien ne s'en serve
      # (pendant la mise à niveau, seul un dossier qu'elle a créé est retiré : voir RetirerInacheves)
      if (-not $Outils) { try { if (Test-Path "$SYS\git") { Remove-Item -Recurse -Force "$SYS\git" } } catch {} }
      Info "Je n'ai pas pu installer le Git de Clap : je me sers de celui de ton ordinateur."
    }
    elseif ($erreurGit) { throw $erreurGit }
    else { Info "Git est installé mais ne répond pas à ma vérification : si Clap n'arrive pas à travailler, écris-nous à shortsclap@gmail.com." }
  }
}
$script:conseil = ""
if (Test-Path "$SYS\git\bin\bash.exe") { $env:CLAUDE_CODE_GIT_BASH_PATH = "$SYS\git\bin\bash.exe" }
if ($Outils -and ($git -eq 0 -or $git -eq -2)) { $inacheves = @($inacheves | Where-Object { $_ -ne "git" }); NoterInacheves $SYS $inacheves }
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
# pendant la mise à niveau, Clap tourne : s'il est lui-même en train de remettre cet outil (un dossier tout récent, encore
# sans son programme), on ne lance pas une seconde installation dans le même dossier ; on vérifiera un autre jour
$claudeOccupe = $false
if ($Outils -and $cl -ne 0 -and $cl -ne -2 -and (Test-Path -LiteralPath "$SYS\claude") -and -not (Test-Path -LiteralPath $claudeCmd)) {
  try { $claudeOccupe = ((Get-Item -LiteralPath "$SYS\claude").LastWriteTime -gt (Get-Date).AddMinutes(-30)) } catch {}
}
for ($essai = 1; $essai -le 2 -and $cl -ne 0 -and $cl -ne -2 -and -not $claudeOccupe; $essai++) {
  if ($Outils -and $essai -gt 1) { break }   # la mise à niveau n'insiste pas : elle réessaiera un autre jour
  $script:conseil = "internet"
  # 3.29 : la ligne qui patiente dit combien de Mo sont arrivés dans le dossier de l'outil (environ 160 Mo à télécharger)
  $pat = Patience "$SYS\claude"
  try {
    if ($essai -eq 1) { npm install -g --silent --no-fund --no-audit --fetch-retries 5 --fetch-timeout 600000 --prefix "$SYS\claude" "@anthropic-ai/claude-code"; $codeNpm = $LASTEXITCODE }
    else {
      # deuxième essai : dossier repris de zéro, et le programme d'installation du paquet lancé même si un réglage de npm sur l'ordinateur l'interdit
      try { if (Test-Path "$SYS\claude") { Remove-Item -Recurse -Force "$SYS\claude" } } catch {}
      npm install -g --silent --no-fund --no-audit --fetch-retries 5 --fetch-timeout 600000 --ignore-scripts=false --prefix "$SYS\claude" "@anthropic-ai/claude-code"; $codeNpm = $LASTEXITCODE
    }
  } finally { FinPatience $pat }
  $script:conseil = ""
  if ($codeNpm) { $cl = -1 } else { $cl = ClaudeDeClap }
}
if ($Outils -and ($cl -eq 0 -or $cl -eq -2)) { $inacheves = @($inacheves | Where-Object { $_ -ne "claude" }); NoterInacheves $SYS $inacheves }
# 3.29 : après une installation complète, plus aucune trace : Git et l'outil de liaison viennent d'être posés et vérifiés ici
if (-not $Outils) { Remove-Item -LiteralPath (Join-Path $SYS "outils-en-cours.txt") -Force -ErrorAction SilentlyContinue }
if ($cl -eq 0 -and $Outils) { Ok "L'outil qui relie Clap à ton compte Claude" }
elseif ($cl -eq 0) { Ok "Claude Code (la connexion à ton compte Claude se fera dans la page de Clap)" }
elseif ($cl -eq -2) { Info "L'outil qui relie Clap à ton compte Claude est là (il met du temps à répondre : sans doute l'antivirus qui le regarde). La connexion à ton compte se fera dans la page de Clap." }
elseif ($claudeOccupe) { Info "Clap est en train de remettre lui-même l'outil qui le relie à ton compte Claude : je vérifierai un autre jour." }
elseif (ClaudeOrdinateur) {
  # comme avant 3.29 : celui de l'ordinateur ; celui de Clap, cassé, est retiré pour que Clap ne tombe pas dessus
  if (-not $Outils) { try { if (Test-Path "$SYS\claude") { Remove-Item -Recurse -Force "$SYS\claude" } } catch {} }
  Info "Je n'ai pas pu installer l'outil qui relie Clap à ton compte Claude : je me sers de celui de ton ordinateur."
}
elseif ($codeNpm) { $script:conseil = "internet"; throw "Claude Code ne s'installe pas" }
else { Info "L'outil qui relie Clap à ton compte Claude est installé, mais il ne répond pas à ma vérification (code $cl). Si la connexion à ton compte Claude ne marche pas dans Clap, écris-nous à shortsclap@gmail.com." }

# ——— 6/6 La vérification et les icônes ———
# 3.29 : Clap a-t-il bien tous ses outils à lui ? (Node, Git, Claude Code, le composant de Microsoft, les raccourcis FFmpeg) :
# c'est ce que dit le numéro « outils » de pret.json. Un outil repris de l'ordinateur en secours ne compte pas : « Lancer
# Clap » réessaiera de poser celui de Clap, un autre jour.
$outilsComplets = ((NodeDeClap) -and ($git -eq 0 -or $git -eq -2) -and (Test-Path "$SYS\git\bin\bash.exe") -and ($cl -eq 0 -or $cl -eq -2) -and (Test-Path $claudeCmd) -and [bool]$script:runtimeOk -and (Test-Path "$SYS\bin\ffmpeg.cmd"))
if ($Outils) {
  # la mise à niveau s'arrête ici : ni vérification du moteur, ni icônes, ni ouverture de Clap (il tourne déjà)
  RetirerInacheves $SYS
  if ($outilsComplets) { NoterGeneration $SYS $GENERATION_OUTILS; Remove-Item -LiteralPath (Join-Path $SYS "outils-essai.txt") -Force -ErrorAction SilentlyContinue }
  Write-Host ""
  if ($outilsComplets) { Write-Host "  C'est fait : Clap a maintenant tous ses outils à lui. Cette fenêtre se ferme toute seule." -ForegroundColor Green }
  else { Write-Host "  Il manque encore un outil : Clap continue de marcher comme avant, et je réessaierai un autre jour. Cette fenêtre se ferme toute seule." }
  try { Stop-Transcript | Out-Null } catch {}
  LacherVerrou
  Start-Sleep -Seconds 6
  if ($outilsComplets) { exit 0 }
  exit 4
}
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
@{version = (Get-Content VERSION -Raw).Trim(); date = (Get-Date).ToString("s"); outils = $(if ($outilsComplets) { $GENERATION_OUTILS } else { 0 })} | ConvertTo-Json | Set-Content -Encoding UTF8 "$SYS\pret.json"
# un outil manque encore (repris de l'ordinateur en secours) : « Lancer Clap » réessaiera, mais pas aujourd'hui
if ($outilsComplets) { Remove-Item -LiteralPath "$SYS\outils-essai.txt" -Force -ErrorAction SilentlyContinue } else { CompterEssaiOutils $SYS }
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
  # 3.29 : et la place qui reste est mesurée de nouveau, avant tout le reste : un disque plein en route (pendant un
  # téléchargement) était annoncé comme un blocage de l'antivirus ou une panne d'Internet. Voir GenreEchec.
  $libreFin = $null
  try { $ou = $DEST; if (-not $ou) { $ou = $env:USERPROFILE }; $libreFin = PlaceLibre $ou } catch {}
  $genre = GenreEchec $script:conseil $msg $libreFin
  if ($Outils) { EchecOutils $genre $msg $SYS }   # ne demande rien, ne laisse aucune fenêtre en attente, et sort (code 4)
  # combien de fois de suite l'installation s'est arrêtée à cette étape, pour cette raison
  $fois = 1
  try {
    $dE = Join-Path $env:LOCALAPPDATA "Clap"; $fE = Join-Path $dE "essais-installation.txt"; $cle = "$script:etape|$genre"
    if (Test-Path -LiteralPath $fE) { $avantE = "$(Get-Content -LiteralPath $fE -Encoding UTF8 -Raw)".Trim() -split "`t"; if ($avantE.Count -eq 2 -and $avantE[0] -eq $cle) { $fois = [int]$avantE[1] + 1 } }
    New-Item -ItemType Directory -Force -Path $dE | Out-Null
    [IO.File]::WriteAllText($fE, "$cle`t$fois", (New-Object Text.UTF8Encoding $false))
  } catch {}
  $encore = "$relanceMaj : je reprends où je me suis arrêté."
  Write-Host ""
  Write-Host "  Ça n'a pas marché à l'étape $script:etape." -ForegroundColor Red
  if ($genre -eq "decompresser") { Write-Host "  Décompresse d'abord le fichier téléchargé : clic droit sur le fichier .zip › « Extraire tout… », puis ouvre le dossier Clap et double-clique sur « Installer Clap »." }
  elseif ($genre -eq "disque") {
    if ($script:conseil -eq "disque" -and $script:placeDite) { Write-Host "  Ton disque est presque plein : $($script:placeDite) pour installer Clap." }
    elseif ($null -ne $libreFin) { Write-Host "  Ton disque est plein : il reste $(EnGo $libreFin) Go libres, et l'installation n'a pas pu continuer." }
    else { Write-Host "  Ton disque est plein : l'installation n'a pas pu continuer." }
    Write-Host "  Fais de la place (vide la corbeille, supprime ou déplace de gros fichiers dont tu n'as plus besoin), puis $relance : je reprends où je me suis arrêté."
  }
  elseif ($genre -eq "arm10") { Write-Host "  Ton ordinateur a un processeur ARM et Windows 10 : Clap a besoin de Windows 11 sur ce type d'ordinateur. Mets Windows à jour (Paramètres › Windows Update), puis $relance." }
  elseif ($genre -eq "runtime") {
    Write-Host "  Il manque à ton Windows un composant de Microsoft dont la transcription a besoin, et je n'ai pas pu le poser moi-même."
    Write-Host "  Installe-le : ouvre cette adresse dans ton navigateur, lance le fichier téléchargé, puis $relance."
    Write-Host "      https://aka.ms/vs/17/release/vc_redist.x64.exe"
  }
  elseif ($genre -eq "internet") { Write-Host "  Vérifie ta connexion à Internet, puis $relance : je reprends où je me suis arrêté." }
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
  elseif ($genre -eq "bloque") { Write-Host "  Un fichier est bloqué (souvent par l'antivirus, ou par OneDrive). Attends une minute, puis $relance : je reprends où je me suis arrêté." }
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
  exit 3   # 3.29 : « arrêt déjà expliqué dans cette fenêtre » (« Installer Clap » ne rajoute alors aucun message)
}
