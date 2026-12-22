// Clap 2.53 (fabrique-videos/kit) : l'atelier de la voix. Le client clique ses choix (genre, âge, timbre, grain, ton,
// énergie, débit, petites manies, accent) ; Clap en tire une consigne détaillée et une phrase d'essai jouée, puis crée la
// voix gratuite sans Claude (en français), avec le genre vérifié à chaque essai.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const apercu = (choix: object, v = 0) => JSON.parse(execFileSync("python3", ["outils/voix_atelier.py", "--apercu", JSON.stringify(choix), "--variante", String(v)], {cwd: KIT, encoding: "utf8"}));

describe("l'atelier de la voix", () => {
  it("chaque choix se retrouve dans la consigne, au bon genre, avec une phrase d'essai jouée", () => {
    const a = apercu({genre: "femme", age: "age", timbre: "grave", texture: "rauque", ton: "savant", energie: "vive", debit: "irregulier", tics: ["rires", "chuchote"], accent: "sud", detail: "Elle adore les étoiles"});
    expect(a.genre).toBe("femme");
    expect(a.description).toMatch(/^Voix de femme, une vieille dame d'environ 75 ans, timbre grave mais clairement féminin/);
    expect(a.description).toMatch(/savant farfelu/);
    expect(a.description).toMatch(/quand elle s'emballe/);
    expect(a.description).toMatch(/jamais monotone ni récitée/);
    expect(a.description).toMatch(/Elle adore les étoiles\./);
    expect(a.description).toMatch(/Accent chantant du sud de la France\.$/);
    expect(a.phrase).toMatch(/^Hé hé… /);
    expect(a.phrase).toMatch(/ Hi hi !$/);
    expect(a.phrase.length).toBeGreaterThanOrEqual(60);
    expect(a.nom).toBe("La savante farfelue");
  });
  it("les versions changent de phrase d'essai, et un choix inconnu prend la valeur par défaut", () => {
    const c = {genre: "homme", ton: "inquietant"};
    expect(apercu(c, 0).phrase).not.toBe(apercu(c, 1).phrase);
    expect(apercu(c, 2).description).toMatch(/Encore plus de caractère/);
    expect(apercu({genre: "homme", ton: "pirate"}).description).toMatch(/conteur captivant/);
  });
  it("aucun mot qui puisse blesser : jamais « voilée » ni « voilé » pour décrire une voix (on dit « soufflée »)", () => {
    expect(lire("voix-gratuites/atelier.json")).not.toMatch(/voil[ée]/i);
    expect(lire("voix-gratuites/catalogue.json")).not.toMatch(/voil[ée]/i);
    expect(apercu({genre: "femme", texture: "soufflee"}).description).toMatch(/beaucoup de souffle/);
  });
  it("toutes les personnalités ont au moins deux phrases d'essai assez longues", () => {
    const A = JSON.parse(lire("voix-gratuites/atelier.json"));
    for (const [id] of A.ton) { expect(A.phrases[id].length).toBeGreaterThanOrEqual(2); for (const p of A.phrases[id]) expect(p.length).toBeGreaterThanOrEqual(60); }
  });
  it("le serveur crée la voix sans Claude (en français), la page propose l'atelier en cliquant", () => {
    const s = lire("app/serveur.mjs"), p = lire("app/page.html"), c = (lire("CLAUDE.md") + lire("recettes/voix-creation.md"));
    expect(s).toMatch(/async 'POST \/api\/voix-atelier'/);
    expect(s).toMatch(/spawn\(PY, \[path\.join\(RACINE, 'outils', 'voix_atelier\.py'\), c, JSON\.stringify\(ch\)/);
    expect(s).toMatch(/if \(\(reglagesDe\(c\)\.langue \|\| 'fr'\) !== 'fr'\)/);
    expect(p).toMatch(/function atelierVoix\(\)/);
    expect(p).toMatch(/Crée ta voix gratuite/);
    expect(p).toMatch(/data-a="creerVoixAtelier"/);
    expect(c).toMatch(/\*\*Une voix avec du caractère, jamais une voix plate\*\*/);
    expect(c).toMatch(/avec `atelier`\*\*/);
  });
});
