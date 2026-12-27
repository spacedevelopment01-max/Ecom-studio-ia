// Clap 3.18 : un mot que la voix ne dit pas, même un seul, ne passe plus (démo des monarques : « remonter vers le nord »
// lu « … vers le… » sans « nord », alors que les sous-titres l'écrivaient).
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string) =>
  JSON.parse(execFileSync("python3", ["-c", `import sys, json; sys.path.insert(0, 'outils')\n${code}`], { cwd: KIT, encoding: "utf8", timeout: 120000 }).trim().split("\n").pop()!);

const manquants = (attendu: string, entendu: string) =>
  py(`import mots_dits as M
print(json.dumps(M.manquants(${JSON.stringify(attendu)}.split(), ${JSON.stringify(entendu)}.split())))`);

describe("Les mots que la voix n'a pas dits (outils/mots_dits.py)", () => {
  it("un seul mot qui compte, sauté : trouvé (avant, il en fallait 3 d'affilée)", () => {
    expect(manquants("pour remonter vers le nord ceux qui arrivent", "pour remonter vers le ceux qui arrivent")).toEqual([[4, "absent"]]);
  });
  it("un autre mot entendu à sa place (« nord » transcrit « automne ») : trouvé", () => {
    expect(manquants("remonter vers le nord ceux qui", "remonter vers l automne ceux qui")).toEqual([[3, "remplace"]]);
    expect(manquants("ce phare marche tout seul et plus personne", "ce phare marche tout le et plus personne")).toEqual([[4, "remplace"]]);
  });
  it("un mot dit mais écrit autrement par la transcription n'est jamais une faute", () => {
    expect(manquants("en Allemagne les oursons Haribo et le carré Ritter Sport", "en allemagne les oursons arribeaux et le carré rit air sports")).toEqual([]);
    expect(manquants("au Canada la barre Coffee Crisp", "au canada la barre koffiecrisp")).toEqual([]);
    expect(manquants("le mont Mouchet en Auvergne", "le montmouché en auvergne")).toEqual([]);
    expect(manquants("à Paris sa vedette le kipferl", "à paris ça veut d être le kipferl")).toEqual([]);
    expect(manquants("sept mille kilomètres plus loin", "7000 km plus loin")).toEqual([]);
  });
  // 3.34 : la vraie phrase d'une vidéo faite par Clap tout seul (« trente-trois ans », bien dit, transcrit « 33 ans ») : son contrôleur
  // croyait le nombre oublié, et Clap avait récrit son texte en chiffres pour le contenter
  it("un nombre écrit en lettres, entendu en chiffres, n'est jamais une faute ; le mot d'à côté, oublié, reste trouvé", () => {
    expect(manquants("Lui il continue trentetrois ans Résultat un palais de vingtsix mètres de long", "lui il continue 33 ans résultat un palais de 26 mètres de long")).toEqual([]);
    expect(manquants("au XIXe siècle le dixneuvième roi et la trentetroisième pierre", "au 19e siècle le 19e roi et la 33e pierre")).toEqual([]);
    expect(manquants("quatre-vingt-dix-sept pierres soixante-et-onze lettres", "97 pierres 71 lettres")).toEqual([]);
    expect(manquants("thirty-three years dreiunddreißig Jahre veintidós años", "33 years 33 jahre 22 anos")).toEqual([]);
    expect(manquants("Lui il continue trentetrois ans vers le nord du village", "lui il continue 33 ans vers le du village")).toEqual([[7, "absent"]]);
    // un vrai mot qui ressemble à un nombre compte toujours
    const compte = py(`import mots_dits as M
print(json.dumps({w: bool(M.compte(w)) for w in ${JSON.stringify(["centre", "ville", "vive", "civile", "exil", "trentaine", "premiers", "sentier", "trentetrois", "vingtsix", "xviiie", "troisième"])}}))`);
    expect(Object.entries(compte).filter(([, v]) => v).map(([w]) => w)).toEqual(["centre", "ville", "vive", "civile", "exil", "trentaine", "premiers", "sentier"]);
  });
  it("les petits mots ne comptent pas (leur absence ne change pas le sens)", () => {
    expect(manquants("il est parti vers la mer", "il est parti la mer")).toEqual([]);
  });
});

describe("Le contrôleur réécoute sans souffler la phrase", () => {
  it("chaque mot qui compte, pas entendu, est réécouté seul, sans le texte attendu", () => {
    const s = lire("outils/verifier.py");
    expect(s).toMatch(/import mots_dits as MD/);
    expect(s).toMatch(/verifier_mots_dits\(d, A, B, T, sm, P, /);
    expect(s).toMatch(/condition_on_previous_text=False/);
    const reecoute = s.slice(s.indexOf("def reecoute_mots("), s.indexOf("def manque_a_sa_place("));
    expect(reecoute).not.toMatch(/initial_prompt/);
  });
  it("un mot absent est à corriger ; un nom propre entendu autrement est seulement à réécouter", () => {
    const s = lire("outils/verifier.py");
    expect(s).toMatch(/la voix ne dit pas le mot \{cite\}, alors que les sous-titres l'écrivent/);
    expect(s).toMatch(/'gravite': 'a_regarder' if propre else 'a_corriger'/);
  });
});

describe("La voix gratuite refait tout de suite un morceau où il manque un mot", () => {
  it("la note d'un morceau sans « nord » passe sous le seuil (avant : 95 %, gardé)", () => {
    const r = py(`import voix_libre as V
t = 'Il faut 3 ou 4 générations pour remonter vers le nord.'
print(json.dumps([V.note_morceau(t, 'Il faut trois ou quatre générations pour remonter vers le...') < 0.88,
                  V.note_morceau(t, 'Il faut 3 ou 4 générations pour remonter vers le nord.') >= 0.88]))`);
    expect(r).toEqual([true, true]);
  });
});
