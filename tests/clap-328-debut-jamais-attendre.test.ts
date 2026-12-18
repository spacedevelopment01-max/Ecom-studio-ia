// Clap 3.28 (« ça doit tout le temps passer, un client ne doit jamais attendre sa vidéo ») : quand le juge du début ne répond
// pas, la vidéo ne passe plus jamais sur « Clique Recontrôler » : Clap réessaie tout seul, de plus en plus espacé, sans compter
// d'échec ; et une vidéo déjà arrêtée pour cette seule raison repart toute seule.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");
const S = lire("app/serveur.mjs");
const ligne = (debut: string) => { const i = S.indexOf(debut); return S.slice(i, S.indexOf("\n", i)); };
const sansJugementDebut = new Function(ligne("export const sansJugementDebut").replace(/export /, "") + "; return sansJugementDebut;")();
const iB = S.indexOf("export const bloqueeSurDebut");
const bloqueeSurDebut = new Function("sansJugementDebut", S.slice(iB, S.indexOf("\n};\n", iB) + 3).replace(/export /, "") + "; return bloqueeSurDebut;")(sansJugementDebut);
const PAS_JUGE = "début : le vrai début n’a pas été jugé : lance outils/juge_debut.py une fois la vidéo rendue";

/** le vrai contrôleur, avec un juge du début qui ne répond pas */
const controleur = () => {
  const i = S.indexOf("async function controler(");
  const code = S.slice(S.indexOf("/** 3.25 : la voix de la vidéo a été fabriquée"), i).replace(/export /g, "") + S.slice(i, S.indexOf("\n}\n", i) + 3);
  return new Function("modifier", "journal", "outil", "json", "path", "fs", "RACINE", "claudeTache", "consigneRelecture", "noterConso", "chef", "noterDuree", "PYN", "nouvelId", "dossier", "TOURS_MAX", "PASSAGES_MAX",
    code + "; return controler;");
};

describe("Clap 3.28 : le début pas jugé ne fait jamais attendre le client", () => {
  // 3.29 : l'attente n'est plus sans fin (elle laissait des cartes sur « En attente du contrôleur » pour toujours) : deux nouveaux
  // essais, puis la vidéo est contrôlée quand même (tests/clap-329-controleur-jamais-muet.test.ts)
  it("un juge qui ne répond pas : jamais « erreur » ni « À revoir », deux nouveaux essais espacés, sans user les passages", async () => {
    const etat: any = { videos: { v1: { id: "v1" } }, demandes: [] };
    const f = controleur()(
      (_c: string, fn: any) => fn(etat), () => {},
      async (a: string[]) => ({ code: a[0].endsWith("juge_debut.py") ? 1 : 0, err: "" }),
      (p: string) => (p.endsWith("verification.json") ? { problemes: [{ gravite: "a_corriger", quoi: PAS_JUGE, moment: "0 s" }], planches: [] } : null),
      { join: (...a: string[]) => a.join("/") }, { unlinkSync: () => {}, existsSync: () => false }, "/r", async () => ({}), () => "", () => {}, { postes: new Map() }, () => {}, "python", () => "id", () => "/d", 2, 5);
    const attentes: number[] = [];
    for (let n = 0; n < 2; n++) {
      const avant = Date.now();
      await f({ c: "c", v: { ...etat.videos.v1, controle: etat.videos.v1.controle && { ...etat.videos.v1.controle } }, s: { video: "1", textes: "t" }, partiel: false }, {});
      const k = etat.videos.v1.controle;
      expect(k.statut).toBe("a_refaire");
      expect(k.echecs || 0).toBe(0);
      expect(k.passages).toBe(0);                          // ces essais ne comptent pas dans les 5 passages
      attentes.push(Math.round((Date.parse(k.reessai) - avant) / 60e3));
    }
    expect(attentes).toEqual([5, 10]);
    expect(etat.demandes).toHaveLength(0);
  });
  it("le contrôleur attend l'heure du nouvel essai, mais repart tout de suite si la vidéo a changé", () => {
    const a = S.slice(S.indexOf("function aControler()"), S.indexOf("function outil("));
    expect(a).toMatch(/k\?\.statut === 'a_refaire' && k\.reessai && Date\.parse\(k\.reessai\) > Date\.now\(\) && k\.sig_video === s\.video && k\.sig_textes === s\.textes\) continue/);
    expect(S).toContain("echecs: 0, essais_debut: 0, deconnexions: 0, reessai: null,");   // un contrôle qui aboutit remet les compteurs à zéro
  });
  it("une vidéo arrêtée seulement parce que son début n'était pas jugé repart toute seule ; les autres attendent toujours le client", () => {
    expect(bloqueeSurDebut({ statut: "bloquee", problemes: [{ gravite: "a_corriger", quoi: PAS_JUGE }, { gravite: "a_regarder", quoi: "rythme lent" }] })).toBe(true);
    expect(bloqueeSurDebut({ statut: "erreur", problemes: [], resume: "Je n’ai pas pu faire juger le début de la vidéo (Claude n’a pas répondu). Clique « Recontrôler » ; si ça recommence, relance Clap." })).toBe(true);
    expect(bloqueeSurDebut({ statut: "bloquee", problemes: [{ gravite: "a_corriger", quoi: PAS_JUGE }, { gravite: "bloquant", quoi: "un fait faux à 8 s" }] })).toBe(false);
    expect(bloqueeSurDebut({ statut: "erreur", problemes: [], resume: "Le contrôle automatique n’a pas pu se faire." })).toBe(false);
    expect(bloqueeSurDebut({ statut: "acceptee", problemes: [{ gravite: "a_corriger", quoi: PAS_JUGE }] })).toBe(false);   // « Elle me va comme ça » reste
    expect(bloqueeSurDebut({ statut: "ok", problemes: [] })).toBe(false);
    const a = S.slice(S.indexOf("function aControler()"), S.indexOf("function outil("));
    expect(a).toMatch(/if \(bloqueeSurDebut\(k\)\) \{/);
    expect(a.indexOf("bloqueeSurDebut(k)")).toBeLessThan(a.indexOf("k.statut !== 'a_refaire' && k.sig_video"));   // avant le « rien n'a changé, on attend »
  });
  it("VERSION et la note pour le client", () => {
    expect(lire("VERSION").trim()).toBe("3.32");
    expect(lire("vendeur/notes.txt")).toMatch(/^3\.28 — Une vidéo ne t’attend plus jamais parce que son début n’a pas été jugé.*Si tu étais avant la 3\.27 : Une vidéo ne s’arrête plus/m);
    expect(lire("vendeur/notes.txt")).not.toMatch(/^3\.28 —.*clique « Recontrôler »/m);
  });
});
