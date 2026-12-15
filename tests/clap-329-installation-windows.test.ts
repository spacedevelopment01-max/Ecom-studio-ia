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
// Deuxième relecture (même version) : la pièce du moteur relue dans le vrai package-lock.json, le code de sortie de
// l'installation lu par « Installer Clap.bat », le mode restreint de PowerShell dit en clair, un dossier temporaire par
// fenêtre, la place sur le disque, les raccourcis FFmpeg toujours écrits, les longs silences, et les outils de Clap donnés
// aussi aux clients mis à jour depuis Clap (installer.ps1 -Outils, lancé par « Lancer Clap » après le démarrage de Clap).
// Ces essais-là tournent pour de vrai avec CLAP_PWSH (PowerShell 7, avec des doublures) ; le fichier .bat lui-même n'est
// jamais exécuté ici (pas de cmd.exe) : seule sa commande PowerShell l'est.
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
    // (les deux réglages de patience de npm ont été ajoutés avec la deuxième relecture : voir « plus de long silence »)
    avant(e, 'npm install -g --silent --no-fund --no-audit --fetch-retries 5 --fetch-timeout 600000 --prefix "$SYS\\claude" "@anthropic-ai/claude-code"', "elseif (ClaudeOrdinateur) {");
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
    // numpy reste sous la version 2.4 (au-delà, il s'arrête net sur les processeurs anciens) : voir aussi l'essai avec PowerShell
    expect(etape(3)).toContain('$code = Uv pip install --quiet --python $py faster-whisper "numpy<2.4" pillow truststore');
    expect(ps).not.toMatch(/faster-whisper numpy /);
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
    // deux essais, comme avant ; ($claudeOccupe ne vaut que pour la mise à niveau des outils : voir plus bas)
    expect(e).toMatch(/for \(\$essai = 1; \$essai -le 2 -and \$cl -ne 0 -and \$cl -ne -2 -and -not \$claudeOccupe; \$essai\+\+\)/);
    expect(e).toMatch(/\$claudeOccupe = \$false\s*\nif \(\$Outils -and /);   // hors de la mise à niveau, il reste toujours faux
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
  // Deuxième relecture : le code de l'installation n'était pas lu (« if "%ERRORLEVEL%"=="0" powershell -File … & rmdir … &
  // exit /b ») : si installer.ps1 ne pouvait pas se lancer, ou s'arrêtait d'un coup, la fenêtre se fermait sans un mot. La
  // règle d'aujourd'hui : une seule commande PowerShell sort l'archive, lance l'installation et REND SON CODE ; cmd le lit.
  // (Ce fichier .bat ne peut pas être lancé ici : sa structure est contrôlée ligne par ligne, et sa commande PowerShell
  // tourne pour de vrai plus bas, avec CLAP_PWSH.)
  it("le code rendu est lu : 0 = installé, 3 et 7 = déjà expliqué dans la fenêtre, tout autre code = un message et la fenêtre reste ouverte", () => {
    const k = lignes.findIndex((l) => l.startsWith("powershell"));
    expect(lignes.filter((l) => /^\s*powershell\b/i.test(l)).length).toBe(1);   // une seule commande PowerShell dans tout le fichier
    expect(lignes[k]).toMatch(/^powershell -NoProfile -ExecutionPolicy Bypass -Command "[^"%]*"$/);   // ni % ni guillemet dans la commande : cmd la passe telle quelle
    expect(lignes[k].length).toBeLessThan(8000);   // cmd refuse une ligne de plus de 8191 caractères
    const commande = lignes[k].match(/-Command "([^"]*)"$/)![1];
    // la commande lance l'installation elle-même, attend sa fin et rend son code (1 si elle n'a pas pu se lancer)
    expect(commande).toMatch(/\$c=1; \$ErrorActionPreference='Continue'; try \{ & \(Join-Path \$PSHOME 'powershell\.exe'\) -NoProfile -ExecutionPolicy Bypass -File \$f; if \(\$null -ne \$LASTEXITCODE\) \{ \$c=\$LASTEXITCODE \} \} catch \{ \$c=1 \}/);
    expect(commande.endsWith("; exit $c")).toBe(true);
    // l'archive qui ne sort pas : dit dans la fenêtre, puis code 7
    expect(commande).toMatch(/Read-Host 'Appuie sur Entrée pour fermer' \| Out-Null; exit 7 \}; \$c=1;/);
    // cmd : le code est rangé tout de suite, puis lu sur des lignes simples (plus de « if … & … & exit /b » sur une ligne)
    expect(lignes[k + 1]).toBe('set "CLAP_CODE=%ERRORLEVEL%"');
    expect(lignes.slice(k + 2, k + 5)).toEqual(['if "%CLAP_CODE%"=="0" exit /b 0', 'if "%CLAP_CODE%"=="3" exit /b 3', 'if "%CLAP_CODE%"=="7" exit /b 7']);
    for (const l of lignes.slice(0, -3)) if (!/^(rem |powershell )/.test(l)) expect(l, l).not.toMatch(/[&|<^]/);   // aucune commande enchaînée (seul « chcp … >nul » redirige)
    const suite = lignes.slice(k + 5, -3);
    // tout autre code : un message, la fenêtre reste ouverte, et jamais cmd ne lit l'archive
    expect(suite.join("\n")).toMatch(/L'installation n'a pas pu démarrer/);
    expect(suite.join("\n")).toContain("shortsclap@gmail.com");
    expect(suite.join("\n")).toContain("(code %CLAP_CODE%)");
    expect(suite.at(-1)).toBe("pause");
    for (const l of suite) expect(l, l).toMatch(/^(echo\.|echo   [^&|<>^]*|pause)$/);
    // les codes viennent bien d'installer.ps1 : 0 à la fin, 3 après un arrêt expliqué (plus jamais 1)
    expect(etape(6)).toMatch(/\nStart-Sleep -Seconds 8\nexit 0$/);
    expect(echec.trimEnd()).toMatch(/Read-Host "Appuie sur Entrée pour fermer" \| Out-Null\n  exit 3[^\n]*\n\}$/);
    expect(echec).not.toMatch(/exit 1\b/);
  });
  it("deux double-clics ne se détruisent plus : chaque fenêtre crée son dossier temporaire et ne retire que celui-là", () => {
    // Avant : « %TEMP%\clap-paquet-%RANDOM%%RANDOM% », choisi par cmd d'après l'heure (deux fenêtres ouvertes à la même seconde
    // prenaient le même), créé avec -Force, puis « rmdir /s /q » à la fin de l'une sous les pieds de l'autre.
    expect(bat).not.toMatch(/CLAP_TEMP|%RANDOM%|rmdir|rd \/s|del \//i);
    const commande = lignes.find((l) => l.startsWith("powershell"))!.match(/-Command "([^"]*)"$/)![1];
    expect(commande).toContain("$x=Join-Path $env:TEMP ('clap-paquet-'+[IO.Path]::GetRandomFileName().Replace('.',''))");
    expect(commande).toContain("try { New-Item -ItemType Directory -Path $x | Out-Null; $d=$x } catch { }");   // sans -Force : un dossier déjà là n'est jamais repris
    expect(commande).not.toMatch(/New-Item[^;]*-Force/);
    // rien d'autre n'est retiré que ce dossier-là (et l'archive qu'elle y a posée)
    const retraits = [...commande.matchAll(/Remove-Item -LiteralPath ([^\s;]+)/g)].map((m) => m[1]);
    expect(retraits.sort()).toEqual(["$d", "$d", "$z"]);
    expect(commande.match(/Remove-Item|rmdir|\bdel\b|\brd\b/g)).toHaveLength(3);
    // le ménage des vieux dossiers (installer.ps1) reconnaît toujours ces dossiers-là, et jamais ceux de moins d'un jour
    expect(etape(1)).toMatch(/-Filter "clap-paquet-\*"[\s\S]{0,200}AddDays\(-1\)[\s\S]{0,300}\.clap\\installer\.ps1[\s\S]{0,120}clap\.zip/);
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
    expect(etape(4)).toMatch(/try \{ npm install --silent --no-fund --no-audit --fetch-retries 5 --fetch-timeout 600000; \$code = \$LASTEXITCODE \} finally \{ FinPatience \$pat \}/);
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
    // la raison est maintenant décidée par GenreEchec (le disque plein passe avant tout : voir « la place sur le disque »)
    expect(echec).toContain("$genre = GenreEchec $script:conseil $msg $libreFin");
    expect(fonction(ps, "GenreEchec")).toMatch(/try \{ if \(InternetRepond\) \{ return "filtre" \} \} catch \{\}\s*\n\s*return "internet"/);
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
    // le code 3 = « arrêt déjà expliqué dans la fenêtre » : « Installer Clap » le lit et n'ajoute aucun message (avant : 1)
    expect(echec.trimEnd()).toMatch(/\n  exit 3[^\n]*\n\}$/);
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

// —— Deuxième relecture (15 décembre 2026). Ce qui suit est lu comme du texte ; les mêmes corrections tournent pour de vrai,
// avec des doublures, dans « avec PowerShell (CLAP_PWSH) : la deuxième relecture », plus bas. Rien n'a tourné sur un vrai Windows.
describe("un ordinateur où Windows ne laisse tourner que les programmes signés (mode restreint de PowerShell)", () => {
  const sansCommentaires = (t: string) => t.split("\n").filter((l) => !l.trimStart().startsWith("#")).join("\n");
  it("installer.ps1 et lanceur.ps1 le voient avant la première ligne que ce mode refuse, et le disent", () => {
    for (const [nom, t] of [["installer.ps1", ps], ["lanceur.ps1", lanceur]] as const) {
      const i = t.indexOf('$modeLangage = "$($ExecutionContext.SessionState.LanguageMode)"');
      expect(i, nom).toBeGreaterThan(0);
      // au-dessus : ni type .NET, ni New-Object, ni Add-Type (seulement « param » et ses [switch])
      const dessus = sansCommentaires(t.slice(0, i)).replace(/\[switch\]/g, "");
      expect(dessus, nom).not.toMatch(/\[[A-Za-z]|New-Object|Add-Type/);
      const garde = t.slice(i, t.indexOf("\n}\n", i));
      expect(garde, nom).toMatch(/^[^\n]*\nif \(\$modeLangage -and \$modeLangage -ne "FullLanguage"\) \{/);
      expect(sansCommentaires(garde), nom).not.toMatch(/\[[A-Za-z]|New-Object|Add-Type/);   // le message lui-même n'appelle rien d'interdit
      expect(garde, nom).toContain("Windows bloque sur cet ordinateur les programmes qui n'ont pas de signature reconnue");
      expect(garde, nom).toContain("« Contrôle intelligent des applications »");
      expect(garde, nom).toContain("Windows ne permet pas toujours de le rallumer ensuite");   // ce qu'il faut savoir avant de l'éteindre
      expect(garde, nom).toContain("shortsclap@gmail.com");
      expect(garde, nom).toMatch(/Read-Host "Appuie sur Entrée pour fermer" \| Out-Null\s*\n\s*exit 3$/);
    }
    // la mise à niveau des outils ne demande jamais rien ; au démarrage de l'ordinateur non plus ; une icône (sans fenêtre) passe le relais à une fenêtre visible
    expect(ps).toMatch(/if \(\$modeLangage -and \$modeLangage -ne "FullLanguage"\) \{\s*\n\s*if \(\$Outils\) \{ exit 4 \}/);
    expect(lanceur).toMatch(/if \(\$modeLangage -and \$modeLangage -ne "FullLanguage"\) \{\s*\n\s*if \(\$Fond\) \{ exit 0 \}\s*\n\s*if \(\$Cache\) \{ Start-Process [^\n]*"-File", "`"\$PSCommandPath`""\) \| Out-Null; exit 0 \}/);
  });
  it("« Installer Clap.bat » aussi : avant de toucher à l'archive, et la fenêtre reste ouverte (code 7)", () => {
    const commande = bat.split("\r\n").find((l) => l.startsWith("powershell"))!.match(/-Command "([^"]*)"$/)![1];
    expect(commande.startsWith("$ErrorActionPreference='Stop'; $lm=('{0}' -f $ExecutionContext.SessionState.LanguageMode); if ($lm -and $lm -ne 'FullLanguage') { ")).toBe(true);
    const garde = commande.slice(0, commande.indexOf("$d=$null"));
    expect(garde).not.toMatch(/\[[A-Za-z]|New-Object|Add-Type/);
    expect(garde).toContain("Windows bloque sur cet ordinateur les programmes qui n''ont pas de signature reconnue");
    expect(garde).toContain("shortsclap@gmail.com");
    expect(garde.trimEnd().endsWith("Read-Host 'Appuie sur Entrée pour fermer' | Out-Null; exit 7 };")).toBe(true);
  });
});

describe("la place sur le disque", () => {
  it("5 Go pour une première installation, 1,5 Go pour un Clap déjà installé (qui n'était plus contrôlé du tout)", () => {
    const e = etape(1);
    expect(e).toContain('$dejaInstalle = Test-Path (Join-Path $CLAP "systeme\\pret.json")');
    expect(e).toContain("$voulue = PlaceVoulue $dejaInstalle $dejaLa");
    expect(e).toMatch(/if \(\$null -ne \$libre -and \$libre -lt \$voulue\) \{ \$script:conseil = "disque"; \$script:placeDite = "il reste \$\(EnGo \$libre\) Go libres, et il en faut environ \$\(EnGo \$voulue\)"; throw/);
    expect(e).not.toMatch(/2\.5GB|-not \(Test-Path \(Join-Path \$CLAP "systeme\\pret\.json"\)\) -and/);   // plus de « rien à contrôler si Clap est déjà installé »
    const p = fonction(ps, "PlaceVoulue");
    expect(p).toContain("if ($dejaInstalle) { return [long]1.5GB }");
    expect(p).toContain("return [long][math]::Max(1.5GB, 5GB - $dejaLa)");
  });
  it("la place est mesurée de nouveau à l'arrêt, et la phrase dit les vrais chiffres (plus « environ 2,5 Go »)", () => {
    avant(echec, "$libreFin = PlaceLibre $ou", "$genre = GenreEchec $script:conseil $msg $libreFin");
    const g = fonction(ps, "GenreEchec");
    // le disque plein passe avant « internet » et « filtre »
    avant(g, 'return "disque"', "InternetRepond");
    expect(g).toMatch(/\$null -ne \$libre -and \$libre -lt 500MB/);
    expect(g).toMatch(/ENOSPC/);
    const m = echec.slice(echec.indexOf('elseif ($genre -eq "disque") {'), echec.indexOf('elseif ($genre -eq "arm10")'));
    expect(m).toContain('Write-Host "  Ton disque est presque plein : $($script:placeDite) pour installer Clap."');
    expect(m).toContain('Write-Host "  Ton disque est plein : il reste $(EnGo $libreFin) Go libres, et l\'installation n\'a pas pu continuer."');
    expect(m).toContain("Fais de la place");
    expect(sansHash(ps)).not.toMatch(/2,5 Go/);
  });
});
function sansHash(t: string) { return t.split("\n").filter((l) => !l.trimStart().startsWith("#")).join("\n"); }

describe("le moteur vidéo : sa pièce propre à Windows et son FFmpeg", () => {
  it("la version de la pièce qui manque est lue sans convertir package-lock.json (qui a une entrée au nom vide)", () => {
    const v = fonction(ps, "VersionCompositeur");
    expect(v).toMatch(/Get-Content -LiteralPath \(Join-Path \$moteur "package-lock\.json"\) -Raw\) -match '"node_modules\/@remotion\/compositor-win32-x64-msvc":/);
    expect(v).toContain('node_modules\\@remotion\\renderer\\package.json');   // à défaut : la version du moteur de rendu installé
    expect(v).toMatch(/if \(\$v -notmatch '\^\[0-9\]\+\\\.\[0-9\]\+\\\.\[0-9\]\+[^']*\$'\) \{ return "" \}/);   // jamais autre chose qu'un numéro de version dans la commande npm
    // plus de conversion du fichier entier dans l'étape 4
    expect(etape(4)).not.toMatch(/package-lock\.json[^\n]*ConvertFrom-Json/);
    // le vrai fichier a bien cette entrée au nom vide (c'est elle que la conversion refusait) et cette pièce
    const verrou = JSON.parse(fs.readFileSync(path.join(KIT, "moteur", "package-lock.json"), "utf8"));
    expect(Object.keys(verrou.packages)).toContain("");
    expect(verrou.packages["node_modules/@remotion/compositor-win32-x64-msvc"].version).toMatch(/^\d+\.\d+\.\d+/);
  });
  it("les raccourcis ffmpeg.cmd et ffprobe.cmd de Clap sont toujours écrits : un FFmpeg de l'ordinateur n'est plus pris tel quel", () => {
    const e = etape(4);
    expect(e).not.toMatch(/Existe ffmpeg|FFmpeg de ton ordinateur/);
    expect(e).toMatch(/\nif \(\$comp\) \{ RaccourcisFfmpeg \$comp; Ok "FFmpeg \(fourni par le moteur vidéo\)" \}\s*\nelseif \(-not \$Outils\) \{ throw "le compositeur du moteur vidéo manque" \}/);
    const r = fonction(ps, "RaccourcisFfmpeg");
    expect(r).toMatch(/foreach \(\$n in "ffmpeg", "ffprobe"\) \{\s*\n\s*\$ligne = "@`"%~dp0\.\.\\\.\.\\moteur\\node_modules\\@remotion\\\$comp\\\$n\.exe`" %\*"/);
    // Clap complet seulement avec ce raccourci (c'est ce que note pret.json)
    expect(etape(6)).toMatch(/\$outilsComplets = \([^\n]*\(Test-Path "\$SYS\\bin\\ffmpeg\.cmd"\)\)/);
  });
});

describe("plus de long silence (deuxième relecture)", () => {
  it("chaque téléchargement, chaque décompression et la grande copie ont leur ligne qui patiente", () => {
    const t = fonction(ps, "Telecharger");
    expect(t).toMatch(/\$suivi = Patience \$dest\s*\n\s*try \{[\s\S]*\} finally \{ FinPatience \$suivi \}/);
    expect(etape(1)).toMatch(/\$pat = Patience ""\s*\n\s*try \{ & robocopy\.exe "\$SRC" "\$CLAP" [^\n]*\$codeCopie = \$LASTEXITCODE \} finally \{ FinPatience \$pat \}\s*\n\s*if \(\$codeCopie -ge 8\) \{ throw/);
    expect(etape(2)).toMatch(/\$pat = Patience ""\s*\n\s*try \{ Expand-Archive "\$SYS\\node\.zip" "\$SYS\\node-tmp" -Force \} finally \{ FinPatience \$pat \}/);
    expect(etape(2)).toMatch(/\$pat = Patience "\$SYS\\pythons"\s*\n\s*try \{\s*\n\s*try \{ \$code = Uv venv /);
    expect(fonction(etape(5), "PoserGit")).toMatch(/\$pat = Patience ""\s*\n\s*try \{ \$p = Start-Process -Wait -PassThru [^\n]*\} finally \{ FinPatience \$pat \}/);
  });
  it("Claude Code : la ligne dit combien de Mo sont arrivés, et l'étape annonce une durée honnête", () => {
    const e = etape(5);
    expect(e).toContain('Etape 5 "Claude Code" "2 à 15 minutes selon ta connexion, environ 230 Mo la première fois"');
    expect(e).not.toMatch(/Etape 5 [^\n]*"1 à 2 minutes"/);
    expect(e).toMatch(/\$pat = Patience "\$SYS\\claude"\s*\n\s*try \{\s*\n\s*if \(\$essai -eq 1\) \{ npm install -g /);
    expect(ps).toContain("10 à 30 minutes la première fois, selon ta connexion (plus de 1 Go à télécharger)");
  });
  it("npm réessaie 5 fois et attend 10 minutes une réponse, partout où il télécharge", () => {
    const appels = sansHash(ps).split("\n").filter((l) => /\bnpm install\b/.test(l));
    expect(appels.length).toBe(4);   // les pièces du moteur, la pièce propre à Windows, Claude Code (deux essais)
    for (const l of appels) for (const m of l.match(/npm install [^;]*/g)!) expect(m, m).toContain("--fetch-retries 5 --fetch-timeout 600000");
  });
  it("après une mise en veille, une seule ligne, avec la vraie durée ; et les lignes ne s'arrêtent plus après 1 h 30", () => {
    const p = fonction(ps, "Patience");
    expect(p).toContain("$prochain = [math]::Floor($s / $etat.pas) * $etat.pas + $etat.pas");
    expect(p).not.toMatch(/\$prochain \+= 30|AddMinutes\(90\)/);
  });
});

describe("ce qui est téléchargé est contrôlé avant d'être lancé ou mis en place", () => {
  it("Git de secours : sans l'empreinte que GitHub donne avec le fichier, il n'est ni téléchargé ni lancé", () => {
    const p = fonction(etape(5), "PoserGit");
    expect(p).toMatch(/\$attendue = ""; if \("\$\(\$a\.digest\)" -match '\^sha256:\(\[0-9a-fA-F\]\{64\}\)\$'\) \{ \$attendue = \$Matches\[1\]\.ToLower\(\) \}/);
    avant(p, "if (-not $attendue) {", "Telecharger $a.browser_download_url $exe");
    expect(p).toMatch(/if \(-not \$attendue\) \{ Remove-Item -LiteralPath \$exe -Force -ErrorAction SilentlyContinue; throw "Git ne se télécharge pas \(/);
    expect(p).toContain('if ((Somme $exe) -ne $attendue) { Remove-Item -LiteralPath $exe -Force -ErrorAction SilentlyContinue; throw "le fichier de Git est abîmé" }');
    expect(p).not.toMatch(/if \(\$attendue -and/);   // plus de « s'il y a une empreinte, on contrôle ; sinon on lance quand même »
  });
  it("uv est décompressé à côté, puis mis en place d'un coup (comme Node)", () => {
    const p = fonction(etape(2), "PoserUv");
    expect(p).toContain('Expand-Archive "$SYS\\uv.zip" "$SYS\\uv-tmp" -Force');
    avant(p, 'if ((Somme "$SYS\\uv.zip") -ne', "Expand-Archive");
    avant(p, "Expand-Archive", 'if (Test-Path "$SYS\\uv") { Remove-Item -Recurse -Force "$SYS\\uv" }');
    expect(etape(2)).not.toMatch(/Expand-Archive "\$SYS\\uv\.zip" "\$SYS\\uv" /);
  });
  it("le retrait des anciens fichiers protège les dossiers d'après le chemin réel, pas d'après la ligne telle qu'elle est écrite", () => {
    const e = etape(1);
    expect(e).toContain("$reel = [IO.Path]::GetFullPath($ici).Substring($racine.Length) -replace '\\\\', '/'");
    expect(e).toMatch(/foreach \(\$g in \$garder\) \{ if \(\$reel -ieq \$g\.TrimEnd\('\/'\) -or \$reel\.StartsWith\(\$g, \[StringComparison\]::OrdinalIgnoreCase\)\) \{ \$protege = \$true \} \}/);
    expect(e).not.toMatch(/\$r\.StartsWith\(\$g/);
  });
  it("un certificat que Windows a rangé parmi les « non autorisés » n'est pas donné à Node", () => {
    const a = fonction(ps, "ExporterRacines");
    expect(a).toMatch(/"Cert:\\LocalMachine\\Disallowed", "Cert:\\CurrentUser\\Disallowed"/);
    expect(a).toContain("-or $interdits.ContainsKey($c.Thumbprint)");
  });
  it("« Installer Clap » lancé depuis l'aperçu du .zip : on ne propose pas de mettre à la corbeille le dossier temporaire de Windows", () => {
    const p = fonction(ps, "ProposerSuppression");
    avant(p, "if ($env:TEMP -and (Dedans $cible $env:TEMP)) { return }", "$permis =");
  });
});

describe("un Clap mis à jour depuis Clap (de 3.28 à 3.29) reçoit ses outils à lui, sans jamais empêcher Clap de s'ouvrir", () => {
  const fin = lanceur.slice(lanceur.indexOf("$serveur = Start-Process -FilePath $node"));
  it("la « génération » des outils : notée par l'installation, lue par « Lancer Clap », le même numéro des deux côtés", () => {
    const g = ps.match(/^\$GENERATION_OUTILS = (\d+)$/m)![1], v = lanceur.match(/^\$OUTILS_VOULUS = (\d+)$/m)![1];
    expect(g).toBe(v);
    expect(etape(6)).toMatch(/@\{version = [^\n]*; outils = \$\(if \(\$outilsComplets\) \{ \$GENERATION_OUTILS \} else \{ 0 \}\)\} \| ConvertTo-Json \| Set-Content -Encoding UTF8 "\$SYS\\pret\.json"/);
    // complets = Node, Git et Claude Code de Clap (qui répondent), le composant de Microsoft et le raccourci FFmpeg ; un outil de l'ordinateur pris en secours ne compte pas
    expect(etape(6)).toMatch(/\$outilsComplets = \(\(NodeDeClap\) -and \(\$git -eq 0 -or \$git -eq -2\) -and \(Test-Path "\$SYS\\git\\bin\\bash\.exe"\) -and \(\$cl -eq 0 -or \$cl -eq -2\) -and \(Test-Path \$claudeCmd\) -and \[bool\]\$script:runtimeOk -and /);
  });
  it("« Lancer Clap » la lance APRÈS avoir démarré Clap, dans une autre fenêtre, sans l'attendre, et rien de ce bloc ne peut arrêter l'ouverture", () => {
    const i = fin.indexOf('  $installeur = Join-Path $CLAP "installer.ps1"');
    expect(i).toBeGreaterThan(0);
    const bloc = fin.slice(fin.lastIndexOf("try {", i), fin.indexOf("} catch {}", i) + 10);
    expect(bloc.startsWith("try {\n")).toBe(true);
    expect(bloc).toContain("(OutilsAFaire $S $OUTILS_VOULUS (Get-Date)) -and -not (InstallationEnCours)");
    avant(bloc, "NoterJourOutils $S (Get-Date)", "Start-Process");
    expect(bloc).toContain('$aOutils = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$installeur`"", "-Outils")');
    expect(bloc).toContain("if ($Fond) { Start-Process -FilePath $PS -ArgumentList $aOutils -WindowStyle Hidden | Out-Null }");   // au démarrage de l'ordinateur : aucune fenêtre
    expect(bloc).not.toMatch(/-Wait|WaitForExit|Read-Host|exit /);
    // rien, avant le démarrage de Clap, ne lance cette mise à niveau
    expect(sansHash(lanceur.slice(0, lanceur.indexOf("$serveur = Start-Process -FilePath $node")))).not.toMatch(/-Outils|OutilsAFaire \$S/);
    // jamais « relance Installer Clap »
    expect(sansHash(lanceur)).not.toMatch(/Installer Clap/);
  });
  it("installer.ps1 -Outils : seulement les outils, aucune question, aucune fenêtre qui attend, et Clap n'est pas fermé", () => {
    expect(ps).toMatch(/^param\(\[switch\]\$SansLancer, \[switch\]\$Outils\)$/m);
    expect(etape(1)).toContain("if (-not $Outils -and (PortClap)) {");   // le Clap ouvert reste ouvert
    expect(etape(1)).toContain("if (-not $Outils) { try { Debloquer $DEST } catch {} }");   // les données ne sont pas parcourues
    // Python, ses modules, la transcription, les pièces du moteur, les sons : pas touchés
    expect(etape(2)).toMatch(/\nif \(-not \$Outils\) \{[^\n]*\n\$pyOk = \$false/);
    expect(etape(3)).toMatch(/\nif \(-not \$Outils\) \{\n\$script:conseil = "internet"\n[^\n]*\n[^\n]*\n\$pat = Patience "\$SYS\\cache"/);
    expect(etape(3)).toMatch(/\nif \(-not \$Outils\) \{\n\$codeTr = Transcription/);
    expect(etape(4)).toMatch(/\nif \(-not \$Outils\) \{\nPush-Location moteur/);
    // un Node de Clap déjà là n'est jamais remplacé pendant que Clap tourne avec lui ; pas de second essai ; un dossier déjà là n'est pas retiré
    expect(etape(2)).toMatch(/\nif \(\$Outils -and \(Test-Path "\$SYS\\node\\node\.exe"\)\) \{ \}\s*\nelseif \(-not \(NodeDeClap\)\) \{/);
    expect(etape(5).split("if ($Outils -and $essai -gt 1) { break }").length).toBe(3);
    expect(etape(5)).toContain('if (-not $Outils) { try { if (Test-Path "$SYS\\git") { Remove-Item -Recurse -Force "$SYS\\git" } } catch {} }');
    expect(etape(5)).toContain('if (-not $Outils) { try { if (Test-Path "$SYS\\claude") { Remove-Item -Recurse -Force "$SYS\\claude" } } catch {} }');
    // la fin : ni vérification du moteur, ni icônes, ni ouverture de Clap ; 0 = fini, 4 = à retenter un autre jour
    const e6 = etape(6);
    const f = e6.slice(e6.indexOf("if ($Outils) {"), e6.indexOf('Etape 6 "Vérification et icônes"'));
    expect(f).toMatch(/RetirerInacheves \$SYS\s*\n\s*if \(\$outilsComplets\) \{ NoterGeneration \$SYS \$GENERATION_OUTILS;/);
    expect(f).toMatch(/if \(\$outilsComplets\) \{ exit 0 \}\s*\n\s*exit 4\s*\n\}/);
    expect(f).not.toMatch(/Read-Host|lanceur\.ps1|raccourcis\.ps1/);
    // l'échec : une fonction à part, sans question, qui retire ce qui est à moitié fait et sort avec 4
    const ec = fonction(ps, "EchecOutils");
    expect(ec).not.toMatch(/Read-Host|Installer Clap/);
    expect(ec).toContain("Clap marche comme avant, et je réessaierai un autre jour");
    expect(ec).toMatch(/RetirerInacheves \$sys[\s\S]*exit 4\s*\n\}$/);
    avant(echec, "if ($Outils) { EchecOutils $genre $msg $SYS }", "$fois = 1");
    // une installation déjà en cours, ou le mode restreint : elle sort sans rien demander
    expect(ps).toMatch(/if \(-not \$seule\) \{\s*\n\s*if \(\$Outils\) \{ exit 4 \}/);
    // ce qu'elle dit au client : jamais « Installer Clap », jamais un mot sur Claude en dehors de son compte
    const entete = ps.slice(ps.indexOf('Write-Host "  CLAP · mise à niveau" -ForegroundColor Yellow'), ps.indexOf('Write-Host "  CLAP · installation"'));
    expect(entete).toContain("Tu peux te servir de Clap pendant ce temps : cette fenêtre se ferme toute seule.");
    expect(entete).not.toMatch(/Installer Clap|Claude/);
    // 3e relecture : « une seule fois » était faux (elle revient tant qu'un outil manque) ; et elle attend Internet dix minutes
    // au plus avant de renoncer (au démarrage de l'ordinateur, le Wi-Fi n'est pas encore là : le seul essai du jour était perdu)
    expect(ps).not.toContain("mise à niveau (une seule fois)");
    expect(entete).toMatch(/\$internet = InternetRepond\s+for \(\$i = 0; -not \$internet -and \$i -lt 5; \$i\+\+\) \{[\s\S]+?Start-Sleep -Seconds 100; \$internet = InternetRepond\s+\}\s+if \(-not \$internet\) \{ \$script:conseil = "internet"; throw /);
    avant(entete, "if (-not $internet)", "CompterEssaiOutils");
  });
  it("les deux copies de RetirerInacheves sont la même fonction, et elle ne connaît que « git » et « claude »", () => {
    const a = fonction(ps, "RetirerInacheves"), b = fonction(lanceur, "RetirerInacheves");
    expect(a).toBe(b);
    expect(a).toContain('if ($n -ne "git" -and $n -ne "claude") { continue }');
    expect(a).not.toMatch(/donnees/);
    // « Lancer Clap » fait ce ménage avant de démarrer, jamais pendant qu'une installation tourne
    const e5 = lanceur.slice(lanceur.indexOf("# 5. démarrer Clap"));
    avant(e5, "try { if (-not (InstallationEnCours)) { RetirerInacheves $S } } catch {}", "$env:PATH =");
  });
});

describe("« Lancer Clap » : le programme qui tient le port est nommé", () => {
  it("quand Windows le dit ; sinon le message d'avant", () => {
    const i = lanceur.indexOf("if (PortOccupe) {", lanceur.indexOf("# 4. tout est-il installé"));
    const bloc = lanceur.slice(i, lanceur.indexOf("# 5. démarrer Clap"));
    expect(bloc).toContain("$qui = QuiTientLePort $PORT");
    expect(bloc).toContain('if ($qui) { Write-Host "Un autre programme utilise déjà le port $PORT dont Clap a besoin : « $qui ». Ferme-le (ou redémarre l\'ordinateur), puis rouvre Clap." -ForegroundColor Red }');
    expect(fonction(lanceur, "QuiTientLePort")).toMatch(/Get-NetTCPConnection -LocalPort \$port -State Listen[\s\S]*\} catch \{ return "" \}/);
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
# deuxième relecture : des lignes écrites autrement (« ./ », « / » en tête, « // », « /./ ») désignent les mêmes fichiers ;
# les dossiers jamais touchés restent protégés, et un vrai vieux fichier est quand même retiré
foreach ($r in "donnees/comptes/ma-chaine/etat.json", "donnees/essai-secret.json", "modules/3d/outil.py", "outils/vieux2.py") { $p = Join-Path $CLAP $r.Replace("/", $sep); New-Item -ItemType Directory -Force (Split-Path -Parent $p) | Out-Null; Set-Content $p "x" }
[IO.File]::WriteAllText((Join-Path $CLAP ".fichiers"), (("./donnees/comptes/ma-chaine/etat.json", "/donnees/essai-secret.json", "donnees//reglages.json", "systeme/./node/node.exe", "./modules/3d/outil.py", "moteur/./node_modules/x/a.js", "./outils/vieux2.py", "./outils/garde.py", "./VERSION") -join "\`n"))
Invoke-Expression $lecture; Invoke-Expression $bloc
Verif "lignes écrites autrement : les données, les outils téléchargés et les nouveautés restent" ((La "donnees/comptes/ma-chaine/etat.json") -and (La "donnees/essai-secret.json") -and (La "donnees/reglages.json") -and (La "systeme/node/node.exe") -and (La "modules/3d/outil.py") -and (La "moteur/node_modules/x/a.js"))
Verif "lignes écrites autrement : ce que la nouvelle version a reste, le vieux fichier part" ((La "outils/garde.py") -and (La "VERSION") -and -not (La "outils/vieux2.py"))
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

// —— la deuxième relecture, pour de vrai : les fonctions et les blocs sont pris tels quels dans installer.ps1, lanceur.ps1 et
// « Installer Clap.bat », et tournent avec des doublures (faux npm, faux uv, faux téléchargements, faux Start-Process…).
// Hors de Windows, seules les adaptations notées dans chaque essai sont faites (séparateurs de chemin, « -WindowStyle », le
// nom du programme PowerShell). C'est PowerShell 7 sur Linux : rien de tout cela ne remplace un essai sur un vrai Windows.
describe.skipIf(!PWSH)("avec PowerShell (CLAP_PWSH) : la deuxième relecture", () => {
  const INSTALLEUR = path.join(KIT, "installer.ps1"), LANCEUR = path.join(KIT, "lanceurs", "lanceur.ps1"), BAT = path.join(KIT, "lanceurs", "autonome", "Installer Clap.bat");
  const env = (plus: Record<string, string> = {}) => ({ ...process.env, DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: "1", ...plus });
  // lance un script d'essai : ses arguments sont installer.ps1, lanceur.ps1, ceux de l'essai, puis un dossier neuf
  const lancer = (script: string, args: string[] = [], plus: Record<string, string> = {}) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-ps2-"));
    const f = path.join(d, "essai.ps1");
    fs.writeFileSync(f, DEBUT + script);
    const r = spawnSync(PWSH, ["-NoProfile", "-File", f, INSTALLEUR, LANCEUR, ...args, d], { encoding: "utf8", env: env(plus), timeout: 120000 });
    return { code: r.status, sortie: (r.stdout || "") + (r.stderr || ""), dossier: d };
  };
  const DEBUT = String.raw`
$ErrorActionPreference = "Stop"
$fichier = $args[0]; $fichierL = $args[1]; $T = $args[-1]
$surWindows = ($env:OS -eq "Windows_NT"); $sep = [IO.Path]::DirectorySeparatorChar; $NL = [string][char]10; $TAB = [string][char]9
function Lire($f) { $a = [System.Management.Automation.Language.Parser]::ParseFile($f, [ref]$null, [ref]$null); $h = @{}; foreach ($x in $a.FindAll({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true)) { $h[$x.Name] = $x.Extent.Text }; return $h }
$texte = [IO.File]::ReadAllText($fichier); $texteL = [IO.File]::ReadAllText($fichierL)
$fonctions = Lire $fichier; $fonctionsL = Lire $fichierL
$rates = 0
function Verif($nom, $cond) { if (-not $cond) { $script:rates++; Write-Host "RATE $nom" } }
function Entre($t, $a, $b) { $i = $t.IndexOf($a); if ($i -lt 0) { throw "absent : $a" }; $j = $t.IndexOf($b, $i); if ($j -lt 0) { throw "absent : $b" }; return $t.Substring($i, $j - $i + $b.Length) }
function Dossier($d) { New-Item -ItemType Directory -Force -Path $d | Out-Null; return $d }
function Info($t) {}; function Ok($t) {}
function Patience($d, $p) { return $null }; function FinPatience($e) {}
`;

  it("la place sur le disque, la raison d'un arrêt, la version de la pièce du moteur (sur le VRAI package-lock.json)", () => {
    const verrou = JSON.parse(fs.readFileSync(path.join(KIT, "moteur", "package-lock.json"), "utf8"));
    const attendue = verrou.packages["node_modules/@remotion/compositor-win32-x64-msvc"].version;
    const r = lancer(String.raw`
$vraiMoteur = $args[2]; $attendue = $args[3]
foreach ($n in "PlaceVoulue", "EnGo", "GenreEchec", "PlaceLibre", "TailleDossier", "Dedans", "Compositeur", "VersionCompositeur") { Invoke-Expression $fonctions[$n] }
# la place demandée
Verif "5 Go pour une première installation" ((PlaceVoulue $false) -eq 5GB)
Verif "1,5 Go pour un Clap déjà installé" ((PlaceVoulue $true) -eq 1.5GB -and (PlaceVoulue $true 9GB) -eq 1.5GB)
Verif "une installation reprise ne redemande pas ce qui est déjà sur le disque" ((PlaceVoulue $false 2GB) -eq 3GB -and (PlaceVoulue $false 20GB) -eq 1.5GB)
Verif "EnGo : $(EnGo 5GB) / $(EnGo 1.5GB) / $(EnGo 322122547)" ((EnGo 5GB) -eq "5" -and (EnGo 1.5GB) -eq "1,5" -and (EnGo 322122547) -eq "0,3")
$l = PlaceLibre $T; Verif "PlaceLibre rend un nombre d'octets : $l" ($l -is [long] -and $l -gt 0)
$d = Dossier (Join-Path $T "taille/sous"); [IO.File]::WriteAllBytes((Join-Path $T "taille/a.bin"), (New-Object byte[] 10)); [IO.File]::WriteAllBytes((Join-Path $d "b.bin"), (New-Object byte[] 20))
Verif "TailleDossier" ((TailleDossier (Join-Path $T "taille")) -eq 30 -and (TailleDossier (Join-Path $T "absent")) -eq 0)
# la raison d'un arrêt : le disque plein passe avant Internet et l'antivirus
$script:appels = 0; $script:internet = $true
function InternetRepond { $script:appels++; return $script:internet }
Verif "disque plein pendant un téléchargement : jamais « ton antivirus », et Internet n'est même pas interrogé" ((GenreEchec "internet" "la connexion a été coupée" 100MB) -eq "disque" -and $script:appels -eq 0)
Verif "le message de npm ou de Windows suffit" ((GenreEchec "internet" "npm ERR! code ENOSPC" 50GB) -eq "disque" -and (GenreEchec "" "Espace insuffisant sur le disque." 50GB) -eq "disque" -and (GenreEchec "" "There is not enough space on the disk." $null) -eq "disque")
Verif "le contrôle du début" ((GenreEchec "disque" "x" $null) -eq "disque")
Verif "Internet répond : un téléchargement filtré" ((GenreEchec "internet" "x" 50GB) -eq "filtre" -and $script:appels -eq 1)
$script:internet = $false
Verif "Internet ne répond pas" ((GenreEchec "internet" "x" 50GB) -eq "internet" -and (GenreEchec "" "Unable to connect to the remote server" $null) -eq "internet")
Verif "un fichier tenu" ((GenreEchec "" "Access to the path is denied." 50GB) -eq "bloque")
Verif "les causes sûres gardent leur message" ((GenreEchec "decompresser" "x" 1MB) -eq "decompresser" -and (GenreEchec "arm10" "x" 1MB) -eq "arm10" -and (GenreEchec "runtime" "x" 50GB) -eq "runtime")
Verif "le reste" ((GenreEchec "" "autre chose" 50GB) -eq "autre")
# Dedans : sur les chemins réels
$a = Dossier (Join-Path $T "temp/sous")
Verif "Dedans" ((Dedans $a (Join-Path $T "temp")) -and (Dedans (Join-Path $T "temp") (Join-Path $T "temp")) -and -not (Dedans (Join-Path $T "temporaire") (Join-Path $T "temp")) -and (Dedans (Join-Path $T ("autre" + $sep + ".." + $sep + "temp" + $sep + "x")) (Join-Path $T "temp")) -and -not (Dedans $T (Join-Path $T "temp")))
# la version de la pièce du moteur, sur le vrai fichier de Clap
# le vrai fichier, seul dans un dossier (sans node_modules : la version ne peut venir que de lui)
$seul = Dossier (Join-Path $T "seul"); Copy-Item -LiteralPath (Join-Path $vraiMoteur "package-lock.json") -Destination (Join-Path $seul "package-lock.json")
Verif "le vrai package-lock.json : « $(VersionCompositeur $seul) », attendu « $attendue »" ((VersionCompositeur $seul) -eq $attendue -and $attendue -match '^\d+\.\d+\.\d+')
$m = Dossier (Join-Path $T "moteur"); $rend = Dossier (Join-Path $m "node_modules/@remotion/renderer")
Verif "ni liste ni moteur de rendu : rien" ((VersionCompositeur $m) -eq "")
Set-Content (Join-Path $m "package-lock.json") '{"packages":{"":{"name":"x"},"node_modules/@remotion/renderer":{"version":"4.0.111"}}}'
Set-Content (Join-Path $rend "package.json") '{"name":"@remotion/renderer","version":"4.0.111"}'
Verif "la pièce absente de la liste : la version du moteur de rendu installé" ((VersionCompositeur $m) -eq "4.0.111")
Set-Content (Join-Path $m "package-lock.json") ('{"packages":{"":{"name":"x"},' + $NL + '  "node_modules/@remotion/compositor-win32-x64-msvc": {' + $NL + '      "version": "4.0.222", "resolved": "x"}}}')
Verif "la liste d'abord" ((VersionCompositeur $m) -eq "4.0.222")
Set-Content (Join-Path $m "package-lock.json") '{"packages":{"node_modules/@remotion/compositor-win32-x64-msvc":{"version":"1.0.0 & calc"}}}'
Remove-Item (Join-Path $rend "package.json")
Verif "jamais autre chose qu'un numéro de version" ((VersionCompositeur $m) -eq "")
# le dossier du moteur qui contient FFmpeg
Verif "aucun compositeur" ((Compositeur $m) -eq "")
foreach ($c in "compositor-win32-arm64-msvc", "compositor-win32-x64-msvc", "compositor-vide") { [void](Dossier (Join-Path $m "node_modules/@remotion/$c")) }
Verif "un dossier sans ffmpeg.exe ne compte pas" ((Compositeur $m) -eq "")
foreach ($c in "compositor-win32-arm64-msvc", "compositor-win32-x64-msvc") { Set-Content (Join-Path $m "node_modules/@remotion/$c/ffmpeg.exe") "x" }
Verif "celui d'Intel/AMD 64 bits d'abord" ((Compositeur $m) -eq "compositor-win32-x64-msvc")
Remove-Item -Recurse -Force (Join-Path $m "node_modules/@remotion/compositor-win32-x64-msvc")
Verif "sinon celui qui a FFmpeg" ((Compositeur $m) -eq "compositor-win32-arm64-msvc")
exit $rates`, [path.join(KIT, "moteur"), attendue]);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });

  it("la pièce du moteur qui manque est remise avec la bonne version, et les raccourcis FFmpeg sont écrits même avec un FFmpeg sur l'ordinateur", () => {
    const verrou = JSON.parse(fs.readFileSync(path.join(KIT, "moteur", "package-lock.json"), "utf8"));
    const attendue = verrou.packages["node_modules/@remotion/compositor-win32-x64-msvc"].version;
    const r = lancer(String.raw`
$vraiMoteur = $args[2]; $attendue = $args[3]
foreach ($n in "Compositeur", "VersionCompositeur") { Invoke-Expression $fonctions[$n] }
$rf = $fonctions["RaccourcisFfmpeg"]
# hors de Windows : .NET ne lit pas « \ » comme un séparateur (les commandes PowerShell, si)
if (-not $surWindows) { $rf = $rf.Replace('[IO.File]::WriteAllText("$SYS\bin\$n"', '[IO.File]::WriteAllText("$SYS/bin/$n"') }
Invoke-Expression $rf
# le bloc de l'étape 4, tel quel
$bloc = Entre $texte '$comp = Compositeur "moteur"' 'elseif (-not $Outils) { throw "le compositeur du moteur vidéo manque" }'
$CLAP = Dossier (Join-Path $T "clap"); $SYS = Join-Path $CLAP "systeme"; [void](Dossier (Join-Path $SYS "bin")); [void](Dossier (Join-Path $CLAP "moteur"))
# un FFmpeg « de l'ordinateur » sur le PATH (avant, il suffisait à ne rien écrire)
$ordi = Dossier (Join-Path $T "ordi"); Set-Content (Join-Path $ordi "ffmpeg") "#!/bin/sh"; Set-Content (Join-Path $ordi "ffmpeg.exe") "x"
if (-not $surWindows) { chmod +x (Join-Path $ordi "ffmpeg") }
$env:PATH = $ordi + [IO.Path]::PathSeparator + $env:PATH
Verif "le faux FFmpeg de l'ordinateur est bien trouvé" ([bool](Get-Command ffmpeg -ErrorAction SilentlyContinue))
Set-Location -LiteralPath $CLAP
$script:npm = @(); $script:npmPose = $false; $script:npmCode = 1
function npm { $script:npm += ($args -join " "); if ($script:npmPose) { $c = Dossier "node_modules/@remotion/compositor-win32-x64-msvc"; Set-Content (Join-Path $c "ffmpeg.exe") "x"; Set-Content (Join-Path $c "ffprobe.exe") "x" }; $global:LASTEXITCODE = $script:npmCode }
$Outils = $false
# 1. ni pièce, ni version connue : l'installation s'arrête, FFmpeg de l'ordinateur ou pas
$leve = ""; try { Invoke-Expression $bloc } catch { $leve = "$($_.Exception.Message)" }
Verif "sans la pièce, on s'arrête : « $leve »" ($leve -eq "le compositeur du moteur vidéo manque" -and $script:npm.Count -eq 0 -and -not (Test-Path (Join-Path $SYS "bin/ffmpeg.cmd")))
# 2. avec le vrai package-lock.json de Clap : npm remet la pièce à la bonne version, puis les raccourcis sont écrits
Copy-Item -LiteralPath (Join-Path $vraiMoteur "package-lock.json") -Destination (Join-Path $CLAP "moteur/package-lock.json")
$script:npmPose = $true; $script:npmCode = 0
Invoke-Expression $bloc
Verif "npm est appelé une fois, avec la version du vrai fichier : $($script:npm)" ($script:npm.Count -eq 1 -and $script:npm[0] -eq "install --no-save --silent --no-fund --no-audit --fetch-retries 5 --fetch-timeout 600000 @remotion/compositor-win32-x64-msvc@$attendue")
Verif "on est revenu dans le dossier de Clap" ((Get-Location).Path -eq (Get-Item -LiteralPath $CLAP).FullName)
foreach ($n in "ffmpeg", "ffprobe") {
  $cmd = "$(Get-Content -LiteralPath (Join-Path $SYS "bin/$n.cmd") -Raw)".Trim()
  Verif "$n.cmd : $cmd" ($cmd -eq ('@"%~dp0..\..\moteur\node_modules\@remotion\compositor-win32-x64-msvc\' + $n + '.exe" %*'))
  $sh = "$(Get-Content -LiteralPath (Join-Path $SYS "bin/$n") -Raw)"
  Verif "$n pour le terminal" ($sh.StartsWith("#!/bin/sh") -and $sh.Contains('exec "$D/moteur/node_modules/@remotion/compositor-win32-x64-msvc/' + $n + '.exe" "$@"'))
}
# 3. la pièce est là : npm n'est plus appelé, et un raccourci abîmé est réécrit
Set-Content (Join-Path $SYS "bin/ffmpeg.cmd") "abîmé"
Invoke-Expression $bloc
Verif "pièce présente : pas de npm, raccourci remis" ($script:npm.Count -eq 1 -and "$(Get-Content -LiteralPath (Join-Path $SYS "bin/ffmpeg.cmd") -Raw)".Trim().StartsWith('@"%~dp0'))
# 4. la mise à niveau des outils (-Outils) : sans la pièce, ni npm ni arrêt (Clap répare son moteur lui-même)
Remove-Item -Recurse -Force (Join-Path $CLAP "moteur/node_modules")
$Outils = $true; $leve = ""; try { Invoke-Expression $bloc } catch { $leve = "$($_.Exception.Message)" }
Verif "-Outils sans la pièce : rien" ($leve -eq "" -and $script:npm.Count -eq 1)
exit $rates`, [path.join(KIT, "moteur"), attendue]);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });

  it("numpy reste sous 2.4 : la ligne de l'installation passe bien « numpy<2.4 » à uv, en un seul morceau", () => {
    const r = lancer(String.raw`
if ($surWindows) { exit 0 }   # le faux uv de cet essai est un script sh
Invoke-Expression $fonctions["Uv"]
$SYS = Dossier (Join-Path $T "sys"); $py = "PYTHON"
$uv = Join-Path $T "uv.sh"; Set-Content -LiteralPath $uv -Value @("#!/bin/sh", ('for a in "$@"; do printf "[%s]" "$a" >> ' + "'" + (Join-Path $T "uv.log") + "'" + '; done'), "exit 0"); chmod +x $uv
$env:UV_SYSTEM_CERTS = "1"
$bloc = Entre $texte '$pat = Patience "$SYS\cache"' 'if ($code) { throw "les modules Python ne s''installent pas" }'
Invoke-Expression $bloc
$vu = "$(Get-Content -LiteralPath (Join-Path $T "uv.log") -Raw)"
Verif "uv a reçu : $vu" ($vu -eq "[pip][install][--quiet][--python][PYTHON][faster-whisper][numpy<2.4][pillow][truststore]")
Verif "aucun fichier « 2.4 » créé par une redirection" (-not (Test-Path "2.4") -and -not (Test-Path (Join-Path $T "2.4")))
exit $rates`);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });

  it("Git de secours : jamais téléchargé ni lancé sans empreinte ; uv : jamais mis en place à moitié", () => {
    const r = lancer(String.raw`
# —— PoserGit, avec de faux téléchargements et un faux lancement
$SYS = Dossier (Join-Path $T "sysgit")
$GIT_ADRESSE = "https://exemple.invalid/fixe.exe"; $GIT_EMPREINTE = "a" * 64
function Start-Sleep {}
function Telecharger($url, $dest) { $script:tel += $url; if ($url -eq $GIT_ADRESSE -and $script:fixeCoupe) { throw "coupé" }; Set-Content -LiteralPath $dest -Value "x" }
function Somme($f) { return $script:somme }
function Invoke-RestMethod { $script:listes++; return [pscustomobject]@{ assets = @([pscustomobject]@{ name = "Autre.exe" }, [pscustomobject]@{ name = "PortableGit-9.9.9-64-bit.7z.exe"; browser_download_url = "https://exemple.invalid/secours.exe"; digest = $script:digest }) } }
function Start-Process { $script:lances++; return [pscustomobject]@{ ExitCode = 0 } }
Invoke-Expression $fonctions["PoserGit"]
function Essai($coupe, $somme, $digest) { $script:tel = @(); $script:lances = 0; $script:listes = 0; $script:fixeCoupe = $coupe; $script:somme = $somme; $script:digest = $digest; $script:conseil = ""; try { PoserGit; return "" } catch { return "$($_.Exception.Message)" } }
$exe = Join-Path $SYS "git.exe"
$m = Essai $true ("b" * 64) $null
Verif "version fixée coupée, GitHub sans empreinte : ni téléchargé ni lancé ($m)" ($m -match "je ne peux pas contrôler" -and "$($script:tel)" -eq $GIT_ADRESSE -and $script:lances -eq 0 -and -not (Test-Path -LiteralPath $exe))
$m = Essai $false ("b" * 64) ""
Verif "version fixée abîmée, GitHub sans empreinte : le fichier abîmé est retiré, rien n'est lancé ($m)" ($m -match "je ne peux pas contrôler" -and "$($script:tel)" -eq $GIT_ADRESSE -and $script:lances -eq 0 -and -not (Test-Path -LiteralPath $exe))
$m = Essai $true ("b" * 64) "md5:abc"
Verif "une empreinte d'une autre sorte ne compte pas" ($m -match "je ne peux pas contrôler" -and $script:lances -eq 0)
$m = Essai $true ("c" * 64) ("sha256:" + ("C" * 64))
Verif "avec la bonne empreinte : téléchargé, contrôlé, lancé ($m)" ($m -eq "" -and "$($script:tel)" -eq "$GIT_ADRESSE https://exemple.invalid/secours.exe" -and $script:lances -eq 1)
$m = Essai $true ("d" * 64) ("sha256:" + ("c" * 64))
Verif "empreinte différente : « $m », rien n'est lancé" ($m -eq "le fichier de Git est abîmé" -and $script:lances -eq 0 -and -not (Test-Path -LiteralPath $exe))
$m = Essai $false $GIT_EMPREINTE $null
Verif "la version fixée, quand elle passe : GitHub n'est pas interrogé" ($m -eq "" -and $script:listes -eq 0 -and $script:lances -eq 1 -and "$($script:tel)" -eq $GIT_ADRESSE)
# —— PoserUv, avec de vraies archives
Remove-Item Function:\Somme, Function:\Telecharger
Add-Type -AssemblyName System.IO.Compression.FileSystem
$SYS = Dossier (Join-Path $T "sysuv")
function Archive($nom, $sous) { $s = Dossier (Join-Path $T "src-$nom"); $ou = $s; if ($sous) { $ou = Dossier (Join-Path $s $sous) }; Set-Content (Join-Path $ou "uv.exe") $nom; $z = Join-Path $T "$nom.zip"; [IO.Compression.ZipFile]::CreateFromDirectory($s, $z); return $z }
function Telecharger($url, $dest) { if ($url.EndsWith(".sha256")) { Set-Content -LiteralPath $dest -Value $script:empreinte } else { Copy-Item -LiteralPath $script:zip -Destination $dest -Force } }
foreach ($n in "Somme", "Deplacer") { Invoke-Expression $fonctions[$n] }
Invoke-Expression $fonctions["PoserUv"]
# hors de Windows seulement : le PowerShell d'essai ne sait pas charger « Expand-Archive » (pas de langues installées) ;
# la même décompression est faite par .NET, avec les barres des chemins dans le sens d'ici
if (-not $surWindows) { function Expand-Archive { param($Path, $DestinationPath, [switch]$Force) [IO.Compression.ZipFile]::ExtractToDirectory($Path.Replace([string][char]92, "/"), $DestinationPath.Replace([string][char]92, "/")) } }
function Uv1() { return "$(Get-Content -LiteralPath (Join-Path $SYS "uv/uv.exe") -Raw)".Trim() }
# un uv déjà là, et un téléchargement abîmé : l'ancien reste entier
[void](Dossier (Join-Path $SYS "uv")); Set-Content (Join-Path $SYS "uv/uv.exe") "ancien"
$script:zip = Archive "neuf" ""; $script:empreinte = ("0" * 64) + "  uv.zip"
$m = ""; try { PoserUv } catch { $m = "$($_.Exception.Message)" }
Verif "fichier abîmé : « $m », l'ancien uv reste" ($m -eq "le fichier de Python est abîmé" -and (Uv1) -eq "ancien")
# le reste d'une décompression coupée, puis un bon téléchargement : mis en place d'un coup, rien ne traîne
[void](Dossier (Join-Path $SYS "uv-tmp")); Set-Content (Join-Path $SYS "uv-tmp/reste.txt") "x"
$script:empreinte = (Get-FileHash -Algorithm SHA256 $script:zip).Hash.ToUpper() + "  uv.zip"
PoserUv
Verif "bon fichier : le nouvel uv est en place" ((Uv1) -eq "neuf" -and -not (Test-Path (Join-Path $SYS "uv-tmp")) -and -not (Test-Path (Join-Path $SYS "uv/reste.txt")) -and -not (Test-Path (Join-Path $SYS "uv.zip")) -and -not (Test-Path (Join-Path $SYS "uv.sha")))
# une archive qui range uv dans un sous-dossier
$script:zip = Archive "range" "uv-x86_64-pc-windows-msvc"; $script:empreinte = (Get-FileHash -Algorithm SHA256 $script:zip).Hash.ToLower()
PoserUv
Verif "archive avec un sous-dossier" ((Uv1) -eq "range" -and -not (Test-Path (Join-Path $SYS "uv-tmp")))
# une archive sans uv.exe : refusée, l'uv d'avant reste
$s = Dossier (Join-Path $T "src-vide"); Set-Content (Join-Path $s "lisez.txt") "x"; $script:zip = Join-Path $T "vide.zip"; [IO.Compression.ZipFile]::CreateFromDirectory($s, $script:zip); $script:empreinte = (Get-FileHash -Algorithm SHA256 $script:zip).Hash.ToLower()
$m = ""; try { PoserUv } catch { $m = "$($_.Exception.Message)" }
Verif "archive sans uv.exe : « $m », l'uv d'avant reste" ($m -eq "le fichier de Python est incomplet" -and (Uv1) -eq "range")
exit $rates`);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });

  it("la ligne qui patiente : les Mo reçus d'un fichier qui arrive, et une seule ligne juste après une mise en veille", () => {
    const r = lancer(String.raw`
Invoke-Expression $fonctions["Patience"]; Invoke-Expression $fonctions["FinPatience"]
# un téléchargement : le fichier grossit de 3 Mo
$f = Join-Path $T "gros.bin"; [IO.File]::WriteAllBytes($f, (New-Object byte[] 10))
$p = Patience $f 1
Start-Sleep -Milliseconds 700
[IO.File]::WriteAllBytes($f, (New-Object byte[] (3MB + 10)))
Start-Sleep -Milliseconds 1900
FinPatience $p
[Console]::WriteLine("=====")
# l'ordinateur a dormi une heure pendant une étape : une ligne, avec la vraie durée
$p = Patience "" 30
$p.debut = (Get-Date).AddHours(-1)
Start-Sleep -Milliseconds 1900
FinPatience $p
[Console]::WriteLine("=====")
# une étape courte : aucune ligne
$p = Patience "" 30; Start-Sleep -Milliseconds 600; FinPatience $p
exit 0`);
    expect(r.code).toBe(0);
    const [arrive, veille, court] = r.sortie.split("=====").map((x) => x.split("\n").map((l) => l.trim()).filter(Boolean));
    expect(arrive.length).toBeGreaterThanOrEqual(1);
    expect(arrive[0]).toBe("… toujours en cours (depuis 1 s, 3 Mo reçus) : laisse cette fenêtre ouverte.");
    // avant : une ligne toutes les 400 ms pour rattraper l'heure perdue, chacune avec une durée fausse
    expect(veille).toEqual(["… toujours en cours (depuis 60 min) : laisse cette fenêtre ouverte."]);
    expect(court).toEqual([]);
  });

  it("la mise à niveau des outils : ce qui est à moitié fait est retiré (jamais autre chose), la génération et les essais sont notés", () => {
    const r = lancer(String.raw`
foreach ($n in "RetirerInacheves", "NoterInacheves", "NoterGeneration", "CompterEssaiOutils") { Invoke-Expression $fonctions[$n] }
$clap = Dossier (Join-Path $T "clap"); $sys = Dossier (Join-Path $clap "systeme")
function Planter() { foreach ($d in "git/bin", "claude/node_modules", "node", "python/Scripts", "bin") { [void](Dossier (Join-Path $sys $d)); Set-Content (Join-Path $sys "$d/f.txt") "x" }; [void](Dossier (Join-Path $clap "donnees/comptes/ma-chaine")); Set-Content (Join-Path $clap "donnees/comptes/ma-chaine/etat.json") "{}" }
function La($r) { return (Test-Path -LiteralPath (Join-Path $clap $r)) }
$marque = Join-Path $sys "outils-en-cours.txt"
# sans trace : rien n'est touché
Planter; RetirerInacheves $sys
Verif "sans trace, rien ne bouge" ((La "systeme/git/bin/f.txt") -and (La "systeme/claude/node_modules/f.txt"))
# une trace avec des lignes qui n'ont rien à y faire : seuls « git » et « claude » partent
Set-Content -LiteralPath $marque -Value @("git", " claude ", "node", "python", "bin", "..", ("..$sep" + "donnees"), "../donnees", "", ".", "git/../node", "GIT/../../donnees")
RetirerInacheves $sys
Verif "git et claude à moitié faits sont retirés" (-not (La "systeme/git") -and -not (La "systeme/claude"))
Verif "rien d'autre : Node, Python, les raccourcis" ((La "systeme/node/f.txt") -and (La "systeme/python/Scripts/f.txt") -and (La "systeme/bin/f.txt"))
Verif "jamais les données du client" (La "donnees/comptes/ma-chaine/etat.json")
Verif "la trace est retirée une fois le ménage fait" (-not (Test-Path -LiteralPath $marque))
# la copie de « Lancer Clap » fait exactement la même chose
Invoke-Expression $fonctionsL["RetirerInacheves"]
Planter; Set-Content -LiteralPath $marque -Value @("claude", "donnees")
RetirerInacheves $sys
Verif "la copie du lanceur : seulement ce qui est noté" (-not (La "systeme/claude") -and (La "systeme/git/bin/f.txt") -and (La "donnees/comptes/ma-chaine/etat.json") -and -not (Test-Path -LiteralPath $marque))
# NoterInacheves : la trace suit ce qui reste à vérifier, et disparaît quand tout l'est
NoterInacheves $sys @("git", "claude"); Verif "trace écrite" ("$(Get-Content -LiteralPath $marque)" -eq "git claude")
NoterInacheves $sys @("claude"); Verif "trace réduite" ("$(Get-Content -LiteralPath $marque)" -eq "claude")
NoterInacheves $sys @(); Verif "trace retirée" (-not (Test-Path -LiteralPath $marque))
# la génération : écrite dans pret.json sans changer la version ni la date de l'installation
$pret = Join-Path $sys "pret.json"
Set-Content -LiteralPath $pret -Value '{"version": "3.28", "date": "2026-12-01T10:00:00"}'
NoterGeneration $sys 1
$j = [IO.File]::ReadAllText($pret)
Verif "pret.json : $j" ($j -match '"outils":\s*1\b' -and $j -match '"version":\s*"3\.28"' -and $j -match '"date":\s*"2026-12-01T10:00:00"' -and -not (Test-Path -LiteralPath "$pret.tmp"))
# le carnet des essais : le jour, puis le nombre
$essai = Join-Path $sys "outils-essai.txt"; $auj = (Get-Date).ToString("yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture)
CompterEssaiOutils $sys; Verif "premier essai" ("$(Get-Content -LiteralPath $essai -Raw)".Trim() -eq ($auj + $TAB + "1"))
CompterEssaiOutils $sys; Verif "deuxième essai" ("$(Get-Content -LiteralPath $essai -Raw)".Trim() -eq ($auj + $TAB + "2"))
Set-Content -LiteralPath $essai -Value ("2026-11-30" + $TAB + "0"); CompterEssaiOutils $sys
Verif "le jour noté par « Lancer Clap » devient un essai compté" ("$(Get-Content -LiteralPath $essai -Raw)".Trim() -eq ($auj + $TAB + "1"))
exit $rates`);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });

  it("3e relecture : la phrase de relance, un fichier « en cours d'utilisation », la trace d'une mise à niveau coupée", () => {
    const r = lancer(String.raw`
foreach ($n in "GenreEchec", "RetirerInacheves", "NoterInacheves") { Invoke-Expression $fonctions[$n] }
function InternetRepond { return $true }
Verif "un fichier en cours d'utilisation est un blocage" ((GenreEchec "" "Le fichier est en cours d'utilisation par un autre processus." 9GB) -eq "bloque")
Verif "une panne inconnue reste « autre »" ((GenreEchec "" "quelque chose d'inattendu" 9GB) -eq "autre")
# —— « Installer Clap » n'est cité que s'il est encore là (une réparation lancée par l'icône de Clap ne l'a plus)
$blocRelance = Entre $texte '$relance = "rouvre Clap' '} } catch {}'
$PAQUET = $null; Invoke-Expression $blocRelance
Verif "réparation : $relance" ($relance -eq "rouvre Clap (ou double-clique sur « Lancer Clap », dans le dossier de Clap)" -and $relanceMaj -ceq "Rouvre Clap (ou double-clique sur « Lancer Clap », dans le dossier de Clap)")
$PAQUET = Dossier (Join-Path $T "paquet"); Invoke-Expression $blocRelance
Verif "dossier téléchargé sans « Installer Clap » : $relance" ($relance -notmatch "Installer Clap")
Set-Content -LiteralPath (Join-Path $PAQUET "Installer Clap.bat") -Value "x"; Invoke-Expression $blocRelance
Verif "première installation : $relance" ($relance -eq "double-clique de nouveau sur « Installer Clap »" -and $relanceMaj -ceq "Double-clique de nouveau sur « Installer Clap »")
# —— une mise à niveau des outils coupée en route, puis une installation complète, puis l'ouverture de Clap
$SYS = Dossier (Join-Path $T "systeme"); $git = Join-Path $SYS "git"; $claude = Join-Path $SYS "claude"; $trace = Join-Path $SYS "outils-en-cours.txt"
[void](Dossier $git); [void](Dossier $claude); NoterInacheves $SYS @("git", "claude")
Verif "la trace est là" (Test-Path -LiteralPath $trace)
$Outils = $false
$debut = 'if (-not $Outils) { try { RetirerInacheves $SYS } catch {} }'; $finEtape = 'if (-not $Outils) { Remove-Item -LiteralPath (Join-Path $SYS "outils-en-cours.txt") -Force -ErrorAction SilentlyContinue }'
Verif "les deux lignes sont dans l'installeur" ($texte.Contains($debut) -and $texte.Contains($finEtape))
Invoke-Expression $debut
Verif "l'installation complète retire d'abord ce qui était à moitié posé, et la trace" (-not (Test-Path -LiteralPath $git) -and -not (Test-Path -LiteralPath $claude) -and -not (Test-Path -LiteralPath $trace))
# elle pose Git et l'outil de liaison ; une trace restée (dossier qui n'avait pas pu être retiré) est effacée à la fin de l'étape
[void](Dossier $git); [void](Dossier $claude); Set-Content -LiteralPath $trace -Value @("git", "claude")
Invoke-Expression $finEtape
Verif "plus de trace après l'étape 5" (-not (Test-Path -LiteralPath $trace))
Invoke-Expression $fonctionsL["RetirerInacheves"]; RetirerInacheves $SYS
Verif "à l'ouverture de Clap, Git et l'outil de liaison tout neufs restent là" ((Test-Path -LiteralPath $git) -and (Test-Path -LiteralPath $claude))
# pendant la mise à niveau elle-même, ces deux lignes ne font rien
$Outils = $true; Set-Content -LiteralPath $trace -Value @("git"); Invoke-Expression $debut; Invoke-Expression $finEtape
Verif "la mise à niveau garde sa trace" ((Test-Path -LiteralPath $trace) -and (Test-Path -LiteralPath $git))
exit $rates`);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });

  it("« Lancer Clap » : quand tenter la mise à niveau, comment il la lance, le programme qui tient le port, le temps limite du secours", () => {
    const r = lancer(String.raw`
foreach ($n in "EssaiOutils", "OutilsAFaire", "NoterJourOutils", "QuiTientLePort") { Invoke-Expression $fonctionsL[$n] }
# chaque essai a son verrou à lui (deux essais lancés en même temps sur cette machine ne se gênent pas)
$nomVerrou = "ClapEssai" + $PID
Invoke-Expression $fonctionsL["InstallationEnCours"].Replace("ClapInstallation", $nomVerrou)
$CLAP = Dossier (Join-Path $T "clap"); $S = Dossier (Join-Path $CLAP "systeme")
$pret = Join-Path $S "pret.json"; $essai = Join-Path $S "outils-essai.txt"
$ancien = '{"version": "3.28", "date": "2026-12-01T10:00:00"}'
$jour = [datetime]"2026-12-15T10:00:00"
function Cas($contenuPret, $contenuEssai) { Set-Content -LiteralPath $pret -Value $contenuPret; if ($null -eq $contenuEssai) { Remove-Item -LiteralPath $essai -Force -ErrorAction SilentlyContinue } else { Set-Content -LiteralPath $essai -Value $contenuEssai }; return (OutilsAFaire $S 1 $jour) }
Verif "un Clap d'avant (pas de numéro) : à faire" (Cas $ancien $null)
Verif "numéro 0 (un outil pris sur l'ordinateur en secours) : à faire" (Cas '{"version": "3.29", "outils": 0}' $null)
Verif "numéro à jour : rien à faire" (-not (Cas '{"version": "3.29", "outils": 1}' $null) -and -not (Cas '{"version": "3.30", "outils": 2}' $null))
Verif "déjà tenté aujourd'hui : pas deux fois le même jour" (-not (Cas $ancien ("2026-12-15" + $TAB + "0")) -and -not (Cas $ancien ("2026-12-15" + $TAB + "1")))
Verif "tenté hier : on réessaie" ((Cas $ancien ("2026-12-14" + $TAB + "1")) -and (Cas $ancien ("2026-12-14" + $TAB + "2")))
Verif "trois essais ratés : plus qu'une fois par semaine" (-not (Cas $ancien ("2026-12-14" + $TAB + "3")) -and -not (Cas $ancien ("2026-12-09" + $TAB + "5")) -and (Cas $ancien ("2026-12-08" + $TAB + "3")))
Verif "carnet illisible, ou horloge qui a reculé : on tente" ((Cas $ancien "n'importe quoi") -and (Cas $ancien ("2027-01-01" + $TAB + "1")))
Verif "pret.json illisible : compté comme un Clap d'avant" (Cas "{ abîmé" $null)
[void](Cas $ancien ("2026-12-10" + $TAB + "2")); NoterJourOutils $S $jour
Verif "le jour est noté, le nombre d'essais n'est pas changé par le lanceur" ("$(Get-Content -LiteralPath $essai -Raw)".Trim() -eq ("2026-12-15" + $TAB + "2") -and -not (OutilsAFaire $S 1 $jour))
# une installation en cours tient le verrou (depuis un autre fil, comme une autre fenêtre)
Verif "aucune installation en cours" (-not (InstallationEnCours))
$h = [hashtable]::Synchronized(@{ pris = $false; fin = $false })
$fil = [powershell]::Create(); [void]$fil.AddScript({ param($nom, $h) $m = New-Object System.Threading.Mutex($false, "Local\$nom"); [void]$m.WaitOne(); $h.pris = $true; while (-not $h.fin) { Start-Sleep -Milliseconds 30 }; $m.ReleaseMutex(); $m.Dispose() }).AddArgument($nomVerrou).AddArgument($h)
$suivi = $fil.BeginInvoke(); for ($i = 0; $i -lt 200 -and -not $h.pris; $i++) { Start-Sleep -Milliseconds 30 }
Verif "une installation en cours est vue" ($h.pris -and (InstallationEnCours))
# —— le temps limite du secours de mise à jour (hors de Windows : un faux Python en sh ; « -WindowStyle » n'existe pas ici)
if (-not $surWindows) {
  $faux = Join-Path (Dossier (Join-Path $S "python/Scripts")) "python.exe"
  Set-Content -LiteralPath $faux -Value @("#!/bin/sh", 'echo "$@" > vu.txt', 'case "$2" in --lent) exec sleep 60;; --dix) exit 10;; esac', "exit 0"); chmod +x $faux
  Invoke-Expression $fonctionsL["SecoursMaj"].Replace(" -WindowStyle Hidden", "")
  $script:tues = @(); function taskkill.exe { $script:tues += ($args -join " "); Stop-Process -Id ([int]$args[1]) -Force -ErrorAction SilentlyContinue }
  $t0 = Get-Date; $c = SecoursMaj "--lent" 1; $dt = ((Get-Date) - $t0).TotalSeconds
  Verif "un secours qui ne rend pas la main : arrêté après le délai ($c, $dt s, $($script:tues))" ($c -eq 0 -and $dt -lt 20 -and $script:tues.Count -eq 1 -and $script:tues[0] -match '^/PID \d+ /T /F$')
  Verif "le code du secours est rendu" ((SecoursMaj "--dix") -eq 10 -and (SecoursMaj "--secours") -eq 0 -and $script:tues.Count -eq 1)
  Verif "lancé dans le dossier de Clap, avec ses arguments" ("$(Get-Content -LiteralPath (Join-Path $CLAP "vu.txt") -Raw)".Trim() -eq 'outils\mise_a_jour.py --secours')
  Remove-Item -LiteralPath $faux; Verif "sans Python : 0" ((SecoursMaj "--secours") -eq 0)
}
# —— le bloc qui lance la mise à niveau, tel quel, avec un faux Start-Process
$bloc = "try {" + $NL + (Entre $texteL '  $installeur = Join-Path $CLAP "installer.ps1"' ($NL + "} catch {}"))
$script:sp = @(); $script:spRefuse = $false
function Start-Process { param($FilePath, $ArgumentList, $WindowStyle) if ($script:spRefuse) { throw "refusé" }; $script:sp += @{ f = $FilePath; a = ($ArgumentList -join " "); w = "$WindowStyle" } }
$PS = "POWERSHELL"; $Fond = $false; $OUTILS_VOULUS = 1
$installeur = Join-Path $CLAP "installer.ps1"
[void](Cas $ancien $null)
Invoke-Expression $bloc
Verif "sans installer.ps1 : rien" ($script:sp.Count -eq 0)
Set-Content -LiteralPath $installeur -Value 'param([switch]$SansLancer, [switch]$Outils)'
Invoke-Expression $bloc
Verif "une installation est en cours : rien, et le jour n'est pas noté" ($script:sp.Count -eq 0 -and -not (Test-Path -LiteralPath $essai))
$h.fin = $true; [void]$fil.EndInvoke($suivi); $fil.Dispose()
Invoke-Expression $bloc
Verif "lancée dans une fenêtre visible : $($script:sp[0].a)" ($script:sp.Count -eq 1 -and $script:sp[0].f -eq "POWERSHELL" -and $script:sp[0].w -eq "" -and $script:sp[0].a -eq ('-NoProfile -ExecutionPolicy Bypass -File "' + $installeur + '" -Outils'))
$auj = (Get-Date).ToString("yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture)
Verif "le jour est noté avant de lancer" ("$(Get-Content -LiteralPath $essai -Raw)".Trim() -eq ($auj + $TAB + "0"))
Invoke-Expression $bloc
Verif "pas une deuxième fois le même jour" ($script:sp.Count -eq 1)
# 3e relecture : après un retour à la version d'avant, l'installeur du disque est l'ancien, qui ne connaît pas « -Outils » (il
# l'ignorait et refaisait une installation complète) : il n'est jamais lancé
[void](Cas $ancien $null); Set-Content -LiteralPath $installeur -Value 'param([switch]$SansLancer)'
Invoke-Expression $bloc
Verif "l'installeur d'avant (sans -Outils) n'est jamais lancé, et le jour n'est pas noté" ($script:sp.Count -eq 1 -and -not (Test-Path -LiteralPath $essai))
Set-Content -LiteralPath $installeur -Value 'param([switch]$SansLancer, [switch]$Outils)'
[void](Cas $ancien ("2026-01-01" + $TAB + "1")); $Fond = $true
Invoke-Expression $bloc
Verif "au démarrage de l'ordinateur : cachée" ($script:sp.Count -eq 2 -and $script:sp[1].w -eq "Hidden")
[void](Cas '{"version": "3.29", "outils": 1}' $null)
Invoke-Expression $bloc
Verif "outils à jour : rien" ($script:sp.Count -eq 2)
[void](Cas $ancien $null); $script:spRefuse = $true; $leve = ""
try { Invoke-Expression $bloc } catch { $leve = "$($_.Exception.Message)" }
Verif "Windows refuse de la lancer : rien ne remonte, Clap continue ($leve)" ($leve -eq "" -and $script:sp.Count -eq 2)
# —— le programme qui tient le port
function Get-NetTCPConnection { if ($script:tcp -eq "erreur") { throw "inconnu" }; return $script:tcp }
function Get-Process { return [pscustomobject]@{ ProcessName = "autre-logiciel" } }
$script:tcp = @([pscustomobject]@{ OwningProcess = 4321 }, [pscustomobject]@{ OwningProcess = 99 })
Verif "nommé" ((QuiTientLePort 4317) -eq "autre-logiciel")
$script:tcp = @([pscustomobject]@{ OwningProcess = 4 }); Verif "Windows lui-même : pas de nom" ((QuiTientLePort 4317) -eq "")
$script:tcp = @(); Verif "personne" ((QuiTientLePort 4317) -eq "")
$script:tcp = "erreur"; Verif "Windows ne le dit pas : pas de nom, pas d'erreur" ((QuiTientLePort 4317) -eq "")
exit $rates`);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });

  it("les certificats « non autorisés » de Windows ne sont pas donnés à Node (les deux copies de la fonction)", () => {
    const r = lancer(String.raw`
function Certif($e, $octet, $fin) { return [pscustomobject]@{ Thumbprint = $e; RawData = [byte[]](,[byte]$octet * 48); NotBefore = (Get-Date).AddYears(-1); NotAfter = $fin } }
$bon = Certif "AAAA" 1 (Get-Date).AddYears(5); $interdit = Certif "BBBB" 2 (Get-Date).AddYears(5); $perime = Certif "CCCC" 3 (Get-Date).AddDays(-1)
function Get-ChildItem { param($Path, $ErrorAction)
  if ($Path -eq "Cert:\LocalMachine\Disallowed") { return @($interdit) }
  if ($Path -eq "Cert:\CurrentUser\Disallowed") { return @() }
  if ($Path -eq "Cert:\LocalMachine\Root") { return @($bon, $interdit, $perime) }
  return @($bon, $interdit)
}
$k = 0
foreach ($f in $fonctions["ExporterRacines"], $fonctionsL["ExporterRacines"]) {
  $k++; Invoke-Expression $f
  $dest = Join-Path $T "racines$k.pem"
  Verif "copie $k : un fichier est écrit" ((ExporterRacines $dest) -eq $true)
  $pem = [IO.File]::ReadAllText($dest)
  Verif "copie $k : un seul certificat, le bon" (([regex]::Matches($pem, "BEGIN CERTIFICATE")).Count -eq 1 -and $pem.Contains([Convert]::ToBase64String($bon.RawData)) -and -not $pem.Contains([Convert]::ToBase64String($interdit.RawData)) -and -not $pem.Contains([Convert]::ToBase64String($perime.RawData)))
}
exit $rates`);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });

  it("« Installer Clap.bat » : sa commande PowerShell sort l'archive dans son dossier à elle, rend le code de l'installation, et ne retire que son dossier", () => {
    const r = lancer(String.raw`
$bat = $args[2]
$octets = [IO.File]::ReadAllBytes($bat)
$ligne = @([Text.Encoding]::UTF8.GetString($octets) -split "\r\n" | Where-Object { $_.StartsWith("powershell") })[0]
$commande = [regex]::Match($ligne, '-Command "([^"]*)"$').Groups[1].Value
# la seule adaptation : le PowerShell d'ici à la place de « powershell.exe » (Windows PowerShell)
$moi = (Get-Process -Id $PID).Path
$commande = $commande.Replace('(Join-Path $PSHOME ''powershell.exe'')', "'" + $moi + "'")
Verif "la commande lance bien l'installation avec le PowerShell d'ici" ($commande.Contains("& '" + $moi + "' -NoProfile"))
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Paquet($nom, $installeur) {
  $s = Dossier (Join-Path $T "src-$nom"); $c = Dossier (Join-Path $s ".clap")
  if ($null -ne $installeur) { Set-Content -LiteralPath (Join-Path $c "installer.ps1") -Value $installeur } else { Set-Content -LiteralPath (Join-Path $c "VERSION") -Value "9.99" }
  $z = Join-Path $T "$nom.zip"; [IO.Compression.ZipFile]::CreateFromDirectory($s, $z)
  $p = Join-Path $T "Installer Clap d'essai $nom.bat"   # une espace et une apostrophe dans le chemin
  [IO.File]::WriteAllBytes($p, [byte[]]($octets + [IO.File]::ReadAllBytes($z)))
  return $p
}
$env:TEMP = Dossier (Join-Path $T "temp")
# le dossier d'une AUTRE fenêtre, qui installe en ce moment : il ne doit jamais être touché
$voisin = Dossier (Join-Path $env:TEMP "clap-paquet-voisin/.clap"); Set-Content (Join-Path $voisin "installer.ps1") "en cours"
function Reste() { return "$(@(Get-ChildItem -LiteralPath $env:TEMP -Force | ForEach-Object { $_.Name }))" }
function Lance($paquet, $code) {
  $env:CLAP_PAQUET = $paquet; $env:CODE_VOULU = "$code"; $env:SORTIE = Join-Path $T "sortie.txt"
  Remove-Item -LiteralPath $env:SORTIE -Force -ErrorAction SilentlyContinue
  $script:ecran = "$(& $moi -NoProfile -Command $commande 2>&1 | Out-String)"
  return $LASTEXITCODE
}
$bon = Paquet "bon" 'Set-Content -LiteralPath $env:SORTIE -Value ($PSScriptRoot + "|" + $env:CLAP_PAQUET); exit ([int]$env:CODE_VOULU)'
foreach ($code in 0, 3, 5) {
  $rendu = Lance $bon $code
  $vu = "$(Get-Content -LiteralPath $env:SORTIE -Raw)".Trim() -split "\|"
  Verif "le code $code de l'installation est rendu ($rendu)" ($rendu -eq $code)
  Verif "l'installation tourne depuis un dossier « clap-paquet-… » créé pour elle : $($vu[0])" ((Split-Path -Leaf $vu[0]) -eq ".clap" -and (Split-Path -Leaf (Split-Path -Parent $vu[0])) -like "clap-paquet-*" -and (Split-Path -Leaf (Split-Path -Parent $vu[0])) -ne "clap-paquet-voisin" -and (Split-Path -Parent (Split-Path -Parent $vu[0])) -eq $env:TEMP)
  Verif "elle reçoit le chemin d'« Installer Clap »" ($vu[1] -eq $bon)
  Verif "son dossier est retiré, celui du voisin est intact : $(Reste)" ((Reste) -eq "clap-paquet-voisin" -and "$(Get-Content -LiteralPath (Join-Path $voisin "installer.ps1") -Raw)".Trim() -eq "en cours")
}
# installer.ps1 qui ne peut pas tourner (ici : illisible pour PowerShell) : un code qui n'est ni 0, ni 3, ni 7 (le .bat affiche alors son message)
$rendu = Lance (Paquet "casse" 'ceci { n''est pas du PowerShell') 0
Verif "installation qui ne démarre pas : code $rendu" ($rendu -ne 0 -and $rendu -ne 3 -and $rendu -ne 7 -and (Reste) -eq "clap-paquet-voisin")
# l'archive incomplète, abîmée ou absente : dit dans la fenêtre, code 7, rien ne traîne
$rendu = Lance (Paquet "vide" $null) 0
Verif "archive sans installer.ps1 : 7 ($rendu)" ($rendu -eq 7 -and $script:ecran -match "l'archive est incomplète" -and (Reste) -eq "clap-paquet-voisin")
$abime = Join-Path $T "abime.bat"; [IO.File]::WriteAllBytes($abime, [byte[]]($octets + [byte[]](1..200)))
$rendu = Lance $abime 0
Verif "archive abîmée : 7 ($rendu)" ($rendu -eq 7 -and $script:ecran -match "Je n'ai pas pu sortir Clap de ce fichier" -and (Reste) -eq "clap-paquet-voisin")
$court = Join-Path $T "court.bat"; [IO.File]::WriteAllBytes($court, [byte[]]($octets[0..299]))
$rendu = Lance $court 0
Verif "repère introuvable : 7 ($rendu)" ($rendu -eq 7 -and $script:ecran -match "le repère de l'archive est introuvable" -and (Reste) -eq "clap-paquet-voisin")
exit $rates`, [BAT]);
    expect(r.sortie).toBe("");
    expect(r.code).toBe(0);
  });

  // Le mode restreint de PowerShell est imité (LanguageMode = ConstrainedLanguage, puis le fichier est lancé) : c'est le même
  // moteur de langage que sur un ordinateur bridé, mais ce n'est ni Windows PowerShell 5.1 ni une vraie règle de Windows.
  const restreint = (cible: string, drapeaux: string, plus: Record<string, string> = {}) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-clm-"));
    const journal = path.join(d, "lances.txt");
    const f = path.join(d, "restreint.ps1");
    fs.writeFileSync(f, String.raw`
function Start-Process { Add-Content -LiteralPath $env:CLAP_ESSAI_JOURNAL -Value ("Start-Process " + (@($args | ForEach-Object { $_ }) -join " ")) }
$cible = $args[0]
$ExecutionContext.SessionState.LanguageMode = "ConstrainedLanguage"
& $cible DRAPEAUX
exit $LASTEXITCODE`.replace("DRAPEAUX", drapeaux));
    const r = spawnSync(PWSH, ["-NoProfile", "-File", f, cible], { encoding: "utf8", input: "", env: env({ CLAP_ESSAI_JOURNAL: journal, SystemRoot: d, TEMP: d, ...plus }), timeout: 60000 });
    return { code: r.status, sortie: (r.stdout || "") + (r.stderr || ""), lances: fs.existsSync(journal) ? fs.readFileSync(journal, "utf8") : "", dossier: d };
  };
  const REFUS = /ConstrainedLanguage|not supported in this language mode|Cannot invoke method|Cannot create type|MethodInvocationNotSupported|n'est pas pris en charge/i;
  it("mode restreint : installer.ps1 le dit et sort avec 3 ; avec -Outils il sort avec 4 sans un mot", () => {
    const r = restreint(INSTALLEUR, "");
    expect(r.code).toBe(3);
    expect(r.sortie).toContain("Windows bloque sur cet ordinateur les programmes qui n'ont pas de signature reconnue");
    expect(r.sortie).toContain("il ne peut pas s'installer ici pour l'instant.");
    expect(r.sortie).toContain("shortsclap@gmail.com");
    expect(r.sortie).not.toMatch(REFUS);   // aucune ligne refusée par ce mode n'a été atteinte
    expect(r.sortie).not.toMatch(/Ça n'a pas marché à l'étape|libère|Vérifie ta connexion/);   // plus le faux diagnostic d'avant
    const o = restreint(INSTALLEUR, "-Outils");
    expect(o.code).toBe(4);
    expect(o.sortie.trim()).toBe("");
  });
  it("mode restreint : « Lancer Clap » le dit (3) ; au démarrage de l'ordinateur il se tait (0) ; depuis une icône, une fenêtre visible prend le relais", () => {
    const r = restreint(LANCEUR, "");
    expect(r.code).toBe(3);
    expect(r.sortie).toContain("il ne peut pas s'ouvrir ici pour l'instant.");
    expect(r.sortie).toContain("shortsclap@gmail.com");
    expect(r.sortie).not.toMatch(REFUS);
    expect(r.sortie).not.toMatch(/Installer Clap/);
    const f = restreint(LANCEUR, "-Fond");
    expect([f.code, f.sortie.trim(), f.lances]).toEqual([0, "", ""]);
    for (const drapeau of ["-Cache", "-SansFenetre"]) {
      const c = restreint(LANCEUR, drapeau);
      expect([c.code, c.sortie.trim()], drapeau).toEqual([0, ""]);
      // relancé dans une fenêtre visible, sans -Cache (elle affichera le message)
      expect(c.lances.trim(), drapeau).toMatch(/^Start-Process -FilePath \S*powershell\.exe -ArgumentList -NoProfile -ExecutionPolicy Bypass -File "[^"]*lanceur\.ps1"$/);
    }
  });
  it("mode restreint : la commande d'« Installer Clap.bat » le dit et sort avec 7, sans avoir rien créé", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-clm-bat-"));
    const commande = bat.split("\r\n").find((l) => l.startsWith("powershell"))!.match(/-Command "([^"]*)"$/)![1];
    const f = path.join(d, "commande.ps1");
    fs.writeFileSync(f, "﻿" + commande);
    const temp = path.join(d, "temp");
    fs.mkdirSync(temp);
    const r = restreint(f, "", { TEMP: temp, CLAP_PAQUET: BAT });
    expect(r.code).toBe(7);
    expect(r.sortie).toContain("Windows bloque sur cet ordinateur les programmes qui n'ont pas de signature reconnue");
    expect(r.sortie).toContain("shortsclap@gmail.com");
    expect(r.sortie).not.toMatch(REFUS);
    expect(fs.readdirSync(temp)).toEqual([]);
  });
});

describe("lanceur.ps1 : une mise à jour coupée ou qui ne démarre pas ne laisse plus Clap fermé", () => {
  const L = fs.readFileSync(path.join(__dirname, "..", "fabrique-videos", "kit", "lanceurs", "lanceur.ps1"), "utf8");
  it("la version d'avant est remise avant de démarrer Clap, seulement quand une mise à jour est en suspens", () => {
    const secours = L.indexOf('if (Test-Path -LiteralPath (Join-Path $secoursMaj "journal.json")) { [void](SecoursMaj "--secours") }');
    const depart = L.indexOf("$serveur = Start-Process -FilePath $node -ArgumentList $a -WorkingDirectory $CLAP -WindowStyle Hidden -PassThru");
    expect(secours).toBeGreaterThan(0);
    expect(depart).toBeGreaterThan(secours);
    // deuxième relecture : l'attente a un temps limite (avant : « -PassThru -Wait », sans fin si l'outil ne rendait pas la main)
    const sm = fonction(L, "SecoursMaj");
    expect(sm).toMatch(/^function SecoursMaj\(\[string\]\$mode, \[int\]\$secondes = 120\) \{[\s\S]{0,400}python\\Scripts\\python\.exe[\s\S]{0,300}-PassThru\n/);
    expect(sm).not.toMatch(/-Wait\b/);
    expect(sm).toMatch(/if \(-not \$p\.WaitForExit\(\$secondes \* 1000\)\) \{ try \{ & taskkill\.exe \/PID \$p\.Id \/T \/F[^\n]*return 0 \}\s*\n\s*return \[int\]\$p\.ExitCode\s*\n\s*\} catch \{ return 0 \}/);
  });
  it("le retour immédiat ne se fait que si la nouvelle version s'est arrêtée sans répondre, une seule fois, jamais sur une lenteur", () => {
    const bloc = L.slice(L.indexOf('if ($serveur -and (Test-Path -LiteralPath (Join-Path $secoursMaj "fini")))'), L.lastIndexOf("exit 0"));
    expect(bloc).toMatch(/if \(ClapRepond\) \{ break \}\s+if \(\$serveur\.HasExited\) \{\s+if \(-not \(ClapRepond\) -and \(SecoursMaj "--revenir"\) -eq 10\) \{ \$serveur = Start-Process[^\n]+-PassThru \}\s+break/);
    expect(bloc.split("--revenir").length).toBe(2);
    expect(bloc).not.toMatch(/Stop-Process|taskkill/);
  });
});

const sansHashLocal = (t: string) => t.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
describe("troisième relecture de l'installation sur Windows", () => {
  it("une réparation lancée par l'icône de Clap ne dit plus de double-cliquer sur « Installer Clap », que le client n'a plus", () => {
    // le bloc d'échec ne cite plus « Installer Clap » en dur pour la relance : il passe par $relance (voir l'essai PowerShell)
    expect(echec).not.toMatch(/de nouveau sur « Installer Clap »/);
    expect(echec.split("$relance").length).toBeGreaterThanOrEqual(6);
    expect(echec).toContain('$encore = "$relanceMaj : je reprends où je me suis arrêté."');
    avant(ps, '$relance = "rouvre Clap (ou double-clique sur « Lancer Clap », dans le dossier de Clap)"', "function LacherVerrou");
    expect(ps).toContain('if ($PAQUET -and (Test-Path -LiteralPath (Join-Path $PAQUET "Installer Clap.bat"))) { $relance = "double-clique de nouveau sur « Installer Clap »"');
    // « Lancer Clap » est bien copié dans le dossier de Clap : la phrase dit vrai
    expect(ps).toContain('foreach ($n in "Lancer Clap.bat", "Lis-moi.txt")');
  });
  it("après un retour à la version d'avant, l'ancien installeur n'est jamais lancé avec « -Outils »", () => {
    const fin = lanceur.slice(lanceur.indexOf("$serveur = Start-Process -FilePath $node"));
    expect(fin).toContain("$saitOutils = [bool](Select-String -LiteralPath $installeur -SimpleMatch '[switch]$Outils' -Quiet -ErrorAction SilentlyContinue)");
    expect(fin).toContain("if ($saitOutils -and (OutilsAFaire $S $OUTILS_VOULUS (Get-Date)) -and -not (InstallationEnCours)) {");
    // l'installeur courant porte bien ce mot : la garde ne bloque jamais la version courante
    expect(ps).toMatch(/^param\(\[switch\]\$SansLancer, \[switch\]\$Outils\)$/m);
  });
  it("une installation complète efface la trace d'une mise à niveau coupée, avant de poser Git et l'outil de liaison, puis après", () => {
    const e5 = ps.slice(ps.indexOf("# la mise à niveau des outils note ce qui n'était pas là avant elle"), ps.indexOf("# ——— 6/6"));
    avant(e5, "if (-not $Outils) { try { RetirerInacheves $SYS } catch {} }", "$git = GitDeClap");
    avant(e5, "$cl = ClaudeDeClap", 'if (-not $Outils) { Remove-Item -LiteralPath (Join-Path $SYS "outils-en-cours.txt") -Force -ErrorAction SilentlyContinue }');
  });
  it("« Lancer Clap » ne dit plus « Clap s'ouvre » sans que Clap ait répondu", () => {
    const fin = lanceur.slice(lanceur.lastIndexOf("if (-not $Cache -and -not $Fond) {"));
    avant(fin, "if (ClapRepond) { $demarre = $true; break }", "Write-Host \"Clap s'ouvre dans sa fenêtre. Tu peux fermer celle-ci.\"");
    expect(fin).toContain("if ($serveur -and $serveur.HasExited) { $demarre = (ClapRepond); break }");
    expect(fin).toMatch(/if \(-not \$demarre\) \{\s+Write-Host "Clap n'a pas réussi à démarrer\. Redémarre ton ordinateur, puis rouvre Clap\. Si ça recommence, écris-nous à shortsclap@gmail\.com[^\n]+\n\s+Fin 1\s+\}/);
    expect(fin.trimEnd().endsWith("exit 0")).toBe(true);
    expect(sansHashLocal(lanceur)).not.toMatch(/Installer Clap/);
  });
  it("le fichier « Lancer Clap.bat » ne renvoie plus vers un fichier absent, et la notice annonce la même durée que la fenêtre", () => {
    const b = fs.readFileSync(path.join(KIT, "lanceurs", "windows", "Lancer Clap.bat")).toString("utf8");
    expect(b).not.toContain("double-clique d'abord sur « Installer Clap »");
    avant(b, 'if exist "Installer Clap.bat" goto installer', "echo Clap n'est pas installé sur cet ordinateur, et « Installer Clap » n'est pas dans ce dossier.");
    expect(b).toContain("echo Télécharge Clap de nouveau avec le lien de ton e-mail de commande, puis double-clique sur « Installer Clap ».");
    expect(b).toContain("shortsclap@gmail.com");
    expect(b.replace(/\r\n/g, "")).not.toContain("\n");   // toujours aux fins de ligne de Windows
    const n = fs.readFileSync(path.join(KIT, "lanceurs", "windows", "Lis-moi.txt")).toString("utf8");
    expect(n).toContain("Installer (une seule fois ; 10 à 30 minutes selon ta connexion à Internet)");
    expect(ps).toContain("10 à 30 minutes la première fois, selon ta connexion");
  });
});
