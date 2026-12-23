/**
 * LES PIÈCES DU STUDIO PARLENT COMME LE SITE ET MÈNENT À SES PAGES (23 décembre 2026). Vu sur le site d'essai du plombier : un bouton vide dans
 * l'en-tête, « Appelle : on te répond » sous un accueil qui vouvoie, un lien « Boutique » sans boutique. Sans IA, sans réseau.
 */
import { DomUtils, parseDocument } from "htmlparser2";
import { describe, expect, it } from "vitest";
import { libSection } from "@/lib/syna-agent/custom-theme/library";
import { ENTETES, PIEDS } from "@/lib/syna-agent/custom-theme/tenue-coque";
import { TenueSchema } from "@/lib/syna-agent/custom-theme/tenue";
import { avecSesMots, monterLeSite, motsDeLaPiece, motsDuSite, poserLesMots, type PageMontee } from "@/lib/syna-agent/dessin/code";
import { consignesDessins } from "@/lib/syna-agent/dessin/methode";
import { demandeDuMenu, menuDessine, pagesDuSite, type Metier } from "@/lib/syna-agent/dessin/pages";
import { auVous, vouvoie } from "@/lib/syna-agent/dessin/voix";
import { PLAN_PLOMBIER } from "./site-dessine-marques";

const services: Metier = { boutique: false, produits: 0, biens: 0, plats: 0, realisations: 0, rendezVous: false };
const METIERS: Record<string, Metier> = {
  plombier: services, coiffeuse: { ...services, rendezVous: true }, restaurant: { ...services, plats: 12 }, agence: { ...services, biens: 6 }, artisan: { ...services, realisations: 4 },
  boutique: { boutique: true, produits: 6, biens: 0, plats: 0, realisations: 0, rendezVous: false }, fauteuil: { boutique: true, produits: 1, produitSeul: "Alcôve", biens: 0, plats: 0, realisations: 0, rendezVous: false },
};
const coque = (entete: string, pied: string) => ({ entete: ENTETES.find((x) => x.cle === entete)!, pied: PIEDS.find((x) => x.cle === pied)! });
const site = (m: Metier, o: { vous: boolean; entete?: string; pied?: string }) => {
  const { dessinees, pretes } = pagesDuSite(m), pages: PageMontee[] = [{ cle: "home", nom: "Accueil", idee: "x", parties: [] }, ...dessinees.map((p) => ({ cle: p.cle, nom: p.nom, idee: "x", parties: [], piece: p.piece ? { id: p.piece.ids[0], construction: null, apres: p.piece.apres } : null }))];
  return monterLeSite({ pages, pretes, coque: coque(o.entete ?? (m.boutique ? "classique" : "services"), o.pied ?? (m.boutique ? "colonnes" : "services")), tenue: TenueSchema.parse({}), feuille: ".dz{color:red}", dessins: {}, tache: "t", boutique: m.boutique, vous: o.vous, produits: [] });
};
const html = (s: { id: string; html?: string | null } | null) => s ? s.html ?? libSection(s.id)!.html : "";
const textes = (h: string) => DomUtils.find((x) => x.type === "text", parseDocument(h, { decodeEntities: true }).children, true, 9_000).map((n) => DomUtils.textContent(n).replace(/\s+/g, " ").trim()).filter((t) => /\p{L}{2}/u.test(t));
const TUTOIE = /(?<![\p{L}'’])(?:(?:tu|te|ton|ta|tes|toi)(?!\p{L})|t['’]\p{L})|(?<!\p{L})(?:choisis|dis-nous|appelle\s?:|retrouve tes|prends)(?!\p{L})/iu;
const liens = (h: string) => [...h.matchAll(/<a\b[^>]*data-go="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((x) => [x[1], x[2].replace(/<[^>]+>/g, "").trim()]);

describe("une seule voix", () => {
  it("le site vouvoie ou tutoie comme son accueil ; sans indice, un métier de services vouvoie", () => {
    expect(vouvoie(PLAN_PLOMBIER.sections.flatMap((s) => s.textes), true)).toBe(true);
    expect(vouvoie(["Une fuite ? Appelez, le prix est dit avant.", "Votre maison, chez vous"], false)).toBe(true);
    expect(vouvoie(["Ta place à toi", "Tu t'assois, et les bords remontent", "Chez toi, assez vite"], true)).toBe(false);
    expect(vouvoie(["Le soir, quand on se pose enfin."], true)).toBe(true);
    expect(vouvoie(["Le soir, quand on se pose enfin."], false)).toBe(false);
    // « Chez », « assez », « le nez » ne sont pas des « vous ».
    expect(vouvoie(["Assez de place, chez un ami", "Le nez dehors, ta tasse à la main"], true)).toBe(false);
  });
  it("sur un site qui vouvoie, plus une seule phrase d'usage ne tutoie, dans aucune pièce posée par le Studio", () => {
    const oubliees: string[] = [];
    for (const [nom, m] of Object.entries(METIERS)) for (const entete of m.boutique ? ["classique", "annonce"] : ["services", "classique"]) for (const pied of m.boutique ? ["colonnes", "lettre", "reassurance"] : ["services", "lettre", "colonnes"]) {
      const t = site(m, { vous: true, entete, pied });
      for (const s of [t.header, t.footer, t.search, ...t.pages.flatMap((p) => p.sections)]) for (const x of textes(html(s))) if (TUTOIE.test(x)) oubliees.push(`${nom} ${s!.id} : ${x}`);
    }
    // Les façons de prendre rendez-vous que la coiffeuse n'a pas ici.
    for (const id of ["tn-rdv", "tn-rdv-complet", "tn-inscription", "tn-disponibilites", "tn-devis", "tn-merci"]) for (const x of textes(auVous(libSection(id)!.html))) if (TUTOIE.test(x)) oubliees.push(`${id} : ${x}`);
    expect([...new Set(oubliees)]).toEqual([]);
    // Un site qui tutoie garde ses pièces telles quelles.
    expect(textes(html(site(METIERS.boutique, { vous: false }).pages.find((p) => p.key === "cart")!.sections[0]))).toContain("Ton panier.");
    expect(textes(html(site(METIERS.boutique, { vous: true }).pages.find((p) => p.key === "cart")!.sections[0]))).toContain("Votre panier.");
  });
});

describe("les bonnes pages", () => {
  it("le bouton de l'en-tête et du pied dit ce que ce métier demande, et y mène ; le menu ne le redit pas", () => {
    const attendu: Record<string, [string, string]> = { plombier: ["devis", "Demander un devis"], coiffeuse: ["reservation", "Prendre rendez-vous"], restaurant: ["reservation", "Réserver"], agence: ["visite", "Demander une visite"], artisan: ["devis", "Demander un devis"] };
    for (const [nom, [vers, mots]] of Object.entries(attendu)) {
      const t = site(METIERS[nom], { vous: true });
      for (const s of [t.header, t.footer]) expect(liens(html(s)).filter(([a, b]) => a === vers || b === mots), `${nom} ${s!.id}`).toEqual([[vers, mots]]);
      expect(t.menu!.map((x) => x.to), nom).not.toContain(vers);
      expect(t.menu!.length, nom).toBeGreaterThanOrEqual(2);
      // Un en-tête sans bouton garde la page dans son menu.
      expect(site(METIERS[nom], { vous: true, entete: "classique" }).menu!.map((x) => x.to), nom).toContain(vers === "visite" ? "about" : vers);
    }
  });
  it("la page introuvable ne propose que des pages qui existent", () => {
    const de = (m: Metier) => liens(html(site(m, { vous: true }).pages.find((p) => p.key === "404")!.sections[0]));
    expect(de(METIERS.plombier)).toEqual([["prestations", "Prestations"], ["contact", "Contact"]]);
    expect(de(METIERS.restaurant)[0]).toEqual(["carte", "La carte"]);
    expect(de(METIERS.agence)[0]).toEqual(["biens", "Nos biens"]);
    expect(de(METIERS.boutique)[0]).toEqual(["shop", "Boutique"]);
    expect(de(METIERS.fauteuil)[0]).toEqual(["product", "Alcôve"]);
  });
  it("un bouton, un lien ou une étiquette n'est jamais vidé, même si le rédacteur ne rend rien", () => {
    const h = libSection("tn-entete-services")!.html, mots = motsDeLaPiece({ id: "tn-entete-services" }, "header", h);
    expect(mots.find((x) => x.texte === "Rendez-vous")).toMatchObject({ consigne: false });
    for (const rendus of [[], mots.map((x) => ({ id: x.id, texte: "" }))]) expect(poserLesMots(h, mots, rendus)).toContain('data-go="reservation">Rendez-vous</a>');
    for (const [nom, m] of Object.entries(METIERS)) {
      const t = site(m, { vous: true }), fini = avecSesMots(t, "Alcôve", []);
      for (const s of [fini.header, fini.footer, ...fini.pages.flatMap((p) => p.sections)]) expect(html(s).match(/<(a|button)\b(?![^>]*aria-label)[^>]*>\s*<\/\1>/g), `${nom} ${s!.id}`).toBeNull();
      expect(motsDuSite(t, "Alcôve").length, nom).toBeGreaterThan(5);
    }
  });
  it("les dessins montrent le même en-tête : le bouton à droite, et sa page absente du menu", () => {
    const { dessinees } = pagesDuSite(services), id = { marque: "Alcôve", couleurs: "bleu", polices: "x", menu: menuDessine(dessinees, false), demande: demandeDuMenu(dessinees, false), telephone: "04 65 71 00 12", liensPied: ["Contact"] };
    expect(id.demande).toBe("Demander un devis");
    const dit = (entete: string) => consignesDessins({ ...PLAN_PLOMBIER, entete, pied: "services" } as never, id as never, { produits: [], vivants: {} } as never) as { nom: string; prompt: string }[];
    const l = dit("services"), haut = l.find((x) => x.nom === "1-haut")!.prompt, tel = l.find((x) => x.nom === "tel-1")!.prompt;
    expect(haut).toContain("le bouton « Demander un devis »");
    expect(/le menu ([^;]+) ;/.exec(haut)![1]).not.toContain("devis");
    expect(tel).toMatch(/sur deux lignes : .*une deuxième ligne avec « 04 65 71 00 12 » à gauche et le bouton « Demander un devis » à droite/);
    // Un en-tête sans bouton garde cette page parmi les mots de son menu.
    expect(dit("classique").find((x) => x.nom === "1-haut")!.prompt).toMatch(/« Contact »[^;]*« Demander un devis »|« Demander un devis »[^;]*« Contact »/);
  });
});
