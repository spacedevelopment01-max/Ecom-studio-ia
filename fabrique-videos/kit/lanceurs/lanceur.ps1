# Ouvre Clap sous Windows (raccourcis du Bureau et du menu Démarrer, « Lancer Clap », démarrage avec l'ordinateur).
#   -Cache : lancé sans fenêtre (raccourcis) ; s'il faut réparer ou demander quelque chose, une fenêtre visible prend le relais.
#   -Fond  : au démarrage de l'ordinateur : Clap tourne en arrière-plan, sans ouvrir sa fenêtre, et ne demande jamais rien.
# Clap tourne déjà : sa fenêtre se rouvre seulement (jamais un deuxième serveur). Une installation d'avant 2.32 (tout à la
# racine du dossier) est d'abord rangée dans le dossier caché « .clap » (lanceurs\migrer.ps1), sans rien perdre.
param([switch]$Cache, [switch]$Fond)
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

# 1. ce dossier est la copie téléchargée, et Clap est installé ailleurs (dans le dossier de l'utilisateur) : on ouvre celui-là
$ailleurs = Join-Path $CLAP "installe-ailleurs.txt"
if (-not (Test-Path (Join-Path $CLAP "systeme")) -and (Test-Path $ailleurs)) {
  $dest = (Get-Content -LiteralPath $ailleurs -Encoding UTF8 -Raw).Trim()
  $l = Join-Path $dest ".clap\lanceurs\lanceur.ps1"
  if ($dest -and (Test-Path $l) -and ($l -ne $PSCommandPath)) { & $l -Cache:$Cache -Fond:$Fond; exit $LASTEXITCODE }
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

# 3. Clap tourne déjà : seulement rouvrir sa fenêtre
if (ClapRepond) {
  if (-not $Fond) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 -Method Post -Uri "http://127.0.0.1:$PORT/api/fenetre" | Out-Null } catch {} }
  exit 0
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
  if ($Cache -or $Fond) { exit 0 }
  Write-Host "Un autre programme utilise déjà le port $PORT : Clap ne peut pas démarrer. Redémarre l'ordinateur, puis rouvre Clap." -ForegroundColor Red
  Fin 1
}

# 5. démarrer Clap en arrière-plan, sans fenêtre noire ; il ouvre lui-même sa fenêtre d'application
$env:PATH = "$S\bin;$S\python\Scripts;$S\node;$S\claude;$env:PATH"
$env:HF_HOME = "$S\modeles"; $env:UV_PYTHON_INSTALL_DIR = "$S\pythons"; $env:UV_CACHE_DIR = "$S\cache"; $env:PYTHONUTF8 = "1"; $env:PYTHONIOENCODING = "utf-8"
if (Test-Path "$S\git\bin\bash.exe") { $env:CLAUDE_CODE_GIT_BASH_PATH = "$S\git\bin\bash.exe" }
# Claude travaille avec le forfait Claude de l'utilisateur, jamais avec une clé d'API facturée à l'usage
foreach ($v in "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX") { Remove-Item "Env:$v" -ErrorAction SilentlyContinue }
$node = Join-Path $S "node\node.exe"
if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction SilentlyContinue).Source }
if (-not $node) { if ($Cache) { Visible @() }; & (Join-Path $CLAP "installer.ps1"); exit $LASTEXITCODE }
$a = @("app\serveur.mjs", "--chef"); if ($Fond) { $a += "--sans-fenetre" }
Start-Process -FilePath $node -ArgumentList $a -WorkingDirectory $CLAP -WindowStyle Hidden | Out-Null
if (-not $Cache -and -not $Fond) { Write-Host "Clap s'ouvre dans sa fenêtre. Tu peux fermer celle-ci."; Start-Sleep -Seconds 3 }
exit 0
