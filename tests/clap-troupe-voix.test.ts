// Clap 2.64 (fabrique-videos/kit) : la troupe de voix. Une chaîne à voix gratuite a 4 voix (2 femmes, 2 hommes), chacune pour
// ses types de vidéos ; elle se crée toute seule à « Tourner ma chaîne » (ou avec un bouton) ; chaque vidéo prend la voix de
// son type, et le client peut en choisir une autre de la troupe avant la voix.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const s = lire("app/serveur.mjs"), p = lire("app/page.html"), c = lire("CLAUDE.md");

describe("la troupe de voix", () => {
  it("se crée toute seule quand une chaîne démarre avec une voix gratuite", () => {
    expect(s).toContain("if (vx?.moteur === 'qwen' && !(e.troupe || []).length && !e.demandes.some((x) => x.type === 'troupe_voix' && P.clapPendante(x)))");
    expect(s).toContain("troupe_voix: ['proposer', ...VOIX, 'categories', 'themes', 'styles']");
  });
  it("Clap sait la composer : 2 femmes, 2 hommes, tous les styles répartis, et la voix de chaque vidéo vient de la troupe", () => {
    expect(c).toContain("| `troupe_voix` {remplacer?, ajouter?} |");
    expect(c).toContain("4 voix gratuites, **2 femmes et 2 hommes**");
    expect(c).toContain("**la voix de la troupe qui a son style et, quand plusieurs voix ont ce style, sa thématique**");
    expect(c).toContain("**Les 4 voix ont un air de famille**");
    expect(c).toContain("ex. une chaîne de quiz : 4 animateurs de quiz vifs, souriants et rythmés");
    expect(c).toContain("categories: [ids des thématiques, quand les voix se partagent un même style]");
    expect(c).toContain("**le même type de vidéo garde toujours la même voix**");
  });
  it("une vidéo prend une voix de la troupe dans son propre reglages.json, que voix.py lit avant celui de la chaîne", async () => {
    expect(lire("outils/voix.py")).toContain("[pathlib.Path(dossier) / 'reglages.json', compte_de(dossier) / 'reglages.json']");
    // 3.05 : la route s'appuie sur voixPossibles et poserVoixVideo, juste au-dessus d'elle
    const bloc = s.slice(s.indexOf("function voixPossibles("), s.indexOf("// ——— la musique composée"));
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-troupe-"));
    const etat: any = { videos: { v1: { id: "v1" }, v2: { id: "v2", voix: { fichier: "x" } } }, troupe: [{ id: "q-animatrice", nom: "L'animatrice", genre: "femme" }], voix_chaine: { id: "q-conteur", nom: "Le conteur" } };
    const routes: any = {}, res: any = {};
    new Function("routes", "corpsJson", "compteDe", "lire", "envoyer", "path", "dossier", "json", "fs", "ecrireJson", "modifier", "voixSurDisque", "reglagesDe", "catalogueVoix", bloc)(
      routes, async (r: any) => r.corps, (x: string) => x, () => etat, (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
      path, () => d, (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } }, fs, (f: string, o: any) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o)); }, (_c: string, f: any) => f(etat), () => null, () => ({}), () => []);
    await routes["POST /api/voix-video"]({ corps: { compte: "c", video: "v1", voix: "q-animatrice" } }, {});
    expect(res.code).toBe(200);
    expect(JSON.parse(fs.readFileSync(path.join(d, "videos", "v1", "reglages.json"), "utf8")).voix).toEqual({ id: "q-animatrice", nom: "L'animatrice", moteur: "qwen" });
    expect(etat.videos.v1.voix_video).toBe("q-animatrice");
    await routes["POST /api/voix-video"]({ corps: { compte: "c", video: "v1", voix: "q-inconnue" } }, {});
    expect(res.code).toBe(400);
    await routes["POST /api/voix-video"]({ corps: { compte: "c", video: "v2", voix: "q-animatrice" } }, {});
    expect(res.corps.erreur).toContain("déjà faite");
  });
  it("la page montre la troupe, permet d'en remplacer une voix, et de choisir la voix d'une vidéo", () => {
    expect(p).toContain("function panneauTroupe()");
    expect(p).toContain('data-a="creerTroupe"');
    expect(p).toContain('data-a="remplacerVoixTroupe"');
    expect(p).toContain("${apres ? 'Refaire avec une nouvelle voix' : 'La voix de cette vidéo'}");
    expect(p).toContain("onchange=\"A.voixVideo('${h(v.id)}', this.value)\"");
    expect(p).toContain("x.categories.map((k) => cat(k)?.[1] || k)");
    expect(s).toContain("Cette voix fait partie de ta troupe");
  });
});
