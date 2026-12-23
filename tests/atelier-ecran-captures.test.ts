/**
 * Défauts vus sur les captures de l'atelier (23 novembre 2026), corrigés à l'écran :
 *  - les boutons « Utiliser ce modèle » et « Choisir mes deux photos » étaient coupés dans les cartes étroites des
 *    vidéos (règle du propriétaire : un bouton se voit en entier) ;
 *  - le conseil de SINA finissait par « justes . » (espace avant le point) ;
 *  - un deux-points pouvait commencer une ligne (« place / : cuisine ») ;
 *  - la vidéo de « Mes créations » restait blanche avant lecture ;
 *  - un modèle de l'atelier (8 s, image fixe d'abord) ouvrait la vidéo guidée sur « clips directs » et sans durée choisie ;
 *  - le nom du produit était coupé en « B… » ; « Idées de prompts » (mot anglais).
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { conseilOutil } from "@/lib/atelier/conseil";
import { outilsPour } from "@/lib/atelier/outils";

const atelier = fs.readFileSync("src/components/studio/tab-atelier.tsx", "utf8");
const video = fs.readFileSync("src/components/studio/guided-video.tsx", "utf8");
const sujet = fs.readFileSync("src/components/studio/subject-picker.tsx", "utf8");

describe("l'atelier à l'écran, après les captures", () => {
  it("le conseil de SINA n'a jamais d'espace avant le point final", () => {
    const c = conseilOutil("scene", outilsPour("scene", () => true), "fr")!;
    expect(c).not.toMatch(/\s\.$/);
    expect(c).toMatch(/justes\.$/);
  });

  it("les boutons des cartes de vidéos passent à la ligne et grandissent au lieu d'être coupés", () => {
    // Écran embelli le 23 novembre 2026 : les boutons « Utiliser ce modèle » et « Choisir mes deux photos » sont passés
    // de la carte étroite à la fenêtre du choix du modèle (avec ses mises en garde). Même exigence, même contrôle :
    // chacun passe à la ligne et grandit (hauteur libre, retour à la ligne permis) au lieu d'être coupé.
    expect(atelier).toMatch(/BOUTON_BARRE = "!h-auto min-h-11 !whitespace-normal/);
    expect(atelier).toMatch(/className=\{BOUTON_BARRE\} onClick=\{onAvantApres\} data-atelier-avant-apres>/);
    expect(atelier).toMatch(/className=\{BOUTON_BARRE\} disabled>\{t\("Utiliser ce modèle"/);
    expect(atelier).toContain('className="atelier-or inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-center text-sm font-semibold leading-tight"');
    expect(atelier).not.toContain('inline-flex h-9 items-center rounded-full bg-ink px-3 text-sm text-paper');
    expect(atelier).not.toMatch(/whitespace-nowrap|\btruncate\b/);
  });

  it("en français, jamais un « : » seul en début de ligne", () => {
    expect(atelier).toContain('x[0].replace(/ ([:;!?»])/g, "\\u00a0$1")');
  });

  it("les modèles prêts gardent leur titre en haut de la carte", () => {
    expect(atelier).toContain('"flex h-full flex-col items-start justify-start rounded-2xl border p-3 text-left"');
  });

  it("une vidéo de « Mes créations » montre son image avant la lecture", () => {
    expect(atelier).toMatch(/<video src=\{c\.url\} poster=\{c\.thumbUrl \?\? undefined\} preload="metadata"/);
  });

  it("un modèle de l'atelier ouvre la vidéo guidée sur « images d'abord » avec sa durée choisie", () => {
    expect(video).toContain('setModele({id:m,nom:q.get("atelierNom")??m});setGeneration("staged");');
    expect(video).toContain("(DURATIONS.includes(totalS) ? DURATIONS : [...DURATIONS, totalS].sort((a, b) => a - b))");
  });

  it("le nom du produit n'est plus coupé, et aucun mot anglais sur le bouton d'idées", () => {
    expect(sujet).not.toContain('<span className="block truncate font-medium">{s.name}</span>');
    expect(sujet).toContain('{t("Idées de demandes", "Prompt ideas")}');
    expect(sujet).not.toContain('t("Idées de prompts"');
  });

  it("la page de réglage d'une vidéo vouvoie (consigne du 22 décembre 2026) et parle simplement (ni « clips », ni « image(s) », ni « marge de réservation »)", () => {
    const fr = [...video.matchAll(/\bt\(\s*(["`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]).join("\n");
    expect(fr).not.toMatch(/(?<![\p{L}-])(tu|toi|ton|ta|tes)(?![\p{L}-])/iu);
    expect(fr).not.toMatch(/OpenAI/i);
    expect(fr).not.toMatch(/\bclips?\b/i);
    expect(video).not.toMatch(/image\(s\)|marge de réservation|reprise ciblée|budget\.label/);
    expect(video).toContain("pluriel(plans, \"plan filmé par l’IA\", \"plans filmés par l’IA\")");
    // Le choix du produit et de l'idée vouvoie comme l'écran qui le montre (« oui vouvoiement partout »).
    expect(sujet).not.toMatch(/(?<![\p{L}-])(tu|toi|ton|ta|tes)(?![\p{L}-])|Décris |ajoutes-en/iu);
  });

  it("le pourcentage s'écrit « 1 % » avec une espace insécable bien visible", async () => {
    const { formatPct } = await import("@/lib/budget-pct");
    expect(formatPct(1, "fr")).toBe("1\u00a0%");
  });

  it("l'affichage se nomme « SINA à côté » et « Grand écran », et la commande rapide tient dans sa case", () => {
    const shell = fs.readFileSync("src/components/studio/syna-shell.tsx", "utf8"), cmd = fs.readFileSync("src/components/studio/syna-command.tsx", "utf8");
    expect(shell).toContain('{t("SINA à côté", "SINA alongside")}</span></button>');
    expect(shell).toContain('{t("Grand écran", "Full screen")}</span></button>');
// Une seule zone où écrire à SINA (22 décembre 2026) : plus de « commande rapide » au-dessus de la conversation.
    expect(cmd).not.toContain("Commande rapide");
  });

  it("un logo se voit entier dans sa vignette", () => {
    expect(fs.readFileSync("src/components/studio/common.tsx", "utf8")).toContain('a.kind === "logo" || a.role === "logo" ? "object-contain p-2" : "object-cover"');
  });
});
