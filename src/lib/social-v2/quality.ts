/**
 * Social Quality Gate V2 : contrôles LOCAUX gratuits d'une publication (faits, affirmations à éviter, informations
 * à compléter, médias refusés ou sans droits, conformité au réseau, légende, répétition) et rapport de VARIÉTÉ d'un
 * calendrier (piliers, part promotionnelle, accroches, médias réutilisés). Politique `social_post_v2`.
 *
 * Règles : un défaut bloquant interdit l'approbation et la programmation ; sans relecture IA ni approbation du
 * client, rien n'est FINAL ; une panne de contrôle n'est jamais une validation (le gate renvoie « non contrôlé »).
 */
import { L } from "@/lib/i18n-server";
import type { Project } from "../projects";
import { all, json, one } from "../db";
import { getAsset } from "../library";
import { aRegarder, estCreee, isAutoUsable } from "../quality/usable";
import { lintClaims, lintHollow } from "../ai/tasks";
import { extraDesFaits } from "../syna-agent/faits-a-montrer";
import { limitesDuProjet } from "../syna-agent/angles-v2/communication";
import { decide, type GateDecision } from "../quality/gate";
import { textesDesMedias } from "../media/textes-graves";
import { fold } from "../seo-v2/lang";
import { platformSpec } from "./platforms";
import { hookSimilarity } from "./memory";
import { ancienPrixEcrit, brainIssues } from "./brain-check";
import { reglesFrancaises } from "./regles-francaises";
import { mentionsDe } from "../atelier/mentions";
import { resolveProductCategory } from "../image-v2/categories";
import { creativeContract, type Editorial } from "./creative-contract";
import {bindingDuJour,resolveContentSubjectBinding}from '../image-v2/request-binding';
import { nomMontre } from "../nom-de-fichier";
import {acquiredPublicationCopyReview}from './publication-copy-policy';

export type PostCheck = { blocking: string[]; issues: string[]; codes: string[]; score: number; /** Les images et vidéos qui n'attendent que le regard du client : « Valider » suffit. */ aRegarder?: string[] };
const PLACEHOLDER = /\[(À|A) compléter[^\]]*\]|\[To complete[^\]]*\]/i;
const firstLine = (s: string) => fold((s.split("\n").find((l) => l.trim()) ?? "").trim());

type Row = { id: string; project_id: string; network: string; format: string; title: string; caption: string; hashtags: string; media: string; scheduled_at: number | null; plan_id: string | null; status: string; group_id: string | null;brief:string;pillar:string|null;objective:string|null };

/** `regarde` : le client l'a sous les yeux et la valide ; ce qui n'attendait que son regard ne la retient plus. */
export function checkPost(p: Project, postId: string, o: { regarde?: boolean } = {}): PostCheck {
  const r = one<Row>("SELECT * FROM posts WHERE id = ?", postId);
  if (!r||r.project_id!==p.id) return { blocking: [L("publication introuvable", "post not found")], issues: [], codes: ["missing"], score: 0 };
  const native=json<{nativeBinding?:unknown}>(r.brief??'{}',{}).nativeBinding;
  if(native){try{const jour=bindingDuJour(p,native);if(!jour)throw new Error();p=resolveContentSubjectBinding(p,jour).project;}catch{return{blocking:[L("Le produit ou la prestation que montre cette publication n'est plus proposé : à remplacer, ou à retirer.","The product or service this post shows is no longer offered: replace it, or remove the post.")],issues:[],codes:['subject_changed'],score:0};}}
  const blocking: string[] = [];
  const issues: string[] = [];
  const regards: string[] = [];
  const codes = new Set<string>();
  const add = (code: string, text: string, block: boolean) => {
    codes.add(code);
    (block ? blocking : issues).push(text);
  };
  const text = `${r.title}\n${r.caption}`;
  const savedBrief=json<{editorial?:Editorial;headline?:string}>(r.brief??"{}",{});
  const testimonial=savedBrief.editorial?.testimonial;
  const hasAuthorizedReview=testimonial?.verified===true && testimonial.authorized===true && typeof testimonial.source==="string" && !!testimonial.source.trim() && typeof testimonial.quote==="string" && !!testimonial.quote.trim();
  // A supplied review is evidence for that quotation, never for an aggregate rating or a new claim outside it.
  const outsideQuote=hasAuthorizedReview?text.split(testimonial!.quote).join(""):text;
  const inventedReviewOutside=/\b\d+\s+(?:avis|reviews?|clients?)\b|[★☆]|(?<!\p{L})étoiles?(?!\p{L})|\bstars?\b|clients?\s+satisfaits?|satisfied customers?|happy customers?/iu.test(outsideQuote);
  // Ses mentions vraies (faits à montrer, 27 novembre 2026) sont des faits confirmés ; ce qu'il ne veut pas montrer, jamais.
  for (const c of lintClaims(text, p, { ...extraDesFaits(p.id), ...limitesDuProjet(p.id) })) {
    const reviewTerm=/^(?:avis|reviews?|★|étoiles?|stars?|clients? satisfaits?|satisfied customers?|happy customers?)$/i.test(c.term);
    if(hasAuthorizedReview && reviewTerm && !inventedReviewOutside)continue;
    add("invented_claim", L(`Affirmation non confirmée : « ${c.term} » (${c.label})`, `Unconfirmed claim: “${c.term}” (${c.label})`), true);
  }
  for (const a of p.product.claimsToAvoid ?? []) {
    const k = fold(a.replace(/\(.*?\)/g, "").trim());
    if (k.length > 2 && fold(text).includes(k)) add("forbidden_claim", L(`Affirmation à éviter : « ${a} »`, `Claim to avoid: “${a}”`), true);
  }
  if (PLACEHOLDER.test(text)) add("incomplete", L("Il reste une information à compléter dans le texte", "Some information is still to complete in the text"), true);
  // Project Brain : produit retiré du catalogue (plus jamais promu) ou prix modifié depuis la rédaction (à relire).
  const brain = brainIssues(p, (r as Row & { brief?: string }).brief);
  for (const n of brain.removed) add("product_removed", L(`« ${n} » n'est plus au catalogue`, `“${n}” is no longer in the catalog`), true);
  for (const n of brain.priceChanged) add("price_changed", L(`Le prix de « ${n} » a changé depuis que ce texte est écrit`, `The price of “${n}” changed since this text was written`), true);
  const depasse = brain.priceChanged.length ? null : ancienPrixEcrit(r.project_id, text, textesDesMedias(r.media));
  if (depasse) add("price_changed", L(`L'ancien prix (${depasse.prix.toLocaleString("fr-FR")} €) est encore ${depasse.image ? "dessiné dans son image" : "écrit dans son texte"}`, `The old price (${depasse.prix}) still shows in its ${depasse.image ? "image" : "text"}`), true);
  for (const h of lintHollow(text)) add("hollow_copy", L(`Formule creuse : « ${h.term} »`, `Empty phrase: “${h.term}”`), false);
  // Médias : du projet, non supprimés, non refusés, avec des droits connus.
  const spec = platformSpec(r.network);
  const media = json<string[]>(r.media, []);
  const assets = media.map((m) => getAsset(m));
  for(const asset of assets){if(!asset)continue;const review=acquiredPublicationCopyReview(p,json(asset.meta,{}));if(review.status==='blocked'||review.status==='unverified')add('saved_copy_unverified',L('les textes d’un visuel acquis doivent être relus pour cette offre (fichier conservé)', 'the texts of a visual you already have must be read again for this offer (file kept)'),true);}
  if(savedBrief.editorial)try {
    const current=creativeContract({...r,headline:savedBrief.headline??r.title,editorial:savedBrief.editorial},"organic");
    const wanted=current.slides.length?current.slides.flatMap(s=>s.blocks):current.blocks;
    for(const a of assets){if(!a)continue;const prior=json<any>(a.meta,{}).finalImage?.creative;
      if(prior){const printed=prior.series?prior.series.pages.flatMap((p:any)=>p.blocks):prior.blocks;
        if(JSON.stringify(wanted)!==JSON.stringify(printed)){add("editorial_visual_stale",L("contenu des blocs modifié : créer une nouvelle version des visuels avant validation", "the content of the blocks changed: create a new version of the visuals before approving"),true);break;}}
    }
  } catch(e){add("editorial_evidence_missing",(e as Error).message,true);}
  for (const [i, a] of assets.entries()) {
    if (!a || a.project_id !== r.project_id || a.deleted_at) add("media_missing", media.length > 1 ? L(`Le fichier ${i + 1} a été supprimé : il faut le remplacer`, `File ${i + 1} was deleted: it must be replaced`) : L("Le fichier de cette publication a été supprimé : il faut le remplacer", "This post's file was deleted: it must be replaced"), true);
    else if (aRegarder(a)) {
      regards.push(a.id);
      const film = a.kind === "video", g = json<{ gate?: { verdict?: string; reason?: string } }>(a.meta, {}).gate, doute = g?.verdict === "RETRY" && g.reason ? g.reason.replace(/^(?:à corriger|to fix)\s*:\s*/i, "") : "";
      if (!o.regarde) add("media_a_regarder", film ? L(`Vidéo à regarder avant de valider${doute ? ` : ${doute}` : ""}`, `Video to watch before approving${doute ? `: ${doute}` : ""}`) : L(`Image à regarder avant de valider${doute ? ` : ${doute}` : ""}`, `Image to look at before approving${doute ? `: ${doute}` : ""}`), true);
    }
    else if (a.status === "rejected" || !isAutoUsable(a)) add("media_rejected", a.kind === "video" ? L("Sa vidéo a été écartée au contrôle : il en faut une autre", "Its video was set aside at the check: another one is needed") : L("Son image a été écartée au contrôle : il en faut une autre", "Its image was set aside at the check: another one is needed"), true);
    else {
      const stock = json<{ stock?: { license?: string } }>(a.meta, {}).stock;
      if (stock && !stock.license) add("rights_unknown", L(`« ${nomMontre(a)} » : on ne sait pas si cette image peut être utilisée`, `“${nomMontre(a, "en")}”: we don't know whether this image may be used`), true);
    }
  }
  // Les règles françaises : le mot « soldes », les aliments, une image créée qui se dit preuve, la personne créée.
  const aliments = resolveProductCategory({ category: p.product.category, name: p.product.name, summary: p.product.summary, sector: p.product.sector }).id === "food";
  for (const m of reglesFrancaises({ texte: text, at: r.scheduled_at, tz: p.settings.timezone, aliments, imageCreee: assets.some((a) => !!a && estCreee(a)) })) add(m.code, m.texte, true);
  if (assets.some((a) => a && mentionsDe(json(a.meta, {})).includes("images_virtuelles")) && !/images? virtuelles?|personne (?:créée|générée) par|AI-generated person/i.test(r.caption)) add("mention_personne", L("Une personne créée par l'IA apparaît sur l'image : le texte doit le dire", "An AI-made person appears in the image: the text must say so"), true);
  if (spec.needsMedia && !media.length) add("media_required", L(`${spec.label} demande une photo ou une vidéo`, `${spec.label} needs a photo or a video`), true);
  const videoFormat = ["video", "reel", "short"].includes(r.format) || (r.format === "pin" && assets[0]?.kind === "video");
  if (["video", "reel", "short"].includes(r.format) && assets.length && assets[0]?.kind !== "video") add("wrong_media", L(`${spec.label} : il faut une vidéo ici`, `${spec.label}: a video is needed here`), true);
  if (videoFormat && assets[0]?.duration && spec.videoSeconds && (assets[0].duration > spec.videoSeconds.max || assets[0].duration < spec.videoSeconds.min)) add("video_duration", L(`La vidéo dure ${Math.round(assets[0].duration)} s, ${spec.label} accepte de ${spec.videoSeconds.min} à ${spec.videoSeconds.max} s`, `The video lasts ${Math.round(assets[0].duration)} s, ${spec.label} accepts ${spec.videoSeconds.min} to ${spec.videoSeconds.max} s`), true);
  if (r.format === "carousel" && media.length > spec.carouselMax) add("too_many_media", L(`${media.length} photos, ${spec.carouselMax} au plus`, `${media.length} photos, ${spec.carouselMax} at most`), true);
  if (r.format === "carousel" && (media.length<2 || new Set(media).size!==media.length || assets.some(a=>a?.kind!=="image"))) add("incomplete_carousel", L("Il faut au moins deux photos différentes", "At least two different photos are needed"), true);
  if (r.caption.length > spec.captionMax) add("caption_too_long", L(`Texte trop long pour ${spec.label} : ${r.caption.length} signes, ${spec.captionMax} au plus`, `Text too long for ${spec.label}: ${r.caption.length} characters, ${spec.captionMax} at most`), true);
  const tags = r.hashtags.split(/\s+/).filter(Boolean);
  if (tags.length > spec.hashtags[1]) add("too_many_hashtags", L(`${tags.length} mots-clés, ${spec.hashtags[1]} au plus`, `${tags.length} hashtags, ${spec.hashtags[1]} at most`), false);
  if (!r.caption.trim() && r.network !== "youtube") add("empty_caption", L("Il manque le texte", "The text is missing"), true);
  // Réseau tout vidéo (TikTok, YouTube) : sans vraie vidéo, la publication ne peut pas partir (jamais d'image
  // transformée en vidéo vide pour contourner le réseau).
  if (spec.formats.every((f) => ["video", "short", "reel"].includes(f)) && !(assets[0]?.kind === "video")) add("no_compatible_format", L(`${spec.label} : cette publication ne peut pas partir sans vraie vidéo`, `${spec.label} only accepts videos`), true);
  // Répétition : même accroche qu'une autre publication du projet dans les 14 jours (ses propres adaptations pour
  // d'autres réseaux — même contenu — ne comptent pas) ; accroche très proche : simple avertissement.
  if (r.scheduled_at) {
    const near = all<{ id: string; caption: string; group_id: string | null }>("SELECT id, caption, group_id FROM posts WHERE project_id = ? AND id != ? AND status != 'cancelled' AND scheduled_at BETWEEN ? AND ?", r.project_id, r.id, r.scheduled_at - 14 * 86_400_000, r.scheduled_at + 14 * 86_400_000).filter((x) => !(r.group_id && x.group_id === r.group_id));
    const mine = firstLine(r.caption);
    if (mine && !PLACEHOLDER.test(mine)) {
      if (near.some((x) => firstLine(x.caption) === mine)) add("duplicate_hook", L("Elle commence comme une autre publication de ces jours-là : la première phrase est à changer", "It starts like another post around that day: the first sentence should change"), true);
      else if (near.some((x) => hookSimilarity(firstLine(x.caption), mine) >= 0.8)) add("similar_hook", L("Son début ressemble à une autre publication des 14 jours", "Its opening resembles another post within 14 days"), false);
    }
  }
  const score = Math.max(0, 10 - blocking.length * 2 - issues.length * 0.5);
  return { blocking, issues, codes: [...codes], score, aRegarder: regards };
}

/** Décision de la barrière : contrôle local seul → PROVISOIRE au mieux (le client valide) ; défaut bloquant → refus. */
export function gatePost(check: PostCheck): GateDecision {
  return decide("social_post_v2", { checker: "local", score: check.score, codes: check.codes, issues: [...check.blocking, ...check.issues] });
}

export type VarietyReport = { posts: number; pillars: Record<string, number>; promoShare: number; uniqueHooks: number; repeatedHooks: string[]; consecutiveSamePillar: number; mediaReuse: number; placeholders: number; warnings: string[] };

/** Variété d'un calendrier : un mois ne doit pas être 90 variantes du même message. */
export function varietyReport(projectId: string, planId?: string | null): VarietyReport {
  const rows = all<{ pillar: string | null; objective: string | null; caption: string; media: string; scheduled_at: number }>(`SELECT pillar, objective, caption, media, scheduled_at FROM posts WHERE project_id = ? AND status != 'cancelled'${planId ? " AND plan_id = ?" : ""} ORDER BY scheduled_at`, ...(planId ? [projectId, planId] : [projectId]));
  const pillars: Record<string, number> = {};
  let consecutive = 0;
  const hooks = new Map<string, number>();
  const media = new Map<string, number>();
  let promo = 0;
  let placeholders = 0;
  rows.forEach((r, i) => {
    const k = r.pillar ?? "—";
    pillars[k] = (pillars[k] ?? 0) + 1;
    if (i && rows[i - 1].pillar === r.pillar && r.pillar) consecutive++;
    if (r.objective === "convert" || r.objective === "sell") promo++;
    const h = firstLine(r.caption);
    if (PLACEHOLDER.test(r.caption)) placeholders++;
    else if (h) hooks.set(h, (hooks.get(h) ?? 0) + 1);
    for (const m of json<string[]>(r.media, [])) media.set(m, (media.get(m) ?? 0) + 1);
  });
  const repeated = [...hooks.entries()].filter(([, n]) => n > 1).map(([h]) => h);
  const promoShare = rows.length ? Math.round((promo / rows.length) * 100) / 100 : 0;
  const warnings: string[] = [];
  if (promoShare > 0.35) warnings.push(`part promotionnelle élevée (${Math.round(promoShare * 100)} %)`);
  if (repeated.length) warnings.push(`${repeated.length} accroche(s) répétée(s)`);
  if (rows.length >= 10 && Object.keys(pillars).length < 3) warnings.push("moins de trois piliers éditoriaux");
  const reuse = [...media.values()].filter((n) => n > 2).length;
  if (reuse) warnings.push(`${reuse} média(s) utilisés plus de deux fois`);
  if (placeholders) warnings.push(`${placeholders} publication(s) à compléter (informations manquantes)`);
  return { posts: rows.length, pillars, promoShare, uniqueHooks: hooks.size, repeatedHooks: repeated, consecutiveSamePillar: consecutive, mediaReuse: reuse, placeholders, warnings };
}
