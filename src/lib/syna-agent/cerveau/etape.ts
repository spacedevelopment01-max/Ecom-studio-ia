/**
 * OÙ EN EST SON PROJET, EN FAITS (22 décembre 2026). Ce que SINA doit savoir de l'étape en cours : ce qui est fait, ce que
 * le client a sous les yeux, ce qu'il a choisi, ce qui manque, ce qui a raté et pourquoi.
 *
 * Aucune consigne ici : la méthode est dans le cahier de l'étape. L'ancien cerveau recevait à cet endroit des ordres tout
 * faits (« dis-lui en une phrase… », « NE LE REDEMANDE PAS »), et parfois le contraire de ce que le client voyait : devant
 * douze esquisses numérotées, elle lisait « rien n'est encore proposé ». Elle ne pouvait pas comprendre « j'aime le 3 et le
 * 6 » autrement que par chance.
 *
 * Les noms d'outils sont ceux du registre ; `enNatif` les traduit.
 */
import { COMPANY_FIELDS } from "../activity";
import { shownAngles } from "../angle-roles";
import { domainLine } from "../brand-domains";
import type { FaitAAborder } from "../faits-a-montrer";
import {
  AVANT_LA_MARQUE, currentStep, extraTopics, horsDuChemin, JOURNEY_STEPS, missingFields, phaseStatus, phraseDesNomsMontres, phraseDuVerdict, planchesIncompletes, planchesMontrees,
  resteDuSite, stepReady, verdictDuRelecteur, visiblePhases, type Journey, type Keepable, type StartField,
} from "../journey";
import { lignesDe } from "../phrase-sous-le-nom";
import { groupesCrees } from "../posts-plan";
import { sansIdentifiantsDeCase } from "../planche-en-vrai-libelles";
import { plancheAuVieuxLogo } from "../planche-qui-suit";
import { ditDeCote, resteDeLAccord } from "../planches-de-cote";

export type FaitsDeLaFiche = { connus: string; restent: FaitAAborder[] };
type Notes = { sujet: string }[];

export const ETAT_DE_L_ETAPE: Record<string, string> = { todo: "à faire", doing: "en cours", review: "à lui faire valider", done: "validée", skipped: "passée" };

const suite = (xs: readonly (string | false | 0 | null | undefined)[]) => xs.filter(Boolean).join(" ; ");
const n = (x: number, un: string, des = `${un}s`) => `${x} ${x > 1 ? des : un}`;
const court = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t);

// ---------------------------------------------------------------- faire connaissance

/** Ce que veut dire chaque sujet de sa fiche, en quelques mots (le nom entre crochets est celui de l'outil). */
const SUJETS: Record<StartField, (services: boolean) => string> = {
  business: () => "s'il vend des produits ou des services",
  offer: (s) => (s ? "ce qu'il fait, et comment ça se passe pour son client" : "ce qu'il vend : ce que c'est, de quoi c'est fait, comment on s'en sert"),
  existing: () => "ce qui existe déjà : nom, logo, couleurs, site, réseaux",
  keep: () => "ce qu'il garde tel quel de l'existant",
  audience: () => "qui achète, dans quelle situation, ce que cette personne cherche",
  image: () => "l'allure qu'il veut pour sa marque, et ce qu'il ne veut surtout pas voir dans ses images",
  setup: (s) => (s ? "comment ses clients le contactent ou réservent" : "combien de produits au lancement"),
  market: (s) => (s ? "où il travaille : une adresse, une zone, chez le client, en ligne" : "où il vend et où il livre"),
  price: (s) => (s ? "ses tarifs et ses durées" : "ses prix, ses formats et ses variantes"),
  difference: () => "pourquoi lui plutôt qu'un autre",
  taste: () => "les sites, les marques ou les styles qu'il aime, et ceux qu'il n'aime pas",
  photos: () => "s'il a ses propres photos : son produit, son lieu, lui au travail",
  language: () => "la langue de son site",
  contact: () => "ses coordonnées pour le site : e-mail, téléphone, adresse, SIRET s'il l'a",
  platform: () => "où il vendra en ligne : Shopify, WooCommerce, PrestaShop, ou pas encore décidé",
};
const GARDE: Record<Keepable, string> = { nom: "son nom", slogan: "son slogan", logo: "son logo", couleurs: "ses couleurs", polices: "ses polices", textes: "ses textes", photos: "ses photos", produits: "ses produits", prestations: "ses prestations", coordonnees: "ses coordonnées" };

const nomme = (f: StartField, services: boolean) => `[${f}] ${SUJETS[f](services)}`;
/** Ce qui rend sa marque plus juste si on le sait avant : son allure et ses refus, ce qui le distingue, ses goûts, ses prix. */
const UTILE_A_LA_MARQUE: StartField[] = ["image", "difference", "taste", "price"];

/** Les faits que ses étiquettes, ses images et son site pourront écrire : ce qu'il a répondu, et ce qui reste à lui demander. */
function faitsAMontrer(faits: FaitsDeLaFiche | undefined): string[] {
  const restent = faits?.restent ?? [];
  return [
    faits?.connus ? `Faits à montrer, déjà répondus : ${faits.connus}.` : "",
    restent.length ? `Faits à montrer pas encore demandés (ce que ses étiquettes, ses images et son site pourront écrire ; sans réponse, ils ne s'écrivent nulle part) : ${restent.map((x) => `[${x.sujet}] ${x.question}${x.produits?.length ? ` (pour ${x.produits.map((p) => `« ${p} »`).join(", ")})` : ""}`).join(" ; ")}.` : "",
  ];
}

function connaissance(j: Journey, o: { faits?: FaitsDeLaFiche; notes?: Notes }): string[] {
  const services = j.start.business?.value === "services", manque = missingFields(j), restent = o.faits?.restent ?? [];
  const indispensables = manque.filter((f) => AVANT_LA_MARQUE.includes(f)), utiles = manque.filter((f) => UTILE_A_LA_MARQUE.includes(f)), attendra = manque.filter((f) => !indispensables.includes(f) && !utiles.includes(f));
  const metier = j.start.offer?.status === "answered" ? extraTopics(j, o.notes ?? []) : [];
  return [
    j.keep.length ? `Il garde tel quel : ${j.keep.map((k) => GARDE[k]).join(", ")}.` : "",
    ...j.imported.map((s) => `Son site, déjà lu (${s.url}) : ${suite([s.name && `nom « ${s.name} »`, s.tagline && `slogan « ${s.tagline} »`, s.logoSrc ? "un logo" : "pas de logo trouvé", s.colors?.length && `couleurs ${s.colors.join(" ")}`, s.fonts?.length && `polices ${s.fonts.join(", ")}`, s.warnings?.length && `pas pu lire : ${s.warnings.slice(0, 3).join(" / ")}`])}.`),
    indispensables.length ? `À savoir avant de créer sa marque : ${indispensables.map((f) => nomme(f, services)).join(" ; ")}.` : "Tu sais ce qu'il faut pour créer sa marque. Il n'a pas encore confirmé ton résumé.",
    utiles.length ? `Ce qui la rendrait plus juste, pas encore abordé : ${utiles.map((f) => nomme(f, services)).join(" ; ")}.` : "",
    metier.length ? `Utile aussi, si la conversation s'y prête : ${metier.join(" ; ")}.` : "",
    ...faitsAMontrer(o.faits && restent.length ? { connus: o.faits.connus, restent: [] } : o.faits),
    attendra.length || restent.length ? `Peut attendre que ses noms et ses logos se préparent, ou l'étape de l'activité : ${[...attendra.map((f) => nomme(f, services)), restent.length ? "les faits à montrer sur ses étiquettes et ses images" : ""].filter(Boolean).join(" ; ")}.` : "",
  ];
}

/** Après la validation de sa fiche : ce qui n'a pas encore été abordé et qui servira, au bon moment. */
function resteADemander(j: Journey, etape: number, faits?: FaitsDeLaFiche): string[] {
  const services = j.start.business?.value === "services", manque = missingFields(j);
  const reportes = (Object.keys(SUJETS) as StartField[]).filter((f) => j.start[f]?.status === "later");
  return [
    manque.length ? `Pas encore abordé avec lui${etape <= 4 ? " (rien ne presse : pendant une création, ou à l'étape de l'activité)" : ""} : ${manque.map((f) => nomme(f, services)).join(" ; ")}.` : "",
    reportes.length ? `Il a dit « plus tard » pour : ${reportes.map((f) => nomme(f, services)).join(" ; ")}.` : "",
    ...(etape <= 6 ? faitsAMontrer(faits) : []),
  ];
}

// ---------------------------------------------------------------- la marque

const NOM_DE_L_IMAGE: Record<string, string> = { logo: "le logo", hero: "la grande scène", site: "le haut du site", planche: "la planche de marque" };

/** Les noms, les esquisses numérotées, son choix, les logos finis. */
function logo(j: Journey): string[] {
  const noms = j.nomsDeLaMarque, g = j.graphistes, out: string[] = [];
  if (noms?.list.length) {
    out.push(`Les noms que tu lui as montrés : ${noms.list.map((x) => `« ${x.name} »${suite([x.why && court(x.why, 220), x.doute && x.doute !== x.why && `ton doute : ${court(x.doute, 160)}`]) ? ` (${suite([x.why && court(x.why, 220), x.doute && x.doute !== x.why && `ton doute : ${court(x.doute, 160)}`])})` : ""}`).join(" ; ")}. ${noms.choisi ? `Il a choisi « ${noms.choisi} ».` : "Il n'a pas encore choisi."}${noms.avant?.length ? ` Avant ceux-là, il avait vu : ${noms.avant.map((x) => `« ${x} »`).join(", ")} ; il peut encore en prendre un.` : ""}`);
    const nonVerifies = phraseDesNomsMontres(noms);
    if (nonVerifies && !g) out.push(`Rien n'a pu être comparé sur Internet : ces noms ne sont ni vérifiés ni libres. À lui dire : « ${nonVerifies} »`);
  }
  if (!g) return out;
  if (!noms?.choisi) out.push(`Le nom de la marque : « ${g.nom} ».`);
  if (!g.esquisses.length) return [...out, "Aucune esquisse de logo ne lui a encore été montrée."];
  const numeros = g.esquisses.map((e) => e.numero), finis = new Map((g.logos ?? []).map((l) => [l.numero, l]));
  const ameliorees = g.esquisses.filter((e) => e.amelioreDe);
  out.push(`${n(g.esquisses.length, "esquisse de logo montrée", "esquisses de logo montrées")}, numérotées de ${numeros[0]} à ${numeros[numeros.length - 1]}${g.recherches > 1 ? `, en ${g.recherches} planches (${[...new Set(g.esquisses.filter((e) => !e.amelioreDe).map((e) => e.recherche))].map((r) => { const l = g.esquisses.filter((e) => e.recherche === r && !e.amelioreDe).map((e) => e.numero); return `${l[0]} à ${l[l.length - 1]}`; }).join(", puis ")})` : ""}.${g.planche ? ` Cette recherche est faite pour sa planche ${g.planche}.` : ` Il peut en garder de 2 à ${g.max}.`}`);
  if (ameliorees.length) out.push(`Versions améliorées d'un logo qu'il aimait : ${ameliorees.map((e) => `le ${e.numero} reprend le ${e.amelioreDe}${finis.get(e.numero)?.ok ? " (déjà fini, le choisir ne coûte rien)" : ""}`).join(" ; ")}.`);
  // Une même phrase se dit une fois, avec les numéros qui la portent (souvent toute la planche).
  const phrases = new Map<string, number[]>();
  for (const e of g.esquisses) if (e.phrase?.texte) { const t = `« ${lignesDe(e.phrase).join(" / ")} »${e.phrase.ok ? "" : " (orthographe pas sûre : elle ne se reprend pas telle quelle)"}`; phrases.set(t, [...(phrases.get(t) ?? []), e.numero]); }
  if (phrases.size) out.push(`La petite phrase écrite sous le nom : ${[...phrases].map(([t, nums]) => `${nums.join(", ")} ${t}`).join(" ; ")}.`);
  if (g.choix?.length) out.push(`Il garde : ${g.choix.map((x) => { const p = g.phrases?.[String(x)]; return `${x}${p ? ("aucune" in p ? " (sans phrase)" : ` (avec la phrase « ${lignesDe(p).join(" / ")} »)`) : ""}`; }).join(", ")}.`);
  else if (!g.planche) out.push("Il n'a pas encore choisi.");
  const choisis = (g.logos ?? []).filter((l) => !l.ameliore || g.choix?.includes(l.numero));
  if (choisis.length) out.push(`Logos finis : ${choisis.map((l) => `${l.numero}${l.ok ? "" : ` : pas réussi${l.raison ? ` (${court(l.raison, 240)})` : ""}`}`).join(" ; ")}.`);
  // Rien ne part tout seul sans l'accord de l'étape : elle sait alors quel geste fait ses planches, avec ces logos-là.
  if ((g.choix?.length ?? 0) >= 2 && !g.planche && !j.identities?.list.length && !j.accordGraphistes) out.push("Ses planches de marque ne sont pas encore faites : identity.propose les fait avec ce nom et ces logos-là.");
  return out;
}

/** Ses planches de marque : ce qu'il voit, ce qui est gardé de côté, ce que le relecteur et le registre en ont dit. */
function planches(j: Journey, refus = false): string[] {
  const id = j.identities;
  if (!id?.list.length) return [];
  const montrees = planchesMontrees(j), cachees = planchesIncompletes(j).map((h) => ({ ...h, name: id.list.find((x) => x.key === h.key)?.name ?? h.key }));
  const fond: Record<string, string> = { blanc: "fond blanc", degrade: "fond en dégradé", sombre: "fond sombre", uni: "fond clair coloré" };
  const relecture = montrees.filter((x) => x.board?.images).map((x) => `${x.key} : ${(["logo", "hero", "site"] as const).filter((k) => x.board!.images![k]).map((k) => `${NOM_DE_L_IMAGE[k]}, ${phraseDuVerdict(verdictDuRelecteur(x.board!.images![k]!.id))}`).join(" ; ")}`).filter((l) => !/ : $/.test(l));
  const domaines = montrees.map((x) => (x.board?.domains ? domainLine(x.board.domains).replace(/^Nom de domaine : /, `${x.key} : `) : "")).filter(Boolean);
  const vieilles = montrees.filter((x) => plancheAuVieuxLogo(x as never));
  return [
    montrees.length ? `Les planches de marque affichées : ${montrees.map((x) => `${x.key} « ${x.name} », ${suite([x.board?.idea.belief && `idée : ${x.board.idea.belief}`, `slogan « ${x.slogan} »`, x.territory, fond[x.ground], x.board?.toProve?.length && `à prouver : ${x.board.toProve.slice(0, 4).join(", ")}`])}`).join(" | ")}.` : "Aucune planche de marque ne lui est montrée pour l'instant.",
    cachees.length ? `Gardées de côté, pas montrées, parce qu'il y manque une image : ${cachees.map((h) => `${h.key} « ${h.name} » (${h.manque.map((s) => NOM_DE_L_IMAGE[s] ?? s).join(", ")})`).join(" ; ")}. Un logo qui manque se fait avec logo.pistes (planche = la sienne) puis logo.autre ; le reste avec identity.images.${refus ? " Il t'a déjà dit qu'il ne voulait pas les finir pour l'instant." : ""}` : "",
    vieilles.length ? `Son logo a changé depuis cette image : ${vieilles.map((x) => `la planche ${x.key}`).join(", ")} se refait avec le nouveau (identity.images, planche ; une carte).` : "",
    id.study ? `Ton étude de son marché, affichée au-dessus : ${suite([`${n(id.study.sources, "page lue", "pages lues")}`, id.study.quoteCount && `${n(id.study.quoteCount, "vraie parole de client", "vraies paroles de clients")}`, id.study.competitors.length && `concurrents : ${id.study.competitors.slice(0, 8).join(", ")}`, id.study.mould && `ce que fait toute la catégorie : ${court(id.study.mould, 300)}`, id.study.notFound.length && `pas trouvé : ${id.study.notFound.join(", ")}`])}.` : "",
    relecture.length ? `Avis du relecteur sur les images : ${relecture.join(" | ")}.` : "",
    domaines.length ? `Adresses sur Internet : ${domaines.join(" | ")}` : "",
    id.issues.length ? `Ce que les contrôles n'ont pas pu valider : ${id.issues.join(" ; ")}.` : "",
  ];
}

function marque(j: Journey, identites?: number, refus = false): string[] {
  const rien = !j.nomsDeLaMarque?.list.length && !j.graphistes && !j.identities?.list.length;
  return [
    j.keep.length ? `Il garde tel quel : ${j.keep.map((k) => GARDE[k]).join(", ")}.` : "",
    rien ? `Rien n'est encore créé.${identites ? ` Il aura ${identites} identités à comparer.` : ""}` : "",
    resteDeLAccord(j)?.planches ? "Il a déjà donné son accord de dépense pour toute l'étape : le déroulé normal (son nom, les logos finis, ses planches) part sans nouvelle carte." : j.accordGraphistes ? "L'accord de l'étape a servi : ses planches sont lancées ou faites. Un autre nom, d'autres esquisses ou une planche refaite ont leur carte." : "",
    ...logo(j), ...planches(j, refus), ditDeCote(j),
  ];
}

/** L'identité est choisie : la marque se termine, puis il la valide. */
function finDeMarque(j: Journey): string[] {
  const c = j.identityChoice, f = j.brandFinish, k = j.brandKit, im = f?.images ?? {};
  const choix = c ? `Il a choisi l'identité ${c.key} « ${c.edits?.name ?? j.identities?.list.find((x) => x.key === c.key)?.name ?? ""} »${Object.keys(c.mix).length ? `, avec ${Object.entries(c.mix).map(([quoi, de]) => `${({ name: "le nom", slogan: "le slogan", palette: "les couleurs", fonts: "les polices", tone: "la voix", logo: "le logo" } as Record<string, string>)[quoi] ?? quoi} de ${de}`).join(", ")}` : ""}.` : "";
  if (!f?.at) return [choix, "Sa marque n'est pas encore terminée : il manque l'objet qui porte le logo, les signes, les versions du logo et la charte (brand.finish)."];
  const issues = (f.issues ?? []).map(sansIdentifiantsDeCase);
  if (f.manque?.includes("logo")) return [choix, `Sa marque n'est pas finie : il lui manque son logo, donc rien n'en est montré.${issues.length ? ` Ce qui a bloqué : ${issues.join(" ; ")}.` : ""} Il se fait avec logo.pistes (planche = son identité) puis logo.autre, et brand.finish refait ensuite ce qui le porte.`];
  const toutes: [{ id: string } | null | undefined, string][] = [[im.logo, "le logo"], [im.hero, "la grande scène"], [im.object, "l'objet qui porte le logo"], [im.signs, "les signes"], ...(im.posts ?? []).map((q, i): [{ id: string } | null, string] => [q, `la publication ${i + 1}`])];
  const images = toutes.flatMap(([x, w]): [{ id: string }, string][] => (x ? [[x, w]] : []));
  return [
    choix,
    `Sa marque terminée est affichée : ${images.map(([, w]) => w).join(", ") || "aucune image gardée"}${k ? ` ; sa charte : ${k.items.map((x) => x.label).join(", ")}${k.bookId ? `, en PDF de ${n(k.pageIds.length, "page")}` : ""}` : " ; sa charte n'est pas encore prête"}. Il ne l'a pas encore validée.`,
    j.keep.includes("logo") ? "Son logo est le sien, posé tel quel." : "",
    images.length ? `Avis du relecteur : ${images.map(([x, w]) => `${w}, ${phraseDuVerdict(verdictDuRelecteur(x.id))}`).join(" ; ")}.` : "",
    issues.length ? `Ce qui a raté ou reste imparfait : ${issues.join(" ; ")}.` : "",
    k?.notes.length ? `À savoir : ${k.notes.join(" ; ")}.` : "",
  ];
}

// ---------------------------------------------------------------- les angles, l'activité, le site

function angles(j: Journey): string[] {
  const a = j.angles;
  if (j.sansAngle && !a?.shown?.length) return [`Il a choisi de ne pas faire d'angle (« ${j.sansAngle.mots} »).`];
  if (!a?.shown?.length) return [j.anglesExpliques ? "Tu lui as expliqué ce qu'est un angle marketing ; il n'a pas encore dit s'il en veut." : "Rien n'est encore proposé, et ce qu'est un angle marketing ne lui a pas encore été expliqué."];
  return [
    `Les stratégies affichées (proposition ${a.round ?? 1}) : ${shownAngles(a).map((x) => `${x.id} « ${x.title} » : ${suite([`clientèle : ${court(x.strategie?.clientele ?? x.audience, 260)}`, `accroche « ${x.message} »`, x.strategie?.signature && `signature « ${x.strategie.signature} »`, x.proofsToConfirm.length ? `à confirmer par lui : ${x.proofsToConfirm.join(", ")}` : "rien à confirmer", x.doubt && `ton doute : ${x.doubt}`])}`).join(" | ")}.`,
    j.angleChoice ? `Il a choisi : ${j.angleChoice.id}.` : "Il n'a pas encore choisi.",
    a.issues?.length ? `Ce que les contrôles n'ont pas pu valider : ${a.issues.join(" ; ")}.` : "",
  ];
}

const COORDONNEE = new Map<string, string>(COMPANY_FIELDS.map((c) => [c.key, c.label]));
function activite(j: Journey, reporte: string[] = []): string[] {
  const a = j.activity, plusTard = new Set(reporte);
  if (!a) return ["Sa carte « Ton activité » n'a pas encore été préparée (activity.plan)."];
  const euros = (x: number) => `${x.toFixed(2).replace(".", ",").replace(/,00$/, "")} €`;
  const nom = (m: { key: string }) => `${COORDONNEE.get(m.key) ?? m.key} [${m.key}]`, il = a.missing.filter((m) => m.required && !plusTard.has(m.key)), en = a.missing.filter((m) => !m.required), attendues = a.missing.filter((m) => m.required && plusTard.has(m.key));
  return [
    a.services ? (a.services.length ? `${n(a.services.length, "prestation enregistrée", "prestations enregistrées")} : ${a.services.map((x) => `${x.name}${x.price ? ` ${x.price}` : " sans prix"}${x.duration ? `, ${x.duration}` : ""}`).join(" ; ")}.` : "Aucune prestation enregistrée.")
      : a.products.length ? `${n(a.products.length, "produit enregistré", "produits enregistrés")} : ${a.products.map((x) => `${x.title} ${x.price == null ? "sans prix" : euros(x.price)}`).join(" ; ")}.` : "Aucun produit enregistré.",
    il.length ? `Il manque encore, et son site ne peut pas s'en passer : ${il.map(nom).join(", ")}.` : attendues.length ? "" : "Aucune coordonnée obligatoire ne manque.",
    attendues.length ? `Il a dit « plus tard » pour : ${attendues.map(nom).join(", ")}. À lui redemander seulement au moment de créer son site, qui ne peut pas s'en passer.` : "",
    en.length ? `Facultatif, pas encore demandé : ${en.map(nom).join(", ")}.` : "",
    a.none.length ? `Il n'en veut pas sur son site : ${a.none.map((k) => COORDONNEE.get(k) ?? k).join(", ")}.` : "",
    a.angle ? `Son angle : ${a.angle.title}.` : "",
    "Il n'a pas encore validé cette carte.",
  ];
}

const VERSIONS = { A: "l'originale", B: "épurée", C: "contrastée" } as const;
/** Ce qui reste à régler sur son site, une ligne par sujet. */
function resteSurLeSite(r: NonNullable<Journey["site"]>["report"], maintenant?: string[] | null): string {
  // Relu sur le site tel qu'il est : ce qu'il a donné ou fait corriger depuis la création n'est plus à régler.
  const x = maintenant ? { ...resteDuSite(r), aCompleter: maintenant.length ? maintenant.slice(0, 30) : null, photosPagesLimitees: null, photosProduitsAImporter: null } as Record<string, unknown> : resteDuSite(r), dit = (v: unknown): string => (Array.isArray(v) ? v.map(String).join(" ; ") : String(v));
  const noms: Record<string, string> = { siteNonRegarde: "tu n'as pas pu le regarder en image", ressemblance: "ressemblance avec un autre site", aCompleter: maintenant ? "avant qu'il puisse le valider" : "informations « À compléter »", photosPagesLimitees: "photos manquantes dans des pages", photosProduitsAImporter: "photos de produits", aRevoir: "à revoir" };
  return Object.entries(noms).filter(([k]) => x[k] != null).map(([k, nom]) => `${nom} : ${dit(x[k])}`).join(" | ");
}
function site(j: Journey, maintenant?: string[] | null, d?: Reperes["dessins"]): string[] {
  const st = j.steps[6]?.status ?? "todo", reste = j.site ? resteSurLeSite(j.site.report, maintenant) : "", l = d?.lignes ?? [];
  // Entre deux temps de son site, c'est lui qu'on attend : ses dessins sont faits, rien ne se crée tant qu'il n'a pas répondu.
  if (l.length && !d?.enCours) return [...l, j.site ? "Son site d'avant existe toujours : ces dessins sont ceux du nouveau." : ""];
  return [
    st === "doing" ? d?.enCours ?? "Son site est en train de se créer." : st === "review" ? "Son site est créé, il peut le voir et le modifier ; il ne l'a pas encore validé." : "Son site n'est pas encore créé.",
    st === "review" && j.site?.comparaison ? (j.site.choix
      ? `Des trois versions de son site, il garde la ${j.site.choix} (${VERSIONS[j.site.choix]}) ; il peut encore en changer (site.version).`
      : "Trois versions de son site s'affichent sous la conversation : A l'originale, celle que tu as conçue et regardée ; B, épurée ; C, contrastée. Mêmes textes, mêmes photos. Il n'a pas encore dit laquelle il garde (un bouton, ou site.version quand il te le dit).") : "",
    st !== "doing" && reste ? `Ce qui reste à régler dessus : ${reste}.` : "",
    st === "review" && j.site?.report.photoDuClientADemander ? `La partie qui le présente : ${j.site.report.photoDuClientADemander}.` : "",
    // La vérification exigée avant la livraison n'est pas passée : le site existe, il reste un brouillon.
    j.siteReviewPending && st === "review" ? `${j.siteReviewPending} C'est encore un brouillon : le vérifier passe par ${j.site?.dessine ? "site.dessiner" : "site.create"} avec relancer:true (un nouvel accord), sans le recréer.` : "",
    // Une création arrêtée avant d'avoir rien enregistré : il n'y a pas de brouillon, donc rien à vérifier.
    j.siteReviewPending && st === "todo" && !j.site ? `La dernière création s'est arrêtée avant la fin : ${j.siteReviewPending} Rien n'a été enregistré. Dis-le-lui simplement, avec ce que ça change pour lui, puis repropose de le faire (site.dessiner, une nouvelle carte).` : "",
  ];
}

// ---------------------------------------------------------------- après le site

function apres(j: Journey, etape: number): string[] {
  const p = j.posts, out: string[] = [];
  if (etape === 7) return [j.customChosenAt ? "Son site est validé. Il n'est pas encore installé dans sa boutique, sauf s'il te l'a dit : seul lui peut l'y mettre." : "Son site n'est pas encore validé."];
  if (etape === 9) {
    if (j.profiles?.list.length) out.push(`Ses profils préparés : ${j.profiles.list.map((x) => (x as { network?: string }).network ?? "").filter(Boolean).join(", ")}.`);
    const faits = groupesCrees(p), reste = p ? p.groups.map((_g, k) => k + 1).filter((x) => !faits.includes(x)) : [];
    out.push(!p ? "Aucun plan de publications encore." : [
      `Un plan de ${n(p.groups.length, "publication")} est écrit${reste.length ? " (plus bas, en entier)" : ""}.`,
      faits.length ? `Image${faits.length > 1 ? "s" : ""} demandée${faits.length > 1 ? "s" : ""} pour ${faits.length > 1 ? "les publications" : "la publication"} ${faits.join(", ")}, sur ${p.created!.networks.join(", ")} ; il ne les a pas encore validées.` : "Aucune image n'est créée.",
      faits.length && reste.length ? `Reste à créer : ${reste.join(", ")}.` : "",
    ].filter(Boolean).join(" "));
  }
  if (etape === 10) out.push(j.films?.ad?.length ? `${n(j.films.ad.length, "montage vidéo demandé", "montages vidéo demandés")} pour ses publicités ; il ne les a pas encore approuvés.` : j.ads ? `${n(j.ads.count, "publicité demandée", "publicités demandées")} pour ${j.ads.platforms.join(", ")} ; il ne les a pas encore validées.` : "Aucune publicité demandée.");
  if (etape === 11) out.push("Son calendrier de publication n'est pas encore validé.");
  if (etape === 12) out.push(j.blog?.topics.length ? `Articles demandés : ${j.blog.topics.map((t) => `« ${t} »`).join(" ; ")}.` : "Aucun article demandé.");
  if (etape === 13) out.push("Il reste à ranger ses fichiers dans leurs dossiers (gratuit).");
  return out;
}

// ---------------------------------------------------------------- l'ensemble

export type Reperes = { identites?: number; faits?: FaitsDeLaFiche; notes?: Notes; /** Il a dit non pour l'instant à finir ses planches incomplètes. */ refusDeFinir?: boolean; /** Les coordonnées obligatoires qu'il a remises à plus tard (`reportees`). */ reporte?: string[]; /** Ce qui empêche encore son site de partir, relu maintenant. */ resteDuSite?: string[] | null; /** Les dessins de son site : ce qui se fait en ce moment, sinon ce qui attend sa réponse. */ dessins?: { enCours: string | null; lignes: string[] } | null };

const faitsDeLEtape = (j: Journey, cur: number, o: Reperes): string[] =>
  cur === 0 ? connaissance(j, o) : cur === 1 ? marque(j, o.identites, o.refusDeFinir) : cur <= 3 ? finDeMarque(j) : cur === 4 ? angles(j) : cur === 5 ? activite(j, o.reporte) : cur === 6 || cur === 8 ? site(j, o.resteDuSite, o.dessins) : apres(j, cur);

/** Le chemin, avec les mots du client, puis les faits de l'étape en cours, et ce qui est ouvert ailleurs. */
export function ouEnEtesVous(j: Journey, o: Reperes = {}): string {
  if (horsDuChemin(j)) {
    // Ce qu'elle est en train d'y créer se dit comme dans un parcours ; le reste ne lui est pas présenté comme un retard.
    const n = JOURNEY_STEPS.find((s) => ["doing", "review", "todo"].includes(j.steps[s.n]?.status ?? "skipped"))?.n;
    return ["Son projet existait avant votre conversation : il n'a pas de chemin de création à suivre, et rien ne l'oblige à refaire ce qu'il a. Tu es son bras droit au quotidien. Ce qu'il veut créer ou refaire (sa marque, ses angles, son site, ses publications) se lance directement avec toi, quand il le demande.",
      ...(n === undefined ? [] : faitsDeLEtape(j, n, o)), ...(j.posts && n !== undefined && n < 9 ? apres(j, 9) : [])].filter(Boolean).join("\n");
  }
  // Un plan de publications écrit, sans aucune image encore : il n'a rien à valider, l'étape est en cours.
  const enCours = !!j.posts && !groupesCrees(j.posts).length;
  const statut = (p: Parameters<typeof phaseStatus>[1]) => { const x = phaseStatus(j, p); return x === "review" && enCours && (p.steps as readonly number[]).includes(9) ? "doing" : x; };
  const chemin = `${visiblePhases(j).map((p) => `${p.n}. ${p.fr} : ${ETAT_DE_L_ETAPE[statut(p)] ?? "à faire"}`).join(" ; ")}.`;
  if (j.delivery) return `${chemin} Son site est validé et rangé dans ses fichiers ; rien n'a été mis en ligne.`;
  const cur = currentStep(j), faits = faitsDeLEtape(j, cur, o);
  // Commencé hors de l'ordre conseillé (ses publications avant son site) : ce qui attend sa réponse se dit aussi.
  const ailleurs = cur < 9 && j.posts ? apres(j, 9) : [];
  return [
    chemin, ...faits, ...ailleurs, ...(cur > 0 && cur <= 6 ? resteADemander(j, cur, o.faits) : []),
    cur >= 9 && !stepReady(cur) ? "Cette étape n'est pas encore ouverte dans le Studio : tu peux le conseiller et préparer ses idées avec lui, rien ne peut s'y créer pour l'instant." : "",
  ].filter(Boolean).join("\n");
}
