/**
 * LE CLIENT PUBLIE LUI-MÊME (22 décembre 2026). Les branchements aux réseaux sont mis de côté : le Studio prépare, le client pose
 * l'image et le texte sur son réseau, puis le dit ici. Ce module tient les gestes de cette vie-là, sans IA et sans dépense :
 *  - « c'est publié » et son retour en arrière, d'accord avec le calendrier de SINA quand la publication y est ;
 *  - la copie pour un autre réseau ;
 *  - une publication qui parle d'un produit retiré, ou d'un prix qui a changé : le geste qui la remet d'aplomb.
 */
import { HttpError } from "../auth";
import { json, now, one, run, tx } from "../db";
import { L } from "../i18n-server";
import { addUsage, getAsset, removeUsages } from "../library";
import type { Project } from "../projects";
import { legendeAvecMentions, mentionsDe } from "../atelier/mentions";
import { markDone, readCalendar } from "../syna-agent/calendar";
import { approve, duplicatePostV2, editPostV2 } from "./engine";
import { nativeFormatFor, platformSpec, type Platform, type PostFormat } from "./platforms";
import { confirmerPublication, publicationsHorsAngle } from "../marketing-strategy";
import { refreshHash } from "./approval";
import { createManualPost } from "./manual";
import { rememberRefused } from "./memory";
import { moveRefusal } from "./scheduler";
import { PRINCIPAL, suivreLesPrix } from "./brain-check";

type Ligne = { id: string; project_id: string; status: string; remote_id: string | null; remote_url: string | null; scheduled_at: number | null; brief: string; group_id: string | null; network: string; title: string; caption: string; hashtags: string; media: string };
type Article = { key: string; name: string; price: number | null };
type Trace = { avant: string; le: number };

function lire(p: Project, postId: string): Ligne {
  const r = one<Ligne>("SELECT * FROM posts WHERE id=? AND project_id=?", postId, p.id);
  if (!r) throw new HttpError(404, L("Cette publication n'est plus là.", "This post is no longer here."));
  return r;
}
const brief = (r: Pick<Ligne, "brief">) => json<Record<string, unknown> & { items?: Article[]; publieAlaMain?: Trace; retiree?: Trace }>(r.brief || "{}", {});
/** La case du calendrier de SINA qui porte cette publication, s'il y en a une. */
const casesDe = (p: Project, postId: string) => { try { return readCalendar(p.id)?.entries.filter((e) => e.kind === "publication" && e.ref === postId).map((e) => e.id) ?? []; } catch { return []; } };

/** « C'est publié » : le client l'a posée lui-même. Le lien est facultatif ; il se rajoute ou se corrige plus tard. */
export function marquerPubliee(p: Project, postId: string, lien?: string | null): void {
  tx(() => {
    const r = lire(p, postId);
    if (r.status === "published") { if (lien !== undefined) run("UPDATE posts SET remote_url=?, updated_at=? WHERE id=?", lien || null, now(), r.id); return; }
    if (r.status === "publishing") throw new HttpError(409, L("Cette publication est en train de partir : regardez à nouveau dans quelques secondes.", "This post is being sent: check again in a few seconds."));
    if (r.status === "cancelled") throw new HttpError(409, L("Cette publication a été annulée.", "This post was cancelled."));
    const b = { ...brief(r), publieAlaMain: { avant: r.status, le: now() } satisfies Trace };
    run("UPDATE posts SET status='published', published_at=?, remote_url=?, error=NULL, brief=?, updated_at=? WHERE id=?", now(), lien || r.remote_url || null, JSON.stringify(b), now(), r.id);
    const cases = casesDe(p, postId);
    if (cases.length) markDone(p, cases, true);
  });
}

/** « Annuler » : elle redevient ce qu'elle était. Une publication partie d'elle-même (branchement) ne se reprend pas ici. */
export function annulerPubliee(p: Project, postId: string): void {
  tx(() => {
    const r = lire(p, postId);
    if (r.status !== "published") return;
    if (r.remote_id) throw new HttpError(409, L("Celle-ci est partie depuis le Studio : supprimez-la sur le réseau.", "This one was sent from the Studio: delete it on the network."));
    const b = brief(r), avant = b.publieAlaMain?.avant ?? "review";
    delete b.publieAlaMain;
    const cases = casesDe(p, postId);
    if (cases.length) markDone(p, cases, false);
    // Un envoi programmé vers un compte ne repart jamais tout seul : la publication redevient seulement validée.
    run("UPDATE posts SET status=?, published_at=NULL, remote_url=NULL, brief=?, updated_at=? WHERE id=?", ["draft", "planned", "review", "approved", "failed"].includes(avant) ? avant : "approved", JSON.stringify(b), now(), r.id);
  });
}

/** Le même contenu pour un autre réseau : même texte, même image, un format qui convient, et trop de mots-clés en moins. */
export function copierPourReseau(p: Project, postId: string, network: Platform): { id: string; aFaire: string | null } {
  return tx(() => {
    const r = lire(p, postId), groupe = r.group_id ?? r.id, spec = platformSpec(network);
    const id = duplicatePostV2(p, postId);
    const medias = json<string[]>(r.media, []).map((m) => getAsset(m)), video = medias[0]?.kind === "video";
    const voulu: PostFormat = video ? "video" : medias.length > 1 ? "carousel" : medias.length ? "image" : "text";
    const mots = r.hashtags.split(/\s+/).filter(Boolean).slice(0, spec.hashtags[1]).join(" ");
    editPostV2(p, id, { network, format: nativeFormatFor(network, voulu), hashtags: mots, connectionId: null });
    // Le même contenu sur deux réseaux n'est pas une répétition : les deux partagent le même groupe.
    if (!r.group_id) run("UPDATE posts SET group_id=? WHERE id=?", groupe, r.id);
    run("UPDATE posts SET group_id=? WHERE id=?", groupe, id);
    const exigeVideo = spec.formats.every((f) => ["video", "short", "reel"].includes(f));
    return { id, aFaire: exigeVideo && !video ? L(`${spec.label} n'accepte que des vidéos : ajoutez la vôtre.`, `${spec.label} only takes videos: add yours.`) : r.caption.length > spec.captionMax ? L(`Le texte est trop long pour ${spec.label} : raccourcissez-le.`, `The text is too long for ${spec.label}: shorten it.`) : null };
  });
}

/** Supprimer, avec un retour possible : elle quitte les écrans, « Annuler » la remet comme elle était. */
export function retirerPublication(p: Project, postId: string): void {
  tx(() => {
    const r = lire(p, postId);
    if (r.status === "cancelled") return;
    if (["publishing", "published", "uncertain"].includes(r.status)) throw new HttpError(409, L("Une publication déjà partie reste dans votre historique.", "A post that is already out stays in your history."));
    run("UPDATE posts SET status='cancelled', brief=?, updated_at=? WHERE id=?", JSON.stringify({ ...brief(r), retiree: { avant: r.status, le: now() } satisfies Trace }), now(), r.id);
    rememberRefused(p.id, r.caption);
    removeUsages("post", r.id);
  });
}
export function remettrePublication(p: Project, postId: string): void {
  tx(() => {
    const r = lire(p, postId), b = brief(r);
    if (r.status !== "cancelled") return;
    const avant = b.retiree?.avant ?? "review";
    delete b.retiree;
    run("UPDATE posts SET status=?, brief=?, updated_at=? WHERE id=?", ["draft", "planned", "review", "approved", "failed"].includes(avant) ? avant : "review", JSON.stringify(b), now(), r.id);
    for (const m of json<string[]>(r.media, [])) if (getAsset(m)?.project_id === p.id) addUsage(m, "post", r.id, L("Publication", "Post"));
  });
}

export type SaisieSoiMeme = { cle: string; networks: Platform[]; title: string; caption: string; hashtags: string; link: string | null; media: string[]; at: number | null; brouillon: boolean };
/**
 * Une publication écrite par le client avec ses propres photos : une par réseau choisi, sans IA. Il l'a écrite lui-même, elle est
 * donc validée tout de suite, sauf si le Studio y trouve à redire. `cle` : un double clic ne la crée pas deux fois.
 */
export function creerSoiMeme(p: Project, userId: string, x: SaisieSoiMeme): { ids: string[]; aCorriger: { id: string; raison: string }[] } {
  return tx(() => {
    const medias = x.media.map((m) => getAsset(m)), video = medias[0]?.kind === "video";
    if (medias.some((a) => a?.kind === "video") && medias.length > 1) throw new HttpError(400, L("Une vidéo se publie seule : gardez la vidéo, ou les photos.", "A video goes alone: keep the video, or the photos."));
    if (!x.caption.trim() && !x.media.length) throw new HttpError(400, L("Ajoutez une photo ou écrivez un texte.", "Add a photo or write some text."));
    const trop = x.at != null && x.at > now() + 60_000 ? moveRefusal(p.id, "", x.at) : null;
    if (trop) throw new HttpError(400, trop);
    const voulu: PostFormat = video ? "video" : medias.length > 1 ? "carousel" : medias.length ? "image" : "text";
    const caption = legendeMentionnee(x.caption, x.media, p.settings.language === "en" ? "en" : "fr"), items = produitsCites(p, `${x.title} ${caption}`), groupe = `${x.cle}-g`;
    const ids: string[] = [], aCorriger: { id: string; raison: string }[] = [];
    for (const network of [...new Set(x.networks)]) {
      const postId = `${x.cle}-${network.slice(0, 2)}`, deja = one<{ project_id: string }>("SELECT project_id FROM posts WHERE id=?", postId);
      if (deja) { if (deja.project_id !== p.id) throw new HttpError(409, L("Rechargez la page, puis recommencez.", "Reload the page, then try again.")); ids.push(postId); continue; }
      const mots = x.hashtags.split(/[\s,;]+/).filter(Boolean).map((m) => (m.startsWith("#") ? m : `#${m}`)).slice(0, platformSpec(network).hashtags[1]).join(" ");
      createManualPost(p, userId, { network, format: nativeFormatFor(network, voulu), title: x.title, caption, hashtags: mots, media: x.media, scheduledAt: x.at, link: x.link || undefined }, { postId, brief: { items } });
      run("UPDATE posts SET group_id=?, status=? WHERE id=?", groupe, x.brouillon ? "draft" : "review", postId);
      ids.push(postId);
    }
    if (!x.brouillon) for (const r of approve(p, ids, userId, { regarde: true }).refused) aCorriger.push({ id: r.id, raison: r.reason });
    return { ids, aCorriger };
  });
}

const plie = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Les produits du catalogue nommés dans un texte écrit par le client : la publication les suivra (prix, retrait). */
export function produitsCites(p: Pick<Project, "catalog" | "business"> & Partial<Pick<Project, "product">>, texte: string): Article[] {
  if (p.business === "services") return [];
  const t = plie(texte), principal = p.product?.name.trim() ?? "";
  return [...(principal.length > 3 && p.product!.price.amount != null && t.includes(plie(principal)) ? [{ key: PRINCIPAL, name: principal, price: p.product!.price.amount }] : []), ...p.catalog.filter((c) => c.name.trim().length > 3 && t.includes(plie(c.name.trim()))).slice(0, 8).map((c) => ({ key: c.key, name: c.name, price: c.price ?? null }))].slice(0, 8);
}

/** « J'ai relu » après un changement de prix. */
export function prixRelu(p: Project, postId: string): void {
  lire(p, postId);
  const convenait = !publicationsHorsAngle(p.id, postId).size;
  const { reste } = suivreLesPrix(p, postId);
  if (reste.length) throw new HttpError(409, L(`L'ancien prix de « ${reste[0]} » est encore écrit dans le texte : corrigez-le d'abord.`, `The old price of "${reste[0]}" is still in the text: fix it first.`));
  // Le prix suivi change sa fiche, pas ce que le client a relu : elle ne redevient pas « à confirmer » pour autant.
  if (convenait) confirmerPublication(p.id, postId);
}

/**
 * « Elle convient toujours », pour une publication ou pour toutes celles qu'il vient de voir : elles repartent avec l'angle et
 * les informations d'aujourd'hui, à la même date. Celle que l'envoi avait retenue est validée de nouveau. Rien n'est envoyé.
 */
export function elleConvient(p: Project, ids: string[], userId: string): { confirmees: string[]; refusees: { id: string; raison: string }[] } {
  return tx(() => {
    const concernees = publicationsHorsAngle(p.id), confirmees: string[] = [], refusees: { id: string; raison: string }[] = [];
    for (const postId of [...new Set(ids)]) {
      const h = concernees.get(postId);
      if (!h) continue; // déjà confirmée (double clic), ou plus concernée
      if (h.angleARevoir) { refusees.push({ id: postId, raison: L("vos informations ont changé : revoyez d'abord votre angle.", "your information has changed: go over your angle first.") }); continue; }
      confirmerPublication(p.id, postId);
      if (lire(p, postId).status === "review") {
        const non = approve(p, [postId], userId, { regarde: true }).refused[0];
        if (non) { refusees.push({ id: postId, raison: non.reason }); continue; }
        run("UPDATE posts SET error=NULL WHERE id=?", postId);
      }
      confirmees.push(postId);
    }
    return { confirmees, refusees };
  });
}

/** Un produit retiré : le remplacer par un autre du catalogue (nom et prix dans le texte), ou ne plus en parler. */
export function remplacerProduit(p: Project, postId: string, ancien: string, par: string | null): void {
  tx(() => {
    const r = lire(p, postId), b = brief(r), it = b.items?.find((x) => x.key === ancien || x.name === ancien);
    if (!it) throw new HttpError(404, L("Ce produit n'est plus dans la publication.", "This product is no longer in the post."));
    const neuf = par ? p.catalog.find((c) => c.key === par) : null;
    if (par && !neuf) throw new HttpError(404, L("Ce produit n'est pas au catalogue.", "This product is not in the catalog."));
    const nom = new RegExp(it.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"), "giu");
    if (!neuf && nom.test(`${r.title}\n${r.caption}`)) throw new HttpError(409, L(`« ${it.name} » est encore écrit dans le texte : retirez son nom, puis enregistrez.`, `"${it.name}" is still in the text: remove its name, then save.`));
    nom.lastIndex = 0;
    const euros = (c: number) => (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
    const ecrire = (t: string) => {
      if (!neuf) return t;
      let x = t.replace(nom, () => neuf.name);
      if (it.price != null && neuf.price != null) x = x.replace(new RegExp(`(?<!\\d)${(it.price / 100).toFixed(2).replace(/\.00$/, "").replace(".", "[.,]")}(?:[.,]00)?(?=\\s*(?:€|euros?))`, "giu"), euros(neuf.price));
      return x;
    };
    const title = ecrire(r.title), caption = ecrire(r.caption);
    const items = b.items!.flatMap((x) => (x !== it ? [x] : neuf ? [{ key: neuf.key, name: neuf.name, price: neuf.price ?? null }] : []));
    run("UPDATE posts SET brief=? WHERE id=?", JSON.stringify({ ...b, items }), r.id);
    editPostV2(p, r.id, { title, caption });
  });
}

/** Une personne créée apparaît sur l'une des images : sa mention, posée à la fin du texte. */
export function legendeMentionnee(caption: string, medias: string[], lang: "fr" | "en" = "fr"): string {
  const m = medias.flatMap((x) => mentionsDe(json(getAsset(x)?.meta ?? "{}", {})));
  if (!m.length) return caption;
  return legendeAvecMentions(caption, m.includes("images_virtuelles") ? [...m, "ia_publicite"] : m, lang);
}
export function poserLaMention(p: Project, postId: string): void {
  const r = lire(p, postId);
  editPostV2(p, r.id, { caption: legendeMentionnee(r.caption, json<string[]>(r.media, []), p.settings.language === "en" ? "en" : "fr") });
  refreshHash(r.id);
}
