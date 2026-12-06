// Clap 2.88 : sur un ordinateur lent, la voix gratuite lit avec 10 étapes au lieu de 30 (deux fois moins de calcul). Le
// propriétaire a réécouté six phrases à 30 et à 10 le 6 décembre 2026 : « tout est dit correctement et pas de changement ».
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const V = fs.readFileSync(path.join(KIT, "outils/voix_libre.py"), "utf8");
const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");

const pas = (etat: Record<string, unknown> | null, env: Record<string, string> = {}) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pas-"));
  const code = `import sys, pathlib, json; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))}); import voix_libre as V
V.lire_etat = lambda: ${JSON.stringify(etat ?? {})}
print(V.pas_lecture())`;
  const r = spawnSync("python3", ["-c", code], { cwd: d, encoding: "utf8", env: { ...process.env, ...env } });
  return Number(r.stdout.trim());
};

describe("la voix gratuite va deux fois plus vite sur un ordinateur lent", () => {
  it("30 étapes sur un ordinateur rapide ou pas encore mesuré, 10 à partir de 12 s de calcul par seconde de voix", () => {
    expect(pas({})).toBe(30);
    expect(pas({ vitesse: 9.6 })).toBe(30);
    expect(pas({ vitesse: 12 })).toBe(10);
    expect(pas({ vitesse: 25.3 })).toBe(10);
    expect(pas({ vitesse: 25.3 }, { CLAP_VOIX_PAS: "30" })).toBe(30);
  });
  it("la lecture et sa fiche suivent ce réglage ; la vitesse de l'installation se mesure toujours à 30", () => {
    expect(V).toContain("inference_timesteps=pas_lecture(),");
    expect(V).toContain("'pas': pas_lecture(),");
    expect(V).toContain("t = time.time(); _pas_force = PAS");
  });
  it("les temps annoncés tiennent compte du réglage rapide", () => {
    expect(S).toContain("const vitesseVoixLibre = (v) => { v = Number(v) || 0; return v >= 12 ? Math.round(v * 5) / 10 : v; };");
    expect(S).toContain("vitesse: vitesseLecture(f) || null,");   // 2.89 : la vitesse réelle d'abord
  });
});

describe("la voix gratuite d'une vidéo est faite par Clap lui-même, sans la limite de 10 minutes des commandes de Claude", () => {
  it("Clap lance voix.py, d'abord sans --oui, et ne la fabrique que si elle est gratuite ; puis le montage part comme d'habitude", () => {
    expect(S).toContain("if (d.type === 'payer_voix' && Number(d.prix) === 0 && voixDirectePossible(d)) { await voixGratuiteDirecte(d, poste); fermer(); return; }");
    expect(S).toContain("if (/Rien à payer\\./.test(essai.out)) r = await lancerVoix([dv, '--oui', ...(d.source === 'pilote' ? ['--pilote'] : [])], poste);");
    expect(S).toContain("e.demandes.push({type: 'monter', video: d.video, source: 'voix_deja_payee'");
    const P = fs.readFileSync(path.join(KIT, "outils/voix.py"), "utf8");
    expect(P).toContain('if \'--oui\' not in args: print("Rien à payer. Relancer avec --oui pour la fabriquer."); return');
  });
  it("une voix ratée est refaite une fois, puis l'erreur est dite ; une vidéo sans voix décidée (troupe) reste à Claude", () => {
    expect(S).toContain("else if (!y.relance) { y.statut = 'en_attente'; y.relance = 1;");
    expect(S).toContain("if ((e.troupe || []).length && !v.voix_video && !fs.existsSync(path.join(dv, 'reglages.json'))) return false;");
    expect(S).toContain("if (!idSur(d.video) || d.direct === false) return false;");
  });
  it("une voix qui dure n'est plus prise de force au bout de 90 minutes, et l'avancement d'une voix arrêtée est effacé", () => {
    const Y = fs.readFileSync(path.join(KIT, "outils/systeme.py"), "utf8");
    expect(Y).toContain("> (5 * 3600 if quoi == 'voix' else 90 * 60)");
    expect(V).toContain("AV.unlink(missing_ok=True)   # celui d'une voix arrêtée en route");
  });
  it("l'essai de l'installation lit une voix prête de Clap (une seule voix à calculer)", () => {
    expect(V).toContain("C = CATALOGUE / 'q-conteur'");
    expect(fs.existsSync(path.join(KIT, "voix-gratuites/q-conteur/reference.flac"))).toBe(true);
  });
});

