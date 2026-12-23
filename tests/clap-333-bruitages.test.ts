import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Refonte (3.33) : les bruitages. Vu dans les vraies vidéos de Clap : une montre à gousset en gros plan, sans son tic-tac, alors que
// Claude venait de relire les 230 situations une par une. Clap lit maintenant ce qu'on voit dans chaque image et propose les bruits.
const KIT = path.join(process.cwd(), "fabrique-videos/kit"), D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-bruits-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const py = (args: string[]) => { const r = spawnSync("python3", args, { cwd: KIT, encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }); expect(r.stderr).toBe(""); expect(r.status).toBe(0); return r.stdout; };
const devines = (T: string[]) => JSON.parse(py(["-c", "import sys, json; sys.path.insert(0, 'outils'); import bruitages as B; print(json.dumps([B.devines(t) for t in json.loads(sys.argv[1])]))", JSON.stringify(T)]));
const video = (texte: any[], mots: [string, number][] | null) => {
  const V = path.join(D, "videos", "v"); fs.mkdirSync(V, { recursive: true }); fs.writeFileSync(path.join(D, "etat.json"), JSON.stringify({ videos: { v: { texte } } }));
  if (mots) fs.writeFileSync(path.join(V, "minutage.json"), JSON.stringify({ mots: mots.map(([w, s]) => ({ w, s, e: s + 0.2 })) })); else fs.rmSync(path.join(V, "minutage.json"), { force: true });
  return py(["outils/bruitages.py", "--proposer", V]);
};

describe("3.33 : les bruits de chaque image, proposés à leur moment", () => {
  const T = [
    { phrase: "Pour avoir l’heure, ils sortent quoi ?", image: "Le visage cherche, un téléphone barré d’une croix" },
    { phrase: "Une montre ronde, au bout d’une chaîne !", image: "La montre à gousset en très grand, sa chaîne se balance" },
    { phrase: "Et hop, dans la poche.", image: "La montre glisse dans la mini-poche" },
    { phrase: "Dehors, l’orage gronde.", image: "Un visage étonné en gros plan" },
  ];
  it("la montre a son tic-tac, au moment dit, et il dure tant qu'on la voit ; ce qui est seulement dit reste à part", () => {
    const s = video(T, [["Pour", 0], ["avoir", 0.3], ["l'heure,", 0.5], ["ils", 0.8], ["sortent", 1], ["quoi", 1.3], ["?", 1.5], ["Une", 2.4], ["montre", 2.6], ["ronde,", 2.9], ["au", 3.2], ["bout", 3.3], ["d'une", 3.5], ["chaîne", 3.7], ["Et", 4.6], ["hop,", 4.8], ["dans", 5], ["la", 5.1], ["poche.", 5.3], ["Dehors,", 6.1], ["l'orage", 6.4], ["gronde.", 6.8]]);
    expect(s).toContain('{"situation": "tic-tac", "t": 2.4, "plans": 2}'); expect(s).toContain('{"situation": "chaine", "t": 2.4}'); expect(s.match(/"tic-tac"/g)).toHaveLength(1);
    expect(s).toMatch(/« Dehors, l’orage gronde\. »\n   seulement dit \(à garder si on le voit\) : orage/); expect(s).not.toContain("« Pour avoir l’heure");
    for (const l of s.split("\n").filter((x) => x.trim().startsWith("{"))) expect(JSON.parse(l.trim().replace(/\} .*$/, "}")).situation).toBeTruthy();   // prêt à recopier
  });
  it("avant la voix : le bruit se cale sur les premiers mots de la phrase ; sans rien à entendre, il le dit", () => {
    expect(video(T, null)).toContain('{"situation": "tic-tac", "sur": "Une montre ronde, au", "plans": 2}');
    expect(video([{ phrase: "Tu le savais ?", image: "un visage ravi" }], null)).toMatch(/^Rien dans tes images ne fait penser à un bruit/);
  });
  it("un mot à double sens ne trompe pas : montrer, une pièce de la maison, une chaîne de vidéos, un bouchon", () => {
    const R = devines(["Il montre la carte du doigt", "Une maison de cinq pièces", "Ta chaîne passe les mille abonnés", "Il s’envole du lit", "Le bouchon de champagne saute", "Un bouchon de voitures sur l’autoroute", "Un cœur dessiné en rose", "Le cœur bat très fort", "Des pièces d’or débordent du coffre", "Le chat dort"]);
    expect(R.slice(0, 3)).toEqual([[], [], []]); expect(R[3]).toEqual(["chute-sol"]); expect(R[4]).toEqual(["bouchon"]); expect(R[5]).toEqual(["klaxons-bouchon"]);
    expect(R[6]).toEqual([]); expect(R[7]).toEqual(["coeur"]); expect(R[8]).toContain("pieces"); expect(R[9][0]).toBe("chat-ronronne");
  });
  it("la liste : chaque situation qui a un son y est une fois, en 6 000 signes au plus (21 000 avant)", () => {
    const S = JSON.parse(fs.readFileSync(path.join(KIT, "moteur/public/bruitages/situations.json"), "utf8")).filter((s: any) => s.sons.length).map((s: any) => s.id);
    const l = py(["outils/bruitages.py", "--situations"]); expect(l.length).toBeLessThan(6000); expect(l).not.toContain("- autres :");
    const ids = l.split("\n").filter(Boolean).flatMap((x) => { let n = 0; return x.slice(x.indexOf(" : ") + 3).split("").map((c) => { if (c === "(") n++; const g = n; if (c === ")") n--; return g ? "" : c; }).join("").split(",").map((y) => y.trim()); });
    expect([...ids].sort()).toEqual([...S].sort());
  });
  it("chercher une situation : ce à quoi les mots font penser d'abord", () => {
    expect(JSON.parse(py(["outils/bruitages.py", "--pour", "une montre à gousset"]))[0].id).toBe("tic-tac");
  });
});
