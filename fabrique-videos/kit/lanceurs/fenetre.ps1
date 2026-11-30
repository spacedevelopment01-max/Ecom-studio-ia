# Construit la fenêtre de Clap sous Windows (Clap.exe, depuis 2.37) dans .clap\systeme\fenetre-clap\, avec le compilateur
# livré avec Windows (.NET Framework 4.6.2 ou plus, présent sur Windows 10 et 11). Rien n'est téléchargé : le moteur
# d'affichage (WebView2) est celui de Windows, et ses trois petits fichiers de liaison sont dans lanceurs\fenetre\lib.
# Appelé par raccourcis.ps1 (installation, mise à jour, démarrage de Clap). Ne refait rien si rien n'a changé.
# Écrit le chemin de Clap.exe s'il est prêt, rien sinon (Clap garde alors la fenêtre d'application d'Edge, comme avant).
$ErrorActionPreference = "Stop"
$CLAP = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$src = Join-Path $CLAP "lanceurs\fenetre"
$out = Join-Path $CLAP "systeme\fenetre-clap"
$exe = Join-Path $out "Clap.exe"
$ico = Join-Path $CLAP "app\images\clap.ico"
try {
  if (-not (Test-Path -LiteralPath (Join-Path $src "Clap.cs"))) { exit 0 }
  # .NET Framework 4.6.2 ou plus (numéro 394802)
  $rel = 0; try { $rel = (Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" -ErrorAction Stop).Release } catch {}
  if ($rel -lt 394802) { exit 0 }
  $csc = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
  if (-not (Test-Path -LiteralPath $csc)) { $csc = Join-Path $env:WINDIR "Microsoft.NET\Framework\v4.0.30319\csc.exe" }
  if (-not (Test-Path -LiteralPath $csc)) { exit 0 }
  # l'empreinte de ce qui fait la fenêtre : rien n'a changé, rien n'est refait
  $parts = @("Clap.cs", "Clap.manifest", "lib\Microsoft.Web.WebView2.Core.dll", "lib\Microsoft.Web.WebView2.WinForms.dll") | ForEach-Object { (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $src $_)).Hash }
  if (Test-Path -LiteralPath $ico) { $parts += (Get-FileHash -Algorithm SHA256 -LiteralPath $ico).Hash }
  $emp = ($parts -join "-")
  $fEmp = Join-Path $out "empreinte.txt"
  if ((Test-Path -LiteralPath $exe) -and (Test-Path -LiteralPath $fEmp) -and ((Get-Content -LiteralPath $fEmp -Raw).Trim() -eq $emp)) { Write-Output $exe; exit 0 }

  New-Item -ItemType Directory -Force -Path $out | Out-Null
  # la fenêtre ouverte (une ancienne) est fermée le temps de la refaire, puis rouverte
  $ouverte = $false
  try { Get-Process -Name "Clap" -ErrorAction SilentlyContinue | Where-Object { $_.Path -and ($_.Path -ieq $exe) } | ForEach-Object { $ouverte = $true; Stop-Process -Id $_.Id -Force } } catch {}
  if ($ouverte) { Start-Sleep -Milliseconds 800 }
  Copy-Item -Force -LiteralPath (Join-Path $src "lib\Microsoft.Web.WebView2.Core.dll"), (Join-Path $src "lib\Microsoft.Web.WebView2.WinForms.dll"), (Join-Path $src "lib\LICENCE-WebView2.txt") -Destination $out
  # le fichier de liaison, pour chaque architecture : à côté (x64\…, dit par Clap.exe) et là où la bibliothèque le cherche seule
  foreach ($a in "x64", "x86", "arm64") {
    foreach ($d in (Join-Path $out $a), (Join-Path $out "runtimes\win-$a\native")) {
      New-Item -ItemType Directory -Force -Path $d | Out-Null; Copy-Item -Force -LiteralPath (Join-Path $src "lib\$a\WebView2Loader.dll") -Destination $d
    }
  }
  $tmp = Join-Path $out "Clap-nouveau.exe"
  Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
  $opts = @("/nologo", "/target:winexe", "/platform:anycpu", "/optimize+", "/out:$tmp", "/win32manifest:$(Join-Path $src 'Clap.manifest')",
            "/r:System.Windows.Forms.dll", "/r:System.Drawing.dll", "/r:$(Join-Path $out 'Microsoft.Web.WebView2.Core.dll')", "/r:$(Join-Path $out 'Microsoft.Web.WebView2.WinForms.dll')")
  if (Test-Path -LiteralPath $ico) { $opts += "/win32icon:$ico" }
  $opts += (Join-Path $src "Clap.cs")
  $ErrorActionPreference = "Continue"; $sortie = & $csc @opts 2>&1; $code = $LASTEXITCODE; $ErrorActionPreference = "Stop"
  # l'icône refusée par le compilateur : la fenêtre se construit quand même (elle prend son icône dans le fichier, à l'ouverture)
  if (($code -or -not (Test-Path -LiteralPath $tmp)) -and ($opts -match "^/win32icon:")) {
    try { Add-Content -LiteralPath (Join-Path $CLAP "donnees\fenetre.log") -Value "$((Get-Date).ToString('s'))  construction avec l'icône refusée : $($sortie | Out-String)" -Encoding UTF8 } catch {}
    $opts = $opts | Where-Object { $_ -notmatch "^/win32icon:" }
    $ErrorActionPreference = "Continue"; $sortie = & $csc @opts 2>&1; $code = $LASTEXITCODE; $ErrorActionPreference = "Stop"
  }
  if ($code -or -not (Test-Path -LiteralPath $tmp)) { throw "la fenêtre de Clap ne s'est pas construite : $($sortie | Out-String)" }
  Move-Item -Force -LiteralPath $tmp -Destination $exe
  Set-Content -LiteralPath $fEmp -Value $emp -Encoding ASCII
  if ($ouverte) { Start-Process -FilePath $exe -WorkingDirectory $CLAP | Out-Null }
  Write-Output $exe
} catch {
  try { Add-Content -LiteralPath (Join-Path $CLAP "donnees\fenetre.log") -Value "$((Get-Date).ToString('s'))  $($_.Exception.Message)" -Encoding UTF8 } catch {}
  if (Test-Path -LiteralPath $exe) { Write-Output $exe }
}
exit 0
