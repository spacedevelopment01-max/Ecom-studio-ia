// Clap 3.01 (fabrique-videos/kit) : « Décris-la avec tes mots » crée 3 voix ElevenLabs d'après la description du client
// (payant, le prix est sur le bouton, rien sans son « Oui ») ; il en garde une (gratuit), qui entre dans sa bibliothèque.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const P = lire("app/page.html"), S = lire("app/serveur.mjs"), C = (lire("CLAUDE.md") + lire("recettes/voix-creation.md"));
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", env: { ...process.env, CLAP_SERVEUR_PID: "" }, timeout: 120000 });
const dernier = (r: ReturnType<typeof py>) => {
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
  return JSON.parse(r.stdout.trim().split("\n").pop() as string);
};
// un faux ElevenLabs : il compte les appels et rend 3 voix (ou la voix gardée)
const faux = (racine: string, argv: string[]) => `import json, sys, base64, pathlib, voix
voix.RACINE = pathlib.Path(${JSON.stringify(racine)})
appels, notes = [], []
def appel(chemin, corps=None):
    appels.append(chemin)
    if chemin == '/text-to-voice/design':
        return json.dumps({'previews': [{'audio_base_64': base64.b64encode(b'M' * 3000).decode(), 'generated_voice_id': 'g%d' % i} for i in range(3)]}).encode()
    if chemin == '/text-to-voice': return json.dumps({'voice_id': 'VRAI' + corps['generated_voice_id']}).encode()
    raise SystemExit('appel inattendu ' + chemin)
voix.appel = appel
voix.noter = lambda d, n, prix, quoi='voix': notes.append([n, round(prix, 3), quoi])
sys.argv = ['voix.py', *${JSON.stringify(argv)}]
try: voix.main()
except SystemExit as e: print(json.dumps({'sortie': str(e.code)}))
print(json.dumps({'appels': appels, 'notes': notes}))`;

describe("les voix ElevenLabs sur mesure (3.01)", () => {
  const PHRASE = "Hé hé… Approchez, approchez ! Aujourd'hui, on fait sauter des crêpes. Attention… un… deux… et HOP ! Magnifique, une merveille !";
  it("sans --oui, rien n'est appelé ; avec --oui, 3 voix rangées et une seule dépense ; au-delà du prix accordé, refus", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-301-"));
    try {
      fs.mkdirSync(path.join(d, "donnees", "comptes", "essai"), { recursive: true });
      const base = ["--dessiner", "essai", "--description", "Voix d'homme de 60 ans, chef excentrique et drôle", "--texte", PHRASE];
      const a = py(faux(d, base));
      expect(dernier(a).appels).toEqual([]);
      expect(a.stderr).toMatch(/Rien n'a été dépensé/);
      const refus = py(faux(d, [...base, "--prix", "0.01", "--oui"]));
      expect(dernier(refus).appels).toEqual([]);
      expect(refus.stderr).toMatch(/dépasse celui accordé/);
      const b = py(faux(d, [...base, "--prix", "0.09", "--oui"]));
      const lignes = b.stdout.trim().split("\n");
      const L = JSON.parse(lignes.slice(0, -1).join("\n"));
      expect(L).toHaveLength(3);
      expect(dernier(b).notes).toEqual([[PHRASE.length, Math.round(PHRASE.length * 0.3) / 1000, "voix sur mesure"]]);
      for (const x of L) {
        expect(x.id).toMatch(/^d-\d{14}-\d$/);
        expect(fs.statSync(path.join(d, "donnees", "comptes", "essai", x.extrait)).size).toBe(3000);
      }
      // il en garde une : elle entre dans sa bibliothèque, les deux autres sont effacées
      const r = py(faux(d, ["--garder", "essai", "--id", L[1].id, "--nom", "Le chef"]));
      const fiche = JSON.parse(r.stdout.trim().split("\n")[0]);
      expect(fiche).toMatchObject({ id: "VRAIg1", nom: "Le chef", sur_mesure: true, extrait: "voix/VRAIg1/extrait.mp3" });
      expect(dernier(r).appels).toEqual(["/text-to-voice"]);
      expect(fs.readdirSync(path.join(d, "donnees", "comptes", "essai", "voix")).filter((n) => n.startsWith("d-"))).toEqual([]);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
  it("la page montre le prix sur le bouton et demande le « Oui » ; le serveur refuse sans accord, sans clé ou sans vraie description", () => {
    expect(P).toContain("Créer 3 voix sur mesure · environ ${euros(prixVoixSurMesure())}");
    expect(P).toContain("demander('dessiner_voix', {description: t, prix, confirme: true})");
    expect(P).toContain("data-a=\"garderVoix\"");
    expect(S).toContain("if (d.confirme !== true || !(Number(d.prix) > 0 && Number(d.prix) <= 0.5))");
    expect(S).toContain("d.type === 'extrait_voix' || d.type === 'dessiner_voix'");
    expect(S).toMatch(/garder_voix\(c, d\) \{/);
  });
  it("les consignes : description réécrite pour ElevenLabs, phrase d'essai jouée, jamais relancé, jamais la voix d'une personne réelle", () => {
    expect(C).toMatch(/\| `dessiner_voix` \{description, prix, video\?\} \| \*\*c'est l'accord écrit pour créer 3 voix ElevenLabs sur mesure\*\*/);
    expect(C).toContain("--prix <prix> --oui");
    expect(C).toContain("S'il échoue, ne relance jamais");
    expect(C).toContain("Jamais la voix d'une personne réelle ou connue");
    expect(C).toContain("`garder_voix`");
  });
});

describe("Clap 3.01 et 3.02", () => {
  it("la version et ses notes disent les gestes et les voix sur mesure, créées avec le modèle le plus récent", () => {
    expect(fs.readFileSync(path.join(KIT, "VERSION"), "utf8").trim()).toMatch(/^3\.(0[2-9]|[1-9]\d)$/);
    expect(fs.readFileSync(path.join(KIT, "outils", "voix.py"), "utf8")).toMatch(/^DESSIN_MODELE = 'eleven_ttv_v3'/m);
    expect(fs.readFileSync(path.join(KIT, "vendeur", "notes.txt"), "utf8")).toMatch(/^3\.02 — .*modèle le plus récent d’ElevenLabs/m);
    expect(fs.readFileSync(path.join(KIT, "vendeur", "notes.txt"), "utf8")).toMatch(/^3\.01 — .*30 gestes du quotidien.*3 voix ElevenLabs sur mesure/m);
  });
});
