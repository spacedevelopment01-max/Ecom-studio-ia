# Les icônes de Clap sous Windows : Bureau et menu Démarrer (et l'épingle de la barre des tâches, si l'utilisateur l'a faite).
#   -Creer : à l'installation (installer.ps1) : crée ou refait les deux raccourcis.
#   sans -Creer : après une mise à jour et au démarrage de Clap (outils\mise_a_jour.py --completer) : si l'icône de Clap a
#                 changé, refait seulement les raccourcis de Clap qui existent déjà (rien n'est recréé s'il les a supprimés).
# Windows garde en mémoire l'image d'un fichier d'icône : l'icône est donc copiée sous un nom qui change avec elle
# (systeme\icones\clap-<empreinte>.ico), et les raccourcis la visent. Une nouvelle icône est ainsi toujours relue.
# Depuis 2.37 : les raccourcis ouvrent la fenêtre à elle de Clap (systeme\fenetre-clap\Clap.exe, construite par fenetre.ps1),
# qui démarre Clap s'il le faut : épinglée, elle garde l'icône de Clap. Sans elle, ils ouvrent le lanceur, comme avant.
param([switch]$Creer)
$ErrorActionPreference = "Stop"
$CLAP = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$source = Join-Path $CLAP "app\images\clap.ico"
if (-not (Test-Path -LiteralPath $source)) { exit 0 }
# la fenêtre de Clap (construite ou refaite si besoin) : les raccourcis la visent si elle est prête
$fenetre = $null
try { $fenetre = & (Join-Path $CLAP "lanceurs\fenetre.ps1") | Select-Object -Last 1 } catch {}
if ($fenetre -and -not (Test-Path -LiteralPath $fenetre)) { $fenetre = $null }
$h = (Get-FileHash -Algorithm SHA256 -LiteralPath $source).Hash.Substring(0, 12).ToLower()
$dossier = Join-Path $CLAP "systeme\icones"
$ico = Join-Path $dossier "clap-$h.ico"
$nouvelle = -not (Test-Path -LiteralPath $ico)
$sh = New-Object -ComObject WScript.Shell
$psExe = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$lanceur = Join-Path $CLAP "lanceurs\lanceur.ps1"
if ($fenetre) { $cible = $fenetre; $arguments = "" } else { $cible = $psExe; $arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$lanceur`" -Cache" }
$epingle = Join-Path $env:APPDATA "Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Clap.lnk"
$liens = @((Join-Path ([Environment]::GetFolderPath("Desktop")) "Clap.lnk"), (Join-Path ([Environment]::GetFolderPath("Programs")) "Clap.lnk"), $epingle)
# un raccourci à Clap : il ouvre le lanceur de Clap, ou sa fenêtre (un autre programme nommé « Clap » n'est jamais touché)
function EstAClap($lnk) { try { $s = $sh.CreateShortcut($lnk); return ($s.Arguments -like "*lanceur.ps1*") -or ($s.TargetPath -like "*\fenetre-clap\Clap.exe") } catch { return $false } }
# un raccourci de Clap qui ne vise pas encore la bonne cible (la fenêtre vient d'être construite) : à refaire
$aRefaire = $false
foreach ($lnk in $liens) { if ((Test-Path -LiteralPath $lnk) -and (EstAClap $lnk) -and ($sh.CreateShortcut($lnk).TargetPath -ine $cible)) { $aRefaire = $true } }
if (-not $Creer -and -not $nouvelle -and -not $aRefaire) { exit 0 }
New-Item -ItemType Directory -Force -Path $dossier | Out-Null
Copy-Item -LiteralPath $source -Destination $ico -Force

$faits = 0
foreach ($lnk in $liens) {
  $existe = Test-Path -LiteralPath $lnk
  if (-not $existe -and (-not $Creer -or $lnk -eq $epingle)) { continue }
  try {
    # un raccourci « Clap » qui n'ouvre pas Clap (un autre programme du même nom) n'est jamais touché
    if ($existe -and -not $Creer -and -not (EstAClap $lnk)) { continue }
    if ($existe -and $lnk -eq $epingle -and -not (EstAClap $lnk)) { continue }
    $s = $sh.CreateShortcut($lnk)
    $s.TargetPath = $cible; $s.Arguments = $arguments; $s.WorkingDirectory = $CLAP; $s.IconLocation = "$ico,0"
    $s.WindowStyle = $(if ($fenetre) { 1 } else { 7 }); $s.Description = "Clap, l'atelier de vidéos"; $s.Save(); $faits++
  } catch { Write-Host "     Je n'ai pas pu créer l'icône $lnk" }
}
# Windows relit ses icônes (Bureau, menu Démarrer, barre des tâches)
if ($faits -and ($nouvelle -or $aRefaire)) { try { & (Join-Path $env:SystemRoot "System32\ie4uinit.exe") -show } catch {} }
exit 0
