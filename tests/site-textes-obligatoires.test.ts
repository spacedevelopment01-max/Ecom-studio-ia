/**
 * Les textes que la loi demande sur un site (étude des règles, 22 décembre 2026) : mentions, garanties, retours,
 * données, rétractation et résiliation en ligne, écrits par le code avec la fiche de l'entreprise. Aucune IA.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { contactFields } from "@/lib/sites/requests";
process.env.STUDIO_SYNA_AGENT = "1";

describe("textes obligatoires du site", () => {
  let L: typeof import("@/lib/sites/textes-legaux"), pid = "", user = "";
  const fiche = { services: false, legalName: "Atelier Essai", address: "1 rue du Test, 35000 Rennes", email: "bonjour@essai.test", phone: "02 00 00 00 00", siret: "123 456 789 00012", forme: "SARL", capital: "1 000 €", hebergeur: "Hébergeur d'essai", mediateur: "Médiateur d'essai", directeur: "Camille Essai", retractation: "https://studio.test/renoncer/x" } as any;
  beforeAll(async () => {
    const { account, project } = await import("./conversation209-fixtures");
    L = await import("@/lib/sites/textes-legaux");
    const u = await account(); user = u.id; pid = await project(u);
  });
  it("écrit des mentions légales sans trou quand la fiche est complète, et dit ce qui manque sinon", () => {
    const plein = L.mentionsLegales(fiche).join(" ");
    expect(plein).toContain("SIREN 123 456 789"); expect(plein).toContain("au capital de 1 000 €"); expect(plein).not.toContain("À compléter");
    const vide = L.mentionsLegales({ services: false } as any).join(" ");
    for (const x of ["numéro SIRET", "téléphone de l'entreprise", "directeur de la publication"]) expect(vide).toContain(`[À compléter : ${x}]`);
  });
  it("garde le texte écrit par le client et y ajoute seulement les garanties", () => {
    const p = L.partieLegale("Conditions générales de vente", "Mes conditions à moi.", fiche)!.join(" ");
    expect(p).toContain("Mes conditions à moi."); expect(p).toContain("Garantie légale de conformité");
    expect(L.partieLegale("Données personnelles", "Mon texte.", fiche)).toBeNull();
  });
  it("lit un formulaire aux étiquettes françaises, et accepte un téléphone sans courriel", async () => {
    const f = contactFields(Object.fromEntries([["contact[Votre téléphone]", "02 11 22 33 44"], ["contact[Votre nom]", "Zoé"], ["contact[Votre message]", "Rappelez-moi"], ["form_type", "contact"]]));
    expect(f).toMatchObject({ phone: "02 11 22 33 44", name: "Zoé" });
  });
  it("ne montre un lien de résiliation que si la boutique vend un abonnement", async () => {
    const { avecResiliation } = await import("@/lib/sites/resiliation"), { saveShopOffers } = await import("@/lib/syna-agent/product-features");
    expect(avecResiliation("<footer></footer>", pid)).not.toContain("Résilier");
    saveShopOffers(pid, { subscription: { pct: 10, weeks: [4] } });
    expect(avecResiliation("<footer></footer>", pid)).toContain("Résilier votre contrat");
  });
  it("enregistre une résiliation une seule fois, même après un double clic, et prévient le client", async () => {
    const { resilier, resiliationsDuProjet } = await import("@/lib/sites/resiliation"), { all } = await import("@/lib/db");
    const d = { nom: "Zoé Essai", contrat: "N° 1042", email: "zoe@essai.test" };
    const a = await resilier(pid, d), b = await resilier(pid, d);
    expect(a.ok && b.ok && a.at === b.at).toBe(true); expect(resiliationsDuProjet(pid)).toHaveLength(1);
    expect(all("SELECT id FROM notifications WHERE user_id=? AND title LIKE '%résiliation%'", user)).toHaveLength(1);
    expect((await resilier(pid, { ...d, email: "non" })).ok).toBe(false);
  });
  it("pose les liens et la phrase des formulaires dans un thème du Studio", async () => {
    const { avecTextesDuProjet } = await import("@/lib/sites/fiche-legale"), { saveCompany } = await import("@/lib/syna-agent/activity"), { sampleSpec } = await import("./fixtures"), { compileTheme } = await import("@/lib/theme/compile"), { renderPage } = await import("@/lib/theme/render");
    saveCompany(pid, { email: "bonjour@essai.test", legalName: "Atelier Essai" } as any);
    const spec = avecTextesDuProjet(pid, sampleSpec("atelier", "multi")), page = (await renderPage({ spec, base: "/p", files: compileTheme(spec), cart: [] }, "/", new URLSearchParams())).html;
    expect(String(spec.settings.withdrawal_url)).toContain(`/renoncer/${pid}`);
    expect(page).toContain("Renoncer au contrat ici"); expect(page).toContain("Résilier votre contrat");
  });
});

describe("la fiche de l'entreprise corrigée par le client", () => {
  it("s'enregistre par la fenêtre, se voit dans les mentions, et une case vidée par le client est vidée", async () => {
    const { account, project } = await import("./conversation209-fixtures"), A = await import("@/lib/syna-agent/activity"), { ficheLegale } = await import("@/lib/sites/fiche-legale"), L = await import("@/lib/sites/textes-legaux");
    const pid = await project(await account());
    A.corrigerCompany(pid, { legalName: "Atelier Neuf", tva: "FR00123456789", phone: "02 11 22 33 44" });
    expect(L.mentionsLegales(ficheLegale(pid)).join(" ")).toContain("Atelier Neuf");
    A.corrigerCompany(pid, { tva: "" });
    expect(A.companyOf(pid)).toMatchObject({ legalName: "Atelier Neuf", phone: "02 11 22 33 44" }); expect(A.companyOf(pid).tva).toBeUndefined();
  });
});
