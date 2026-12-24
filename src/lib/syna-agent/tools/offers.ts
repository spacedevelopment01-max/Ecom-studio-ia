/**
 * Les offres de la boutique (consigne du propriétaire du 8 novembre 2026) : SINA enregistre celles QUE LE CLIENT DONNE, jamais devinées,
 * et dit ce que son site en montre VRAIMENT. Gratuit, sans IA.
 * Depuis le 23 décembre 2026 (engagement 13), plus rien n'est annoncé que le site ne porte pas : l'abonnement, les points de fidélité, les cadeaux à
 * partir d'un montant et le lot de produits différents s'enregistraient en promettant un bloc d'achat qui « s'adapte de lui-même » ; seul l'ancien
 * bloc les connaissait, et aucun site d'aujourd'hui ne l'emploie. Ce qui est déjà noté le reste, et il est dit que rien ne le montre.
 */
import { motsDesChamps } from "./mots-des-champs";
import { z } from "zod";
import { L } from "../../i18n-server";
import type { AgentTool } from "../types";
import { companyOf } from "../activity";
import { loadShopOffers, offresRefusees, projectBuyFeatures, saveShopOffers, shopOffersSchema, type BuyFeatures, type ShopOffers } from "../product-features";
import { project } from "./common";
import { currentTheme } from "../../projects";
import { listProducts } from "../../products/catalog";
import { listStores } from "../../products/sync";
import { storeFetch } from "../../products/connectors/transport";
import { assertStoreUrl } from "../../products/connectors/types";
import { droitsRemises, etatRemisesShopify } from "../../integrations/shopify";
import { boutiqueDuProjet } from "../../integrations/boutique-du-projet";
import { gardePreuveRemises, offreDuSite } from "../custom-theme/install";
import { allSections, loadCustomTheme } from "../custom-theme/theme";
import { guideRemisesShopify, lirePreuveRemises, remisesConfirmees, type PreuveRemises } from "../custom-theme/remises";

/** Ce que la fiche d'un produit montre de ses options et de ses offres. */
function describe(f: BuyFeatures): string {
  const on: string[] = [];
  if (f.colors) on.push(`couleurs (${f.colors.values.map((v) => v.name).join(", ")})`);
  for (const x of f.formats) on.push(`${x.option.toLowerCase()} (${x.values.join(", ")})`);
  if (f.promo) on.push(f.promo.kind === "limited" ? `promotion −${f.promo.pct} %, avec sa date de fin` : `prix barré −${f.promo.pct} %`);
  if (f.quantity?.kind === "lots") on.push(`lots ${f.quantity.tiers.map((t) => `${t.qty} à −${t.pct} %`).join(", ")}`);
  if (f.quantity?.kind === "bogo") on.push(`${f.quantity.buy} achetés, ${f.quantity.free} offert${f.quantity.free > 1 ? "s" : ""}`);
  return on.length ? on.join(" ; ") : "aucune option : nom, prix, quantité et bouton d'ajout seulement";
}

/** Chaque offre que le site sait montrer, et la partie de la fiche qui la porte. */
const PORTEES: { si: (o: ShopOffers) => boolean; piece: string; dit: (o: ShopOffers) => string }[] = [
  { si: (o) => !!o.quantity, piece: "tn-lots", dit: (o) => `tes prix par quantité${o.remisesConfirmees ? "" : ", dès que la remise existe dans ta boutique"}` },
  { si: (o) => o.packs.length > 0, piece: "tn-packs", dit: (o) => `tes packs${o.remisesConfirmees || !o.packs.some((k) => k.remisePct) ? "" : ", dès que la remise existe dans ta boutique"}` },
  { si: (o) => !!o.promo && o.promo.endsAt > Date.now(), piece: "tn-offre-moment", dit: (o) => `ta promotion, jusqu'au ${new Date(o.promo!.endsAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" })}${o.promo!.prixStable30 || o.promo!.plusBas30 ? "" : ", dès que tu m'as donné ton prix le plus bas des 30 derniers jours"}` },
  { si: (o) => !!o.fenetreOffre, piece: "tn-fenetre-offre", dit: () => "ta fenêtre d'offre, avec son code" },
  { si: (o) => !!o.seuilStock || !!o.stockDepart, piece: "tn-sous-bouton", dit: () => "le stock qui reste" },
  { si: (o) => !!o.delaiLivraison, piece: "tn-sous-bouton", dit: () => "ton délai de livraison" },
];
/** Ce qui est noté et que son site ne montre pas : dit tel quel, jamais promis. */
export function noteesSansEtreMontrees(o: ShopOffers): string[] {
  return [o.subscription && "l'abonnement (le site n'ajoute que le lien pour le résilier)", o.loyalty && "les points de fidélité", o.gifts.length > 0 && "les cadeaux à partir d'un montant", o.bundle && "le lot de plusieurs produits"].filter((x): x is string => !!x);
}
/** Ce que son site montre de ses offres, et les parties qu'il faudrait encore poser sur sa fiche produit pour qu'on les voie. */
export function offresSurLeSite(projectId: string, o: ShopOffers): { montre: string[]; aPoser: { piece: string; pour: string }[] } {
  const t = (() => { try { return loadCustomTheme(projectId); } catch { return null; } })(), posees = new Set(t ? allSections(t).map((x) => x.s.id) : []);
  const siennes = PORTEES.filter((x) => x.si(o));
  return { montre: siennes.filter((x) => posees.has(x.piece)).map((x) => x.dit(o)), aPoser: siennes.filter((x) => !posees.has(x.piece)).map((x) => ({ piece: x.piece, pour: x.dit(o) })) };
}
const ENSUITE = (x: { aPoser: { piece: string }[] }) => (x.aPoser.length ? `Pour qu'on voie cette offre, sa fiche produit doit porter ${[...new Set(x.aPoser.map((y) => y.piece))].join(", ")} : pose-la avec custom.structure s'il est d'accord. Sans elle, l'offre est notée et personne ne la voit.` : "");

const featuresTool: AgentTool<Record<string, never>> = {
  name: "shop.buy_features", module: "commerce", kind: "read", needsProject: true,
  description: "Gratuit : pour chaque produit de l'onglet Produits, ce que sa fiche montre vraiment, d'après ses options, ses variantes, son prix barré et les offres saisies (shop.offers) ; ce qui est noté sans être montré, et la partie à poser pour qu'une offre se voie.",
  args: z.object({}).strict(),
  run: (ctx) => {
    const p = project(ctx);
    const list = projectBuyFeatures(p.id, companyOf(p.id).shipping);
    if (!list.length) return { ok: true, summary: L("Aucun produit dans l'onglet Produits : il n'y a pas encore de fiche à regarder.", "No products yet."), data: [] };
    const offres = loadShopOffers(p.id), vu = offresSurLeSite(p.id, offres), muettes = noteesSansEtreMontrees(offres);
    return {
      ok: true, summary: [...list.map((x) => `${x.product} : ${describe(x.features)}`), ...(vu.montre.length ? [L(`Sur le site : ${vu.montre.join(" ; ")}.`, `On the site: ${vu.montre.join("; ")}.`)] : []), ...(muettes.length ? [L(`Noté, mais ton site ne le montre pas : ${muettes.join(" ; ")}.`, `Noted, but your site doesn't show it: ${muettes.join("; ")}.`)] : [])].join("\n"),
      data: list.map((x) => ({ product: x.product, montre: describe(x.features) })), ...(ENSUITE(vu) ? { hint: ENSUITE(vu) } : {}),
    };
  },
};

/** Ce que SINA peut enregistrer : seulement ce que le site porte. `subscription` reste pour qui vend déjà un abonnement ailleurs (lien de résiliation, sites/resiliation.ts). */
const offresArgs = shopOffersSchema.omit({ bundle: true, gifts: true, loyalty: true, range: true, delivery: true }).partial().strict();
const offersTool: AgentTool<z.infer<typeof offresArgs>> = {
  name: "shop.offers", module: "commerce", kind: "write", needsProject: true,
  description: "Enregistre gratuitement les offres QUE LE CLIENT A DONNÉES, SEULEMENT ce qu'il donne. null retire. N'invente JAMAIS une offre, un pourcentage ou une date, demande-les. promo.endsAt réel en ms ; AVANT toute promo demande le prix le plus bas de ses 30 derniers jours : prixStable30:true si c'est le prix du jour, sinon plusBas30 {id produit: centimes}, sans quoi rien ne s'affiche ; aliments : 34 % au plus, cadeauHandle du catalogue. Packs directs avec remisePct ou prixCentimes et populaire choisi par lui. seuilStock exige le stock suivi, stockDepart sert à la jauge. delaiLivraison dans ses mots. fenetreOffre.code créé en boutique. remisesConfirmees (true seulement quand il confirme les remises automatiques existantes). Le site ne porte NI abonnement, NI points de fidélité, NI cadeau à partir d'un montant : ne les promets pas, il y faut une application de sa boutique. subscription : seulement s'il vend DÉJÀ un abonnement ainsi, le site ajoute le lien de résiliation.",
  args: offresArgs,
  preview: (ctx, a) => `Offres enregistrées : ${Object.keys(a).length ? motsDesChamps(a) : "aucune modification"}.`,
  run: (ctx, a) => {
    const p = project(ctx);
    const refus = offresRefusees(a, (() => { try { return listProducts(p.id); } catch { return []; } })());
    if (refus.length) return { ok: false, summary: L(`Sur un produit alimentaire, la loi limite toute promotion à 34 % du prix : ${refus.join(", ")} ${refus.length > 1 ? "dépassent" : "dépasse"} cette limite. Au plus, « deux achetés, un offert ».`, "Food promotions are limited to 34%.") };
    const before = loadShopOffers(p.id);
    const after = saveShopOffers(p.id, a);
    const verified = JSON.stringify(loadShopOffers(p.id)) === JSON.stringify(after), vu = offresSurLeSite(p.id, after), muettes = noteesSansEtreMontrees(after);
    return {
      ok: true,
      summary: [L("Offres enregistrées.", "Offers saved."), vu.montre.length ? L(`Ton site montre ${vu.montre.join(" ; ")}.`, `Your site shows ${vu.montre.join("; ")}.`) : "", vu.aPoser.length ? L(`Pas encore visible sur ta fiche produit : ${vu.aPoser.map((x) => x.pour).join(" ; ")}.`, `Not visible on your product page yet: ${vu.aPoser.map((x) => x.pour).join("; ")}.`) : "", muettes.length ? L(`Noté, mais ton site ne le montre pas : ${muettes.join(" ; ")}.`, `Noted, but your site doesn't show it: ${muettes.join("; ")}.`) : ""].filter(Boolean).join(" "),
      ...(ENSUITE(vu) ? { hint: ENSUITE(vu) } : {}),
      changes: [{ module: "commerce", object: "offres de la boutique", summary: L("offres mises à jour", "offers updated"), before, after, verified }],
    };
  },
};

/** Ce que l'outil appelle au-dehors (remplacé dans les tests : aucun appel réel). */
export const discountsDeps = {
  /** Interroge une boutique WooCommerce ou PrestaShop (adresse contrôlée, aucune clé envoyée). */
  preuve: async (plateforme: "woocommerce" | "prestashop", url: string): Promise<PreuveRemises> => { const u = await assertStoreUrl(url); return lirePreuveRemises(plateforme, `${u.origin}${u.pathname.replace(/\/+$/, "")}`, storeFetch()); },
  shopify: etatRemisesShopify,
};
const NOMS: Record<string, string> = { shopify: "Shopify", woocommerce: "WooCommerce", prestashop: "PrestaShop" };

const discountsTool: AgentTool<Record<string, never>> = {
  name: "shop.discounts_check", module: "commerce", kind: "read", needsProject: true,
  description: "Gratuit, sans IA : interroge la BOUTIQUE RELIÉE du client (Shopify, WooCommerce ou PrestaShop) pour savoir si les remises de son offre (lots, packs et leurs cadeaux, saisis avec shop.offers) y sont vraiment en place, et dit simplement ce qui manque. Le site n'affiche un prix de lot ou de pack que si la boutique le tient : sa réponse est gardée et l'emporte ensuite sur ce que le client a déclaré. À appeler après l'envoi du site en boutique, et chaque fois qu'il dit avoir créé ou changé ses remises. Pour Shopify, quand l'accès du Studio ne permet pas de créer les remises, rend le pas à pas exact à lui donner (data.guide).",
  args: z.object({}).strict(),
  run: async (ctx) => {
    const p = project(ctx);
    if (p.business === "services") return { ok: true, summary: L("Un site de services n'a pas de remises de boutique à vérifier.", "A services site has no shop discounts to check.") };
    const saisies = (() => { try { return loadShopOffers(p.id); } catch { return null; } })();
    const offre = offreDuSite(p.id, saisies, currentTheme(p.id)?.spec ?? null);
    if (!offre) return { ok: true, summary: L("Aucune remise dans les offres du client (ni lot par quantité, ni pack remisé, ni cadeau) : rien à vérifier dans la boutique.", "No discount in the offers: nothing to check."), data: { remises: 0 } };
    const plateforme = (["shopify", "woocommerce", "prestashop"].includes(p.platform) ? p.platform : "shopify") as "shopify" | "woocommerce" | "prestashop";
    const titres = Object.fromEntries((() => { try { return listProducts(p.id).map((x) => [x.handle, x.data.title] as const); } catch { return []; } })());
    const guide = plateforme === "shopify" ? guideRemisesShopify(offre, titres) : [];
    let preuve: PreuveRemises;
    if (plateforme === "shopify") {
      const c = boutiqueDuProjet(ctx.user.id, p.id);
      if (!c) return { ok: true, summary: L("La boutique Shopify du client n'est pas reliée au Studio : les remises ne peuvent pas être vérifiées. Elles sont à créer dans Shopify, pas à pas.", "The Shopify store is not connected."), data: { confirmees: false, relie: false, guide }, hint: "Donne au client le pas à pas (data.guide), une étape à la fois, avec ses mots. Tant que ce n'est pas vérifié, le site n'affiche ni prix de lot ni cadeau." };
      const droits = droitsRemises(c);
      preuve = await discountsDeps.shopify(c, offre);
      gardePreuveRemises(p.id, preuve);
      const v = remisesConfirmees(offre, preuve);
      if (v.ok) return { ok: true, summary: L("Les remises de l'offre sont en place dans la boutique Shopify : les prix de lot et de pack peuvent s'afficher.", "Discounts are in place."), data: { confirmees: true, plateforme, luLe: preuve.luLe } };
      return {
        ok: true,
        summary: L(`Les remises ne sont pas encore en place dans la boutique Shopify : ${(preuve.manque ?? []).slice(0, 6).join(" ; ") || v.pourquoi}`, "Discounts are not in place yet."),
        data: { confirmees: false, plateforme, manque: preuve.manque ?? [], droitsManquants: droits.manque, guide },
        hint: droits.ok
          ? "Dis au client ce qui manque, simplement. Tant que ce n'est pas en place, le site n'affiche ni prix de lot ni cadeau."
          : "L'accès du Studio à sa boutique date d'avant l'accord sur les remises : il ne permet ni de les vérifier ni de les créer à sa place. Deux chemins, à lui proposer simplement : relier sa boutique Shopify à nouveau (le Studio pourra alors s'en occuper), ou les créer lui-même avec le pas à pas (data.guide), une étape à la fois, avec ses mots. Puis rappelle cet outil. Ne lui parle pas de droits ni d'autorisations techniques.",
      };
    }
    const store = (() => { try { return listStores(p.id).find((x) => x.platform === plateforme && x.status === "active") ?? null; } catch { return null; } })();
    if (!store) return { ok: true, summary: L(`La boutique ${NOMS[plateforme]} du client n'est pas reliée au Studio : les remises ne peuvent pas être vérifiées.`, "The store is not connected."), data: { confirmees: false, relie: false }, hint: "Propose au client de relier sa boutique (onglet Produits), puis rappelle cet outil. Tant que ce n'est pas vérifié, le site n'affiche ni prix de lot ni cadeau." };
    try { preuve = await discountsDeps.preuve(plateforme, store.url); }
    catch (e) { preuve = { plateforme, empreinte: null, actif: false, manque: [e instanceof Error ? e.message : "la boutique ne répond pas"], luLe: Date.now() }; }
    gardePreuveRemises(p.id, preuve);
    const v = remisesConfirmees(offre, preuve);
    if (v.ok) return { ok: true, summary: L(`Les remises de l'offre sont en place dans la boutique ${NOMS[plateforme]} : les prix de lot et de pack peuvent s'afficher.`, "Discounts are in place."), data: { confirmees: true, plateforme, luLe: preuve.luLe } };
    return {
      ok: true, summary: L(`Les remises ne sont pas encore en place dans la boutique ${NOMS[plateforme]} : ${v.pourquoi}`, "Discounts are not in place yet."),
      data: { confirmees: false, plateforme, manque: preuve.manque ?? [] },
      hint: plateforme === "woocommerce"
        ? "Les remises partent avec le site : il faut que la dernière version du site soit installée dans WooCommerce et que les produits y soient publiés. Dis-le simplement, puis rappelle cet outil."
        : "Les remises partent avec le site : dans PrestaShop, elles se posent à l'import du catalogue, ou par Modules › E-COM STUDIO IA › Configurer › « Poser les remises ». Dis-le simplement, puis rappelle cet outil.",
    };
  },
};

export const offersTools: AgentTool[] = [featuresTool, offersTool, discountsTool];
