// Clap 3.35 (1er janvier 2027 : « Corrige les 3 ») : une création de vidéo qui s'arrête sans rien dire repart une fois toute seule,
// et les certificats de Windows se lisent aussi quand le nom d'utilisateur porte un accent.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const entre = (t: string, a: string, b: string) => { const i = t.indexOf(a), j = t.indexOf(b, i); expect(i, a).toBeGreaterThan(-1); expect(j, b).toBeGreaterThan(i); return t.slice(i, j); };

describe("une création arrêtée sans raison connue repart une fois toute seule", () => {
  const S = lire("app/serveur.mjs");
  // la vraie fin d'une demande, telle que le serveur la joue, sur un état en mémoire
  const fin = (demande: Record<string, unknown>, ctx: Record<string, unknown> = {}, disque = false) => {
    const e = { demandes: [{ id: "d1", statut: "en_cours", compte: "c1", ...demande }] as Record<string, unknown>[] }, journal: string[] = [];
    const corps = entre(S, "const REPARTENT_SEULS", "// 3.29 : une demande coupée en route") + "return (" + entre(S, "(e) => { const y = e.demandes.find((z) => z.id === d.id); if (!y || !(y.statut === 'en_cours'", "\n\tfermer();\n\t// un travail du moteur qui échoue").trim().replace(/\);$/, "") + ")(e);";
    new Function("d", "ctx", "e", "journal", "chef", "voixSurDisque", "paiementSansReponse", "DECONNEXIONS_MAX", "COMPTE_A_RELIER", "APPEL_SANS_REPONSE", "REPRISE", "REFAIS_VOIX", "VOIX_DEJA_FAITE", "PANNE_LONGUE", "nouvelId", corps)(
      { ...e.demandes[0] }, ctx, e, (...a: unknown[]) => journal.push(a.join(" ")), {}, () => disque, () => false, 3, "RELIER", "SANS_REPONSE", "REPRISE", "REFAIS", "DEJA", "LONGUE", () => "n1");
    return { d: e.demandes[0], toutes: e.demandes, journal };
  };
  it("l'écriture d'une vidéo et ses accroches repartent une fois, puis s'arrêtent avec un mot clair", () => {
    for (const type of ["nouvelle_video", "choisir_accroche", "polir_accroche", "monter"]) {
      const un = fin({ type }); expect(un.d, type).toMatchObject({ statut: "en_attente", relance: 1, reponse: "REPRISE" });
      const deux = fin({ type, relance: 1, reponse: "REPRISE" }); expect(deux.d.statut, type).toBe("erreur"); expect(String(deux.d.reponse)).toContain("Clap n’a pas pu finir cette demande");
    }
  });
  it("rien de ce qui se paie ne repart tout seul, et un travail qui a dit sa fin n'est jamais refait", () => {
    expect(fin({ type: "payer_voix", prix: 0.4 }).d.statut).toBe("erreur");
    expect(fin({ type: "dessiner_voix" }).d.statut).toBe("erreur");
    expect(fin({ type: "payer_voix", prix: 0 }).d.statut).toBe("en_attente");
    expect(fin({ type: "nouvelle_video", statut: "faite", reponse: "Ta vidéo est écrite." }).d).toMatchObject({ statut: "faite", reponse: "Ta vidéo est écrite." });
    // Claude a expliqué l'arrêt : sa réponse reste affichée, rien n'est relancé
    expect(fin({ type: "nouvelle_video", reponse: "Ce sujet n’a aucune source sûre." }).d).toMatchObject({ statut: "erreur", reponse: "Ce sujet n’a aucune source sûre." });
  });
  it("le deuxième essai sait que le travail est commencé : il ne crée pas une deuxième vidéo", () => {
    expect(S).toMatch(/lancements > 1 && !d\.reprise_de \? DEJA_COMMENCEE/);
    expect(entre(S, "const DEJA_COMMENCEE", "\n")).toContain("ne crée jamais une deuxième vidéo pour le même sujet");
  });
});

describe("les certificats de Windows, avec un nom d'utilisateur accentué", () => {
  const fonctions = (f: string) => { const t = lire(f); return entre(t, "function NomCourt", "function CheminSansAccent") + entre(t, "function CheminSansAccent", "\n}\n") + "\n}\n"; };
  it("l'installation et l'ouverture de Clap ont la même fonction, et s'en servent", () => {
    expect(fonctions("installer.ps1")).toBe(fonctions("lanceurs/lanceur.ps1"));
    expect(lire("installer.ps1")).toContain('= CheminSansAccent "$SYS\\racines.pem"'); expect(lire("lanceurs/lanceur.ps1")).toContain('= CheminSansAccent "$S\\racines.pem"');
    expect(lire("installer.ps1")).toContain('for %%I in ("%S%racines.pem") do set "NODE_EXTRA_CA_CERTS=%%~fsI"');
  });
  const PWSH = ["pwsh", "/opt/pwsh/pwsh", process.env.CLAP_PWSH || ""].find((x) => x && spawnSync(x, ["-NoProfile", "-Command", "exit 0"]).status === 0);
  it.skipIf(!PWSH)("rejouée avec un vrai PowerShell : nom court, copie relue, fichier d'un autre compte jamais utilisé", () => {
    const r = fs.mkdtempSync(path.join(os.tmpdir(), "clap-335-")), soc = path.join(r, "Société Été"), sans = path.join(r, "SOCIT~1"), pd = path.join(r, "ProgramData");
    for (const d of [soc, sans, pd]) fs.mkdirSync(d); for (const d of [soc, sans]) fs.writeFileSync(path.join(d, "racines.pem"), "CERTIFICATS");
    const script = path.join(r, "essai.ps1");
    fs.writeFileSync(script, "﻿" + fonctions("lanceurs/lanceur.ps1") + `
$env:ProgramData = "${pd}"; $script:moi = $true
function EstAMoi([string]$f) { return $script:moi }
"1|" + (CheminSansAccent "${sans}/racines.pem")
function NomCourt([string]$f) { return "${sans}/racines.pem" }
"2|" + (CheminSansAccent "${soc}/racines.pem")
function NomCourt([string]$f) { return $f }
$c = CheminSansAccent "${soc}/racines.pem"; "3|" + $c + "|" + [IO.File]::ReadAllText($c)
Set-Content -NoNewline -LiteralPath "${soc}/racines.pem" -Value "NOUVEAUX"; $c2 = CheminSansAccent "${soc}/racines.pem"; "4|" + ($c2 -eq $c) + "|" + [IO.File]::ReadAllText($c2)
Set-Content -NoNewline -LiteralPath $c -Value "PIEGE"; $script:moi = $false; "5|" + (CheminSansAccent "${soc}/racines.pem") + "|" + [IO.File]::ReadAllText($c)
function NomCourt([string]$f) { throw "pas de noms courts" }; $script:moi = $true; $env:ProgramData = "${sans}/racines.pem"
"6|" + (CheminSansAccent "${soc}/racines.pem")
`);
    const p = spawnSync(PWSH!, ["-NoProfile", "-File", script], { encoding: "utf8", env: { ...process.env, DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: "1" } }); const L = p.stdout.trim().split(/\r?\n/);
    fs.rmSync(r, { recursive: true, force: true });
    expect(L[0], p.stderr).toBe(`1|${sans}/racines.pem`); expect(L[1]).toBe(`2|${sans}/racines.pem`);
    expect(L[2]).toMatch(/^3\|.*ProgramData.Clap.racines-[0-9a-f]{16}\.pem\|CERTIFICATS$/); expect(L[2].split("|")[1]).not.toMatch(/[^\x20-\x7E]/);
    expect(L[3]).toBe("4|True|NOUVEAUX"); expect(L[4]).toBe(`5|${soc}/racines.pem|PIEGE`); expect(L[5]).toBe(`6|${soc}/racines.pem`);
  });
});
