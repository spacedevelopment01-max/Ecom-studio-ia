/**
 * AMÉLIORER UN LOGO AIMÉ (22 décembre 2026). Les mots du propriétaire, le 27 novembre 2026 : « si je suis dit j'aime bien le
 * logo 3 et 6 mais améliore le elle doit comprendre que l'idée est bonne mais elle doit garder l'idée du logo et l'améliorer »,
 * et « Un peu comme si c'était le pigeon voyageur entre le client et les api ».
 *
 * Avant, rien ne le permettait : une esquisse aimée ne pouvait qu'être finie telle quelle, ou jetée pour douze nouvelles
 * pistes. Maintenant : le dessin aimé part chez OpenAI avec les mots du client, tels quels, et la seule consigne de garder
 * l'idée et le nom. Aucun style n'est ajouté (règle du 21 novembre 2026). Le résultat est relu comme tout logo fini, refait une
 * fois si le relecteur le refuse, puis devient une nouvelle esquisse numérotée à la suite : il peut la choisir, l'améliorer
 * encore, ou garder celle d'avant, qui ne bouge pas. Comme elle est déjà finie, la choisir ne se repaie pas.
 */
import { UserFacingError } from "../jobs";
import { L } from "../i18n-server";
import { LOGO_MODELS } from "../ai/logo-policy";
import { assetData, getAsset, saveAsset } from "../library";
import { logoDetoure } from "./brand-images";
import { couleursDuLogo } from "./couleurs-du-logo";
import { journeyOf, updateJourney } from "./journey";
import { FIN_DU_TEXTE, retoucherLesCouleurs } from "./logo-finalisation";
import type { EsquisseVue, GraphistesAi, LogoFini } from "./logo-graphistes";
import { memeNomQue, nomDessine } from "./planche-qui-suit";
import { phraseVoulue } from "./phrase-sous-le-nom";

const uneLigne = (t: string) => t.trim().replace(/[«»]/g, "").replace(/\s+/g, " ").replace(/[.\s]+$/, "");
/**
 * Le texte envoyé : l'idée et le nom gardés, puis ses mots à lui, sans rien y ajouter. Un défaut que SINA a constaté (une
 * lettre abîmée, un trait trop fin) voyage à part : ses mots à elle ne se font jamais passer pour ceux du client.
 */
export const texteDAmelioration = (nom: string, demande: string, defaut?: string): string =>
  `Garde l'idée de ce logo et améliore-le. Le client dit : « ${uneLigne(demande)} ».${defaut?.trim() ? ` Un défaut à corriger : ${uneLigne(defaut)}.` : ""} Le nom « ${nom} » reste écrit exactement pareil. ${FIN_DU_TEXTE}`;

/** La marque s'est rebaptisée : la même idée, avec le nouveau nom à la place de l'ancien, et ses mots à lui. */
export const texteDuNouveauNom = (ancien: string, nom: string, demande: string, defaut?: string): string =>
  `Garde l'idée de ce logo et écris le nom « ${nom} » à la place de « ${ancien} ». Le client dit : « ${uneLigne(demande)} ».${defaut?.trim() ? ` Un défaut à corriger : ${uneLigne(defaut)}.` : ""} Aucun autre nom ne reste écrit. ${FIN_DU_TEXTE}`;

/** La phrase sous le nom avec laquelle un logo a été fait, pour savoir s'il faut le refaire quand le client en change. */
export const phraseFaite = (p: unknown): string => JSON.stringify(p ?? null);

/** Un logo déjà fini, amélioré à la demande du client, dont la phrase n'a pas changé : il se reprend tel quel, sans repayer. */
export const dejaFini = (l: LogoFini | undefined, phrase: unknown): boolean => !!l?.ok && !!l.ameliore && !!l.assetId && !!l.detoureAssetId && (l.phraseFaite ?? phraseFaite(null)) === phraseFaite(phrase);

/** Améliore chaque logo demandé (`versions` essais différents chacun) ; les nouveaux portent les numéros suivants. */
export async function ameliorerLesLogos(ai: GraphistesAi, who: { userId: string; projectId: string }, cid: string, o: { numeros: number[]; demande: string; defaut?: string; versions: number; /** Le nom que porte sa marque aujourd'hui, quand il n'est plus celui de ces logos. */ nom?: string }) {
  const etat = journeyOf(cid).graphistes;
  if (!etat?.metier || !o.numeros.length || !o.demande.trim()) throw new UserFacingError(L("Il n'y a pas de logo à améliorer : rien n'a été décompté.", "There is no logo to improve: nothing was charged."));
  const metier = etat.metier.metier, nom = o.nom ?? etat.nom;
  const aFaire = [...new Set(o.numeros)].sort((x, y) => x - y).flatMap((numero) => Array.from({ length: o.versions }, (_, v) => ({ numero, version: v + 1 })));
  const faits = await Promise.all(aFaire.map(async ({ numero, version }) => {
    const fini = etat.logos?.find((l) => l.numero === numero && l.ok && l.assetId), esquisse = etat.esquisses.find((e) => e.numero === numero);
    const depart = getAsset(fini?.assetId ?? esquisse?.assetId ?? "");
    if (!depart) return { numero, version, ok: false as const, raison: L("il n'est plus là", "it is gone") };
    const phrase = phraseVoulue(etat.phrases?.[String(numero)]);
    // Même relecture et même reprise unique que tout logo fini ; le relecteur compare toujours à l'idée de départ.
    const f = await retoucherLesCouleurs({
      rediger: async () => { throw new Error("aucun texte à écrire pour une amélioration"); },
      finaliser: async (logo, t, tour) => (await ai.finaliser(logo, t, `e${numero}-mieux-${version}-${tour}`)).png,
      relire: (logo, avant, d, tour) => ai.relireLogo(logo, avant, d, `e${numero}-mieux-${version}-relecture-${tour}`),
      detourer: (png) => logoDetoure(png),
    }, { nom, metier, logo: assetData(depart), demande: o.demande, texte: memeNomQue(nomDessine(etat, numero), nom) ? texteDAmelioration(nom, o.demande, o.defaut) : texteDuNouveauNom(nomDessine(etat, numero), nom, o.demande, o.defaut), ...(phrase ? { phrase } : {}) });
    return f.ok ? { numero, version, ok: true as const, f, phrase, piste: esquisse?.piste ?? "" } : { numero, version, ok: false as const, raison: f.raison };
  }));
  // Les nouveaux numéros sont donnés à la fin, dans l'ordre des logos demandés : jamais selon la vitesse des réponses.
  const rebaptisee = !memeNomQue(etat.nomDuDepart ?? etat.nom, nom);
  let suivant = Math.max(0, ...journeyOf(cid).graphistes!.esquisses.map((e) => e.numero));
  const esquisses: EsquisseVue[] = [], logos: LogoFini[] = [], dits: string[] = [];
  for (const x of faits) {
    if (!x.ok) { dits.push(L(`Le ${x.numero} : je n'ai pas réussi à l'améliorer sans l'abîmer (${x.raison}). Celui d'avant est gardé tel quel.`, `Number ${x.numero} could not be improved cleanly: the previous one is kept.`)); continue; }
    const numero = ++suivant, palette = (await couleursDuLogo(x.f.detoure).catch(() => null))?.palette;
    const meta = { graphistes: { numero, amelioreDe: x.numero, texteEnvoye: x.f.texte, demande: o.demande, essais: x.f.essais.length, ...(palette ? { palette } : {}) } };
    const logo = await saveAsset({ ...who, data: x.f.logo, name: `logo-${numero}-le-${x.numero}-ameliore.png`, mime: "image/png", role: "logo-esquisse", origin: "generated", status: "ready", meta });
    const detoure = await saveAsset({ ...who, data: x.f.detoure, name: `logo-${numero}-sans-fond.png`, mime: "image/png", role: "brand-board", origin: "generated", status: "ready", meta: { graphistes: { numero, sansFond: true, de: logo.id } } });
    esquisses.push({ numero, assetId: logo.id, modele: LOGO_MODELS.finalisation, piste: x.piste, tour: 1, recherche: etat.recherches, requestId: null, amelioreDe: x.numero, ...(rebaptisee ? { nom } : {}) });
    logos.push({ numero, ok: true, assetId: logo.id, detoureAssetId: detoure.id, texte: x.f.texte, ...(palette ? { palette } : {}), essais: x.f.essais.length, ameliore: true, phraseFaite: phraseFaite(x.phrase), ...(rebaptisee ? { nom } : {}) });
    dits.push(L(`Le ${x.numero} amélioré porte le numéro ${numero}.`, `Number ${x.numero}, improved, is now number ${numero}.`));
  }
  if (!esquisses.length) return { logos: 0, notice: dits.join(" ") };
  const toutes = [...journeyOf(cid).graphistes!.esquisses, ...esquisses];
  const contact = await (await import("./esquisses")).plancheContact(toutes.map((e) => ({ numero: e.numero, png: assetData(getAsset(e.assetId)!) })));
  const contactAsset = contact ? await saveAsset({ ...who, data: contact, name: "esquisses-numerotees.png", mime: "image/png", role: "logo-esquisses", origin: "generated", status: "ready", meta: { graphistes: { contact: true } } } as never) : null;
  updateJourney(cid, (x) => {
    if (!x.graphistes) return;
    const phrases = { ...(x.graphistes.phrases ?? {}) };
    // La phrase sous le nom choisie pour le logo de départ suit le logo amélioré.
    for (const e of esquisses) { const p = phrases[String(e.amelioreDe)]; if (p) phrases[String(e.numero)] = p; }
    x.graphistes = { ...x.graphistes, ...(rebaptisee ? { nom, nomDuDepart: x.graphistes.nomDuDepart ?? etat.nom } : { nom }), esquisses: [...x.graphistes.esquisses, ...esquisses], logos: [...(x.graphistes.logos ?? []), ...logos], ...(Object.keys(phrases).length ? { phrases } : {}), ...(contactAsset ? { contactAssetId: contactAsset.id } : {}), at: Date.now() };
  });
  // L'avis du relecteur, pour SINA : ce qu'il a noté, et les petites finitions qu'il a vues sans les refuser.
  const reussis = faits.flatMap((x) => (x.ok ? [x.f] : []));
  return {
    logos: esquisses.length,
    ameliores: esquisses.map((e, i) => { const v = reussis[i]?.essais.at(-1)?.verdict; return { de: e.amelioreDe, numero: e.numero, ...(v ? { noteDuRelecteur: `${v.note}/10`, ...(v.finitions?.length ? { petitesFinitions: v.finitions } : {}) } : {}) }; }),
    notice: dits.join(" "),
  };
}
