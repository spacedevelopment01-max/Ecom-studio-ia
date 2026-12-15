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
    Write-Host "Un autre programme utilise déjà le port $PORT : Clap ne peut pas démarrer. Redémarre l'ordinateur, puis rouvre Clap." -ForegroundColor Red
    Fin 1
  }
}

# 5. démarrer Clap en arrière-plan, sans fenêtre noire ; il ouvre lui-même sa fenêtre d'application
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
try { [void](ExporterRacines "$S\racines.pem") } catch {}
try {
  $dejaRegle = ($env:NODE_EXTRA_CA_CERTS -and (Test-Path -LiteralPath $env:NODE_EXTRA_CA_CERTS))
  if (-not $dejaRegle -and (Test-Path -LiteralPath "$S\racines.pem") -and (Get-Item -LiteralPath "$S\racines.pem").Length -gt 0) { $env:NODE_EXTRA_CA_CERTS = "$S\racines.pem" }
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
# 3.29 : une mise à jour coupée en route (ordinateur éteint pendant la copie), ou dont la nouvelle version ne démarre pas, ne
# laisse plus Clap fermé pour toujours : avant de démarrer, la version d'avant est remise si besoin (quelques secondes ; rien
# à faire quand aucune mise à jour n'est en suspens). Quoi qu'il réponde, Clap démarre ensuite.
function SecoursMaj([string]$mode) {
  try {
    $pySecours = Join-Path $S "python\Scripts\python.exe"
    if (-not (Test-Path -LiteralPath $pySecours)) { return 0 }
    $p = Start-Process -FilePath $pySecours -ArgumentList @("outils\mise_a_jour.py", $mode) -WorkingDirectory $CLAP -WindowStyle Hidden -PassThru -Wait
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
      if (-not (ClapRepond) -and (SecoursMaj "--revenir") -eq 10) { Start-Process -FilePath $node -ArgumentList $a -WorkingDirectory $CLAP -WindowStyle Hidden | Out-Null }
      break
    }
    Start-Sleep -Seconds 1
  }
}
if (-not $Cache -and -not $Fond) { Write-Host "Clap s'ouvre dans sa fenêtre. Tu peux fermer celle-ci."; Start-Sleep -Seconds 3 }
exit 0
