// Clap 3.29 (fabrique-videos/kit) : l'installation et l'ouverture de Clap sous Windows. Des clients n'arrivaient pas à
// installer ou à ouvrir Clap : Node, Python, Git et Claude Code repris de l'ordinateur (une vieille version, une version
// 32 bits ou ARM, un outil désinstallé plus tard), les ordinateurs ARM (Snapdragon) arrêtés à l'étape 4, la transcription
// qui ne se charge pas sur un Windows tout neuf (deux fichiers de Microsoft absents), l'antivirus qui inspecte les connexions
// (« Vérifie ta connexion à Internet », sans fin), « OK » écrit sans vérifier, une question cachée derrière les fenêtres qui
// empêchait Clap de s'ouvrir, une icône qui ne faisait rien quand Clap était occupé, deux installations en même temps, une
// fenêtre qui se fermait sans un mot, de longs silences, des conseils qui tournaient en rond.
// Ces essais lisent installer.ps1, lanceur.ps1 et « Installer Clap.bat » comme du texte : aucun ne remplace un essai sur un
// vrai Windows. Avec un PowerShell sous la main, les fonctions de pure logique tournent pour de vrai (analyse de la syntaxe
// comprise) : CLAP_PWSH=/chemin/vers/pwsh npx vitest run tests/clap-329-installation-windows.test.ts
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const ps = lire("installer.ps1");
const lanceur = lire("lanceurs/lanceur.ps1");
const bat = fs.readFileSync(path.join(KIT, "lanceurs", "autonome", "Installer Clap.bat")).toString("utf8");
// le texte d'une étape de l'installation (« # ——— n/6 … » jusqu'à l'étape suivante), et celui du bloc d'échec
const etape = (n: number) => {
  const i = ps.indexOf(`# ——— ${n}/6`);
  const j = n < 6 ? ps.indexOf(`# ——— ${n + 1}/6`) : ps.lastIndexOf("\n} catch {");
  expect(i, `étape ${n}`).toBeGreaterThan(0);
  expect(j, `fin de l'étape ${n}`).toBeGreaterThan(i);
  return ps.slice(i, j);
};
const echec = ps.slice(ps.lastIndexOf("\n} catch {"));
const fonction = (texte: string, nom: string) => {
  const i = texte.indexOf(`function ${nom}`);
  expect(i, nom).toBeGreaterThanOrEqual(0);
  const j = texte.indexOf("\n}\n", i);
  return texte.slice(i, j < 0 ? undefined : j + 2);
};
const avant = (texte: string, a: string, b: string) => {
  const i = texte.indexOf(a), j = texte.indexOf(b);
  expect(i, a).toBeGreaterThanOrEqual(0);
  expect(j, b).toBeGreaterThanOrEqual(0);
  expect(i, `« ${a} » avant « ${b} »`).toBeLessThan(j);
};

describe("Clap a ses outils à lui (Node, Python, Git, Claude Code)", () => {
  it("Node : celui de Clap, en 64 bits ; celui de l'ordinateur seulement si le téléchargement échoue, et s'il convient", () => {
    const e = etape(2);
    // plus de raccourci « un Node est déjà là, je le prends »
    expect(e).not.toMatch(/elseif \(Existe node\)/);
    expect(e).toMatch(/function NodeDeClap \{ return \(\(Test-Path "\$SYS\\node\\node\.exe"\) -and \(Test-Path "\$SYS\\node\\npm\.cmd"\) -and \(Pour64 "\$SYS\\node\\node\.exe"\)\) \}/);
    expect(e).toMatch(/if \(-not \(NodeDeClap\)\) \{/);
    // le secours : dans le catch du téléchargement, jamais avant
    const secours = e.slice(e.indexOf("} catch {", e.indexOf("if (-not (NodeDeClap)) {")));
    expect(secours).toMatch(/elseif \(-not \(Test-Path "\$SYS\\node\\node\.exe"\) -and \(NodeOrdinateur\)\)/);
    expect(secours).toMatch(/else \{ throw \$e \}/);
    const n = fonction(e, "NodeOrdinateur");
    expect(n).toMatch(/-ge 18 -and \$v\[1\] -eq "x64" -and \(Existe npm\)/);
    expect(n).toMatch(/-not \$_\.Source\.StartsWith\("\$SYS\\"/);   // jamais le Node de Clap pris pour celui de l'ordinateur
    // l'ancien Node n'est retiré qu'une fois le nouveau décompressé
    avant(e, 'Expand-Archive "$SYS\\node.zip" "$SYS\\node-tmp" -Force', 'if (Test-Path "$SYS\\node") { Remove-Item -Recurse -Force "$SYS\\node" }');
  });

  it("Python : téléchargé pour Clap (jamais celui de l'ordinateur d'abord), et vérifié en 64 bits", () => {
    const e = etape(2);
    avant(e, '$env:UV_PYTHON_PREFERENCE = "only-managed"', 'Uv venv --quiet --python $demande "$SYS\\python"');
    expect(e).toMatch(/try \{ \$code = Uv venv --quiet --python \$demande "\$SYS\\python" \} finally \{ Remove-Item Env:UV_PYTHON_PREFERENCE/);
    // en secours seulement, et jamais sur ARM : le Python de l'ordinateur
    expect(e).toMatch(/if \(\$code -and -not \$SUR_ARM\) \{[\s\S]*?\$code = Uv venv --quiet --python "3\.12" "\$SYS\\python"/);
    expect(e).toMatch(/if \(\$pf -and \$pf -ne "win-amd64"\) \{\s*\n\s*try \{ Remove-Item -Recurse -Force "\$SYS\\python" \} catch \{\}\s*\n\s*throw/);
    // un Python en place qu'on ne sait pas lire n'est jamais refait pour autant (la voix gratuite y est installée)
    expect(e).toContain('if ($pyOk) { $pf = PlateformePython; if ($pf -and $pf -ne "win-amd64") { $pyOk = $false } }');
  });

  it("Git : celui de Clap, version fixée avec son empreinte ; la liste de GitHub et le Git de l'ordinateur en secours", () => {
    const e = etape(5);
    expect(e).not.toMatch(/-not \(Existe git\) -and/);
    expect(e).toMatch(/\$GIT_ADRESSE = "https:\/\/github\.com\/git-for-windows\/git\/releases\/download\/v[0-9.]+\.windows\.\d+\/PortableGit-[0-9.]+-64-bit\.7z\.exe"/);
    expect(e).toMatch(/\$GIT_EMPREINTE = "[0-9a-f]{64}"/);
    const p = fonction(e, "PoserGit");
    avant(p, "Telecharger $GIT_ADRESSE $exe", "api.github.com/repos/git-for-windows/git/releases/latest");
    expect(p).toContain("$bon = ((Somme $exe) -eq $GIT_EMPREINTE)");
    expect(p).toMatch(/for \(\$i = 1; \$i -le 3 -and -not \$a; \$i\+\+\)/);   // la liste de GitHub : trois essais, plus un seul
    expect(p).toContain('if (-not $a) { throw "Git ne se télécharge pas" }');   // plus d'erreur obscure sur une liste vide
    // le Git de l'ordinateur : seulement quand celui de Clap n'a pas pu être installé
    avant(e, "try { PoserGit; $git = GitDeClap", "if (Existe git) {");
  });

  it("Claude Code : celui de Clap, dans son dossier ; celui de l'ordinateur seulement en secours", () => {
    const e = etape(5);
    expect(e).not.toMatch(/if \(-not \(Existe claude\)\)/);
    expect(e).toContain('$claudeCmd = "$SYS\\claude\\claude.cmd"');
    expect(e).toContain("$cl = ClaudeDeClap");
    avant(e, 'npm install -g --silent --no-fund --no-audit --prefix "$SYS\\claude" "@anthropic-ai/claude-code"', "elseif (ClaudeOrdinateur) {");
    // un .ps1 ou un alias nommé « claude » n'est jamais pris pour le programme
    expect(fonction(e, "ClaudeOrdinateur")).toMatch(/Get-Command claude -All -CommandType Application/);
  });

  it("« Lancer Clap » garde le Node de l'ordinateur en secours : un Clap d'avant 3.29 sans son Node s'ouvre encore après une mise à jour", () => {
    avant(lanceur, '$node = Join-Path $S "node\\node.exe"', "if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction SilentlyContinue).Source }");
  });
});

describe("Windows sur processeur ARM (Snapdragon)", () => {
  it("tous les outils sont pris en 64 bits Intel/AMD, sur tous les ordinateurs", () => {
    expect(ps).toContain('$ARCH = "x64"');
    expect(ps).not.toMatch(/aarch64|win-arm64\.zip|"arm64" \} else/);
    expect(etape(2)).toContain('"https://github.com/astral-sh/uv/releases/latest/download/uv-x86_64-pc-windows-msvc.zip"');
    expect(etape(2)).toContain('if ($SUR_ARM) { $demande = "cpython-3.12-windows-x86_64-none" }');
  });
  it("un Node, un uv ou un Python ARM d'une installation d'avant sont remplacés, et les pièces du moteur reprises", () => {
    expect(fonction(ps, "Machine")).toMatch(/0x8664\) \{ return "x64" \}[\s\S]*0xAA64\) \{ return "arm64" \}/);
    expect(etape(2)).toContain('if ((Test-Path $uv) -and -not (Pour64 $uv)) { try { Remove-Item -Recurse -Force "$SYS\\uv" } catch {} }');
    expect(etape(2)).toContain("$script:nodeChange = $true");
    expect(etape(4)).toMatch(/if \(\$script:nodeChange -and \(Test-Path node_modules\)\)/);
  });
  it("Windows 10 sur ARM : l'installation s'arrête tout de suite, avec la raison (au lieu d'échouer à l'étape 4)", () => {
    expect(etape(1)).toMatch(/if \(\$SUR_ARM\) \{\s*\n\s*if \(\[Environment\]::OSVersion\.Version\.Build -lt 22000\) \{ \$script:conseil = "arm10"; throw/);
    expect(echec).toMatch(/\$genre -eq "arm10"\) \{ Write-Host "[^"]*Windows 11/);
  });
});

describe("les fichiers de Microsoft dont la transcription a besoin (msvcp140.dll)", () => {
  const e3 = etape(3);
  it("sont pris dans un paquet à l'empreinte contrôlée, et posés seulement si Windows y reconnaît la signature de Microsoft", () => {
    const p = fonction(e3, "PoserRuntime");
    expect(p).toMatch(/Telecharger "https:\/\/files\.pythonhosted\.org\/packages\/[0-9a-f\/]+\/msvc_runtime-[0-9.]+-cp312-cp312-win_amd64\.whl" \$roue/);
    expect(p).toMatch(/if \(\(Somme \$roue\) -ne "[0-9a-f]{64}"\) \{ throw/);
    expect(p).toMatch(/foreach \(\$n in \$noms\) \{ if \(-not \(SigneMicrosoft "\$d\\\$n"\)\) \{ throw/);
    expect(fonction(e3, "SigneMicrosoft")).toMatch(/Get-AuthenticodeSignature[\s\S]*-eq "Valid"[\s\S]*O=Microsoft Corporation/);
    avant(p, 'if (-not (SigneMicrosoft "$d\\$n")) { throw', "Copy-Item -LiteralPath");
  });
  it("vont dans le dossier de Clap seulement, sans jamais remplacer un fichier déjà là, et un échec ne casse rien", () => {
    const p = fonction(e3, "PoserRuntime");
    expect(p).toMatch(/\$racinePy\.StartsWith\("\$SYS\\"/);   // jamais dans un Python de l'ordinateur
    expect(p).toMatch(/if \(-not \(Test-Path -LiteralPath \$v\)\) \{ Copy-Item/);
    expect(p).toMatch(/\} catch \{ Info "Je n'ai pas pu poser/);
    expect(p).toContain("$script:conseil = $conseilAvant");
    expect(p).not.toMatch(/System32\\msvcp140|SystemRoot/);   // rien n'est changé dans Windows
  });
  it("sont posés avant le premier essai sur un Windows qui ne les a pas ; sinon seulement si la transcription ne se charge pas", () => {
    avant(e3, "if (-not (Test-Path -LiteralPath $dllWindows)) { $runtimePose = PoserRuntime }", "$codeTr = Transcription");
    expect(e3).toMatch(/if \(\$codeTr -ne 0 -and \$codeTr -ne 2 -and \$null -eq \$runtimePose\) \{/);
    // l'essai qui n'a rien changé est défait
    expect(e3).toMatch(/else \{ foreach \(\$v in \$runtimePose\) \{ Remove-Item -LiteralPath \$v -Force/);
  });
  it("s'ils ne peuvent pas être posés, le message dit quoi installer (plus « double-clique de nouveau » sans fin)", () => {
    expect(e3).toMatch(/\$script:conseil = "runtime"/);
    const m = echec.slice(echec.indexOf('$genre -eq "runtime") {'));
    expect(m.slice(0, 700)).toContain("https://aka.ms/vs/17/release/vc_redist.x64.exe");
  });
});

describe("un antivirus ou un réseau d'entreprise qui inspecte les connexions", () => {
  it("les certificats de confiance de Windows sont donnés à Node EN PLUS des siens, à l'installation et à chaque démarrage", () => {
    const a = fonction(ps, "ExporterRacines"), b = fonction(lanceur, "ExporterRacines");
    expect(a).toBe(b);   // la même fonction des deux côtés
    expect(a).toMatch(/"Cert:\\LocalMachine\\Root", "Cert:\\CurrentUser\\Root"/);
    expect(a).toContain("-----BEGIN CERTIFICATE-----");
    expect(a).toMatch(/\$c\.NotAfter -lt \$maintenant/);   // jamais un certificat périmé
    expect(a).toMatch(/WriteAllText\("\$dest\.tmp"[\s\S]*Move-Item -Force -LiteralPath "\$dest\.tmp" -Destination \$dest/);   // jamais un fichier à moitié écrit
    for (const [t, s] of [[ps, "$SYS"], [lanceur, "$S"]] as const) {
      expect(t).toContain(`try { [void](ExporterRacines "${s}\\racines.pem") } catch {}`);
      expect(t).toContain(`{ $env:NODE_EXTRA_CA_CERTS = "${s}\\racines.pem" }`);
      // un réglage déjà fait sur l'ordinateur est respecté
      expect(t).toContain("$dejaRegle = ($env:NODE_EXTRA_CA_CERTS -and (Test-Path -LiteralPath $env:NODE_EXTRA_CA_CERTS))");
    }
    avant(lanceur, 'ExporterRacines "$S\\racines.pem"', "Start-Process -FilePath $node");
    // rien qui remplace la liste de Node, ni qui change ses options pour tous les programmes
    for (const t of [ps, lanceur]) expect(t).not.toMatch(/NODE_OPTIONS|use-system-ca|NODE_TLS_REJECT_UNAUTHORIZED|UV_NATIVE_TLS|--native-tls|SkipCertificateCheck|ServerCertificateValidationCallback/);
  });
  it("uv n'est relancé avec les certificats de Windows que s'il a échoué, et « Lancer Clap » s'en souvient", () => {
    const u = fonction(ps, "Uv");
    avant(u, "& $uv @args | Out-Host", '$env:UV_SYSTEM_CERTS = "1"');
    expect(u).toMatch(/if \(\$code -and -not \$env:UV_SYSTEM_CERTS\) \{/);
    expect(u).toMatch(/if \(\$code\) \{ Remove-Item Env:UV_SYSTEM_CERTS[^\n]*\}\s*\n\s*else \{ try \{ \[IO\.File\]::WriteAllText\("\$SYS\\certificats-windows\.txt"/);
    expect(u).toContain("return $code");
    expect(lanceur).toContain('if (Test-Path -LiteralPath "$S\\certificats-windows.txt") { $env:UV_SYSTEM_CERTS = "1" }');
    // plus aucun appel direct à uv.exe qui échapperait à ce nouvel essai
    expect(ps).not.toMatch(/& "\$SYS\\uv\\uv\.exe"/);
    expect(etape(3)).toContain("$code = Uv pip install --quiet --python $py faster-whisper numpy pillow truststore");
  });
});

describe("« OK » seulement après vérification", () => {
  it("Git et Claude Code doivent répondre ; sinon ils sont réinstallés une fois", () => {
    const e = etape(5);
    expect(fonction(e, "GitDeClap")).toMatch(/Essai "\$SYS\\git\\bin\\bash\.exe" "--version" \d+[\s\S]*Essai "\$SYS\\git\\cmd\\git\.exe" "--version" \d+/);
    expect(e).toContain('if ($git -eq 0) { Ok "Git" }');
    expect(e).not.toMatch(/\nOk "Git"/);
    expect(e).toMatch(/function ClaudeDeClap \{[^\n]*--version/);
    expect(e).toContain('if ($cl -eq 0) { Ok "Claude Code (la connexion à ton compte Claude se fera dans la page de Clap)" }');
    expect(e).not.toMatch(/\nOk "Claude Code/);
    expect(e).toMatch(/for \(\$essai = 1; \$essai -le 2 -and \$cl -ne 0 -and \$cl -ne -2; \$essai\+\+\)/);
    // la décompression de Git : son code de sortie est lu
    expect(fonction(e, "PoserGit")).toMatch(/\$p = Start-Process -Wait -PassThru[^\n]*\n\s*Remove-Item \$exe\s*\n\s*if \(\$p\.ExitCode\) \{ throw/);
  });
  it("une vérification qui ne répond pas à temps n'arrête jamais une installation qui marchait", () => {
    const es = fonction(ps, "Essai");
    expect(es).toMatch(/WaitForExit\(\$secondes \* 1000\)\) \{[^\n]*return -2 \}/);
    expect(es).toMatch(/\} catch \{ return -1 \}/);
    const e = etape(5);
    // Claude Code installé mais muet à la vérification : on le dit, on ne s'arrête pas ; on ne s'arrête que si npm a échoué
    expect(e).toMatch(/elseif \(\$codeNpm\) \{ \$script:conseil = "internet"; throw "Claude Code ne s'installe pas" \}\s*\nelse \{ Info /);
  });
  it("les icônes : « OK » seulement pour celles qui existent", () => {
    const e = etape(6);
    expect(e).toMatch(/\$icBureau = Test-Path -LiteralPath \(Join-Path \(\[Environment\]::GetFolderPath\("Desktop"\)\) "Clap\.lnk"\)/);
    expect(e).toContain('if ($icBureau -and $icMenu) { Ok "Icône Clap sur le Bureau et dans le menu Démarrer" }');
    expect(e).toMatch(/else \{ Info "Pas d'icône Clap cette fois : pour ouvrir Clap, double-clique sur « Lancer Clap »/);
    expect(e).not.toMatch(/\nOk "Icône Clap sur le Bureau et dans le menu Démarrer"/);
  });
});

describe("la fin de l'installation", () => {
  it("Clap s'ouvre d'abord ; la question sur le dossier téléchargé vient ensuite, devant les autres fenêtres", () => {
    const e = etape(6);
    avant(e, '& (Join-Path $CLAP "lanceurs\\lanceur.ps1") -Cache', "try { ProposerSuppression }");
    const p = fonction(ps, "ProposerSuppression");
    expect(p).toMatch(/New-Object System\.Windows\.Forms\.Form -Property @\{ TopMost = \$true/);
    expect(p).toMatch(/MessageBox\]::Show\(\$devant, \$q, "Clap"/);
    // si la fenêtre « devant » ne peut pas se faire, la question s'affiche comme avant
    expect(p).toMatch(/\} catch \{ \$rep = \[System\.Windows\.Forms\.MessageBox\]::Show\(\$q, "Clap", "YesNo", "Question"\) \}/);
  });
});

describe("une seule installation à la fois", () => {
  it("un verrou, posé avant tout ; la deuxième fenêtre le dit et ne touche à rien", () => {
    avant(ps, 'New-Object System.Threading.Mutex($false, "Local\\ClapInstallation")', "Start-Transcript");
    expect(ps).toMatch(/if \(-not \$seule\) \{[\s\S]{0,400}déjà en cours dans une autre fenêtre[\s\S]{0,300}exit 0/);
    // une installation fermée en route laisse le verrou « abandonné » : il est à nous, on continue
    expect(ps).toContain("try { $seule = $script:verrou.WaitOne(0) } catch { $seule = $true }");
  });
  it("le verrou est lâché avant d'ouvrir Clap, et dès l'échec : « double-clique de nouveau » marche, fenêtre ouverte ou non", () => {
    avant(etape(6), "LacherVerrou", '& (Join-Path $CLAP "lanceurs\\lanceur.ps1") -Cache');
    avant(echec, "LacherVerrou", 'Read-Host "Appuie sur Entrée pour fermer"');
    expect(ps).toMatch(/function LacherVerrou \{ try \{ if \(\$script:verrou\) \{ \$script:verrou\.ReleaseMutex\(\)/);
  });
});

describe("« Lancer Clap » quand le port de Clap est pris", () => {
  const e3 = lanceur.slice(lanceur.indexOf("# 3. Clap tourne déjà"), lanceur.indexOf("# 4. tout est-il installé"));
  it("Clap qui met du temps à répondre a 40 secondes avant qu'on conclue", () => {
    expect(e3).toMatch(/if \(\$lancee -eq \$null -and -not \$PortPris -and \(PortOccupe\)\) \{/);
    expect(e3).toMatch(/\$limite = \(Get-Date\)\.AddSeconds\(40\)/);
    expect(e3).toMatch(/while \(\$lancee -eq \$null -and \(Get-Date\) -lt \$limite -and \(PortOccupe\)\) \{ Start-Sleep -Seconds 2; \$lancee = VersionLancee \}/);
    avant(e3, "$limite = (Get-Date).AddSeconds(40)", "if ($lancee -ne $null) {");
  });
  it("une icône ne reste plus sans rien faire : une fenêtre visible dit ce qui se passe", () => {
    const i = lanceur.indexOf("if (PortOccupe) {", lanceur.indexOf("# 4. tout est-il installé"));
    const bloc = lanceur.slice(i, lanceur.indexOf("# 5. démarrer Clap"));
    expect(bloc).not.toMatch(/if \(\$Cache -or \$Fond\) \{ exit 0 \}/);
    expect(bloc).toContain("if ($Fond -or $SansFenetre) { exit 0 }");   // jamais de question au démarrage de l'ordinateur ; Clap.exe a son message
    expect(bloc).toContain('if ($Cache) { Visible @("-PortPris") }');
    expect(lanceur).toMatch(/param\(\[switch\]\$Cache, \[switch\]\$Fond, \[switch\]\$SansFenetre, \[switch\]\$PortPris\)/);
    // c'est Clap lui-même qui tient le port : on le dit, et rien n'est arrêté sans que l'utilisateur le demande
    expect(bloc).toMatch(/CommandLine -like "\*serveur\.mjs\*--chef\*"/);
    avant(bloc, "$r = Read-Host", "ArreterClap");
    expect(bloc).toMatch(/if \(\$r -notmatch '\^\\s\*\(o\|oui\)\\s\*\$'\) \{ exit 0 \}/);
    expect(bloc).toContain("Un autre programme utilise déjà le port $PORT");
  });
});

describe("« Installer Clap.bat » ne se ferme plus sans un mot", () => {
  const lignes = bat.split("\r\n");
  it("n'a que des fins de ligne CRLF, pas de marque UTF-8, et finit par le repère juste après « exit /b »", () => {
    expect(bat.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(bat.charCodeAt(0)).not.toBe(0xfeff);
    expect(lignes.slice(-3)).toEqual(["exit /b", "::CLAP-ARCHIVE::", ""]);
    expect(lignes.some((l) => /^\s*(goto|call\s+:)/i.test(l))).toBe(false);
    expect(Buffer.byteLength(bat)).toBeLessThan(200000);
  });
  it("0 = l'archive est sortie, 7 = PowerShell a dit lui-même pourquoi non, autre chose = PowerShell n'a pas pu se lancer", () => {
    const k = lignes.findIndex((l) => l.startsWith("powershell"));
    expect(lignes[k]).toMatch(/-Command "[^"%]*"$/);   // ni % ni guillemet dans la commande : cmd la passe telle quelle
    expect(lignes[k]).toMatch(/Read-Host 'Appuie sur Entrée pour fermer' \| Out-Null; exit 7 \}"$/);
    expect(lignes[k + 1]).toBe('if "%ERRORLEVEL%"=="0" powershell -NoProfile -ExecutionPolicy Bypass -File "%CLAP_TEMP%\\.clap\\installer.ps1" & rmdir /s /q "%CLAP_TEMP%" 2>nul & exit /b');
    expect(lignes[k + 2]).toBe('if "%ERRORLEVEL%"=="7" rmdir /s /q "%CLAP_TEMP%" 2>nul & exit /b');
    const suite = lignes.slice(k + 3, -3);
    // tout autre code : un message, la fenêtre reste ouverte, et jamais cmd ne lit l'archive
    expect(suite.join("\n")).toMatch(/L'installation n'a pas pu démarrer/);
    expect(suite.join("\n")).toContain("shortsclap@gmail.com");
    expect(suite.at(-1)).toBe("pause");
    for (const l of suite) expect(l, l).toMatch(/^(echo\.|echo   [^&|<>^]*|set "CLAP_CODE=%ERRORLEVEL%"|rmdir \/s \/q "%CLAP_TEMP%" 2>nul|pause)$/);
  });
  it("« Lis-moi » dit quoi faire quand Windows refuse sans proposer « Exécuter quand même »", () => {
    const b = fs.readFileSync(path.join(KIT, "lanceurs", "windows", "Lis-moi.txt"));
    expect([b[0], b[1], b[2]]).toEqual([0xef, 0xbb, 0xbf]);
    const t = b.toString("utf8");
    expect(t.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(t).toMatch(/Si Windows refuse sans proposer « Exécuter quand même » : clic droit sur le fichier \.zip › Propriétés › coche « Débloquer »/);
  });
});

describe("plus de long silence", () => {
  it("une ligne toutes les 30 secondes pendant les étapes longues, sans changer la façon de les lancer", () => {
    const p = fonction(ps, "Patience");
    expect(p).toContain("[Console]::WriteLine(");
    expect(p).toContain("toujours en cours");
    expect(p).toMatch(/\} catch \{ return \$null \}/);   // si le fil ne démarre pas, rien ne change
    expect(etape(3)).toMatch(/\$pat = Patience "\$SYS\\cache"\s*\ntry \{ \$code = Uv pip install[^\n]*\} finally \{ FinPatience \$pat \}/);
    expect(etape(4)).toMatch(/try \{ npm install --silent --no-fund --no-audit; \$code = \$LASTEXITCODE \} finally \{ FinPatience \$pat \}/);
    expect(etape(4)).toMatch(/try \{ npx remotion browser ensure \| Out-Null; \$code = \$LASTEXITCODE \} finally \{ FinPatience \$pat \}/);
    expect(etape(6)).toMatch(/try \{ & \$py outils\/moteur\.py --reparer \| Out-Null; \$code = \$LASTEXITCODE \} finally \{ FinPatience \$pat \}/);
    expect(echec).toContain("try { FinPatience $pat } catch {}");
  });
  it("uv patiente 2 minutes (au lieu de 30 secondes) sur une connexion lente", () => {
    expect(etape(1)).toContain('$env:UV_HTTP_TIMEOUT = "120"');
    expect(lanceur).toContain('if (-not $env:UV_HTTP_TIMEOUT) { $env:UV_HTTP_TIMEOUT = "120" }');
  });
});

describe("le message d'échec dit ce qui bloque vraiment", () => {
  it("« Vérifie ta connexion » seulement quand Internet ne répond pas", () => {
    expect(echec).toMatch(/\{ \$genre = "internet"; try \{ if \(InternetRepond\) \{ \$genre = "filtre" \} \} catch \{\} \}/);
    expect(fonction(ps, "InternetRepond")).toMatch(/-TimeoutSec 10/);
    expect(echec).toMatch(/elseif \(\$genre -eq "internet"\) \{ Write-Host "  Vérifie ta connexion à Internet/);
    expect(echec).toMatch(/elseif \(\$genre -eq "filtre"\) \{\s*\n\s*Write-Host "  Ta connexion à Internet marche/);
  });
  it("au deuxième arrêt au même endroit pour la même raison, on ne dit plus de recommencer : on dit de nous écrire", () => {
    expect(echec).toContain('$cle = "$script:etape|$genre"');
    expect(echec).toMatch(/if \(\$avantE\.Count -eq 2 -and \$avantE\[0\] -eq \$cle\) \{ \$fois = \[int\]\$avantE\[1\] \+ 1 \}/);
    const deux = echec.slice(echec.indexOf("elseif ($fois -ge 2) {"), echec.indexOf('elseif ($genre -eq "filtre") {'));
    expect(deux).toContain("shortsclap@gmail.com");
    expect(deux).not.toMatch(/ouble-clique de nouveau|\$encore/);
    // ce qui a une vraie solution garde son message, même la deuxième fois
    for (const g of ["decompresser", "disque", "arm10", "runtime", "internet"]) avant(echec, `$genre -eq "${g}")`, "elseif ($fois -ge 2) {");
    // une installation réussie remet le compteur à zéro
    expect(etape(6)).toMatch(/Remove-Item -LiteralPath \(Join-Path \$env:LOCALAPPDATA "Clap\\essais-installation\.txt"\)/);
  });
  it("le détail pour le support est écrit avant de fermer le journal (il est dans le fichier qu'on nous envoie)", () => {
    avant(echec, 'Write-Host "  (Détail : $msg)"', "try { Stop-Transcript | Out-Null } catch {}");
    avant(echec, "$($err.InvocationInfo.ScriptLineNumber)", "try { Stop-Transcript | Out-Null } catch {}");
    expect(echec.trimEnd().endsWith("exit 1\n}")).toBe(true);
  });
});

describe("réinstaller par-dessus un ancien Clap", () => {
  const e1 = etape(1);
  it("met à jour le Clap déjà installé ailleurs, au lieu d'en créer un second, vide", () => {
    avant(e1, '$base = if ($env:CLAP_DESTINATION)', 'Join-Path $env:LOCALAPPDATA "Clap\\emplacement.txt"');
    // seulement sans dossier demandé, et quand il n'y a pas déjà un Clap à l'endroit habituel
    expect(e1).toContain('if (-not $env:CLAP_DESTINATION -and -not (Test-Path (Join-Path $base ".clap\\VERSION"))) {');
    expect(e1).toContain('if ($deja -and (Test-Path -LiteralPath (Join-Path $deja ".clap\\VERSION"))) { $base = $deja }');
    avant(e1, "{ $base = $deja }", "if ((Pareil $SRC_CLIENT $base)");
  });
  it("retire les fichiers que la nouvelle version n'a plus, avec la liste de la mise à jour, sans toucher aux données", () => {
    avant(e1, '$avant = @(); try { $f = Join-Path $CLAP ".fichiers"', '& robocopy.exe "$SRC" "$CLAP"');
    const i = e1.indexOf('$fN = Join-Path $SRC ".fichiers"');
    expect(i).toBeGreaterThan(e1.indexOf("if ($vIci -ne $vNouvelle) {"));
    const bloc = e1.slice(i, e1.indexOf('& robocopy.exe "$SRC\\donnees"'));
    // les mêmes dossiers protégés que outils/mise_a_jour.py (GARDER)
    const garder = fs.readFileSync(path.join(KIT, "outils", "mise_a_jour.py"), "utf8").match(/^GARDER = \(([^)]*)\)/m)![1].match(/'[^']+'/g)!.map((x) => x.slice(1, -1));
    expect(garder.length).toBeGreaterThan(4);
    for (const g of garder) expect(bloc, g).toContain(`"${g}"`);
    expect(bloc).toContain("if (Test-Path -LiteralPath (Join-Path $SRC $w)) { continue }");   // jamais un fichier que la nouvelle version a
    expect(bloc).toMatch(/GetFullPath\(\$ici\)\.StartsWith\(\$racine, \[StringComparison\]::OrdinalIgnoreCase\)\) \{ continue \}/);   // jamais hors du dossier de Clap
    expect(bloc).toContain("if ($avant.Count -gt 0 -and (Test-Path -LiteralPath $fN)) {");   // jamais sans les deux listes
    expect(bloc).not.toMatch(/\/MIR|\/PURGE/);
  });
  it("le modèle d'un nouveau compte suit la version ; les réglages ne sont jamais remplacés", () => {
    avant(e1, '& robocopy.exe "$SRC\\donnees" "$CLAP\\donnees" /E /XC /XN /XO', 'Copy-Item -LiteralPath $f -Destination (Join-Path $CLAP "donnees\\etat-depart.json") -Force');
    expect(e1).not.toMatch(/Copy-Item[^\n]*reglages\.json/);
  });
  it("le ménage : anciens dossiers temporaires retirés, marque d'Internet retirée sans parcourir systeme ni node_modules", () => {
    expect(e1).toMatch(/-Filter "clap-paquet-\*"[\s\S]{0,200}AddDays\(-1\) -and -not \(Pareil \$_\.FullName \$SRC_CLIENT\)/);
    const d = fonction(e1, "Debloquer");
    expect(d).toMatch(/\$e\.Name -ne "node_modules" -and \$e\.Name -ne "systeme"/);
    expect(d).toContain("ReparsePoint");
    expect(e1).not.toMatch(/Get-ChildItem -LiteralPath \$DEST -Recurse -Force -File/);
  });
});

describe("les fichiers eux-mêmes", () => {
  it("marque UTF-8 au début des .ps1, CRLF dans les .bat, et rien que Windows PowerShell 5.1 ne sait pas lire", () => {
    for (const f of ["installer.ps1", "lanceurs/lanceur.ps1"]) {
      const b = fs.readFileSync(path.join(KIT, f));
      expect([b[0], b[1], b[2]], f).toEqual([0xef, 0xbb, 0xbf]);
      const code = b.toString("utf8").split("\n").filter((l) => !l.trimStart().startsWith("#") && !l.includes("#!/bin/sh"));
      for (const l of code) {
        expect(l, l).not.toMatch(/\?\?|\?\.|\) \? |&& |\|\| /);   // ??, ?., a ? b : c, && et || : PowerShell 7 seulement
        expect(l, l).not.toMatch(/[‘’“”–—]/);   // PowerShell prend ces signes pour des guillemets ou des tirets
      }
    }
    const lancer = fs.readFileSync(path.join(KIT, "lanceurs", "windows", "Lancer Clap.bat")).toString("utf8");
    expect(lancer.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });
  it("les messages au client ne nomment Claude que pour son compte, et gardent l'adresse du support", () => {
    const messages = [...ps.matchAll(/(?:Write-Host|Info|Ok|throw|Read-Host) "([^"]*)"/g)].map((m) => m[1]);
    expect(messages.length).toBeGreaterThan(60);
    for (const m of messages) expect(m.replace(/compte Claude|Claude Code/g, ""), m).not.toMatch(/Claude|Anthropic/);
    expect(ps).toContain("shortsclap@gmail.com");
  });
});

// —— avec un vrai PowerShell (CLAP_PWSH) : la syntaxe, puis les fonctions de pure logique, pour de vrai
const PWSH = process.env.CLAP_PWSH || "";
describe.skipIf(!PWSH)("avec PowerShell (CLAP_PWSH)", () => {
  const lancer = (script: string, args: string[]) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-ps-"));
    const f = path.join(d, "essai.ps1");
    fs.writeFileSync(f, script);
    const r = spawnSync(PWSH, ["-NoProfile", "-File", f, ...args, d], { encoding: "utf8", env: { ...process.env, DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: "1" } });
    return { code: r.status, sortie: (r.stdout || "") + (r.stderr || "") };
  };
  it("aucune erreur de syntaxe, aucune écriture réservée à PowerShell 7", () => {
    const script = `
$n = 0
foreach ($f in $args[0], $args[1]) {
  $jetons = $null; $erreurs = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseFile($f, [ref]$jetons, [ref]$erreurs)
  foreach ($e in $erreurs) { Write-Host "$f : $($e.Extent.StartLineNumber) : $($e.Message)"; $n++ }
  foreach ($x in $ast.FindAll({ param($a) $a.GetType().Name -in "TernaryExpressionAst", "PipelineChainAst" }, $true)) { Write-Host "$f : $($x.Extent.StartLineNumber) : PowerShell 7 seulement"; $n++ }
  foreach ($j in $jetons) { if ("$($j.Kind)" -in "QuestionQuestion", "QuestionQuestionEquals", "QuestionDot", "QuestionLBracket", "AndAnd", "OrOr") { Write-Host "$f : $($j.Extent.StartLineNumber) : $($j.Kind)"; $n++ } }
}
exit $n`;
    const r = lancer(script, [path.join(KIT, "installer.ps1"), path.join(KIT, "lanceurs", "lanceur.ps1")]);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });
  it("Machine, Uv, le retrait des anciens fichiers et le compteur d'essais font ce qu'ils disent", () => {
    // les fonctions sont prises telles quelles dans installer.ps1 ; hors de Windows, seuls les séparateurs de chemin sont adaptés
    const script = `
$ErrorActionPreference = "Stop"
$fichier, $T = $args
$surWindows = ($env:OS -eq "Windows_NT"); $sep = [IO.Path]::DirectorySeparatorChar
$texte = [IO.File]::ReadAllText($fichier)
$ast = [System.Management.Automation.Language.Parser]::ParseFile($fichier, [ref]$null, [ref]$null)
$fonctions = @{}; foreach ($x in $ast.FindAll({ param($a) $a -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true)) { $fonctions[$x.Name] = $x.Extent.Text }
$rates = 0
function Verif($nom, $cond) { if (-not $cond) { $script:rates++; Write-Host "RATE $nom" } }
function Entre($a, $b) { $i = $texte.IndexOf($a); if ($i -lt 0) { throw "absent : $a" }; $j = $texte.IndexOf($b, $i); return $texte.Substring($i, $j - $i + $b.Length) }
function Info($t) {}
# Machine : un en-tête de programme fabriqué
Invoke-Expression $fonctions["Machine"]; Invoke-Expression $fonctions["Pour64"]
function Faux($nom, $lo, $hi) { $b = New-Object byte[] 256; $b[0] = 0x4D; $b[1] = 0x5A; $b[0x3C] = 0x80; $b[0x80] = 0x50; $b[0x81] = 0x45; $b[0x84] = $lo; $b[0x85] = $hi; $f = Join-Path $T $nom; [IO.File]::WriteAllBytes($f, $b); return $f }
Verif "x64" ((Machine (Faux "a.exe" 0x64 0x86)) -eq "x64")
Verif "arm64" ((Machine (Faux "b.exe" 0x64 0xAA)) -eq "arm64" -and -not (Pour64 (Join-Path $T "b.exe")))
Verif "x86" ((Machine (Faux "c.exe" 0x4C 0x01)) -eq "x86")
Verif "inconnu" ((Machine (Join-Path $T "absent.exe")) -eq "" -and (Pour64 (Join-Path $T "absent.exe")))
# Uv : un faux uv qui échoue tant que UV_SYSTEM_CERTS n'est pas là
$SYS = $T; $marque = "$T\\certificats-windows.txt"
if ($surWindows) { $uv = Join-Path $T "uv.cmd"; Set-Content -LiteralPath $uv -Value "@echo off\`r\`necho %*>>\`"$T\\uv.log\`"\`r\`nif \`"%UV_SYSTEM_CERTS%\`"==\`"1\`" exit /b 0\`r\`nexit /b 2" }
else { $uv = Join-Path $T "uv.sh"; Set-Content -LiteralPath $uv -Value "#!/bin/sh\`necho \`"\`$*\`" >> $T/uv.log\`n[ \`"\`$UV_SYSTEM_CERTS\`" = 1 ] || exit 2\`nexit 0"; chmod +x $uv }
Invoke-Expression $fonctions["Uv"]
Remove-Item Env:UV_SYSTEM_CERTS -ErrorAction SilentlyContinue
$c = Uv venv --quiet --python 3.12 dossier
Verif "Uv réessaie avec les certificats de Windows et le note" ($c -eq 0 -and $c -is [int] -and $env:UV_SYSTEM_CERTS -eq "1" -and [IO.File]::Exists($marque))
$journal = @(Get-Content (Join-Path $T "uv.log"))
Verif "Uv passe ses arguments tels quels, deux fois" ($journal.Count -eq 2 -and $journal[0].Trim() -eq "venv --quiet --python 3.12 dossier")
Remove-Item Env:UV_SYSTEM_CERTS; [IO.File]::Delete($marque)
$uv = Join-Path $T "absent"; Verif "uv absent : -1" ((Uv x) -eq -1)
# le retrait des fichiers que la nouvelle version n'a plus
$lecture = Entre '  $avant = @(); try { $f = Join-Path $CLAP ".fichiers"' '$avant = @() }'
$bloc = Entre '    $fN = Join-Path $SRC ".fichiers"' "\`n  } catch {}"
$bloc = "try {\`n" + $bloc
if (-not $surWindows) { $bloc = $bloc.Replace("\`$w = \`$r -replace '/', '\\'", '$w = $r').Replace(".TrimEnd('\\') + '\\'", ".TrimEnd('/') + '/'") }
$SRC = Join-Path $T "src"; $CLAP = Join-Path $T "clap"
$tout = "VERSION", "outils/garde.py", "outils/vieux.py", "recettes/vieille.md", "donnees/etat-depart.json", "donnees/reglages.json", "systeme/node/node.exe", "modules/3d/consignes.md", "moteur/node_modules/x/a.js", "moteur/src/courante/style/mascotte.tsx", "outils/encore-la.py"
foreach ($r in $tout + "pas-dans-la-liste.txt") { $p = Join-Path $CLAP $r.Replace("/", $sep); New-Item -ItemType Directory -Force (Split-Path -Parent $p) | Out-Null; Set-Content $p "x" }
foreach ($r in "VERSION", "outils/garde.py", "outils/encore-la.py") { $p = Join-Path $SRC $r.Replace("/", $sep); New-Item -ItemType Directory -Force (Split-Path -Parent $p) | Out-Null; Set-Content $p "x" }
Set-Content (Join-Path $T "dehors.txt") "x"
[IO.File]::WriteAllText((Join-Path $CLAP ".fichiers"), (($tout + "../dehors.txt" + "outils/../../dehors.txt" + "" + ".fichiers") -join "\`n"))
[IO.File]::WriteAllText((Join-Path $SRC ".fichiers"), (("VERSION", "outils/garde.py", ".fichiers") -join "\`n"))
function La($r) { return (Test-Path -LiteralPath (Join-Path $CLAP $r.Replace("/", $sep))) }
Invoke-Expression $lecture; Invoke-Expression $bloc
Verif "retirés : l'ancien outil, l'ancienne recette" (-not (La "outils/vieux.py") -and -not (La "recettes/vieille.md"))
Verif "gardés : ce que la nouvelle version a, même hors de sa liste" ((La "VERSION") -and (La "outils/garde.py") -and (La "outils/encore-la.py"))
Verif "jamais touchés : données, outils téléchargés, nouveautés, mascotte" ((La "donnees/etat-depart.json") -and (La "donnees/reglages.json") -and (La "systeme/node/node.exe") -and (La "modules/3d/consignes.md") -and (La "moteur/node_modules/x/a.js") -and (La "moteur/src/courante/style/mascotte.tsx"))
Verif "jamais un fichier hors de l'ancienne liste, ni hors du dossier" ((La "pas-dans-la-liste.txt") -and (Test-Path (Join-Path $T "dehors.txt")))
Set-Content (Join-Path $CLAP ("outils" + $sep + "vieux.py")) "x"; Remove-Item -Force (Join-Path $CLAP ".fichiers")
Invoke-Expression $lecture; Invoke-Expression $bloc
Verif "sans ancienne liste, rien n'est retiré" (La "outils/vieux.py")
# le compteur d'essais
$compteur = Entre '  $fois = 1' "\`n  } catch {}"
$env:LOCALAPPDATA = Join-Path $T "local"
$script:etape = "3/6 (La transcription de la voix)"; $genre = "filtre"; $suite = @()
foreach ($k in 1..3) { Invoke-Expression $compteur; $suite += $fois }
$genre = "bloque"; Invoke-Expression $compteur; $suite += $fois
$script:etape = "4/6 (Le moteur vidéo)"; Invoke-Expression $compteur; $suite += $fois
Verif "le compteur : $suite" ("$suite" -eq "1 2 3 1 1")
exit $rates`;
    const r = lancer(script, [path.join(KIT, "installer.ps1")]);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });
});

describe("lanceur.ps1 : une mise à jour coupée ou qui ne démarre pas ne laisse plus Clap fermé", () => {
  const L = fs.readFileSync(path.join(__dirname, "..", "fabrique-videos", "kit", "lanceurs", "lanceur.ps1"), "utf8");
  it("la version d'avant est remise avant de démarrer Clap, seulement quand une mise à jour est en suspens", () => {
    const secours = L.indexOf('if (Test-Path -LiteralPath (Join-Path $secoursMaj "journal.json")) { [void](SecoursMaj "--secours") }');
    const depart = L.indexOf("$serveur = Start-Process -FilePath $node -ArgumentList $a -WorkingDirectory $CLAP -WindowStyle Hidden -PassThru");
    expect(secours).toBeGreaterThan(0);
    expect(depart).toBeGreaterThan(secours);
    expect(L).toMatch(/function SecoursMaj\(\[string\]\$mode\) \{[\s\S]{0,400}python\\Scripts\\python\.exe[\s\S]{0,300}-PassThru -Wait[\s\S]{0,120}catch \{ return 0 \}/);
  });
  it("le retour immédiat ne se fait que si la nouvelle version s'est arrêtée sans répondre, une seule fois, jamais sur une lenteur", () => {
    const bloc = L.slice(L.indexOf('if ($serveur -and (Test-Path -LiteralPath (Join-Path $secoursMaj "fini")))'), L.lastIndexOf("exit 0"));
    expect(bloc).toMatch(/if \(ClapRepond\) \{ break \}\s+if \(\$serveur\.HasExited\) \{\s+if \(-not \(ClapRepond\) -and \(SecoursMaj "--revenir"\) -eq 10\) \{ Start-Process[^\n]+\}\s+break/);
    expect(bloc.split("--revenir").length).toBe(2);
    expect(bloc).not.toMatch(/Stop-Process|taskkill/);
  });
});
