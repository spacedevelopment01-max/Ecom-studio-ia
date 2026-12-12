// Clap 3.21 : les voix de la bibliothèque publique d'ElevenLabs, à écouter et à choisir pour une vidéo (« je veux les voix
// elevenlabs à écouter et choisir par le client s'il veut passer par elevenlabs », 12 décembre 2026). Liste et extraits
// gratuits ; la voix prise entre dans sa bibliothèque ElevenLabs ; seule la lecture de la vidéo se paie.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", "import sys, json; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim();
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");

const VOIX = `[
 {"voice_id": "aaaaaaaaaa", "public_owner_id": "p1", "name": "Nicolas - Narrator", "gender": "male", "age": "middle_aged", "use_case": "narrative_story", "descriptive": "deep", "accent": "parisian", "preview_url": "https://x/a.mp3", "usage_character_count_1y": 10, "rate": 1.0, "fiat_rate": null, "free_users_allowed": true},
 {"voice_id": "bbbbbbbbbb", "public_owner_id": "p2", "name": "Mamie (conteuse)", "gender": "female", "age": "old", "use_case": "narrative_story", "preview_url": "https://x/b.mp3", "usage_character_count_1y": 99, "rate": 1.0, "fiat_rate": null, "free_users_allowed": true},
 {"voice_id": "cccccccccc", "public_owner_id": "p3", "name": "Chère", "gender": "female", "age": "young", "use_case": "social_media", "preview_url": "https://x/c.mp3", "usage_character_count_1y": 50, "rate": 2.0, "fiat_rate": null, "free_users_allowed": true},
 {"voice_id": "dddddddddd", "public_owner_id": "p4", "name": "Lucie", "gender": "female", "age": "young", "use_case": "conversational", "descriptive": "casual", "accent": "standard", "preview_url": "https://x/d.mp3", "usage_character_count_1y": 30, "rate": 1.0, "fiat_rate": null, "free_users_allowed": false},
 {"voice_id": "eeeeeeeeee", "public_owner_id": "p5", "name": "Sans extrait", "gender": "male", "age": "young", "use_case": "advertisement", "preview_url": null, "usage_character_count_1y": 70, "rate": 1.0, "fiat_rate": null},
 {"voice_id": "ffffffffff", "public_owner_id": "p6", "name": "Payée à son auteur", "gender": "male", "age": "young", "use_case": "advertisement", "preview_url": "https://x/f.mp3", "usage_character_count_1y": 80, "rate": 1.0, "fiat_rate": 0.02}
]`;

describe("Clap 3.21 : les voix de la bibliothèque d'ElevenLabs", () => {
  it("jamais de voix âgée, au prix majoré, payée à son auteur ou sans extrait ; les plus utilisées d'abord ; dites en français", () => {
    const out = PY(`import voix as V
L = V.tri_bibliotheque(json.loads('''${VOIX}'''))
print(json.dumps([[x['id'], x['nom'], x['genre'], x['usage'], x['description']] for x in L], ensure_ascii=False))`);
    expect(JSON.parse(out)).toEqual([
      ["dddddddddd", "Lucie", "femme", "discussion", "Femme jeune · comme une discussion · voix décontractée · accent standard"],
      ["aaaaaaaaaa", "Nicolas", "homme", "conteur", "Homme · conteur · voix grave · accent parisien"],
    ]);
  });
  it("sur un compte ElevenLabs gratuit, seulement les voix permises aux comptes gratuits", () => {
    const out = PY(`import voix as V
print([x['id'] for x in V.tri_bibliotheque(json.loads('''${VOIX}'''), compte_gratuit=True)])`);
    expect(out).toBe("['aaaaaaaaaa']");
  });
  it("le nom garde le prénom, sans les mots anglais qui décrivent la voix", () => {
    const out = PY(`import voix as V
print('|'.join(V.nom_court(n) for n in ['Nicolas - Narrator', 'Clara Dupont', 'Mamie (conteuse)', 'Léa | Social', '']))`);
    expect(out).toBe("Nicolas|Clara Dupont|Mamie|Léa|Voix");
  });
  it("lire la liste et ajouter une voix passent par les bonnes adresses d'ElevenLabs ; une voix déjà là n'est pas ajoutée deux fois", () => {
    const v = lire("outils/voix.py");
    expect(v).toContain("/shared-voices?page_size=100&page={page}&language={langue}&sort=usage_character_count_1y");
    expect(v).toContain("/voices/add/{x['proprietaire']}/{i}");
    expect(v).toContain("(v.get('sharing') or {}).get('original_voice_id') == i");
    expect(v).toContain("BIBLIO_PAGES, BIBLIO_DUREE = 3, 24 * 3600");
  });
  it("le serveur : la liste dans la langue de la chaîne, puis la voix prise rejoint la chaîne et lit la vidéo (payée sur « Je paie la voix »)", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toContain("routes['POST /api/voix-elevenlabs'] = async");
    expect(s).toContain("routes['POST /api/voix-elevenlabs/prendre'] = async");
    expect(s).toContain("const a = ['--bibliotheque', '--langue', langueDe(c)];");
    expect(s).toContain("message: voixGardeePourVideo(c, video, {id: f.id, nom: f.nom})");
    expect(s).toContain("pleine: /bibliothèque ElevenLabs est pleine/.test(r.erreur)");
  });
  it("la page : seulement avec la clé ElevenLabs, dans « La voix de cette vidéo » et « Refaire avec une nouvelle voix », avec écoute et confirmation", () => {
    const p = lire("app/page.html");
    expect(p).toContain("function blocBiblioEleven(v, apres, occupe) {\n\tif (!E.cle?.enregistree) return '';");
    expect(p).toContain("blocBiblioEleven(v, apres, occupe) + (CREER_VOIX ?");
    expect(p).toContain("Écouter les voix ElevenLabs et en choisir une");
    expect(p).toContain("data-a=\"lireExtrait\" data-src=\"${h(x.extrait)}\"");
    expect(p).toContain("Je l’ajoute à ta bibliothèque ElevenLabs, sans rien payer.");
  });
});
