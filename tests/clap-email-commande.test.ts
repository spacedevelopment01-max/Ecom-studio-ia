// L'e-mail de commande de Clap (Shopify › Notifications › Confirmation de commande) : les liens de téléchargement et la
// vidéo « Installer Clap » (le propriétaire, 5 décembre 2026 : « cette video doit etre dans le mail qu'on envoi au client »).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Liquid } from "liquidjs";

const modele = fs.readFileSync(path.resolve(import.meta.dirname, "../fabrique-videos/kit/vendeur/email-commande.html"), "utf8");
const rendre = (sku: string) => new Liquid().parseAndRender(modele, { line_items: [{ sku }], order: { name: "#1001" }, email: "camille@exemple.fr" });

describe("l'e-mail de commande de Clap", () => {
  it("pour Clap Créateur ou Pilote : les deux téléchargements, l'image de la vidéo qui l'ouvre, et le numéro de commande", async () => {
    for (const sku of ["CLAP-CREATEUR", "CLAP-PILOTE"]) {
      const h = await rendre(sku);
      expect(h).toContain("/telecharger?commande=%231001&email=camille%40exemple.fr&systeme=windows");
      expect(h).toContain("&systeme=mac");
      expect(h).toMatch(/<a href="[^"]+\/installer-clap\.mp4"[^>]*>\s*<img src="[^"]+\/installer-clap-email\.jpg"/);
      expect(h).toContain("<b>#1001</b>");
    }
  });
  it("rien pour un passage à Pilote ou une nouveauté (ils s'installent seuls depuis Clap)", async () => {
    expect((await rendre("CLAP-PASSAGE-PILOTE")).trim()).toBe("");
    expect((await rendre("CLAP-NOUVEAUTE-3D")).trim()).toBe("");
  });
  it("visible dans l'aperçu de Shopify, fait avec une commande d'exemple (produit sans référence Clap)", async () => {
    expect(await rendre("")).toContain("installer-clap.mp4");
    expect(await rendre("EXEMPLE-123")).toContain("Télécharger pour Windows");
  });
});
