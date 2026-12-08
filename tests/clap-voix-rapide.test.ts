// Clap 2.88 : la voix gratuite d'une vidéo est faite par Clap lui-même, et l'essai de l'installation ne calcule qu'une voix.
// (Les 10 étapes de calcul de VoxCPM2 sur un ordinateur lent sont parties avec lui en 2.90 : Qwen n'en a pas.)
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const V = fs.readFileSync(path.join(KIT, "outils/voix_libre.py"), "utf8");
const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");

describe("la voix gratuite d'une vidéo est faite par Clap lui-même, sans la limite de 10 minutes des commandes de Claude", () => {
  it("Clap lance voix.py, d'abord sans --oui, et ne la fabrique que si elle est gratuite ; puis le montage part comme d'habitude", () => {
    expect(S).toContain("if (d.type === 'payer_voix' && Number(d.prix) === 0 && voixDirectePossible(d)) { await voixGratuiteDirecte(d, poste); fermer(); return; }");
    expect(S).toContain("if (/Rien à payer\\./.test(essai.out)) {");
    expect(S).toContain("try { r = await lancerVoix([dv, '--oui', ...(d.source === 'pilote' ? ['--pilote'] : [])], poste); } finally { clearInterval(garde); }");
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
    expect(Y).toContain("> (5 * 3600 if quoi in ('voix', 'lourd') else 90 * 60)");
    expect(V).toContain("AV.unlink(missing_ok=True)   # celui d'une voix arrêtée en route");
  });
  it("l'essai de l'installation lit une voix prête de Clap (une seule voix à calculer)", () => {
    expect(V).toContain("C = CATALOGUE / 'q-conteur'");
    expect(fs.existsSync(path.join(KIT, "voix-gratuites/q-conteur/reference.flac"))).toBe(true);
  });
});

