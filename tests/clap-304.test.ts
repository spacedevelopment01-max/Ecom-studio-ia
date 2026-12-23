// Clap 3.04 (fabrique-videos/kit) : « quand je clique sur une chaîne ça saute entre les autres » (propriétaire, 8 décembre
// 2026). La page se rafraîchit toutes les 2,5 s ; une réponse partie avant le changement de chaîne arrivait après lui et
// remettait l'ancienne chaîne. Ici, la vraie fonction charger() de la page, avec des réponses qui arrivent dans le désordre.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const P = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
const code = P.slice(P.indexOf("let tourCharge = 0"), P.indexOf("/** envoie une demande à Clap"));

function page(compteDepart: string) {
  const attentes: { compte: string; fin: (x: unknown) => void }[] = [];
  const affiches: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fabrique: any = new Function(
    "fetch", "afficher", "$", "location", "setTimeout", "AbortSignal", "document",
    `let E = null, compteChoisi = ${JSON.stringify(compteDepart)}, quitte = false, erreurAffichage = '', versionVue = '';
     const proposerMaj = () => {}, proposerGuide = () => {}, h = (x) => x, route = () => ({vue: 'plateau', arg: null});
     ${code}
     return { charger, choisir: (c) => { compteChoisi = c; }, etat: () => ({ E, compteChoisi }) };`,
  );
  const p = fabrique(
    (url: string) => new Promise((fin) => {
      const compte = new URL(url, "http://x").searchParams.get("compte") || "";
      attentes.push({ compte, fin: () => fin({ status: 200, ok: true, json: async () => ({ compte, comptes: [] }) }) });
    }),
    () => affiches.push(p.etat().E.compte),
    () => ({ innerHTML: "", textContent: "" }),
    { reload: () => {}, port: "4317", hostname: "localhost", hash: "" },
    () => 0,
    {},
    { getElementById: () => null },
  );
  return { p, attentes, affiches };
}

describe("changer de chaîne ne saute plus (3.04)", () => {
  it("une réponse partie avant le changement de chaîne ne remet jamais l'ancienne", async () => {
    const { p, attentes, affiches } = page("a");
    const vieux = p.charger();            // le rafraîchissement régulier, encore en route
    p.choisir("b");                       // il clique sur la chaîne b
    const nouveau = p.charger();
    attentes[1].fin(null); await nouveau; // la réponse pour b arrive
    attentes[0].fin(null); await vieux;   // puis celle, en retard, pour a
    expect(p.etat().compteChoisi).toBe("b");
    expect(affiches).toEqual(["b"]);
  });
  it("sur un ordinateur lent (chaque réponse arrive après le départ de la suivante), la page continue de s'afficher", async () => {
    const { p, attentes, affiches } = page("a");
    const un = p.charger(), deux = p.charger();
    attentes[0].fin(null); await un;      // la plus ancienne arrive d'abord : elle s'affiche
    attentes[1].fin(null); await deux;
    expect(affiches).toEqual(["a", "a"]);
  });
  it("une réponse plus ancienne que celle déjà affichée est ignorée", async () => {
    const { p, attentes, affiches } = page("a");
    const un = p.charger(), deux = p.charger();
    attentes[1].fin(null); await deux;
    attentes[0].fin(null); await un;
    expect(affiches).toEqual(["a"]);
  });
  it("la version et sa note", () => {
    expect(Number(fs.readFileSync(path.join(KIT, "VERSION"), "utf8").trim())).toBeGreaterThanOrEqual(3.04);
    expect(fs.readFileSync(path.join(KIT, "vendeur/notes.txt"), "utf8")).toMatch(/^3\.04 — .*chaîne/m);
  });
});

// 3.04 « Toutes les vidéos dans le programme même non montées prennent encore les anciennes voix qwen au lieu de prendre les
// nouvelles voix » : une vidéo pas encore lue suit toujours la voix d'aujourd'hui (troupe, ou voix de la chaîne)
describe("3.04 : les vidéos pas encore lues prennent la nouvelle voix", () => {
  const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
  const bloc = S.slice(S.indexOf("function voixTroupePour"), S.indexOf("// ——— la musique composée"));
  function monter(etat: any, voixChaine: any) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-realigne-"));
    const prix: string[] = [];
    const lireJ = (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
    const f = new Function("lire", "modifier", "voixGratuite", "reglagesDe", "dossier", "json", "ecrireJson", "fs", "path", "idSur", "P", "voixSurDisque", "journal", "lancerVoix", "voixPossibles",
      bloc + "\nreturn {realignerVoix, prixVoixVideo};");
    const o = f(() => etat, (_c: string, g: any) => g(etat), () => voixChaine?.moteur === "qwen", () => ({ voix: voixChaine }), () => d, lireJ,
      (fi: string, x: any) => { fs.mkdirSync(path.dirname(fi), { recursive: true }); fs.writeFileSync(fi, JSON.stringify(x)); }, fs, path,
      (x: string) => /^[a-z0-9_-]+$/.test(x), { clapSansVoix: (v: any) => !!v.sans_voix }, (_c: string, id: string) => (etat.videos[id].disque ? "x" : null), () => {},
      async (a: string[]) => { prix.push(path.basename(a[0])); return { out: "Texte : 600 caractères. Prix estimé : environ 0.18 €. Voix x" }; },
      // 3.05 : les voix possibles de la chaîne (troupe et voix de la chaîne, ici)
      (_c: string, e: any) => [...(e.troupe || []), ...(voixChaine ? [voixChaine] : [])].map((x: any) => ({ id: x.id })));
    const ecrire = (id: string, voix: any) => { fs.mkdirSync(path.join(d, "videos", id), { recursive: true }); fs.writeFileSync(path.join(d, "videos", id, "reglages.json"), JSON.stringify({ voix })); };
    const lu = (id: string) => lireJ(path.join(d, "videos", id, "reglages.json"), null)?.voix?.id ?? null;
    return { ...o, d, ecrire, lu, prix };
  }
  const troupe = [{ id: "q-neuve-quiz", nom: "Neuve quiz", styles: ["quiz"], categories: [] }, { id: "q-neuve-conte", nom: "Neuve conte", styles: ["dessin"], categories: ["histoire"] }];

  it("la troupe a changé : chaque vidéo écrite prend la voix de la nouvelle troupe qui a son style ; une vidéo déjà lue ne bouge pas", () => {
    const etat: any = { troupe, videos: {
      a: { id: "a", style: "quiz", texte: [1], voix_video: "q-ancienne", prix_voix: 0 },
      b: { id: "b", style: "dessin", categorie: "histoire", texte: [1], prix_voix: 0 },
      c: { id: "c", style: "quiz", texte: [1], voix_video: "q-ancienne", voix: { fichier: "x" } },
      e: { id: "e", style: "sms", sans_voix: true } }, demandes: [] };
    const m = monter(etat, { id: "q-neuve-conte", moteur: "qwen" });
    m.ecrire("a", { id: "q-ancienne", moteur: "qwen" }); m.ecrire("b", { id: "q-vieille", moteur: "qwen" }); m.ecrire("c", { id: "q-ancienne", moteur: "qwen" });
    expect(m.realignerVoix("c1").sort()).toEqual(["a", "b"]);
    expect([m.lu("a"), etat.videos.a.voix_video]).toEqual(["q-neuve-quiz", "q-neuve-quiz"]);
    expect([m.lu("b"), etat.videos.b.voix_video]).toEqual(["q-neuve-conte", "q-neuve-conte"]);
    expect([m.lu("c"), etat.videos.c.voix_video]).toEqual(["q-ancienne", "q-ancienne"]);
    expect(m.realignerVoix("c1")).toEqual([]);   // une seule fois
  });
  it("une voix de la troupe choisie à la main pour une vidéo reste la sienne ; une vidéo en train d'être faite n'est pas touchée", () => {
    const etat: any = { troupe, videos: {
      a: { id: "a", style: "quiz", texte: [1], voix_video: "q-neuve-conte", voix_a_la_main: "q-neuve-conte" },
      b: { id: "b", style: "quiz", texte: [1], voix_video: "q-ancienne" } }, demandes: [{ video: "b", statut: "en_cours" }] };
    const m = monter(etat, { id: "q-neuve-conte", moteur: "qwen" });
    m.ecrire("a", { id: "q-neuve-conte", moteur: "qwen" }); m.ecrire("b", { id: "q-ancienne", moteur: "qwen" });
    expect(m.realignerVoix("c1")).toEqual([]);
  });
  it("la chaîne passe à une voix ElevenLabs : les vidéos écrites quittent leur ancienne voix gratuite et leur prix se recalcule, sans rien payer", async () => {
    const etat: any = { troupe, videos: { a: { id: "a", style: "quiz", texte: [1], voix_video: "q-neuve-quiz", prix_voix: 0 } }, demandes: [] };
    const m = monter(etat, { id: "AbCdEf123", nom: "Ma voix sur mesure" });
    m.ecrire("a", { id: "q-neuve-quiz", moteur: "qwen" });
    expect(m.realignerVoix("c1")).toEqual(["a"]);
    expect(m.lu("a")).toBe(null);
    expect(etat.videos.a.voix_video).toBeUndefined();
    await new Promise((r) => setTimeout(r, 20));
    expect(m.prix).toEqual(["a"]);
    expect([etat.videos.a.prix_voix, etat.videos.a.caracteres]).toEqual([0.18, 600]);
  });
  it("branché partout où la voix change, avant chaque voix et toutes les minutes ; la consigne de Clap le dit", () => {
    expect(S).toContain("const VOIX_CHANGEE = new Set(['choisir_voix', 'garder_voix', 'tourner_chaine']);");
    expect(S).toContain("function voixTroupeDuCatalogue(c, o) { const r = changerTroupe(c, o); if (!r?.erreur) try { realignerVoix(c); } catch {} return r; }");
    expect(S).toContain("if (d.type === 'payer_voix') { try { realignerVoix(d.compte); } catch {} }");
    expect(S).toContain("for (const c of liste().comptes) try { realignerVoix(c.id); } catch {} reprendreAbandonnees();");
    expect(S).toContain("v.voix_video = vx.id; v.voix_a_la_main = vx.id;   // 3.04 : son choix reste");
    const C = fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8");
    expect(C).toContain("**Une vidéo pas encore lue suit toujours la voix d'aujourd'hui**");
    expect(C).toContain("**et que sa voix est gratuite**");
  });
});

// 3.04 « créer plusieurs vidéos en même temps fait tout beuguer et rend tout long » : la voix gratuite et le montage complet
// partagent un tour (un gros travail à la fois), en priorité basse ; le nombre de vidéos en même temps suit l'ordinateur
describe("3.04 : un gros travail à la fois", () => {
  const SYS = fs.readFileSync(path.join(KIT, "outils/systeme.py"), "utf8");
  const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
  it("une voix gratuite et un montage complet lancés ensemble passent l'un après l'autre, et rendent le tour ; un aperçu passe pendant une voix", async () => {
    const { spawn } = await import("node:child_process");
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-lourd-"));
    fs.mkdirSync(path.join(d, "outils")); fs.mkdirSync(path.join(d, "donnees"));
    fs.copyFileSync(path.join(KIT, "outils", "systeme.py"), path.join(d, "outils", "systeme.py"));
    const script = path.join(d, "essai.py");
    fs.writeFileSync(script, `import sys, time, os
sys.path.insert(0, sys.argv[2] + '/outils'); import systeme
q = sys.argv[1]
if q == 'voix': systeme.tour('voix', 'v')
elif q == 'rendu': systeme.tour_moteur('r', lourd=True)
else: systeme.tour_moteur('a')
print(f'{time.time():.3f} debut {os.nice(0) if hasattr(os, "nice") else 0}'); time.sleep(1.5); print(f'{time.time():.3f} fin')
`);
    const un = (q: string, retard = 0) => new Promise<{ t: number[]; nice: number }>((ok) => setTimeout(() => {
      let o = ""; const p = spawn("python3", [script, q, d], { env: { ...process.env, CLAP_TOUR_MOTEUR: "", CLAP_TOUR_VOIX: "", CLAP_TOUR_LOURD: "" } });
      p.stdout.on("data", (b) => (o += b)); p.on("close", () => { const L = o.trim().split("\n").filter((l) => /debut|fin/.test(l)); ok({ t: L.map((l) => Number(l.split(" ")[0])), nice: Number(L[0]?.split(" ")[2] || 0) }); });
    }, retard));
    const [v, r, a] = await Promise.all([un("voix"), un("rendu", 100), un("apercu", 300)]);
    const [premier, second] = v.t[0] < r.t[0] ? [v, r] : [r, v];
    expect(second.t[0]).toBeGreaterThanOrEqual(premier.t[1]);   // jamais ensemble
    expect(a.t[0]).toBeLessThan(second.t[0]);   // l'aperçu (petit travail du moteur) n'attend pas la fin des deux
    expect(v.nice).toBeGreaterThanOrEqual(5); expect(r.nice).toBeGreaterThanOrEqual(5); expect(a.nice).toBe(0);   // priorité basse pour les gros
    for (const f of ["travail-lourd.verrou", "voix-occupee.verrou", "moteur-occupe.verrou"]) expect(fs.existsSync(path.join(d, "donnees", f))).toBe(false);
    fs.rmSync(d, { recursive: true, force: true });
  }, 30000);
  it("le montage complet et la compilation prennent le gros tour ; le temps passé à attendre son tour ne compte pas dans la limite de 4 h", () => {
    expect(fs.readFileSync(path.join(KIT, "outils/rendu.py"), "utf8")).toContain("systeme.tour_moteur(D, lourd=True)");
    expect(fs.readFileSync(path.join(KIT, "outils/compilation.py"), "utf8")).toContain("systeme.tour_moteur(a[0], lourd=True)");
    expect(SYS).toContain("    if quoi == 'voix': tour('lourd', qui)");
    expect(S).toContain("const limite = setInterval(() => { if (!attendSonTour(poste)) minutes++;");
    expect(S).toContain("attend son tour : un autre gros travail est en cours (une voix ou un montage)");
  });
  it("le nombre de vidéos en même temps suit la mémoire et le processeur", () => {
    const f = new Function("os", S.slice(S.indexOf("function postesPourCetOrdinateur"), S.indexOf("const POSTES_MAX")) + "return postesPourCetOrdinateur;")({ totalmem: () => 0, cpus: () => [] });
    expect([f(8, 8), f(16, 8), f(16, 4), f(32, 4), f(32, 8), f(64, 16)]).toEqual([1, 2, 2, 2, 3, 3]);
  });
  it("la mise à jour n'est plus bloquée par un travail : elle propose de le couper, il reprend après ; jamais pendant une voix payée", () => {
    expect(S).toContain("if (!forcer || !forcable || paye) return envoyer(res, 409");
    expect(S).toContain("chef.coupe = true;");
    expect(S).toContain("if (ctx.deconnecte || chef.arret || chef.coupe || ctx.limite) y.statut = 'en_attente';");
    expect(P).toContain("titre: 'Mettre à jour maintenant ?'");
    expect(P).toContain(": d.statut === 'en_cours' ? `<button type=\"button\" class=\"btn btn-ligne btn-petit\" data-a=\"arreter\"");
  });
});
