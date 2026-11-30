# Les icônes de Clap sous Windows : Bureau et menu Démarrer (et l'épingle de la barre des tâches, si l'utilisateur l'a faite).
#   -Creer : à l'installation (installer.ps1) : crée ou refait les deux raccourcis.
#   sans -Creer : après une mise à jour et au démarrage de Clap (outils\mise_a_jour.py --completer) : si l'icône de Clap a
#                 changé, refait seulement les raccourcis de Clap qui existent déjà (rien n'est recréé s'il les a supprimés).
# Windows garde en mémoire l'image d'un fichier d'icône : l'icône est donc copiée sous un nom qui change avec elle
# (systeme\icones\clap-<empreinte>.ico), et les raccourcis la visent. Une nouvelle icône est ainsi toujours relue.
param([switch]$Creer)
$ErrorActionPreference = "Stop"
$CLAP = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$source = Join-Path $CLAP "app\images\clap.ico"
if (-not (Test-Path -LiteralPath $source)) { exit 0 }
$h = (Get-FileHash -Algorithm SHA256 -LiteralPath $source).Hash.Substring(0, 12).ToLower()
$dossier = Join-Path $CLAP "systeme\icones"
$ico = Join-Path $dossier "clap-$h.ico"
$nouvelle = -not (Test-Path -LiteralPath $ico)
if (-not $Creer -and -not $nouvelle) { exit 0 }
New-Item -ItemType Directory -Force -Path $dossier | Out-Null
Copy-Item -LiteralPath $source -Destination $ico -Force

$sh = New-Object -ComObject WScript.Shell
$psExe = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$lanceur = Join-Path $CLAP "lanceurs\lanceur.ps1"
$arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$lanceur`" -Cache"
$epingle = Join-Path $env:APPDATA "Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Clap.lnk"
$liens = @((Join-Path ([Environment]::GetFolderPath("Desktop")) "Clap.lnk"), (Join-Path ([Environment]::GetFolderPath("Programs")) "Clap.lnk"), $epingle)
$faits = 0
foreach ($lnk in $liens) {
  $existe = Test-Path -LiteralPath $lnk
  if (-not $existe -and (-not $Creer -or $lnk -eq $epingle)) { continue }
  try {
    # un raccourci « Clap » qui n'ouvre pas Clap (un autre programme du même nom) n'est jamais touché
    if ($existe -and -not $Creer) { if ($sh.CreateShortcut($lnk).Arguments -notlike "*lanceur.ps1*") { continue } }
    if ($existe -and $lnk -eq $epingle -and $sh.CreateShortcut($lnk).Arguments -notlike "*lanceur.ps1*") { continue }
    $s = $sh.CreateShortcut($lnk)
    $s.TargetPath = $psExe; $s.Arguments = $arguments; $s.WorkingDirectory = $CLAP; $s.IconLocation = "$ico,0"
    $s.WindowStyle = 7; $s.Description = "Clap, l'atelier de vidéos"; $s.Save(); $faits++
  } catch { Write-Host "     Je n'ai pas pu créer l'icône $lnk" }
}
# Windows relit ses icônes (Bureau, menu Démarrer, barre des tâches)
if ($faits -and $nouvelle) { try { & (Join-Path $env:SystemRoot "System32\ie4uinit.exe") -show } catch {} }
exit 0
