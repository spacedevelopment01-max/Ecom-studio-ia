/**
 * CE QUE LE CLIENT FAIT LUI-MÊME DANS SES ONGLETS, SINA LE FAIT AUSSI (22 décembre 2026). Le propriétaire : « sina soit connectée
 * entre tout ce qui a été fait ». Le Studio savait déjà tout cela, gratuitement ; elle n'avait aucun geste pour s'en servir :
 *  - publications.gerer : « je l'ai postée », une publication avec ses mots et ses photos, la copier, l'enlever, la garder ;
 *  - images.retoucher : recadrer, retirer le fond, sur place ;
 *  - ads.pack : les fichiers et les textes d'une campagne, prêts à déposer chez la régie ;
 *  - catalogue.liste : une liste entière de produits, à rentrer ou à sortir ;
 *  - catalogue.infos : ce que la loi demande sur une fiche (le fabricant, la contenance).
 * Les mêmes fonctions que les onglets, avec leurs règles. Aucune IA, aucune dépense, aucun envoi.
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import sharp from "sharp";
import { HttpError } from "../../auth";
import { all, one } from "../../db";
import { L, uiLang } from "../../i18n-server";
import { nomMontre } from "../../nom-de-fichier";
import { enqueue } from "../../jobs";
import { assetData, assetUrl, getAsset } from "../../library";
import { campagneDuPack } from "../../campaigns/pack";
import { manquesDuPack, regiesDe, REGIE_IDS, REGIES } from "../../campaigns/regies";
import { publicationsHorsAngle } from "../../marketing-strategy";
import { imageARetoucher, pourImprimer, recadrerImage, recadrerPourImprimer, verifierAvantDeServir, type Cadre } from "../../media/retouche-gratuite";
import { listProducts, updateProduct, type StudioProduct } from "../../products/catalog";
import { lignePrixUnite, manquePourVendre, UNITES } from "../../products/infos-obligatoires";
import { essayerListe, rentrerListe, type Projet } from "../../products/liste";
import type { Project } from "../../projects";
import { approve } from "../../social-v2/engine";
import { CHIFFRE_MAX, ceQuiMarche, noterChiffres } from "../../social-v2/ce-qui-marche";
import { platformSpec, PLATFORMS } from "../../social-v2/platforms";
import { atZoned } from "../../social-v2/planner";
import { annulerPubliee, copierPourReseau, creerSoiMeme, elleConvient, marquerPubliee, remettrePublication, retirerPublication } from "../../social-v2/soi-meme";
import { companyOf } from "../activity";
import { garderUneVue } from "../cerveau/fil";
import { trouverUneImage } from "../cerveau/regards";
import { journeyOf } from "../journey";
import type { AgentTool, Change, ToolContext, ToolResult } from "../types";
import { project } from "./common";

const cle = z.string().trim().min(1).max(100);
const pl = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;

// ------------------------------------------------------------------------------------------------ ses publications
const publicationsArgs = z.object({
  action: z.enum(["valider", "publiee", "pas_publiee", "ecrire", "copier", "supprimer", "remettre", "convient", "chiffres"]),
  /** « chiffres » : ce qu'il a lu dans l'application du réseau. */
  vues: z.number().int().min(0).max(CHIFFRE_MAX).optional(), reactions: z.number().int().min(0).max(CHIFFRE_MAX).optional(), clics: z.number().int().min(0).max(CHIFFRE_MAX).optional(),
  ids: z.array(cle).min(1).max(60).optional(),
  lien: z.string().trim().max(500).regex(/^https?:\/\/\S+\.\S+$/i).optional(),
  reseaux: z.array(z.enum(PLATFORMS)).min(1).max(6).optional(),
  titre: z.string().trim().max(200).optional(), texte: z.string().trim().max(12000).optional(), motsDiese: z.string().trim().max(500).optional(),
  photos: z.array(cle).max(10).optional(),
  jour: z.iso.date().optional(), heure: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
}).strict();
type Publications = z.infer<typeof publicationsArgs>;

const nomDe = (p: Project, postId: string) => { const r = one<{ title: string; caption: string; network: string }>("SELECT title,caption,network FROM posts WHERE id=? AND project_id=?", postId, p.id); return r ? `${(r.title || r.caption).trim().slice(0, 60) || L("sans titre", "untitled")} (${platformSpec(r.network).label})` : postId; };

/** Une publication avec ses mots et ses photos à lui, une par réseau : rien n'est réécrit, rien n'est dépensé. */
async function ecrire(ctx: ToolContext, p: Project, a: Publications): Promise<ToolResult> {
  if (!a.reseaux?.length) return { ok: false, internal: true, summary: "Il faut le réseau (reseaux) : celui qu'il a dit, ou ceux qu'il utilise d'habitude." };
  const photos = (a.photos ?? []).map((x) => ctx.attachment(x)?.assetId ?? x);
  for (const x of photos) { const f = getAsset(x); if (!f || f.project_id !== p.id || f.deleted_at) return { ok: false, internal: true, summary: `Le fichier « ${x} » n'est pas dans son projet.`, hint: "Ses pièces jointes et files.list donnent les bons identifiants." }; }
  await verifierAvantDeServir(p.id, photos);
  const at = a.jour ? atZoned(a.jour, a.heure ?? "11:30", p.settings.timezone || "Europe/Paris") : null;
  const r = creerSoiMeme(p, ctx.user.id, { cle: `sina-${createHash("sha256").update(JSON.stringify([ctx.runId, a])).digest("hex").slice(0, 20)}`, networks: a.reseaux, title: a.titre ?? "", caption: a.texte ?? "", hashtags: a.motsDiese ?? "", link: a.lien ?? null, media: photos, at, brouillon: false });
  return {
    ok: true,
    summary: L(`${pl(r.ids.length, "publication prête", "publications prêtes")}${at ? `, le ${new Date(at).toLocaleString("fr-FR", { timeZone: p.settings.timezone || "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}` : ", sans date"}.`, `${r.ids.length} post(s) ready.`),
    data: { publications: r.ids.map((id) => ({ id, nom: nomDe(p, id) })), ...(r.aCorriger.length ? { aCorriger: r.aCorriger } : {}) },
    changes: r.ids.map((id): Change => ({ module: "publications", object: nomDe(p, id), summary: L("écrite avec ses mots", "written in your words"), after: id, verified: true })),
    hint: `${r.aCorriger.length ? "Une règle la retient : dis-lui laquelle et propose le mot qui convient (posts.edit). " : ""}Il la poste lui-même depuis Publications : l'image s'enregistre, le texte se copie. Quand il te dit que c'est fait, note-le ici (action « publiee »).`,
  };
}

const publicationsGerer: AgentTool<Publications> = {
  name: "publications.gerer", module: "publications", kind: "write", needsProject: true, natif: true,
  description: "Les gestes de tous les jours sur ses publications (ids : posts.list) : valider (il les trouve bonnes ; sans ids : toutes celles qui attendent), publiee (il l'a postée lui-même), pas_publiee, ecrire (avec ses mots et ses photos à lui, sans rien réécrire), copier (vers d'autres réseaux), supprimer, remettre, convient (elle va toujours après un changement d'angle ; sans ids : toutes), chiffres (ce qu'il a lu dans l'application du réseau sur une publication en ligne : vues, reactions, clics ; jamais estimé).",
  args: publicationsArgs,
  run: async (ctx, a) => {
    const p = project(ctx);
    if (a.action === "ecrire") return ecrire(ctx, p, a);
    if (a.action === "valider") {
      const ids = a.ids ?? all<{ id: string }>("SELECT id FROM posts WHERE project_id=? AND status='review' AND json_array_length(media)>0", p.id).map((x) => x.id);
      if (!ids.length) return { ok: false, internal: true, summary: "Aucune publication n'attend sa validation (sans image, elle ne se valide pas encore)." };
      const { approved, refused } = approve(p, ids, ctx.user.id);
      const reste = refused.map((x) => ({ id: x.id, nom: nomDe(p, x.id), raison: x.reason }));
      return {
        ok: approved.length > 0,
        summary: L(`${approved.length ? `${pl(approved.length, "publication validée", "publications validées")}.` : "Rien n'est validé."}${reste.length ? ` À revoir : ${reste.map((x) => `${x.nom}, ${x.raison}`).join(" ; ")}.` : ""}`, `${approved.length} approved.${reste.length ? ` To review: ${reste.map((x) => `${x.nom}, ${x.raison}`).join("; ")}.` : ""}`),
        data: { validees: approved, ...(reste.length ? { aRevoir: reste } : {}) },
        changes: approved.map((id): Change => ({ module: "publications", object: nomDe(p, id), summary: L("validée", "approved"), after: id, verified: true })),
        ...(reste.length ? { hint: "Propose tout de suite ce qui les débloque (posts.edit pour un mot, images.corriger pour ce qui est écrit dans l'image), puis valide de nouveau." } : {}),
      };
    }
    if (a.action === "convient") {
      const ids = a.ids ?? [...publicationsHorsAngle(p.id).keys()];
      if (!ids.length) return { ok: true, summary: L("Aucune publication n'attend cette confirmation.", "No post is waiting for this.") };
      const r = elleConvient(p, ids, ctx.user.id);
      return { ok: !!r.confirmees.length || !r.refusees.length, summary: L(`${pl(r.confirmees.length, "publication confirmée", "publications confirmées")}${r.refusees.length ? `, ${r.refusees.length} à revoir : ${[...new Set(r.refusees.map((x) => x.raison))].join(" ")}` : ""}.`, `${r.confirmees.length} confirmed.`), data: r, changes: r.confirmees.map((id): Change => ({ module: "publications", object: nomDe(p, id), summary: L("convient toujours", "still fine"), verified: true })) };
    }
    if (!a.ids?.length) return { ok: false, internal: true, summary: "Il faut ids : les identifiants donnés par posts.list (ou calendar.read, sourcePostId)." };
    if (a.action === "chiffres") {
      if (a.vues == null && a.reactions == null && a.clics == null) return { ok: false, internal: true, summary: "Il faut au moins un chiffre qu'il a lu : vues, reactions ou clics." };
      const id = a.ids[0], c = noterChiffres(p, id, { vues: a.vues, reactions: a.reactions, clics: a.clics }), m = ceQuiMarche(p.id, Date.now() - 60 * 86_400_000, Date.now() + 1), dit = [c.vues != null ? `${c.vues} vues` : "", c.reactions != null ? `${c.reactions} réactions` : "", c.clics != null ? `${c.clics} clics ou messages` : ""].filter(Boolean).join(", ");
      return { ok: true, summary: L(`Noté pour ${nomDe(p, id)} : ${dit}.`, `Noted for ${nomDe(p, id)}: ${dit}.`), data: { chiffres: c, surDeuxMois: m }, changes: [{ module: "publications", object: nomDe(p, id), summary: L("chiffres notés", "figures noted"), after: dit, verified: true }], hint: m.meilleure?.fois ? `Sa meilleure en deux mois : « ${m.meilleure.titre} » (${m.meilleure.reseau}), ${m.meilleure.fois} fois la moyenne des autres. Dis-lui ce que tu en retiens (le sujet, l'image, le moment) et ce que tu referais.` : "Trop peu de publications ont leurs chiffres pour comparer : dis-le simplement, et propose de noter les suivantes." };
    }
    if (a.action === "copier" && !a.reseaux?.length) return { ok: false, internal: true, summary: "Il faut reseaux : où la copier." };
    const faits: { id: string; nom: string; aFaire?: string }[] = [], refus: string[] = [];
    for (const id of a.ids) try {
      if (a.action === "copier") { for (const n of a.reseaux!) { const c = copierPourReseau(p, id, n); faits.push({ id: c.id, nom: nomDe(p, c.id), ...(c.aFaire ? { aFaire: c.aFaire } : {}) }); } continue; }
      if (a.action === "publiee") marquerPubliee(p, id, a.lien);
      else if (a.action === "pas_publiee") annulerPubliee(p, id);
      else if (a.action === "supprimer") retirerPublication(p, id);
      else remettrePublication(p, id);
      faits.push({ id, nom: nomDe(p, id) });
    } catch (e) { if (!(e instanceof HttpError)) throw e; refus.push(e.message); }
    const DIT = { publiee: ["notée publiée", "notées publiées"], pas_publiee: ["remise à publier", "remises à publier"], copier: ["copie prête", "copies prêtes"], supprimer: ["enlevée", "enlevées"], remettre: ["remise à sa place", "remises à leur place"] }[a.action];
    return {
      ok: faits.length > 0,
      summary: L(`${faits.length ? `${faits.length > 1 ? `${faits.length} ${a.action === "copier" ? "" : "publications "}` : a.action === "copier" ? "1 " : "Publication "}${DIT[faits.length > 1 ? 1 : 0]}.` : "Rien n'a changé."}${refus.length ? ` ${[...new Set(refus)].join(" ")}` : ""}`, `${faits.length} done. ${refus.join(" ")}`).replace(/\s+/g, " ").trim(),
      data: { publications: faits, ...(refus.length ? { refus } : {}) },
      changes: faits.map((x): Change => ({ module: "publications", object: x.nom, summary: DIT[0], after: x.id, verified: true })),
      ...(a.action === "supprimer" ? { hint: "Elle se remet telle quelle s'il change d'avis (action « remettre »)." } : a.action === "publiee" ? { hint: "Son calendrier et son point du mois le savent. Demande-lui plus tard comment elle a été reçue, si ça sert." } : {}),
    };
  },
};

// ------------------------------------------------------------------------------------------------ ses images
const FORMATS = { carre: 1, portrait: 4 / 5, story: 9 / 16, epingle: 2 / 3, paysage: 16 / 9 } as const;
const part = z.number().min(0).max(1);
const retoucherArgs = z.object({
  image: z.string().trim().min(1).max(80), geste: z.enum(["recadrer", "sans_fond"]),
  format: z.enum([...(Object.keys(FORMATS) as [keyof typeof FORMATS]), "affiche", "etal"]).optional(), centre: z.object({ x: part, y: part }).strict().optional(),
  cadre: z.object({ x: part, y: part, w: part, h: part }).strict().optional(),
}).strict();
/** Le plus grand cadre de cette forme, autour du point qui compte, sans jamais sortir de l'image. */
export function cadreDeForme(largeur: number, hauteur: number, forme: number, centre = { x: 0.5, y: 0.5 }): Cadre {
  const r = largeur / hauteur, w = r > forme ? forme / r : 1, h = r > forme ? 1 : r / forme;
  return { x: Math.min(1 - w, Math.max(0, centre.x - w / 2)), y: Math.min(1 - h, Math.max(0, centre.y - h / 2)), w, h };
}
const imagesRetoucher: AgentTool<z.infer<typeof retoucherArgs>> = {
  name: "images.retoucher", module: "images", kind: "write", needsProject: true, natif: true,
  description: "Recadre une image, ou retire son fond (gratuit) ; l'original est gardé. image : comme dans images.regarder. Recadrer : format, avec centre (ce qui doit rester au milieu, de 0 à 1 depuis la gauche et le haut), ou un cadre précis. Regarde l'image d'abord : rien d'important ne doit être coupé. affiche et etal : pour imprimer, produit entier, refusé si la photo est trop petite.",
  args: retoucherArgs,
  run: async (ctx, a) => {
    const p = project(ctx), v = await trouverUneImage(a.image, { cid: ctx.conversationId, projectId: p.id, j: journeyOf(ctx.conversationId) });
    if (typeof v === "string" || !v[0]?.assetId) return { ok: false, internal: true, summary: typeof v === "string" ? v : `« ${a.image} » n'est pas un fichier de son projet : demande-lui l'image, ou prends-la dans files.list.` };
    await verifierAvantDeServir(p.id, [v[0].assetId]);
    const src = imageARetoucher(p.id, v[0].assetId);
    if (a.geste === "sans_fond") {
      const enCours = one<{ id: string }>("SELECT id FROM jobs WHERE project_id=? AND type='image.detourer' AND status IN ('queued','running') AND json_extract(payload,'$.assetId')=?", p.id, src.id);
      const job = enCours?.id ?? enqueue({ userId: ctx.user.id, projectId: p.id, type: "image.detourer", label: L("Retrait du fond", "Background removal"), payload: { projectId: p.id, assetId: src.id, costCapMicro: 0 } }).id;
      return { ok: true, summary: L("Le fond se retire.", "Removing the background."), jobs: [job] };
    }
    const papier = a.format === "affiche" || a.format === "etal" ? a.format : null;
    if (papier) {
      const x = await pourImprimer(p.id, src.id, papier);
      if (x.refus) return { ok: false, summary: x.refus };
    }
    const { info } = await sharp(assetData(src), { failOn: "none" }).rotate().toBuffer({ resolveWithObject: true });
    const cadre = a.cadre ?? (a.format && a.format in FORMATS ? cadreDeForme(info.width, info.height, FORMATS[a.format as keyof typeof FORMATS], a.centre) : null);
    if (!cadre && !papier) return { ok: false, internal: true, summary: "Il faut un format ou un cadre pour recadrer." };
    const neuve = papier ? await recadrerPourImprimer(ctx.user, p.id, src.id, papier) : await recadrerImage(ctx.user, p.id, src.id, cadre!), nom = nomMontre(src, uiLang()), label = L(`« ${nom} » recadrée`, `“${nom}” cropped`);
    return {
      ok: true, summary: L("Image recadrée ; l'original est gardé.", "Image cropped; the original is kept."),
      data: { assetId: neuve.id, images: [{ href: assetUrl({ id: neuve.id }), label }] },
      images: [{ empreinte: await garderUneVue(ctx.conversationId, assetData(neuve), 1568), label }],
      changes: [{ module: "images", object: nom, summary: L("recadrée", "cropped"), after: neuve.id, verified: true }],
      hint: "Regarde-la : le produit est-il entier, rien d'important de coupé ? Sinon recommence avec un autre centre avant de lui en parler.",
    };
  },
};

// ------------------------------------------------------------------------------------------------ le pack d'une campagne
const packArgs = z.object({ campagne: cle.optional(), regie: z.enum(REGIE_IDS as ["meta"]).optional() }).strict();
const adsPack: AgentTool<z.infer<typeof packArgs>> = {
  name: "ads.pack", module: "publicités", kind: "read", needsProject: true, natif: true,
  description: "Le dossier d'une campagne prêt à déposer chez la régie : images rangées par annonce, textes à copier, liens, mode d'emploi pas à pas. Sans campagne : la liste des siennes, avec ce qui leur manque.",
  args: packArgs,
  run: (ctx, a) => {
    const p = project(ctx);
    if (!a.campagne) {
      const siennes = all<{ id: string; name: string }>("SELECT id,name FROM campaigns WHERE project_id=? AND status!='archived' ORDER BY updated_at DESC LIMIT 20", p.id).map((c) => { const x = campagneDuPack(p, c.id); return { id: c.id, nom: c.name, annonces: x.annonces.length, regies: regiesDe(x.reseaux), manque: manquesDuPack(x, "fr") }; });
      return { ok: true, summary: siennes.length ? L(`${pl(siennes.length, "campagne")}.`, `${siennes.length} campaign(s).`) : L("Aucune campagne pour l'instant.", "No campaign yet."), data: { campagnes: siennes } };
    }
    const c = campagneDuPack(p, a.campagne), regies = regiesDe(c.reseaux), regie = a.regie ?? (regies.length === 1 ? regies[0] : undefined);
    if (!c.annonces.length) return { ok: false, summary: L("Cette campagne n'a encore aucune annonce : il en faut une avant de préparer le dossier.", "This campaign has no ad yet.") };
    if (!regie || !regies.includes(regie)) return { ok: false, internal: true, summary: `Dis chez qui (regie) : ${regies.map((r) => `${r} = ${REGIES[r].nom}`).join(", ") || "aucun réseau n'est coché dans cette campagne"}.` };
    const manque = manquesDuPack(c, "fr");
    return {
      ok: true, summary: L(`Le dossier ${REGIES[regie].nom} de « ${c.nom} » est prêt.`, `The ${REGIES[regie].nom} pack for “${c.nom}” is ready.`),
      data: { href: `/api/projects/${p.id}/campaigns/${encodeURIComponent(a.campagne)}/pack?regie=${regie}`, name: `${c.nom} · ${REGIES[regie].nom}`, annonces: c.annonces.length, adresse: REGIES[regie].adresse, manque },
      hint: `Le lien pour le télécharger s'affiche sous ta réponse. ${manque.length ? "Dis-lui d'abord ce qui manque : une annonce incomplète gâche son argent. " : ""}Guide-le ensuite geste par geste sur ${REGIES[regie].adresse}. Le budget est le sien : conseille un petit montant par jour, sur quelques jours, et rien ne se lance d'ici.`,
    };
  },
};

// ------------------------------------------------------------------------------------------------ une liste de produits
const listeArgs = z.object({ liste: z.string().min(3).max(200_000).optional(), piece: cle.optional() }).strict();
type Liste = z.infer<typeof listeArgs>;
/** Le tableau à lire : écrit par SINA d'après ce qu'il a dit, ou le fichier qu'il a envoyé (entier, pas l'extrait qu'elle en a lu). */
function texteDeLaListe(ctx: ToolContext, a: Liste): string | null {
  if (a.liste) return a.liste;
  const lu = (a.piece ? ctx.attachment(a.piece) : null)?.analysis as { tableau?: string; text?: string } | null | undefined, texte = lu?.tableau ?? lu?.text;
  return texte?.trim() ? texte : null;
}
const enPhrases = (e: Projet): string => [
  e.changements.length ? e.changements.slice(0, 40).map((c) => `${c.genre === "nouveau" ? L("Nouveau", "New") : L("Changé", "Changed")} · ${c.titre}${c.details.length ? ` : ${c.details.join(" ; ")}` : ""}`).join("\n") : L("Rien à changer : cette liste dit la même chose que son catalogue.", "Nothing to change."),
  e.changements.length > 40 ? L(`Et ${e.changements.length - 40} autres.`, `And ${e.changements.length - 40} more.`) : "",
  e.refus.length ? L(`Lignes laissées de côté :\n${e.refus.slice(0, 12).map((r) => `Ligne ${r.ligne} : ${r.raison}`).join("\n")}`, `Rows left out:\n${e.refus.slice(0, 12).map((r) => `Row ${r.ligne}: ${r.raison}`).join("\n")}`) : "",
  L("Rien n'est supprimé.", "Nothing is deleted."),
].filter(Boolean).join("\n\n");
const catalogueListe: AgentTool<Liste> = {
  name: "catalogue.liste", module: "catalogue", kind: "write", needsProject: true, natif: true, sensitive: (a) => !!(a.liste || a.piece),
  description: "Beaucoup de produits d'un coup. liste : un tableau que tu écris d'après lui, une ligne par produit, première ligne « Nom;Description;Prix;Stock;Rayons » (aussi : Prix barré, Référence, État, Option 1;Valeur 1 pour des tailles ou des couleurs) ; piece : son fichier de tableur. Une carte montre tout ce qui va changer. Sans rien : sa liste actuelle à télécharger.",
  args: listeArgs,
  confirmationState: (ctx, a) => createHash("sha256").update(JSON.stringify(essayerListe(project(ctx).id, texteDeLaListe(ctx, a) ?? ""))).digest("hex"),
  preview: (ctx, a) => enPhrases(essayerListe(project(ctx).id, texteDeLaListe(ctx, a) ?? "")),
  run: (ctx, a) => {
    const p = project(ctx);
    if (!a.liste && !a.piece) return { ok: true, summary: L("Ta liste de produits est prête.", "The product list is ready."), data: { href: `/api/projects/${p.id}/products/liste`, name: L("mes-produits.csv", "my-products.csv") }, hint: "Il l'ouvre dans un tableur, la corrige et te la renvoie : tu la rentres avec piece." };
    const texte = texteDeLaListe(ctx, a);
    if (!texte) return { ok: false, internal: true, summary: "Ce fichier ne se lit pas comme un tableau.", hint: "Demande-lui la liste en fichier de tableur (CSV), ou écris-la toi-même dans liste d'après ce qu'il te montre." };
    const r = rentrerListe(p.id, texte);
    return {
      ok: true, summary: L(`${[r.crees ? pl(r.crees, "produit ajouté", "produits ajoutés") : "", r.modifies ? pl(r.modifies, "produit changé", "produits changés") : ""].filter(Boolean).join(", ") || "Rien à changer"}.${r.refus.length ? ` ${pl(r.refus.length, "ligne laissée de côté", "lignes laissées de côté")}.` : ""}`, `${r.crees} added, ${r.modifies} changed.`),
      data: r, changes: [{ module: "catalogue", object: L("liste de produits", "product list"), summary: L(`${r.crees} ajouté(s), ${r.modifies} changé(s)`, `${r.crees} added, ${r.modifies} changed`), after: r, verified: true }],
      hint: `${r.refus.length ? "Dis-lui quelles lignes n'ont pas pu entrer et pourquoi. " : ""}${r.crees ? "Ces fiches n'ont pas encore de photo : propose-lui de les envoyer. " : ""}${r.modifies ? "Si un prix ou un nom a changé, regarde où l'ancien est encore écrit (partout.chercher)." : ""}`.trim() || undefined,
    };
  },
};

// ------------------------------------------------------------------------------------------------ ce que la loi demande sur une fiche
const infosArgs = z.object({
  produits: z.union([z.literal("tous"), z.array(cle).min(1).max(100)]),
  fabricant: z.object({ lui: z.boolean().optional(), nom: z.string().trim().max(160).optional(), adresse: z.string().trim().max(300).optional(), courriel: z.string().trim().max(160).optional(), responsableUE: z.string().trim().max(400).optional(), reference: z.string().trim().max(80).optional(), avertissements: z.string().trim().max(1200).optional() }).strict().optional(),
  contenance: z.object({ quantite: z.number().positive().max(1_000_000), unite: z.enum(UNITES) }).strict().optional(),
  seMange: z.boolean().optional(),
}).strict();
type Infos = z.infer<typeof infosArgs>;
const catalogueInfos: AgentTool<Infos> = {
  name: "catalogue.infos", module: "catalogue", kind: "write", needsProject: true, natif: true,
  description: "Ce que la loi demande sur une fiche produit : le fabricant (lui:true s'il fabrique lui-même, avec ses coordonnées), la contenance (elle donne le prix au kilo ou au litre), s'il se mange. Un ou plusieurs produits à la fois, ou « tous ». Rend ce qui manque encore.",
  args: infosArgs,
  run: (ctx, a) => {
    const p = project(ctx), tousLesSiens = listProducts(p.id), plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
    const cibles = a.produits === "tous" ? tousLesSiens : a.produits.map((x) => tousLesSiens.find((y) => y.id === x || plat(y.data.title) === plat(x)) ?? x);
    const inconnus = cibles.filter((x): x is string => typeof x === "string");
    if (inconnus.length || !cibles.length) return { ok: false, internal: true, summary: cibles.length ? `Produit introuvable : ${inconnus.join(", ")}.` : "Son catalogue est vide.", hint: `Ses produits : ${tousLesSiens.map((x) => x.data.title).join(" ; ") || "aucun"}.` };
    const c = companyOf(p.id), f = a.fabricant, { lui, nom, ...reste } = f ?? {};
    const donne = f ? Object.fromEntries(Object.entries({ ...(lui ? { fabricant: c.legalName, adresse: c.address, courriel: c.email } : {}), ...(nom ? { fabricant: nom } : {}), ...reste }).filter(([, v]) => typeof v === "string" && v)) : {};
    const faits: Change[] = [], manque: { produit: string; manque: string[] }[] = [];
    for (const x of cibles as StudioProduct[]) {
      const vide = { fabricant: "", adresse: "", courriel: "", responsableUE: "", reference: "", avertissements: "" };
      const r = updateProduct(p.id, x.id, { version: x.version, ...(f ? { securite: { ...vide, ...(x.data.securite ?? {}), ...donne } } : {}), ...(a.contenance ? { contenance: a.contenance } : {}), ...(a.seMange !== undefined ? { alimentaire: a.seMange } : {}) });
      faits.push({ module: "catalogue", object: r.data.title, summary: [f ? L("fabricant", "manufacturer") : "", a.contenance ? lignePrixUnite(r.data.price, r.data.contenance, r.data.currency) || L("contenance", "size") : "", a.seMange !== undefined ? (a.seMange ? L("se mange ou se boit", "food") : L("ne se mange pas", "not food")) : ""].filter(Boolean).join(", "), verified: true });
      const m = manquePourVendre(r.data);
      if (m.length) manque.push({ produit: r.data.title, manque: m });
    }
    return {
      ok: true, summary: L(`${pl(faits.length, "fiche complétée", "fiches complétées")}${manque.length ? ` ; il manque encore quelque chose à ${manque.length}` : ""}.`, `${faits.length} product(s) updated.`),
      data: { ...(manque.length ? { manque } : {}) }, changes: faits,
      ...(lui && manque.length ? { hint: "Ses propres coordonnées ne sont pas complètes : demande-lui ce qui manque et range-le avec activity.company, puis recommence." } : {}),
    };
  },
};

export const soiMemeTools: AgentTool[] = [publicationsGerer, imagesRetoucher, adsPack, catalogueListe, catalogueInfos];
