// Clap 2.68 (fabrique-videos/kit) : la troupe de voix se règle à la main. Une voix de la troupe se remplace par une nouvelle
// (créée pour ce rôle) ou par une voix prête de Clap (elle garde le rôle ; l'ancienne va dans les propositions ; les vidéos pas
// encore lues passent à la nouvelle) ; la troupe s'agrandit (8 voix au plus) ; en salle de montage, chaque voix s'écoute ; et
// l'encart « Ta voix » disparaît : la voix de la chaîne est toujours l'une de la troupe.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const s = lire("app/serveur.mjs"), p = lire("app/page.html"), c = lire("CLAUDE.md");

function monter(etat: any) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-troupe-cat-"));
  const bloc = s.slice(s.indexOf("const TROUPE_MAX = 8;"), s.indexOf("// ——— la musique composée : outils/musique.py"));
  const CAT = [{id: "q-quiz", nom: "L'animateur", genre: "homme", description: "dynamique", pour: "Quiz, vrai ou faux, jeux"}, {id: "q-copine", nom: "La copine", genre: "femme", description: "complice"}];
  const routes: any = {}, res: any = {}, reglages: any = {voix: {id: "q-vieux", moteur: "qwen"}};
  const json = (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
  new Function("routes", "corpsJson", "compteDe", "envoyer", "catalogueVoix", "lire", "rangerCatalogue", "modifier", "path", "dossier", "json", "ecrireJson", "voixGratuite", "D", bloc)(
    routes, async (r: any) => r.corps, (x: string) => x, (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
    () => CAT, () => etat, (_c: string, id: string) => { const x = CAT.find((y) => y.id === id)!; return {id, nom: x.nom, description: x.description, extrait: `voix/${id}/extrait.mp3`, moteur: "qwen", gratuite: true}; },
    (_c: string, f: any) => f(etat), path, () => d, json, (f: string, o: any) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, JSON.stringify(o)); if (f.endsWith(path.join(d, "reglages.json"))) Object.assign(reglages, o); },
    () => reglages.voix?.moteur === "qwen", d);
  const appeler = async (corps: any) => { await routes["POST /api/troupe"]({corps: {compte: "c", ...corps}}, {}); return {...res}; };
  return {appeler, d};
}

describe("la troupe se règle à la main", () => {
  it("une voix de Clap remplace une voix de la troupe, garde son rôle, et les vidéos pas encore lues la suivent", async () => {
    const e: any = {troupe: [{id: "q-vieux", nom: "Le vieux", genre: "homme", role: "les quiz de cinéma", categories: ["cinema"], styles: ["quiz"]}],
      voix_chaine: {id: "q-vieux"}, videos: {a: {id: "a", voix_video: "q-vieux"}, b: {id: "b", voix_video: "q-vieux", voix: {fichier: "x"}}}};
    const {appeler, d} = monter(e);
    const r = await appeler({action: "remplacer", voix: "q-quiz", ancien: "q-vieux"});
    expect(r.code).toBe(200);
    expect(e.troupe[0]).toMatchObject({id: "q-quiz", nom: "L'animateur", role: "les quiz de cinéma", categories: ["cinema"], styles: ["quiz"], extrait: "voix/q-quiz/extrait.mp3"});
    expect(e.voix_proposees[0]).toMatchObject({id: "q-vieux", moteur: "qwen", gratuite: true});
    expect(e.videos.a.voix_video).toBe("q-quiz");
    expect(JSON.parse(fs.readFileSync(path.join(d, "videos", "a", "reglages.json"), "utf8")).voix.id).toBe("q-quiz");
    expect(e.videos.b.voix_video).toBe("q-vieux");   // sa voix est déjà faite : elle ne change pas
    expect(e.voix_chaine.id).toBe("q-quiz");          // la voix de la chaîne reste l'une de la troupe
  });
  it("la troupe s'agrandit, jamais deux fois la même voix, 8 voix au plus", async () => {
    const e: any = {troupe: [{id: "q-quiz", nom: "L'animateur", genre: "homme"}], voix_chaine: {id: "q-quiz"}};
    const {appeler} = monter(e);
    expect((await appeler({action: "ajouter", voix: "q-copine"})).code).toBe(200);
    expect(e.troupe[1]).toMatchObject({id: "q-copine", genre: "femme", styles: [], categories: []});
    expect((await appeler({action: "ajouter", voix: "q-quiz"})).corps.erreur).toContain("fait déjà partie de ta troupe");
    e.troupe = Array.from({length: 8}, (_, i) => ({id: "q-" + i}));
    expect((await appeler({action: "ajouter", voix: "q-quiz"})).corps.erreur).toContain("8 voix");
  });
  it("la page : une voix de Clap ou une nouvelle pour chaque rôle, agrandir, écouter en salle de montage, plus d'encart à part", () => {
    expect(p).toContain("function choixVoixClap(pour, genre)");
    expect(p).toContain('data-a="troupeChoisir" data-v="ajouter"');
    expect(p).toContain("Créer une voix en plus · gratuit");
    expect(p).toContain("<small class=\"note\" style=\"align-self:center\">Écouter :</small>");
    expect(p).toContain("Ta chaîne parle avec ta troupe de voix, juste au-dessus");
    expect(p).toContain("${(E.voix_catalogue || []).length && !troupe ?");
    expect(c).toContain("| `troupe_voix` {remplacer?, ajouter?} |");
    expect(c).toContain("**Avec `ajouter`** (« Créer une voix en plus », la troupe a 8 voix au plus : il demande une création)");
  });
});
