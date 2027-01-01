# Ouvre Clap sous Windows (raccourcis du Bureau et du menu Démarrer, « Lancer Clap », démarrage avec l'ordinateur).
#   -Cache : lancé sans fenêtre (raccourcis) ; s'il faut réparer ou demander quelque chose, une fenêtre visible prend le relais.
#   -Fond  : au démarrage de l'ordinateur : Clap tourne en arrière-plan, sans ouvrir sa fenêtre, et ne demande jamais rien.
#   -SansFenetre : lancé par la fenêtre de Clap (Clap.exe, depuis 2.37) : comme -Cache, mais le serveur n'ouvre pas de fenêtre
#                  (elle est déjà là, elle attend qu'il réponde).
# Une autre version de Clap tourne encore (installée par-dessus, ou mise à jour) : elle est arrêtée, puis la bonne démarre.
# Clap tourne déjà : sa fenêtre se rouvre seulement (jamais un deuxième serveur). Une installation d'avant 2.32 (tout à la
# racine du dossier) est d'abord rangée dans le dossier caché « .clap » (lanceurs\migrer.ps1), sans rien perdre.
#   -PortPris : (3.29) relancé en fenêtre visible par lui-même, pour dire que Clap est ouvert mais ne répond pas.
param([switch]$Cache, [switch]$Fond, [switch]$SansFenetre, [switch]$PortPris)
if ($SansFenetre) { $Cache = $true }
$ErrorActionPreference = "Stop"
# 3.29 : sur certains ordinateurs, Windows ne laisse tourner que les programmes signés (le « Contrôle intelligent des
# applications » de Windows 11, ou une règle d'entreprise) : PowerShell passe alors en mode restreint, où presque tout ce
# que fait ce fichier est refusé, et Clap ne s'ouvrait pas, sans un mot. On le dit tout de suite, avant la première ligne
# que ce mode refuse (rien, au-dessus, n'appelle .NET). Lancé sans fenêtre : une fenêtre visible prend le relais pour le dire.
$modeLangage = "$($ExecutionContext.SessionState.LanguageMode)"
if ($modeLangage -and $modeLangage -ne "FullLanguage") {
  if ($Fond) { exit 0 }
  if ($Cache) { Start-Process -FilePath (Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe") -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`"") | Out-Null; exit 0 }
  Write-Host ""
  Write-Host "  Windows bloque sur cet ordinateur les programmes qui n'ont pas de signature reconnue, et Clap en fait partie :" -ForegroundColor Yellow
  Write-Host "  il ne peut pas s'ouvrir ici pour l'instant." -ForegroundColor Yellow
  Write-Host "  C'est une protection de Windows 11 (le « Contrôle intelligent des applications »), ou une règle de ton entreprise ou de ton école."
  Write-Host ""
  Write-Host "  - Sur ton ordinateur personnel : ouvre « Sécurité Windows », puis « Contrôle des applications et du navigateur »,"
  Write-Host "    puis les paramètres du « Contrôle intelligent des applications », et choisis « Désactivé ». Ensuite, rouvre Clap."
  Write-Host "    À savoir avant de le faire : Windows ne permet pas toujours de le rallumer ensuite."
  Write-Host "  - Sur un ordinateur d'entreprise ou d'école : seule la personne qui s'en occupe peut autoriser Clap."
  Write-Host ""
  Write-Host "  Une question ? Écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre."
  Write-Host ""
  Read-Host "Appuie sur Entrée pour fermer" | Out-Null
  exit 3
}
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$ICI = Split-Path -Parent $PSCommandPath
$RAC = Split-Path -Parent $ICI
$CLIENT = if ((Split-Path -Leaf $RAC) -eq ".clap") { Split-Path -Parent $RAC } else { $RAC }
$CLAP = Join-Path $CLIENT ".clap"
$PORT = 4317
$PS = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"

function Visible([string[]]$plus) {
  # relance ce lanceur dans une fenêtre visible (pour réparer ou poser une question)
  $a = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`"") + $plus
  Start-Process -FilePath $PS -ArgumentList $a | Out-Null
  exit 0
}
function Fin($code) { if (-not $Cache -and -not $Fond) { Write-Host ""; Read-Host "Appuie sur Entrée pour fermer" | Out-Null }; exit $code }
function PortOccupe { try { $c = New-Object Net.Sockets.TcpClient; $ok = $c.ConnectAsync("127.0.0.1", $PORT).Wait(800); $c.Close(); return $ok } catch { return $false } }
function ClapRepond { try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 -Uri "http://127.0.0.1:$PORT/api/ping"; return ($r.Content -match '"clap"') } catch { return $false } }
# la version que le Clap ouvert fait vraiment tourner : $null s'il ne répond pas, "" s'il est d'avant 2.37 (il ne la donne pas)
function VersionLancee { try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 -Uri "http://127.0.0.1:$PORT/api/ping"; if ($r.Content -notmatch '"clap"') { return $null }; $j = $r.Content | ConvertFrom-Json; if ($j.lancee) { return [string]$j.lancee } else { return "" } } catch { return $null } }
# arrête le Clap ouvert (sa demande en cours reprendra à la prochaine ouverture) ; s'il ne répond plus, son processus est arrêté
function ArreterClap {
  try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 -Method Post -Uri "http://127.0.0.1:$PORT/api/quitter" | Out-Null } catch {}
  for ($i = 0; $i -lt 40 -and (PortOccupe); $i++) { Start-Sleep -Milliseconds 500 }
  if (PortOccupe) {
    try { Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like "*serveur.mjs*--chef*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } } catch {}
    for ($i = 0; $i -lt 20 -and (PortOccupe); $i++) { Start-Sleep -Milliseconds 500 }
  }
}
# 3.29 : le nom du programme qui écoute sur un port ("" si Windows ne le dit pas) : « un autre programme utilise le port »
# ne disait pas lequel, et le client ne savait pas quoi fermer
function QuiTientLePort([int]$port) {
  try {
    $c = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction Stop) | Select-Object -First 1
    if (-not $c -or [int]$c.OwningProcess -le 4) { return "" }   # 0 et 4 : Windows lui-même, rien que le client puisse fermer
    return "$((Get-Process -Id $c.OwningProcess -ErrorAction Stop).ProcessName)".Trim()
  } catch { return "" }
}
# 3.29 : la « génération » des outils de Clap (Node, Git, Claude Code, le composant de Microsoft, les raccourcis FFmpeg), que
# l'installation note dans systeme\pret.json (« outils »). Un Clap mis à jour depuis Clap (de 3.28 à 3.29) n'a pas ce numéro :
# il garderait pour toujours les outils de l'ordinateur (un Node 32 bits, un Claude Code cassé), puisque Clap ne demande
# jamais de relancer « Installer Clap ». « Lancer Clap » les lui installe donc lui-même, une fois, après avoir démarré Clap
# (installer.ps1 -Outils, dans sa propre fenêtre) : Clap s'ouvre exactement comme avant, que cela réussisse ou non.
# Le même numéro que $GENERATION_OUTILS dans installer.ps1.
$OUTILS_VOULUS = 1
# le carnet des essais (systeme\outils-essai.txt) : le jour du dernier essai, puis le nombre d'essais déjà faits
function EssaiOutils([string]$sys) {
  $e = @{ jour = $null; nombre = 0 }
  try {
    $l = "$(Get-Content -LiteralPath (Join-Path $sys "outils-essai.txt") -Raw -ErrorAction Stop)".Trim() -split "`t"
    $e.jour = [datetime]::ParseExact($l[0], "yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture)
    if ($l.Count -ge 2) { $e.nombre = [int]$l[1] }
  } catch { $e.jour = $null }
  return $e
}
# faut-il tenter la mise à niveau des outils maintenant ? Jamais deux fois le même jour ; après trois essais ratés, une fois
# par semaine seulement (un ordinateur où elle ne peut pas réussir ne voit pas sa fenêtre revenir tous les jours).
function OutilsAFaire([string]$sys, [int]$voulue, [datetime]$maintenant) {
  $g = 0
  try { $g = [int]((Get-Content -LiteralPath (Join-Path $sys "pret.json") -Raw -Encoding UTF8 | ConvertFrom-Json).outils) } catch { $g = 0 }
  if ($g -ge $voulue) { return $false }
  $e = EssaiOutils $sys
  if ($null -eq $e.jour) { return $true }
  $jours = ($maintenant.Date - $e.jour.Date).Days
  if ($jours -lt 0) { return $true }   # l'horloge de l'ordinateur a reculé
  $attente = 1; if ($e.nombre -ge 3) { $attente = 7 }
  return ($jours -ge $attente)
}
# note le jour de l'essai avant de le lancer (le nombre d'essais, lui, est compté par installer.ps1 -Outils quand il commence
# vraiment : un ordinateur sans Internet au démarrage ne brûle pas ses essais)
function NoterJourOutils([string]$sys, [datetime]$maintenant) {
  $e = EssaiOutils $sys
  Set-Content -LiteralPath (Join-Path $sys "outils-essai.txt") -Value ($maintenant.ToString("yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture) + "`t" + $e.nombre) -Encoding ASCII
}
# une installation (ou une mise à niveau des outils) tourne-t-elle en ce moment ? Elle tient le verrou « ClapInstallation ».
function InstallationEnCours {
  try {
    $m = New-Object System.Threading.Mutex($false, "Local\ClapInstallation")
    $libre = $true
    try { $libre = $m.WaitOne(0) } catch { $libre = $true }   # laissé par une fenêtre fermée en route : il est libre
    if ($libre) { try { $m.ReleaseMutex() } catch {} }
    $m.Dispose()
    return (-not $libre)
  } catch { return $false }
}
# la trace d'une mise à niveau des outils arrêtée en route (systeme\outils-en-cours.txt) : les dossiers « git » et « claude »
# qu'elle posait et n'a pas vérifiés sont retirés, et Clap retrouve les outils de l'ordinateur, exactement comme avant.
# Jamais un autre dossier que ces deux-là. (La même fonction est dans installer.ps1.)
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

# 1. ce dossier est la copie téléchargée, et Clap est installé ailleurs (dans le dossier de l'utilisateur) : on ouvre celui-là
$ailleurs = Join-Path $CLAP "installe-ailleurs.txt"
if (-not (Test-Path (Join-Path $CLAP "systeme")) -and (Test-Path $ailleurs)) {
  $dest = (Get-Content -LiteralPath $ailleurs -Encoding UTF8 -Raw).Trim()
  $l = Join-Path $dest ".clap\lanceurs\lanceur.ps1"
  if ($dest -and (Test-Path $l) -and ($l -ne $PSCommandPath)) { & $l -Cache:$Cache -Fond:$Fond -SansFenetre:$SansFenetre; exit $LASTEXITCODE }
}

# 2. une installation d'avant 2.32 : tout est à la racine du dossier ; on la range dans « .clap »
if (Test-Path (Join-Path $CLIENT "app\serveur.mjs")) {
  if ($Fond) { exit 0 }
  if ($Cache) { Visible @() }
  Write-Host "Je range Clap dans son nouveau dossier (une seule fois, quelques secondes)…" -ForegroundColor Yellow
  while (PortOccupe) {
    Write-Host ""
    Write-Host "L'ancienne fenêtre Clap est encore ouverte : ferme-la (la fenêtre noire « Clap »), puis appuie sur Entrée." -ForegroundColor Yellow
    Read-Host | Out-Null
  }
  $m = Join-Path $ICI "migrer.ps1"
  & $m -Client $CLIENT
  if ($LASTEXITCODE) { Fin 1 }
  # puis l'installation vérifie tout, crée les icônes et ouvre Clap
  & (Join-Path $CLAP "installer.ps1")
  exit $LASTEXITCODE
}

# 3. Clap tourne déjà : seulement rouvrir sa fenêtre. Mais si c'est une autre version (l'ancienne, restée ouverte pendant une
#    installation ou une mise à jour : elle servirait la nouvelle page avec son ancien code, et la page resterait bloquée),
#    on l'arrête, et la bonne démarre ci-dessous.
$lancee = VersionLancee
# 3.29 : le port est pris mais Clap n'a pas répondu en 3 secondes : il est peut-être seulement occupé (un montage, une voix).
# On lui laisse 40 secondes avant de conclure. Avant, l'icône ne faisait alors rien du tout, sans un mot, ou « Lancer Clap »
# annonçait « un autre programme utilise le port » alors que c'était Clap lui-même.
if ($lancee -eq $null -and -not $PortPris -and (PortOccupe)) {
  if (-not $Cache -and -not $Fond) { Write-Host "Clap met un peu de temps à répondre…" }
  $limite = (Get-Date).AddSeconds(40)
  while ($lancee -eq $null -and (Get-Date) -lt $limite -and (PortOccupe)) { Start-Sleep -Seconds 2; $lancee = VersionLancee }
}
if ($lancee -ne $null) {
  $attendue = ""; try { $attendue = (Get-Content -LiteralPath (Join-Path $CLAP "VERSION") -Raw).Trim() } catch {}
  if ($attendue -eq "" -or $lancee -eq $attendue) {
    if (-not $Fond -and -not $SansFenetre) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 -Method Post -Uri "http://127.0.0.1:$PORT/api/fenetre" | Out-Null } catch {} }
    exit 0
  }
  ArreterClap
}

# 4. tout est-il installé ? Sinon (ou si le Python de Clap ne répond plus) : l'installation répare ce qui manque
$S = Join-Path $CLAP "systeme"
$py = Join-Path $S "python\Scripts\python.exe"
$pret = (Test-Path (Join-Path $S "pret.json")) -and (Test-Path $py)
if ($pret) { try { & $py -c "import sys"; $pret = ($LASTEXITCODE -eq 0) } catch { $pret = $false } }
if (-not $pret) {
  if ($Fond) { exit 0 }
  if ($Cache) { Start-Process -FilePath $PS -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$(Join-Path $CLAP 'installer.ps1')`"") | Out-Null; exit 0 }
  & (Join-Path $CLAP "installer.ps1")
  exit $LASTEXITCODE
}
if (PortOccupe) {
  # au démarrage de l'ordinateur, on ne demande jamais rien ; la fenêtre de Clap (Clap.exe) affiche elle-même son message
  if ($Fond -or $SansFenetre) { exit 0 }
  # 3.29 : lancé sans fenêtre (une icône) : une fenêtre visible prend le relais pour le dire (avant : rien, sans un mot)
  if ($Cache) { Visible @("-PortPris") }
  $clapLa = $false
  try { $clapLa = [bool](Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like "*serveur.mjs*--chef*" } | Select-Object -First 1) } catch {}
  if ($clapLa) {
    # c'est Clap lui-même qui tient le port : on le dit, et c'est l'utilisateur qui décide de le fermer ou de le laisser finir
    Write-Host "Clap est déjà ouvert, mais il ne répond pas : il est peut-être en plein travail (un montage, une voix)." -ForegroundColor Yellow
    $r = Read-Host "Pour le laisser finir, appuie sur Entrée. Pour le fermer et le rouvrir (son travail en cours reprendra), tape O puis Entrée"
    if ($r -notmatch '^\s*(o|oui)\s*$') { exit 0 }
    ArreterClap
    if (PortOccupe) { Write-Host "Je n'ai pas pu fermer Clap. Redémarre l'ordinateur, puis rouvre Clap." -ForegroundColor Red; Fin 1 }
  } else {
    # 3.29 : le programme est nommé quand Windows le dit (avant : « redémarre l'ordinateur », sans dire lequel fermer)
    $qui = QuiTientLePort $PORT
    if ($qui) { Write-Host "Un autre programme utilise déjà le port $PORT dont Clap a besoin : « $qui ». Ferme-le (ou redémarre l'ordinateur), puis rouvre Clap." -ForegroundColor Red }
    else { Write-Host "Un autre programme utilise déjà le port $PORT : Clap ne peut pas démarrer. Redémarre l'ordinateur, puis rouvre Clap." -ForegroundColor Red }
    Fin 1
  }
}

# 5. démarrer Clap en arrière-plan, sans fenêtre noire ; il ouvre lui-même sa fenêtre d'application
# 3.29 : ce qu'une mise à niveau des outils arrêtée en route a laissé à moitié fait est retiré avant de démarrer (jamais
# pendant qu'une installation tourne)
try { if (-not (InstallationEnCours)) { RetirerInacheves $S } } catch {}
$env:PATH = "$S\bin;$S\python\Scripts;$S\node;$S\claude;$env:PATH"
$env:HF_HOME = "$S\modeles"; $env:HF_HUB_DISABLE_SYMLINKS_WARNING = "1"; $env:HF_HUB_DISABLE_TELEMETRY = "1"; $env:UV_PYTHON_INSTALL_DIR = "$S\pythons"; $env:UV_CACHE_DIR = "$S\cache"; $env:PYTHONUTF8 = "1"; $env:PYTHONIOENCODING = "utf-8"
if (Test-Path "$S\git\bin\bash.exe") { $env:CLAUDE_CODE_GIT_BASH_PATH = "$S\git\bin\bash.exe" }
# Claude travaille avec le forfait Claude de l'utilisateur, jamais avec une clé d'API facturée à l'usage
foreach ($v in "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX") { Remove-Item "Env:$v" -ErrorAction SilentlyContinue }
# 3.29 : un antivirus qui inspecte les connexions (Avast, AVG, Kaspersky, ESET, Bitdefender…) ou le réseau d'une entreprise
# signe les sites avec son propre certificat, que seul Windows connaît : Node (la licence, les mises à jour, l'outil qui relie
# Clap à ton compte Claude) a sa liste à lui et refusait alors toute connexion. À chaque démarrage de Clap, les certificats de
# confiance de Windows sont recopiés dans un fichier que Node lit EN PLUS de sa liste (NODE_EXTRA_CA_CERTS, connu de toutes les
# versions de Node) : rien n'est retiré. Si la copie échoue, le fichier d'avant sert ; sans fichier, tout marche comme avant.
# Un réglage NODE_EXTRA_CA_CERTS déjà fait sur l'ordinateur (par une entreprise) est respecté. (La même fonction est dans installer.ps1.)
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
try { [void](ExporterRacines "$S\racines.pem") } catch {}
try {
  $dejaRegle = ($env:NODE_EXTRA_CA_CERTS -and (Test-Path -LiteralPath $env:NODE_EXTRA_CA_CERTS))
  if (-not $dejaRegle -and (Test-Path -LiteralPath "$S\racines.pem") -and (Get-Item -LiteralPath "$S\racines.pem").Length -gt 0) { $env:NODE_EXTRA_CA_CERTS = CheminSansAccent "$S\racines.pem" }
} catch {}
# uv (qui installe la voix gratuite et répare Python) : avec les certificats de Windows seulement là où l'installation a vu
# qu'il en avait besoin (elle l'a noté dans certificats-windows.txt) ; et 2 minutes de patience au lieu de 30 secondes pour
# un téléchargement qui ne reçoit plus rien (connexions lentes)
if (Test-Path -LiteralPath "$S\certificats-windows.txt") { $env:UV_SYSTEM_CERTS = "1" }
if (-not $env:UV_HTTP_TIMEOUT) { $env:UV_HTTP_TIMEOUT = "120" }
# 3.29 : le Node de Clap. Celui de l'ordinateur ne sert qu'en secours, comme avant : un Clap installé avant 3.29 sur un
# ordinateur qui avait déjà Node n'a pas le sien, et doit continuer de s'ouvrir après une mise à jour (« Installer Clap »
# lui donne désormais le sien).
$node = Join-Path $S "node\node.exe"
if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction SilentlyContinue).Source }
if (-not $node) { if ($Cache) { Visible @() }; & (Join-Path $CLAP "installer.ps1"); exit $LASTEXITCODE }
$a = @("app\serveur.mjs", "--chef"); if ($Fond -or $SansFenetre) { $a += "--sans-fenetre" }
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
# 3.29 : une mise à jour coupée en route (ordinateur éteint pendant la copie), ou dont la nouvelle version ne démarre pas, ne
# laisse plus Clap fermé pour toujours : avant de démarrer, la version d'avant est remise si besoin (quelques secondes ; rien
# à faire quand aucune mise à jour n'est en suspens). Quoi qu'il réponde, Clap démarre ensuite.
# 3.29 : avec un temps limite (2 minutes). Avant, si cet outil ne rendait jamais la main (un fichier tenu par l'antivirus),
# Clap ne démarrait plus jamais. Passé ce délai, il est arrêté avec tout ce qu'il a lancé, et Clap démarre ; la remise en
# place sera retentée à la prochaine ouverture (son journal est toujours là).
function SecoursMaj([string]$mode, [int]$secondes = 120) {
  try {
    $pySecours = Join-Path $S "python\Scripts\python.exe"
    if (-not (Test-Path -LiteralPath $pySecours)) { return 0 }
    $p = Start-Process -FilePath $pySecours -ArgumentList @("outils\mise_a_jour.py", $mode) -WorkingDirectory $CLAP -WindowStyle Hidden -PassThru
    $null = $p.Handle   # sans cela, Windows PowerShell oublie le code de sortie
    if (-not $p.WaitForExit($secondes * 1000)) { ArreterArbre $p.Id; return 0 }
    return [int]$p.ExitCode
  } catch { return 0 }
}
$secoursMaj = Join-Path $CLAP "donnees\maj-secours"
if (Test-Path -LiteralPath (Join-Path $secoursMaj "journal.json")) { [void](SecoursMaj "--secours") }
$serveur = Start-Process -FilePath $node -ArgumentList $a -WorkingDirectory $CLAP -WindowStyle Hidden -PassThru
# le premier démarrage après une mise à jour : si la nouvelle version s'arrête aussitôt sans avoir répondu, la version d'avant
# est remise tout de suite (code 10) et Clap redémarre, une seule fois. Jamais sur une simple lenteur : seulement si elle s'est arrêtée.
if ($serveur -and (Test-Path -LiteralPath (Join-Path $secoursMaj "fini"))) {
  for ($i = 0; $i -lt 45; $i++) {
    if (ClapRepond) { break }
    if ($serveur.HasExited) {
      if (-not (ClapRepond) -and (SecoursMaj "--revenir") -eq 10) { $serveur = Start-Process -FilePath $node -ArgumentList $a -WorkingDirectory $CLAP -WindowStyle Hidden -PassThru }
      break
    }
    Start-Sleep -Seconds 1
  }
}
# 3.29 : Clap est lancé ; s'il n'a pas encore tous ses outils à lui (voir $OUTILS_VOULUS), l'installation les pose
# maintenant, dans sa propre fenêtre, qui dit ce qu'elle fait et se ferme toute seule (cachée au démarrage de l'ordinateur).
# Rien ici n'attend ni n'arrête Clap : si cela échoue, il marche comme avant, et l'essai suivant se fera un autre jour.
try {
  $installeur = Join-Path $CLAP "installer.ps1"
  # 3.29 : seulement si l'installeur du disque connaît « -Outils ». Après un retour à la version d'avant (une mise à jour qui
  # ne démarre pas), c'est l'ancien installeur qui est là : il ignorait cette option et refaisait une installation complète,
  # en fermant le Clap qui venait de se rouvrir.
  $saitOutils = [bool](Select-String -LiteralPath $installeur -SimpleMatch '[switch]$Outils' -Quiet -ErrorAction SilentlyContinue)
  if ($saitOutils -and (OutilsAFaire $S $OUTILS_VOULUS (Get-Date)) -and -not (InstallationEnCours)) {
    NoterJourOutils $S (Get-Date)
    $aOutils = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$installeur`"", "-Outils")
    if ($Fond) { Start-Process -FilePath $PS -ArgumentList $aOutils -WindowStyle Hidden | Out-Null }
    else { Start-Process -FilePath $PS -ArgumentList $aOutils | Out-Null }
  }
} catch {}
# 3.29 : par « Lancer Clap », la fenêtre écrivait « Clap s'ouvre » même quand il n'avait pas démarré. On attend sa réponse ;
# s'il s'est arrêté sans répondre, ou s'il ne répond toujours pas au bout d'une minute et demie, on le dit.
if (-not $Cache -and -not $Fond) {
  Write-Host "Clap démarre…"
  $demarre = $false
  for ($i = 0; $i -lt 90; $i++) {
    if (ClapRepond) { $demarre = $true; break }
    if ($serveur -and $serveur.HasExited) { $demarre = (ClapRepond); break }
    Start-Sleep -Seconds 1
  }
  if (-not $demarre) {
    Write-Host "Clap n'a pas réussi à démarrer. Redémarre ton ordinateur, puis rouvre Clap. Si ça recommence, écris-nous à shortsclap@gmail.com en joignant le fichier $CLAP\donnees\chef.log" -ForegroundColor Red
    Fin 1
  }
  Write-Host "Clap s'ouvre dans sa fenêtre. Tu peux fermer celle-ci."; Start-Sleep -Seconds 3
}
exit 0
