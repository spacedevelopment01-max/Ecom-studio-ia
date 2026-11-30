# Range une installation de Clap d'avant 2.32 (tout à la racine du dossier) dans le dossier caché « .clap », sans rien perdre :
# chaînes, vidéos, clés, licence, voix payées, musiques à toi. Lancé par lanceur.ps1 et installer.ps1 ; sans risque si on le relance.
# Le rangement est fait par outils\mise_a_jour.py --migrer (copié à part : Python ne bloque ainsi aucun dossier) ; le dossier
# systeme (Python et Node, qui tournent depuis lui) est déplacé ensuite, quand plus rien n'y tourne.
param([Parameter(Mandatory = $true)][string]$Client)
$ErrorActionPreference = "Stop"
$CLAP = Join-Path $Client ".clap"
New-Item -ItemType Directory -Force -Path $CLAP | Out-Null
try {
  $py = Join-Path $Client "systeme\python\Scripts\python.exe"
  if (-not (Test-Path $py)) { $py = Join-Path $CLAP "systeme\python\Scripts\python.exe" }
  $src = Join-Path $CLAP "outils\mise_a_jour.py"
  if (-not (Test-Path $src)) { $src = Join-Path $Client "outils\mise_a_jour.py" }
  $tmp = Join-Path $env:TEMP ("clap-migrer-" + [guid]::NewGuid().ToString("N") + ".py")
  Copy-Item -LiteralPath $src -Destination $tmp
  if (Test-Path $py) { & $py $tmp --migrer $Client --sans-systeme; $code = $LASTEXITCODE } else { $code = 1 }
  Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue
  if ($code) { throw "le rangement des fichiers n'a pas abouti" }
  # le dossier systeme, en dernier
  $sysA = Join-Path $Client "systeme"; $sysN = Join-Path $CLAP "systeme"
  if (Test-Path $sysA) {
    if (Test-Path $sysN) { throw "le dossier systeme existe aux deux endroits" }
    Move-Item -LiteralPath $sysA -Destination $sysN
  }
  # ce qui reste à la racine : ceux du Mac s'en vont, le dossier « .clap » est caché
  foreach ($n in "Installer Clap.command", "Lancer Clap.command") { Remove-Item -LiteralPath (Join-Path $Client $n) -ErrorAction SilentlyContinue }
  & attrib.exe +h +s "$CLAP" | Out-Null
  Write-Host "  [OK] Clap est rangé : tes chaînes, tes vidéos et tes clés sont gardées." -ForegroundColor Green
  exit 0
} catch {
  Write-Host ""
  Write-Host "Je n'ai pas pu ranger l'ancienne installation : $($_.Exception.Message)." -ForegroundColor Red
  Write-Host "Rien n'est perdu. Ferme toutes les fenêtres Clap, redémarre l'ordinateur, puis double-clique sur « Lancer Clap »."
  exit 1
}
