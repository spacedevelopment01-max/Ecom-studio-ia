// Clap 2.79 (fabrique-videos/kit) : les vidéos en images réelles prennent de vrais plans filmés de Pixabay, pas seulement des
// photos (4 décembre 2026 : « il doit aussi aller chercher des vidéos pour les montages et pas que des images »).
// outils/medias.py cherche des vidéos d'abord, fait de chacune une planche de 3 images pour la regarder, note sa durée ; une
// vidéo trop courte pour son plan repart au début (moteur/src/formats/media.tsx).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string) => {
  const r = spawnSync("python3", ["-c", `import sys; sys.path.insert(0, 'outils'); import medias, json\n${code}`], { cwd: KIT, encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  return JSON.parse(r.stdout);
};

describe("les vidéos de Pixabay", () => {
  it("des vidéos d'abord : assez longues, puis verticales, puis les plus longues", () => {
    const ordre = py(`
h = lambda i, d, w, ht: {'id': i, 'duration': d, 'videos': {'medium': {'url': 'u', 'width': w, 'height': ht}}}
print(json.dumps([x['id'] for x in medias.ordre_videos([h('courte', 3, 1080, 1920), h('horizontale', 20, 1920, 1080), h('verticale', 12, 1080, 1920)])]))`);
    expect(ordre).toEqual(["verticale", "horizontale", "courte"]);
  });
  it("sans vidéo pour une recherche, il prend des photos ; --photo et --video imposent l'un ou l'autre", () => {
    const m = lire("outils/medias.py");
    expect(m).toContain("if not hits and '--video' not in a:");
    expect(m).toContain("if '--photo' in a: video = False");
  });
  it("chaque vidéo a sa planche de 3 images et sa durée, et la ligne à recopier dans plans.tsx", () => {
    const m = lire("outils/medias.py");
    expect(m).toContain("for i, k in enumerate((0.12, 0.5, 0.88)):");
    expect(m).toContain("x['duree'] = duree");
    expect(m).toContain('<Media src="medias/{nom}" duree={{{duree:.1f}}} />');
  });
  it("un téléchargement coupé se refait (3 essais), puis l'outil passe au suivant sans tout perdre", () => {
    const m = lire("outils/medias.py");
    expect(m).toContain("for essai in range(3):");
    expect(m).toContain("if not telecharger(src, f):");
  });
  it("une vidéo plus courte que son plan repart au début au lieu de rester figée", () => {
    const t = lire("moteur/src/formats/media.tsx");
    expect(t).toMatch(/import \{[^}]*\bLoop\b[^}]*\bOffthreadVideo\b[^}]*\} from 'remotion';/);
    expect(t).toContain("const boucle = duree ? Math.floor((duree - depart) * 30) - 1 : 0;");
    expect(t).toContain("<Loop durationInFrames={boucle}>{film}</Loop>");
  });
  it("les consignes demandent au moins la moitié des plans en vidéo, regardées avant", () => {
    const r = lire("recettes/images-reelles.md");
    expect(r).toContain("**Des vidéos d'abord : au moins la moitié des plans en vidéo**");
    expect(r).toContain("sa planche `medias/apercus/<nom>.jpg`");
    expect(lire("CLAUDE.md")).toContain("**des vidéos d'abord**, au moins la moitié des");
  });
});

describe("la voix gratuite dans Clap", () => {
  it("dit que c'est la voix qui ne coûte plus rien, pas tout Clap", () => {
    const p = lire("app/page.html");
    expect(p).toContain("Une voix fabriquée sur ton ordinateur : ta voix ne te coûte plus rien, ni clé ni abonnement");
    expect(p).not.toContain("plus rien à payer, ni clé ni abonnement");
  });
});
