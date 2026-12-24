/**
 * Étape 5 du parcours SINA (#492) : L'ACTIVITÉ COMPLÈTE.
 *
 * Tout est GRATUIT et fait avec les mots du client : la fiche de l'entreprise (coordonnées pour le site et ses pages
 * légales), la stratégie de l'angle choisi à l'étape 4 (accroche, messages clés, objections et réponses — déjà écrits
 * par la recherche, jamais réinventés), l'offre et ses prix (ceux du client, proposés jamais imposés) et les produits,
 * créés dans l'onglet Produits du Studio (source unique pour le site). Ce qui manque devient une question au client.
 */
import { luParLAcheteur } from "../lu-par-l-acheteur";
import { coordonneesDansLeTheme } from "../sites/coordonnees-du-theme";
import { json, run } from "../db";
import { L } from "../i18n-server";
import { loadProject, saveServices } from "../projects";
import { listProducts } from "../products/catalog";
import { stateOf } from "../preparation/store";
import type { Journey } from "./journey";
import { noterUnFait } from "../faits-changes";
import { ficheLegale } from "../sites/fiche-legale";
import { hebergeurADemander, hebergeurDuSite } from "../sites/hebergeur";
import { suivreDansLAgenda } from "../agenda";
import { suivreDansGestion } from "../gestion/meme-entreprise";
import { replaceInCustomTheme } from "./custom-theme/theme";
import { memeEndroit } from "../adresse-montree";
export { adresseMontree } from "../adresse-montree";

/** Fiche de l'entreprise (coordonnées du site et de ses pages légales), avec les mots du client. */
/**
 * « addressDiscreet » (adresse discrète) : le client ne veut PAS que son adresse soit mise en avant (il travaille chez lui
 * et se déplace). L'adresse reste dans la fiche et ne s'écrit alors que dans les informations légales : ni pied de page,
 * ni contact, ni carte, ni « Voir l'itinéraire ».
 */
export type Company = { legalName?: string; email?: string; phone?: string; address?: string; siret?: string; shipping?: string; returns?: string; mediateur?: string; hebergeur?: string; forme?: string; capital?: string; registre?: string; tva?: string; directeur?: string; /** Éco-organisme (écart 26) : « Identifiant unique » donné à l'inscription. */ identifiantUnique?: string; addressDiscreet?: boolean };
/** Champs de texte de la fiche (tout sauf le réglage « adresse discrète »). */
export type CompanyField = Exclude<keyof Company, "addressDiscreet">;
export const COMPANY_FIELDS: { key: CompanyField; label: string; question: string; required: boolean; /** Demandé avant la mise en ligne seulement (fenêtre « Votre entreprise »), jamais au début. */ avantLaMiseEnLigne?: boolean }[] = [
  { key: "legalName", label: "Nom de l'entreprise", question: "Quel est le nom officiel de ton entreprise (raison sociale, ou ton nom si tu es micro-entrepreneur) ?", required: true },
  { key: "email", label: "E-mail de contact", question: "Quelle adresse e-mail tes clients peuvent-ils utiliser pour te contacter ?", required: true },
  { key: "phone", label: "Téléphone", question: "Quel numéro tes clients peuvent-ils appeler ? La loi demande de l'écrire dans les mentions légales.", required: false },
  { key: "address", label: "Adresse", question: "Quelle est l'adresse de ton entreprise (elle figure dans les mentions légales) ?", required: true },
  { key: "siret", label: "SIRET", question: "Quel est ton numéro SIRET ? Tu peux le donner plus tard si tu ne l'as pas sous la main.", required: false },
  { key: "shipping", label: "Livraison", question: "Comment livres-tu (transporteur, délai, prix de la livraison, livraison offerte à partir d'un montant) ?", required: true },
  // Mentions légales sans trou (recherche 04, 22 novembre 2026) : tout professionnel qui vend à des particuliers désigne un
  // médiateur de la consommation (nom, adresse postale, site, affichés sur le site) ; l'hébergeur du site y figure aussi.
  { key: "mediateur", label: "Médiateur de la consommation", question: "Quel est ton médiateur de la consommation (son nom, son adresse postale et son site) ? C'est obligatoire dès qu'on vend à des particuliers ; si tu n'en as pas encore, la liste officielle est sur entreprendre.service-public.gouv.fr (fiche « Médiation de la consommation »). Si tu ne vends qu'à des professionnels, dis-le-moi.", required: true },
  { key: "hebergeur", label: "Hébergeur du site", question: "Qui héberge ton site ou ta boutique (Shopify, ton hébergeur WordPress…) ? Son nom, son adresse et son téléphone vont dans tes mentions légales.", required: true },
  { key: "forme", label: "Forme de l'entreprise", question: "Quelle est la forme de ton entreprise (entreprise individuelle, SARL, SAS…) ? Elle s'écrit dans tes mentions légales.", required: false, avantLaMiseEnLigne: true },
  { key: "capital", label: "Capital de la société", question: "Quel est le capital de ta société ? Il s'écrit dans tes mentions légales.", required: false, avantLaMiseEnLigne: true },
  { key: "registre", label: "Registre", question: "À quel registre es-tu inscrit, et dans quelle ville (RCS, registre national des entreprises…) ?", required: false, avantLaMiseEnLigne: true },
  { key: "tva", label: "Numéro de TVA", question: "Quel est ton numéro de TVA, si tu en as un ?", required: false, avantLaMiseEnLigne: true },
  { key: "directeur", label: "Directeur de la publication", question: "Qui est responsable de ce qui est publié sur le site (prénom et nom) ?", required: false, avantLaMiseEnLigne: true },
  { key: "identifiantUnique", label: "Identifiant unique (éco-organisme)", question: "As-tu un identifiant unique donné par un éco-organisme (emballages, textiles…) ?", required: false, avantLaMiseEnLigne: true },
  { key: "returns", label: "Retours", question: "Combien de temps tes clients ont-ils pour renvoyer un achat ? La loi leur donne 14 jours au moins ; tu peux offrir plus. Qui paie le renvoi ? Vends-tu du sur mesure, du très périssable, ou des produits qu'on ne reprend pas une fois ouverts, pour l'hygiène ?", required: true },
];

export function companyOf(projectId: string): Company {
  const p = loadProject(projectId), c = ((p.settings as any).company ?? {}) as Company;
  return c.shipping || c.returns ? { ...c, ...(c.shipping ? { shipping: luParLAcheteur(c.shipping) } : {}), ...(c.returns ? { returns: luParLAcheteur(c.returns) } : {}) } : c;
}
/** L'adresse du client ne doit s'afficher que dans les informations légales (réglage « adresse discrète » de la fiche). */
export function addressDiscreet(projectId: string): boolean {
  try { return companyOf(projectId).addressDiscreet === true; } catch { return false; }
}

/** Enregistre les coordonnées dans les réglages du projet (jamais effacées : un champ absent reste tel quel). */
export function saveCompany(projectId: string, fields: Company): Company {
  const p = loadProject(projectId);
  const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => typeof v === "string" && v.trim()).map(([k, v]) => [k, (v as string).trim().slice(0, 600)]));
  const before = companyOf(projectId);
  // Le réglage « adresse discrète » est un oui ou un non : il ne change que si l'appelant le donne.
  const company: Company = { ...before, ...clean, ...(typeof fields.addressDiscreet === "boolean" ? { addressDiscreet: fields.addressDiscreet } : {}) };
  // Discrète, elle ne vit plus que dans cette fiche, pour ses mentions légales : donnée seulement dans ses informations d'activité, elle entre d'abord ici.
  const discrete = p.business === "services" && company.addressDiscreet === true;
  if (discrete && !company.address && p.services.address?.trim()) company.address = p.services.address.trim();
  run("UPDATE projects SET settings_json=?, updated_at=? WHERE id=?", JSON.stringify({ ...json<Record<string, unknown>>(p.row.settings_json, {}), company }), Date.now(), projectId);
  // Site déjà écrit : l'ancien e-mail, téléphone ou adresse y est remplacé par le nouveau (jamais deux coordonnées).
  const changed = (["email", "phone", "address"] as const).filter((k) => before[k] && company[k] && before[k] !== company[k]).map((k) => [before[k]!, company[k]!] as [string, string]);
  if (changed.length) {
    try { replaceInCustomTheme(projectId, changed); } catch { /* pas de thème sur mesure */ }
    try { coordonneesDansLeTheme(projectId, changed); } catch { /* pas de thème du Studio */ }
  }
  // Ailleurs (publications, publicités, articles, un texte du site écrit autrement), la correction se propose : voir partout.ts.
  // Une entreprise de services les redit dans ses informations (son site, ses rendez-vous) : elles suivent, sauf une adresse discrète.
  if (p.business === "services") {
    const s = p.services, suit = Object.fromEntries((["phone", "email", "address"] as const).filter((k) => company[k] && company[k] !== s[k] && (!s[k]?.trim() || s[k] === before[k]) && !(k === "address" && company.addressDiscreet)).map((k) => [k, company[k]!]));
    // Et elle quitte ses informations d'activité : ses publications, ses publicités, ses vidéos et ses textes pour Google l'y lisaient, et la donnaient toujours.
    // Remontrée, elle y revient. Un autre endroit, celui où il reçoit, y reste.
    if (discrete && [company.address, before.addressDiscreet ? before.address : null].some((a) => memeEndroit(s.address, a))) suit.address = "";
    if (Object.keys(suit).length) try { saveServices(projectId, { ...s, ...suit }, undefined, { coordonneesDejaNotees: true }); } catch { /* fiche modifiée ailleurs au même instant : la bande « l'ancien se lit encore » le proposera */ }
  }
  noterUnFait(projectId, "email", "email", before.email, company.email); noterUnFait(projectId, "telephone", "telephone", before.phone, company.phone); noterUnFait(projectId, "adresse", "adresse", before.address, company.address);
  // Ses devis et ses factures disent la même chose que son site ; la page où l'on réserve ne montre pas une adresse qu'il ne veut plus montrer.
  suivreDansGestion(projectId, before, company);
  if (company.address && !!before.addressDiscreet !== !!company.addressDiscreet) suivreDansLAgenda(projectId, { address: company.addressDiscreet ? company.address : "" }, { address: company.addressDiscreet ? "" : company.address });
  return company;
}

/**
 * Coordonnées reconnues sans IA dans la réponse « coordonnées » de l'étape 0 (e-mail, téléphone, SIRET) : reportées
 * dans le projet pour ne jamais les redemander (audit du 10 novembre 2026). Le reste (raison sociale, adresse) est relu
 * par SINA à l'étape 5 dans les mots du client, puis enregistré sans nouvelle question.
 */
export function companyFromText(text: string): Company {
  const out: Company = {};
  const email = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(text);
  if (email) out.email = email[0];
  const siret = /\b(\d{3}\s?\d{3}\s?\d{3}\s?\d{5})\b/.exec(text);
  if (siret) out.siret = siret[1].replace(/\s/g, "");
  const phone = /(?:\+33\s?|\b0)[1-9](?:[\s.-]?\d{2}){4}\b/.exec(text.replace(siret?.[0] ?? "\u0000", " "));
  if (phone) out.phone = phone[0].trim();
  return out;
}

export type ActivityPlan = {
  company: Company;
  /** Coordonnées facultatives que le client ne veut PAS sur le site (« pas de téléphone »), à ne plus demander. */
  none: CompanyField[];
  missing: { key: CompanyField; question: string; required: boolean }[];
  angle: { id: string; title: string; goal: string; message: string; story: string; show: string; cta: string; others: string[] } | null;
  /** Le client a choisi de ne pas faire d'angle (méthode retenue, 28 novembre 2026) : rien ne manque pour autant. */
  sansAngle?: boolean;
  keyMessages: string[];
  objections: { objection: string; answer: string }[];
  offer: { price: string | null; facts: string[] };
  products: { id: string; title: string; price: number | null; status: string }[];
  /** Entreprise de services : ses prestations (profil des services) remplacent les produits ; ni livraison ni retours. */
  services?: { name: string; price: string | null; duration: string | null }[];
  at: number;
};

/** Coordonnées sans objet pour une entreprise de services (rien n'est livré ni retourné). */
export const NOT_FOR_SERVICES: CompanyField[] = ["shipping", "returns"];

/**
 * Un fait de l'offre en une ligne lisible : son libellé court, ou la réponse seule quand le libellé est la question posée
 * au client (essai réel : « Pouvez-vous recopier la liste des ingrédients… ? : Abricot… »).
 */
export function factLine(f: { label: string; value: string }): string {
  const label = f.label.trim();
  return /\?\s*(\(.*\))?$/.test(label) || label.length > 60 ? f.value : `${label} : ${f.value}`;
}

/**
 * Un fait qui décrit plusieurs produits d'un bloc (« Thé vert jasmin : … . Thé noir aux agrumes : … ») : une ligne par
 * produit (essai réel du 7 novembre : les six compositions en un seul paragraphe illisible).
 */
export function factItems(line: string): string[] {
  const parts = line.split(/(?<=\.)\s+(?=[A-ZÀ-Ý][^.:\n]{1,50}\s:\s)/).map((x) => x.trim()).filter(Boolean);
  // Nombre et unité jamais séparés en fin de ligne (essai réel : « 8 » puis « % » à la ligne).
  const tie = (x: string) => x.replace(/(\d)\s+(%|€|g\b|kg\b|ml\b|cl\b|l\b)/g, "$1\u00a0$2");
  return (parts.length >= 3 ? parts : [line]).map(tie);
}

/** Le plan de l'activité tel qu'il est aujourd'hui (lecture, gratuit). */
export function activityPlan(projectId: string, j: Journey): ActivityPlan {
  const p = loadProject(projectId);
  // L'hébergeur se remplit seul quand c'est le Studio ou Shopify (hebergeur.ts) : le client n'en sait rien.
  const dite = companyOf(projectId), heberge = hebergeurDuSite(projectId, dite.hebergeur)?.texte;
  // Son nom officiel, son SIRET, sa forme, déjà écrits dans Gestion pour ses factures : ses mentions légales les lisent, SINA ne les redemande pas.
  const gestion = (() => { try { return ficheLegale(projectId) as Partial<Record<CompanyField, string | null>>; } catch { return {}; } })();
  const connus = Object.fromEntries((["legalName", "siret", "forme", "tva", "mediateur"] as const).filter((k) => !dite[k] && gestion[k]?.trim()).map((k) => [k, gestion[k]!]));
  const company: Company = { ...connus, ...dite, ...(heberge ? { hebergeur: heberge } : {}) };
  const later = new Set<string>(((p.settings as any).companyLater ?? []) as string[]);
  const none = (((p.settings as any).companyNone ?? []) as CompanyField[]).filter((k) => !company[k]);
  const services = p.business === "services";
  const missing = COMPANY_FIELDS.filter((f) => !f.avantLaMiseEnLigne && !company[f.key] && (f.required || !later.has(f.key)) && !none.includes(f.key) && !(services && NOT_FOR_SERVICES.includes(f.key)) && !(f.key === "hebergeur" && !hebergeurADemander(projectId))).map(({ key, question, required }) => ({ key, question, required }));
  const ids = j.angleChoice?.ids ?? (j.angleChoice ? [j.angleChoice.id] : []);
  const a = j.angles?.list.find((x) => x.id === ids[0]);
  // Messages clés et objections : ceux écrits pour CET angle (jamais réinventés) ; à défaut, ceux d'une recherche d'avant.
  const raw: any = ((stateOf(projectId)?.stages as any)?.research?.data?.angles ?? []).find((x: any) => x.id === ids[0]);
  // Prix de la fiche en CENTIMES (essai réel : « 790 € » affiché au lieu de 7,90 €).
  const pr = p.product.price;
  const price = pr?.amount != null && pr.status === "confirmed" ? `${(pr.amount / 100).toFixed(2).replace(".", ",").replace(/,00$/, "")} ${pr.currency === "EUR" ? "€" : pr.currency}` : null;
  return {
    company, none, missing, ...(j.sansAngle && !a ? { sansAngle: true } : {}),
    angle: a ? { id: a.id, title: a.title, goal: a.goal, message: a.message, story: a.story, show: a.show, cta: a.cta, others: ids.slice(1).map((id) => j.angles!.list.find((x) => x.id === id)?.title ?? id) } : null,
    keyMessages: (a?.arguments?.length ? a.arguments : raw?.arguments ?? []).slice(0, 5).map((x: string) => String(x).slice(0, 300)),
    objections: (a?.objections?.length ? a.objections : raw?.objections ?? []).slice(0, 5).map((o: any) => ({ objection: String(o.objection).slice(0, 300), answer: String(o.answer).slice(0, 400) })),
    offer: { price, facts: p.product.facts.filter((f) => f.status === "confirmed" && !(price && /^prix$/i.test(f.label.trim()))).map(factLine).flatMap(factItems).slice(0, 16) },
    products: listProducts(projectId).map((x) => ({ id: x.id, title: x.data.title, price: x.data.price == null ? null : x.data.price / 100, status: x.status })),
    ...(services ? { services: (p.services?.services ?? []).map((x) => ({ name: x.name, price: x.price?.trim() || null, duration: x.duration?.trim() || null })) } : {}),
    at: Date.now(),
  };
}

/** Ce qui manque encore avant de valider l'étape 5 (dit au client, jamais contourné). */
export function activityGaps(plan: ActivityPlan): string[] {
  const gaps: string[] = [];
  for (const m of plan.missing.filter((x) => x.required)) gaps.push(L(COMPANY_FIELDS.find((f) => f.key === m.key)!.label.replace(/^(\p{Lu})(?!\p{Lu})/u, (c) => c.toLocaleLowerCase("fr-FR")), `missing: ${m.key}`));
  if (plan.services) { if (!plan.services.length) gaps.push(L("aucune prestation enregistrée", "no service recorded")); }
  else if (!plan.products.length) gaps.push(L("aucun produit créé dans l'onglet Produits", "no product created"));
  for (const x of plan.products.filter((x) => x.price == null)) gaps.push(L(`prix manquant pour « ${x.title} »`, `missing price for ${x.title}`));
  if (!plan.angle && !plan.sansAngle) gaps.push(L("aucun angle choisi (étape 4)", "no angle chosen"));
  return gaps;
}

/**
 * Le client ne veut PAS d'une coordonnée facultative sur le site (« pas de téléphone ») : ce n'est pas « plus tard »
 * (essai réel du 7 novembre : « pas de téléphone » enregistré comme à donner plus tard). Jamais une coordonnée obligatoire.
 */
export function companyNone(projectId: string, keys: CompanyField[]) {
  const p = loadProject(projectId);
  const s = json<Record<string, unknown>>(p.row.settings_json, {});
  const allowed = keys.filter((k) => !COMPANY_FIELDS.find((f) => f.key === k)?.required);
  run("UPDATE projects SET settings_json=?, updated_at=? WHERE id=?", JSON.stringify({ ...s, companyNone: [...new Set([...((s.companyNone as string[]) ?? []), ...allowed])] }), Date.now(), projectId);
  // Déjà donnée, elle part pour de vrai : SINA répondait « pas sur le site (ton choix) », et le site la montrait toujours.
  const donnees = allowed.filter((k) => companyOf(projectId)[k]), sv = p.services;
  if (donnees.length) corrigerCompany(projectId, Object.fromEntries(donnees.map((k) => [k, ""])));
  if (p.business === "services" && allowed.includes("phone") && sv.phone?.trim()) saveServices(projectId, { ...sv, phone: "" });
  return allowed;
}

/**
 * Le client préfère donner une coordonnée plus tard. Facultative : elle ne se redemande plus. Obligatoire (`toutes`, nouveau
 * cerveau, 22 décembre 2026) : « Je te donnerai tout ça plus tard » est noté aussi, et elle reste à donner avant son site
 * (`activityPlan` la compte toujours comme manquante).
 */
export function companyLater(projectId: string, keys: CompanyField[], toutes = false) {
  const p = loadProject(projectId);
  const s = json<Record<string, unknown>>(p.row.settings_json, {});
  const allowed = toutes ? keys : keys.filter((k) => !COMPANY_FIELDS.find((f) => f.key === k)?.required);
  run("UPDATE projects SET settings_json=?, updated_at=? WHERE id=?", JSON.stringify({ ...s, companyLater: [...new Set([...((s.companyLater as string[]) ?? []), ...allowed])] }), Date.now(), projectId);
  return allowed;
}

/** Ce qu'il a lui-même retiré de sa fiche : Gestion ou ses informations d'activité ne le remettent pas à sa place (`ficheLegale`). */
export const videDuSite = (projectId: string): string[] => { const v = (loadProject(projectId).settings as { companyVides?: unknown }).companyVides; return Array.isArray(v) ? v as string[] : []; };
/** Le client corrige sa fiche lui-même : une case vidée par LUI est vidée, tout le reste passe par « saveCompany » (le site suit). */
export function corrigerCompany(projectId: string, fields: Partial<Record<CompanyField, string>> & { addressDiscreet?: boolean }): Company {
  const vides = Object.entries(fields).filter(([, v]) => typeof v === "string" && !v.trim()).map(([k]) => k);
  if (vides.length) {
    const p = loadProject(projectId), company = Object.fromEntries(Object.entries(companyOf(projectId)).filter(([k]) => !vides.includes(k))), companyVides = [...new Set([...videDuSite(projectId), ...vides])];
    run("UPDATE projects SET settings_json=?, updated_at=? WHERE id=?", JSON.stringify({ ...json<Record<string, unknown>>(p.row.settings_json, {}), company, companyVides }), Date.now(), projectId);
  }
  return saveCompany(projectId, fields as Company);
}
