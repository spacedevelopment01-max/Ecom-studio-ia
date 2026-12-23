/**
 * CE QUE LE CONTRÔLE DU SITE DIT À SINA SE LIT AU VOUVOIEMENT DANS LES FENÊTRES (23 décembre 2026) : chaque phrase écrite pour elle est relue
 * telle qu'un client la lira, prise dans le code lui-même. Une phrase ajoutée demain passe par ce contrôle sans qu'on y pense.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { vouvoyer } from "@/components/studio/vouvoyer";

/** Un mot qui tutoie, seul : « ton », « tu as », « dis-le », « remplace-la »… Une citation (« … ») garde ses mots. */
const TUTOIE = /(?<![\p{L}'’-])(?:tu|te|toi|ton|ta|tes|dis|dis-le|donne-moi|remplace-la|retire-la|ajoute|retire|prépare-le|crée d'abord|as-tu)(?![\p{L}’-])/iu;
const phrases = (fichier: string) => {
  const code = readFileSync(fichier, "utf8"), out: string[] = [];
  // Les phrases rendues à l'écran : « text: … », « note(…) » et la liste de ce qui empêche la mise en ligne (la version française de L).
  for (const m of code.matchAll(/(?:text: (?:L\()?|note\(|return \[L\()(?:"([^"\n]{12,600})"|`((?:[^`\\]|\\.){12,900})`)/g)) out.push((m[1] ?? m[2]).replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, "X"));
  return out;
};

describe("les fenêtres du site vouvoient le client", () => {
  const toutes = ["src/lib/syna-agent/custom-theme/to-shopify.ts", "src/lib/syna-agent/custom-theme/install.ts", "src/lib/sites/a-jour.ts"].flatMap((f) => phrases(f).map((x) => [f.split("/").at(-1)!, x] as const));
  it("les phrases se retrouvent dans le code", () => {
    expect(toutes.length).toBeGreaterThan(20);
    expect(toutes.some(([f]) => f === "a-jour.ts")).toBe(true);
  });
  it.each(toutes)("%s : « %s »", (_f, x) => { expect(vouvoyer(x).match(TUTOIE)?.[0] ?? null, vouvoyer(x)).toBeNull(); });
  it("le nouveau site qui attend son avis se dit bien", () => {
    expect(vouvoyer("Ton nouveau site attend ton avis : tes visiteurs voient toujours l'ancien. Dis à SINA qu'il te va, ou prépare-le dans son onglet."))
      .toBe("Votre nouveau site attend votre avis : vos visiteurs voient toujours l'ancien. Dites à SINA qu'il vous va, ou préparez-le dans son onglet.");
  });
});
