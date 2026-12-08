// Clap 3.03 (fabrique-videos/kit) : « On doit pouvoir stopper les vidéos, voix en cours de création » (propriétaire,
// 8 décembre 2026). Tout travail en cours s'arrête d'un clic ; ce qui est fait est gardé, rien de payé n'est perdu (une voix
// payée en route n'est jamais coupée), rien ne repart tout seul, et « Reprendre » relance le même travail.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs"), P = lire("app/page.html"), A = lire("app/auto.mjs"), C = lire("CLAUDE.md");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const R: any = new Function(lire("app/plateau.js") + "\nreturn {clapArreter, clapReprendre, clapPendante, clapAToi};")();

describe("Arrêter et Reprendre (3.03)", () => {
  it("un travail en cours s'arrête sans rien perdre, et reprend de là où il était", () => {
    const e = {
      videos: { v1: { id: "v1", titre: "Essai", texte: [{ phrase: "a", image: "b" }], prix_voix: 0.3 } },
      demandes: [
        { id: "d1", type: "monter", video: "v1", statut: "en_cours", quand: "x", relance: 1 },
        { id: "d2", type: "troupe_voix", statut: "en_attente", quand: "x" },
      ],
    };
    // en attente : simplement annulée
    expect(R.clapArreter(e, "d2", "t").enCours).toBeUndefined();
    expect(e.demandes[1].statut).toBe("annulee");
    // en cours : arrêtée, la vidéo le dit, et rien ne la montre comme « à toi » ni en travail
    const r = R.clapArreter(e, "d1", "2026-12-08T10:00:00Z");
    expect(r.enCours).toBe(true);
    expect(e.demandes[0].statut).toBe("arretee");
    expect(R.clapPendante(e.demandes[0])).toBe(false);
    expect(e.videos.v1).toMatchObject({ arretee: { demande: "d1", type: "monter" } });
    expect(R.clapArreter(e, "d1", "t").erreur).toBeTruthy();   // déjà arrêtée
    // reprendre : la même demande repart, avec reprise_de, sans les marques de l'ancienne
    const p = R.clapReprendre(e, "d1", "d3", "t2");
    expect(p.d).toEqual({ id: "d3", type: "monter", video: "v1", statut: "en_attente", quand: "t2", reprise_de: "d1" });
    expect(e.videos.v1).not.toHaveProperty("arretee");
    expect(R.clapReprendre(e, "d1", "d4", "t3").erreur).toBeTruthy();   // une seule reprise
    // pas deux travaux sur la même vidéo
    const e2 = { videos: { v: { id: "v" } }, demandes: [{ id: "a", type: "monter", video: "v", statut: "arretee" }, { id: "b", type: "corriger", video: "v", statut: "en_attente" }] };
    expect(R.clapReprendre(e2, "a", "c", "t").erreur).toMatch(/déjà/);
  });

  it("l'arrêt va jusqu'au bout : tout ce que le travail a lancé est arrêté (Mac et Linux aussi)", () => {
    const f = S.match(/function descendants\(pid, table\) \{[\s\S]*?\n\}/);
    expect(f).toBeTruthy();
    const descendants = new Function(`${f![0]}; return descendants;`)();
    const table = "  1   0\n 10   1\n 11  10\n 12  11\n 13  10\n 20   1\n 30  12\n";
    expect(descendants(10, table).sort((a: number, b: number) => a - b)).toEqual([11, 12, 13, 30]);
    expect(descendants(99, table)).toEqual([]);
    expect(S).toMatch(/const tuer = \(p\) => \{[\s\S]*?execFileSync\('ps', \['-A', '-o', 'pid=,ppid='\]/);
  });

  it("rien ne repart tout seul derrière lui, et rien de payé n'est coupé", () => {
    expect(A).toMatch(/\['erreur', 'annulee', 'arretee'\]\.includes\(derniere\.statut\)/);   // Pilote ne repaie pas une voix arrêtée
    expect(S).toMatch(/async 'POST \/api\/arreter'/);
    expect(S).toMatch(/if \(paiementEnCours\(id\)\) \{[\s\S]{0,300}arreterPoste\(id\)/);
    expect(S).toMatch(/async 'POST \/api\/reprendre'/);
    expect(S).toMatch(/async 'POST \/api\/voix\/arreter'/);
    expect(S).toMatch(/if \(arrete\) \{ a\.etat = 'arretee'/);
    expect(S).toMatch(/maVoixArretee\.has\(c\)\) e\.ma_voix = \{etat: 'arretee'/);
    expect(C).toMatch(/`reprise_de`[\s\S]{0,200}repars de ce qui est déjà fait/);
  });

  it("voix.py ne commence aucun paiement pour un travail arrêté, et marque celui qui est en route", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-303-"));
    try {
      const c = path.join(d, "donnees", "comptes", "essai");
      fs.mkdirSync(c, { recursive: true });
      const etat = (statut: string) => fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ demandes: [{ id: "dx", type: "dessiner_voix", statut }] }));
      const code = `import json, sys, base64, pathlib, os, voix
voix.RACINE = pathlib.Path(${JSON.stringify(d)})
vus = []
def appel(chemin, corps=None):
    vus.append(sorted(os.listdir(voix.RACINE / 'donnees' / 'paiements')))
    return json.dumps({'previews': [{'audio_base_64': base64.b64encode(b'M' * 3000).decode(), 'generated_voice_id': 'g'}]}).encode()
voix.appel = appel
voix.noter = lambda *a, **k: None
sys.argv = ['voix.py', '--dessiner', 'essai', '--description', 'Voix de femme, conteuse douce et posée', '--texte', 'x' * 150, '--prix', '0.09', '--oui']
try: voix.main()
except SystemExit as e: print(json.dumps({'sortie': e.code}))
print(json.dumps({'vus': vus, 'reste': os.listdir(voix.RACINE / 'donnees' / 'paiements')}))`;
      const run = () => spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
        { encoding: "utf8", env: { ...process.env, CLAP_SERVEUR_PID: "", CLAP_DEMANDE: "dx" }, timeout: 120000 });
      const fin = (r: ReturnType<typeof run>) => JSON.parse(r.stdout.trim().split("\n").pop() as string);
      etat("arretee");
      const a = run();
      expect(a.stdout).toMatch(/rien n'est payé/);
      expect(fin(a)).toEqual({ vus: [], reste: [] });
      etat("en_cours");
      const b = fin(run());
      expect(b.vus).toHaveLength(1);
      expect(b.vus[0]).toHaveLength(1);   // la marque du paiement en route
      expect(b.reste).toEqual([]);         // retirée une fois la voix reçue
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });

  it("la page montre « Arrêter » sur tout travail en cours, avec confirmation, et « Reprendre » ensuite", () => {
    expect(P).toMatch(/const boutonArret = \(d\) =>[\s\S]{0,400}data-a="arreter"/);
    expect(P).toMatch(/arreter: async \(b\) => \{ if \(!\(await confirmer\(\{titre: 'Arrêter ce travail \?'/);
    expect(P).toMatch(/reprendreTravail: async \(b\) =>/);
    expect(P).toMatch(/arreterCreationVoix: async \(b\) =>/);
    expect(P).toMatch(/data-a="arreterCreationVoix" data-v="atelier"/);
    expect(P).toMatch(/data-a="arreterCreationVoix" data-v="ma_voix"/);
    expect(P).toMatch(/data-a="arreter" data-id="\$\{h\(d\.id\)\}" aria-label="Arrêter/);   // les vidéos qui s'écrivent, sur le plateau
    expect(P).toMatch(/Arrêtée par toi · ouvre-la pour reprendre/);
    // un seul geste par nom (pas de conflit avec « Reprendre le tournage » ni avec la fin d'un enregistrement)
    for (const nom of ["reprendre", "reprendreTravail", "arreterVoix", "arreterCreationVoix", "arreter"])
      expect(P.match(new RegExp(`^\\s*${nom}: `, "gm"))?.length, nom).toBe(1);
  });
  it("la version 3.03, sa note, et une salle de montage qui dit clairement que c'est arrêté (un seul « Reprendre »)", () => {
    expect(Number(lire("VERSION").trim())).toBeGreaterThanOrEqual(3.03);
    expect(lire("vendeur/notes.txt")).toMatch(/^3\.03 — .*« Arrêter ».*« Reprendre »/m);
    expect(P).toMatch(/arr \? 'Arrêtée' :/);
    expect(P).toMatch(/!t && !attendMoteur && !arr && c === 2\)/);
    expect(P).toContain("(caseV(v) > 0 && !v.arretee)");
  });
});
