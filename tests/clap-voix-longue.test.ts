// Clap 2.87 : « La voix n'a pas pu se faire » sur toutes les vidéos (propriétaire, 6 décembre 2026). La voix gratuite prend
// bien plus de 10 minutes sur un ordinateur sans carte graphique ; Claude coupait la commande, la laissait « en arrière-plan »
// et finissait sans écrire l'état. Clap lui laisse maintenant 3 h par commande (4 h par demande), sans arrière-plan, et une
// voix gratuite ou un montage qui s'arrête en route repart une fois tout seul (jamais une voix payante).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const S = fs.readFileSync(path.resolve(import.meta.dirname, "../fabrique-videos/kit/app/serveur.mjs"), "utf8");

describe("les longues voix gratuites ne font plus échouer la demande", () => {
  it("Claude attend une commande jusqu'à 3 h, sans la passer en arrière-plan", () => {
    expect(S).toContain("BASH_DEFAULT_TIMEOUT_MS: '10800000', BASH_MAX_TIMEOUT_MS: '10800000', CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR: '1', CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1'");
    expect(S).toContain("if (minutes >= 240 || Date.now() - t0 > 24 * 3600e3) { clearInterval(limite); journal('trop long, arrêt', id); tuer(p); } }, 60000);");   // 3.04 : 4 h de travail, l'attente de son tour ne compte pas
  });
  it("une demande finie sans état : la voix sur le disque part au montage, la voix gratuite repart une fois, la payante jamais", () => {
    expect(S).toContain("journal('demande finie sans état'");
    expect(S).toContain("if (d.type === 'payer_voix' && voixSurDisque(d.compte, d.video)) {");
    expect(S).toContain("} else if (!y.relance && ((d.type === 'payer_voix' && Number(d.prix) === 0) || d.type === 'monter')) {");
    expect(S).toContain("y.statut = 'en_attente'; y.relance = 1;");
    expect(Number(fs.readFileSync(path.resolve(import.meta.dirname, "../fabrique-videos/kit/VERSION"), "utf8").trim())).toBeGreaterThanOrEqual(2.89);
  });
});

describe("les voix gratuites déjà coupées avant 2.87 repartent une fois", () => {
  it("seulement une voix gratuite ou un montage, pour une vidéo encore sans voix, sans autre demande en cours", () => {
    expect(S).toContain("if (!((d.type === 'payer_voix' && Number(d.prix) === 0) || d.type === 'monter')) continue;");
    expect(S).toContain("if (!v || (d.type === 'payer_voix' ? v.voix : v.video)) continue;");
    expect(S).toContain("reprendreAbandonnees(); try { reprendreVoixCoupees(); } catch {}");
  });
});
