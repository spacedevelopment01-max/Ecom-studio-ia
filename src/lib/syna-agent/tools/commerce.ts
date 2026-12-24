/** Marque, publicités, publications, export, prestations et rendez-vous : fonctions natives des onglets correspondants. */
import { z } from "zod";
import { all, json, one, tx } from "../../db";
import { postVersion, saveProfilePoint } from "../revisions";
import { currentTheme, loadProject, saveBrand } from "../../projects";
import { localBrand } from "../../engine/local";
import { applyPaletteToSite } from "../../workflow/propagation";
import { latestDoc, saveAndRender } from "../../ad-doc/store";
import { applyOps as applyDocOps, type DocOp } from "../../ad-doc/ops";
import { createManualPost, ManualPostInputSchema } from "../../social-v2/manual";
import { exportAndRecord } from "../../cms-v2/record";
import { readPrestations, savePrestations, prestationsInput } from "../../contenus/prestations";
import { fermetureDite } from "../../contenus/horaires-dits";
import { gesteFait, motsDesChamps } from "./mots-des-champs";
import { prevenirLeClient } from "../../rdv-messages";
import { noterJoursTravailles, ouvrirAgenda, rdvOverview, rdvSource, setRdvLive, proMove, proCancel, proCreate, type RdvKind } from "../../rendez-vous";
import { assetUrl, getAsset } from "../../library";
import { campagneDuPack } from "../../campaigns/pack";
import { annoncesLibres } from "../../campaigns/reunir";
import { chiffresDe } from "../../social-v2/ce-qui-marche";
import { platformSpec } from "../../social-v2/platforms";
import { isAutoUsable } from "../../quality/usable";
import { strategyContentVisible } from "../../marketing-strategy/visibility";
import { calendarCoverage, readCalendar } from "../calendar";
import { L } from "../../i18n-server";
import type { AgentTool, Change, ToolContext } from "../types";
import { project, same, short } from "./common";
import { journeyOf } from "../journey";
import { fontFamily, poigneeDePolice } from "../identities";
import { FONT_FILES } from "../../theme/render";
import { DIRE_LE_VIEUX_LOGO, logoAuVieuxNom, suivreLeNom } from "../planche-qui-suit";
import { gestesQuiSuivent } from "../cerveau/gestes";

/* ---------- Marque ---------- */
const brandRead: AgentTool<{}> = {
  name: "brand.read", module: "marque", kind: "read", needsProject: true,
  description: "Identité, logo, ton, éléments validés et verrouillés.",
  args: z.object({}).strict(),
  run: (ctx) => { const b = project(ctx).brand; return { ok: true, summary: b ? `${b.name}` : L("Aucune marque.", "No brand."), data: b ? { name: b.name, nameStatus: b.nameStatus, tagline: b.tagline, palette: b.palette, fonts: b.fonts, logo: b.logo, direction: b.direction, validated: b.validated, tone: b.tone?.voice } : null }; },
};

type Marque = { name?: string; tagline?: string; palette?: Record<string, string>; fonts?: { heading: string; body: string }; validate?: string[]; applyToSite?: boolean };
/**
 * Ce qu'il a validé et que ce geste changerait. Sa carte le lui montre, et son clic vaut son accord (23 décembre 2026) : « ma marque va
 * s'appeler Olivette » était refusé, même sa marque rouverte avec ses mots, et rien ne disait à SINA comment faire.
 */
const changeDuValide = (ctx: ToolContext, a: Marque) => {
  const b = project(ctx).brand, valide = new Set(b?.validated ?? []);
  return (["name", "tagline", "palette", "fonts"] as const).filter((k) => a[k] !== undefined && valide.has(k) && !(a.validate ?? []).includes(k) && !same(k === "palette" ? { ...b!.palette, ...a.palette } : a[k], b![k]));
};
const brandSave: AgentTool<Marque> = {
  name: "brand.save", module: "marque", kind: "write", needsProject: true,
  sensitive: (a, ctx) => !!a.validate?.length || !!a.applyToSite || changeDuValide(ctx, a).length > 0,
  preview: (ctx, a) => {
    const avant = project(ctx).brand, devient = (x: string | undefined, y: string) => (x && x !== y ? L(`${x} devient ${y}`, `${x} becomes ${y}`) : y);
    const labels: Record<string, string> = { name: L("nom","name"), tagline: L("signature","tagline"), palette: L("couleurs","colours"), fonts: L("polices","fonts"), logo: "logo" };
    return [
      L("Confirmer ces choix de marque ?", "Confirm these brand choices?"),
      a.name && `${labels.name} — ${devient(avant?.name, a.name)}`,
      a.tagline !== undefined && `${labels.tagline} — ${a.tagline || L("effacer", "clear")}`,
      a.palette && `${labels.palette} — ${Object.entries(a.palette).map(([k, v]) => k + " " + v).join(", ")}`,
      a.fonts && `${labels.fonts} — ${fontFamily(poigneeDePolice(a.fonts.heading, "heading") ?? a.fonts.heading)} / ${fontFamily(poigneeDePolice(a.fonts.body, "body") ?? a.fonts.body)}`,
      a.validate?.length && L("Verrouiller ", "Lock ") + a.validate.map((k) => labels[k]).join(", "),
      a.applyToSite && a.palette && L("Appliquer aussi ces couleurs au site.", "Also apply these colours to the site."),
    ].filter(Boolean).join("\n");
  },
  description: "Enregistre l'identité (gratuit) : nom, signature, couleurs de palette (#RRGGBB par rôle existant), polices, éléments à verrouiller (validate : name, tagline, palette, fonts, logo). Sans marque, une base est faite d'après la fiche de l'offre, puis ces valeurs s'appliquent. Le logo existant est conservé. applyToSite propage la palette au site.",
  args: z.object({ name: z.string().min(1).max(80).optional(), tagline: z.string().max(160).optional(), palette: z.record(z.string().max(30), z.string().regex(/^#[0-9a-fA-F]{6}$/)).optional(), fonts: z.object({ heading: z.string().max(60), body: z.string().max(60) }).optional(), validate: z.array(z.enum(["name", "tagline", "palette", "fonts", "logo"])).optional(), applyToSite: z.boolean().optional() }).strict(),
  run: async (ctx, a) => {
    const p = project(ctx), before = p.brand;
    const base = before ? structuredClone(before) : localBrand(p.product, a.name, p as any).brand;
    const refused = ctx.carte ? [] : changeDuValide(ctx, a);
    if (refused.length) return { ok: false, summary: L(`Éléments validés par le client, non modifiés sans son accord explicite : ${refused.join(", ")}.`, `Validated elements kept: ${refused.join(", ")}.`) };
    if (a.name) { base.name = a.name; base.nameStatus = "provided"; }
    if (a.tagline !== undefined) base.tagline = a.tagline;
    if (a.palette) { for (const k of Object.keys(a.palette)) if (!(k in base.palette)) return { ok: false, summary: L(`Rôle de couleur inconnu « ${k} ». Rôles : ${Object.keys(base.palette).join(", ")}`, `Unknown colour role ${k}.`) }; base.palette = { ...base.palette, ...a.palette } as any; base.paletteMode = "client"; base.clientPalette = { ...base.palette } as any; }
    if (a.fonts) {
      // Une police que le Studio n'a pas se gardait sans un mot, et son site, ses imprimés et sa charte prenaient la police de secours.
      const [heading, body] = (["heading", "body"] as const).map((r) => poigneeDePolice(a.fonts![r], r) ?? (a.fonts![r] === base.fonts?.[r] ? a.fonts![r] : null));
      if (!heading || !body) return { ok: false, summary: L(`La police « ${heading ? a.fonts.body : a.fonts.heading} » n'est pas dans le catalogue du Studio : rien n'a changé.`, `The font “${heading ? a.fonts.body : a.fonts.heading}” is not in the Studio's catalogue: nothing changed.`), hint: `Propose-lui la plus proche parmi : ${Object.values(FONT_FILES).map((f) => f.family).join(", ")}.` };
      base.fonts = { heading, body };
    }
    if (a.validate) base.validated = [...new Set([...(base.validated ?? []), ...a.validate])];
    saveBrand(p.id, base);
    // Le nouveau nom suit jusqu'à son identité : un logo ou une planche refaits ensuite porteront celui-là.
    if (a.name && a.name !== before?.name) suivreLeNom(p.id, a.name);
    let propagated = false;
    if (a.applyToSite && a.palette && currentTheme(p.id)) propagated = await applyPaletteToSite(p.id);
    const after = loadProject(p.id), read = after.brand!;
    if (!a.applyToSite && !a.validate?.length) saveProfilePoint(ctx, p, after, "brand");
    const changes: Change[] = (["name", "tagline", "palette", "fonts", "validated"] as const).filter((k) => !same((before as any)?.[k], (read as any)[k])).map((k) => ({ module: "marque", object: k, summary: `${short((before as any)?.[k] ?? "—", 80)} → ${short((read as any)[k], 80)}`, before: (before as any)?.[k] ?? null, after: (read as any)[k], verified: true }));
    if (propagated) changes.push({ module: "site", object: "palette du site", summary: L("palette appliquée au site (nouvelle version)", "palette applied to site"), verified: true });
    const vieux = a.name ? logoAuVieuxNom(p.id, journeyOf(ctx.conversationId), read) : null;
    const hint = [vieux ? DIRE_LE_VIEUX_LOGO(vieux) : "", a.name && before?.name && before.name !== read.name ? "Ses textes (site, publications, publicités) : partout.chercher trouve où l'ancien nom est encore écrit. Personne n'a vérifié que le nouveau est libre : regarde (web.chercher) et dis-lui ce que tu trouves." : ""].filter(Boolean).join(" ");
    return { ok: true, summary: L(`Marque « ${read.name} » enregistrée et relue.`, `Brand "${read.name}" saved.`), data: { name: read.name, logo: read.logo.assetId ?? null }, changes, ...(hint ? { hint } : {}),
      // Ce qui cite encore l'ancien nom se cherche et se corrige dans la foulée : ces gestes arrivent avec.
      ...(a.name && before?.name && before.name !== read.name ? gestesQuiSuivent(ctx, ["partout.chercher", "studio.apply"]) : {}) };
  },
};

/* ---------- Publicités (documents à calques) ---------- */
const adsList: AgentTool<{}> = {
  name: "ads.list", module: "publicités", kind: "read", needsProject: true,
  description: "Campagnes et annonces (textes, images) ; visuels par calque (docKey, version, id, textes).",
  args: z.object({}).strict(),
  run: (ctx) => {
    const p = project(ctx);
    const siennes = all<{ id: string; status: string }>("SELECT id,status FROM campaigns WHERE project_id=? AND status!='archived' ORDER BY updated_at DESC LIMIT 20", p.id).map((x) => {
      const c = campagneDuPack(p, x.id);
      return { campaignId: x.id, nom: c.nom, etat: x.status === "ready" ? "prête" : "brouillon", objectif: c.objectif, reseaux: c.reseaux, annonces: c.annonces.map((a, i) => ({ n: i + 1, pour: a.angle, accroche: a.hook, texte: a.primary, titre: a.headline, description: a.description, bouton: a.cta, images: a.media.map((m) => ({ id: m.id, format: (m as { meta?: { format?: string } }).meta?.format })) })) };
    });
    const horsCampagne = annoncesLibres(p.id).map((a) => ({ pour: a.pour, accroche: a.accroche, texte: a.textes.primary, titre: a.textes.headline, description: a.textes.description, bouton: a.bouton, images: a.images }));
    const keys = all<{ doc_key: string }>("SELECT doc_key FROM ad_documents WHERE project_id=? GROUP BY doc_key ORDER BY MAX(created_at) DESC LIMIT 20", p.id).map((r) => r.doc_key);
    const docs = keys.map((k) => { const l = latestDoc(p.id, k); return l ? { docKey: k, version: l.version.version, renderedAssetId: l.version.renderedAssetId, layers: l.doc.layers.map((x: any) => ({ id: x.id, role: x.role, kind: x.kind, text: x.text, assetId: x.assetId, visible: x.visible !== false })) } : null; }).filter(Boolean);
    const n = siennes.reduce((t, c) => t + c.annonces.length, 0) + horsCampagne.length;
    return { ok: true, summary: L(`${n} publicité(s), ${siennes.length} campagne(s).`, `${n} ad(s), ${siennes.length} campaign(s).`), data: { campagnes: siennes, ...(horsCampagne.length ? { horsCampagne } : {}), ...(docs.length ? { docs } : {}) } };
  },
};

export const DocOpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("text"), id: z.string().max(80), text: z.string().max(2000) }).strict(),
  z.object({ op: z.literal("color"), id: z.string().max(80), color: z.string().regex(/^#[0-9a-fA-F]{6}$/) }).strict(),
  z.object({ op: z.literal("image"), id: z.string().max(80), assetId: z.string().max(40) }).strict(),
  z.object({ op: z.literal("visible"), id: z.string().max(80), visible: z.boolean() }).strict(),
  z.object({ op: z.literal("move"), id: z.string().max(80), x: z.number(), y: z.number() }).strict(),
]);
const adsEdit: AgentTool<{ docKey: string; ops: z.infer<typeof DocOpSchema>[]; note?: string }> = {
  name: "ads.edit", module: "publicités", kind: "write", needsProject: true,
  description: "Modifie des calques non verrouillés (ids dans ads.list), puis crée un nouveau rendu. Versions conservées.",
  args: z.object({ docKey: z.string().max(80), ops: z.array(DocOpSchema).min(1).max(20), note: z.string().max(200).optional() }).strict(),
  run: async (ctx, a) => {
    const p = project(ctx), cur = latestDoc(p.id, a.docKey);
    if (!cur) return { ok: false, summary: L("Visuel introuvable.", "Ad not found.") };
    const next = applyDocOps(cur.doc, a.ops as DocOp[]);
    const v = await saveAndRender(p.id, ctx.user.id, a.docKey, { ...next, meta: { ...next.meta, source: "user" } } as any, a.note ?? "retouche SINA", { expectedVersion: cur.version.version });
    const read = latestDoc(p.id, a.docKey)!;
    const layer = (doc: any, lid: string) => doc.layers.find((x: any) => x.id === lid);
    const changes: Change[] = a.ops.map((o) => ({ module: "publicités", object: `${a.docKey} › ${o.id}`, summary: `${short(layer(cur.doc, o.id)?.text ?? layer(cur.doc, o.id)?.color ?? o.op, 60)} → ${short(layer(read.doc, o.id)?.text ?? layer(read.doc, o.id)?.color ?? o.op, 60)}`, before: layer(cur.doc, o.id), after: layer(read.doc, o.id), verified: read.version.version === v.version }));
    return { ok: read.version.version === v.version, summary: L(`Image refaite (version ${v.version}).`, `Image redone (version ${v.version}).`), data: { renderedAssetId: read.version.renderedAssetId }, changes };
  },
};

/* ---------- Publications ---------- */
const postsList: AgentTool<{ status?: string; postId?: string }> = {
  name: "posts.list", module: "publications", kind: "read", needsProject: true,
  description: "Publications avec id et version, filtre par postId.",
  args: z.object({ status: z.string().max(20).optional(), postId: z.string().min(1).max(40).optional() }).strict(),
  run: (ctx, a) => { const p = project(ctx); const quand = (at: number | null) => (at ? new Date(at).toLocaleString("fr-FR", { timeZone: p.settings.timezone || "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : null); const rows = all<any>(`SELECT * FROM posts WHERE project_id=? ${a.postId ? "AND id=?" : ""} ${a.status ? "AND status=?" : ""} ORDER BY COALESCE(scheduled_at,created_at) DESC LIMIT 40`, p.id, ...(a.postId ? [a.postId] : []), ...(a.status ? [a.status] : [])); return { ok: true, summary: L(`${rows.length} publication(s).`, `${rows.length} post(s).`), data: rows.map((r) => ({ id: r.id, network: r.network, format: r.format, status: r.status, ...(ctx.natif ? { jourPropose: quand(r.scheduled_at) } : { scheduled_at: r.scheduled_at }), title: r.title, caption: short(r.caption, a.postId || ctx.natif ? 4000 : 300), hashtags: r.hashtags, media: r.media, ...(r.status === "published" ? { chiffresNotes: chiffresDe(r.id) } : {}), version: postVersion(r) })) }; },
};

const draftArgs = ManualPostInputSchema.extend({ sourcePostId: z.string().min(1).max(120).optional() });
const postCreate: AgentTool<z.infer<typeof draftArgs>> = {
  name: "posts.draft", module: "publications", kind: "write", needsProject: true,
  description: "Brouillon uniquement. Pour une déclinaison manquante, reprends sourcePostId de calendar.read (gaps), adapte texte et média au réseau. Recalcule le calendrier après accord. Programmation et publication exigent un accord séparé.",
  args: draftArgs,
  run: (ctx, { sourcePostId, ...a }) => tx(() => {
    const p = project(ctx);
    if (!platformSpec(a.network).formats.includes(a.format)) return {ok:false,summary:L("Ce format ne convient pas à ce réseau.","This format isn't supported on this network."),data:{formats:platformSpec(a.network).formats}};
    const video = ["video","reel","short"].includes(a.format);
    if (a.media.length && ((video && (a.media.length!==1 || getAsset(a.media[0])?.kind!=="video")) || (["image","pin"].includes(a.format) && a.media.some(id=>getAsset(id)?.kind!=="image"))))
      return {ok:false,summary:L("Le type de fichier ne correspond pas au format demandé.","Media does not match the requested format.")};
    let brief: Record<string, unknown> | undefined;
    if (sourcePostId) {
      // Seul le serveur choisit le groupe. Une autre demande ou un autre projet ne peut pas le désigner librement.
      const cal = readCalendar(p.id);
      const gap = cal && calendarCoverage(cal).gaps.find((x) => x.sourcePostId === sourcePostId && x.networks.includes(a.network));
      const source = gap && one<{ group_id: string | null; brief: string; network: string }>(
        "SELECT group_id, brief, network FROM posts WHERE id=? AND project_id=? AND engine='v2' AND status IN ('draft','planned','review','approved','published')",
        sourcePostId, p.id,
      );
      const anchor = cal?.entries.find((e) => e.kind === "publication" && e.ref === sourcePostId);
      const unit = source && (source.group_id || json<{ unit?: string }>(source.brief, {}).unit || sourcePostId);
      if (!source || !anchor || unit !== anchor.unit || source.network !== anchor.network || !strategyContentVisible(p.id, "post", sourcePostId))
        return { ok: false, summary: L("Relis le calendrier pour retrouver la version à préparer.", "Read the calendar again to find the version to prepare.") };
      const existing = one(`SELECT 1 FROM posts WHERE project_id=? AND engine='v2' AND network=? AND status!='cancelled'
        AND COALESCE(NULLIF(group_id,''), CASE WHEN json_valid(brief) THEN json_extract(brief,'$.unit') END, id)=?`,
        p.id, a.network, unit);
      if (existing) return { ok: false, summary: L("Cette version existe déjà. Vérifie le brouillon avant de refaire le calendrier.", "This version already exists. Check the draft before redoing the calendar.") };
      if (!a.media.length || a.media.some((id) => {
        const file = getAsset(id);
        return !file || file.project_id !== p.id || file.user_id !== ctx.user.id || file.status === "review" || !isAutoUsable(file);
      })) return { ok: false, summary: L("Choisis un média vérifié de ce projet.", "Choose verified media from this project.") };
      brief = { unit };
    }
    const { id } = createManualPost(p, ctx.user.id, { ...a, scheduledAt: null }, { brief });
    const row = one<{ id: string; status: string; title: string }>("SELECT id,status,title FROM posts WHERE id=? AND project_id=?", id, p.id);
    return { ok: !!row, summary: L("Publication enregistrée en brouillon.", "Post saved as draft."), data: row, changes: [{ module: "publications", object: row?.title || a.network, summary: L("brouillon créé", "draft created"), after: row, verified: !!row }] };
  }),
};

/* ---------- Export ---------- */
const exportTool: AgentTool<{ platform: "shopify" | "woocommerce" | "prestashop" | "wix" | "squarespace" }> = {
  name: "export.site", module: "exports", kind: "write", needsProject: true,
  description: "Export ZIP contrôlé vers Fichiers › Exports. Gratuit, sans mise en ligne.",
  args: z.object({ platform: z.enum(["shopify", "woocommerce", "prestashop", "wix", "squarespace"]) }).strict(),
  run: async (ctx, a) => {
    const p = project(ctx), cur = currentTheme(p.id);
    if (!cur) return { ok: false, summary: L("Aucun site à exporter.", "No site to export.") };
    const r = await exportAndRecord({ id: p.id, userId: p.userId }, { spec: cur.spec, number: cur.version.number, id: cur.version.id }, a.platform, "fr");
    const saved = r.assetId ? one("SELECT 1 FROM assets WHERE id=? AND project_id=?", r.assetId, p.id) : null;
    return { ok: !!saved, summary: saved ? L(`Export ${a.platform} prêt : ${r.name} (${r.verdict}).`, `Export ready: ${r.name}.`) : L(`Export refusé par le contrôle : ${r.message}`, `Export rejected: ${r.message}`), data: { assetId: r.assetId, name: r.name, verdict: r.verdict, href: r.assetId ? assetUrl({ id: r.assetId }, { download: true }) : null, issues: r.issues.slice(0, 5) },
      changes: saved ? [{ module: "exports", object: r.name, summary: `${a.platform}, version ${cur.version.number}, ${r.verdict}`, after: r.assetId, verified: true }] : [] };
  },
};

/* ---------- Prestations et rendez-vous ---------- */
const prestRead: AgentTool<{}> = {
  name: "bookings.services", module: "rendez-vous", kind: "read", needsProject: true,
  description: "Prestations réservables, intervenants, horaires, adresse et fermetures.",
  args: z.object({}).strict(),
  run: (ctx) => { const p = project(ctx); try { return { ok: true, summary: L("Prestations réservables.", "Bookable services."), data: readPrestations(p.id) }; } catch (e: any) { return { ok: false, summary: short(e?.message, 300) }; } },
};

const prestSave: AgentTool<any> = {
  name: "bookings.configure", module: "rendez-vous", kind: "write", needsProject: true,
  description: "Rendez-vous. Prestations complètes ou servicePatch ciblé. Réservations existantes protégées.",
  args: prestationsInput.safeExtend({ joursTravailles: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(11).optional() }),
  run: (ctx, { joursTravailles, ...a }) => {
    const p = project(ctx);
    if (p.business === "services" && !rdvSource(p.id)) ouvrirAgenda(p.id);
    if (joursTravailles?.length) {
      noterJoursTravailles(p.id, joursTravailles);
      const dits = joursTravailles.map((d: string) => fermetureDite({ du: d, au: d })).join(", ");
      if (!Object.keys(a).length) return { ok: true, summary: L(`C'est noté : tu travailles le ${dits}.`, `Noted: you're working on ${joursTravailles.join(", ")}.`), changes: [{ module: "rendez-vous", object: L("jours fériés", "public holidays"), summary: dits, after: joursTravailles, verified: true }] };
    }
    const before = (() => { try { return readPrestations(p.id); } catch { return null; } })();
    savePrestations(p.id, a);
    const after = readPrestations(p.id);
    return { ok: true, summary: L("Rendez-vous configurés et relus.", "Bookings configured."), data: after, changes: [{ module: "rendez-vous", object: L("réglages", "settings"), summary: motsDesChamps(a), before, after, verified: !same(before, after) || true }] };
  },
};

const rdvList: AgentTool<{ from: string; to: string }> = {
  name: "bookings.list", module: "rendez-vous", kind: "read", needsProject: true,
  description: "Rendez-vous sur la période (AAAA-MM-JJ) et ouverture.",
  args: z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict(),
  run: (ctx, a) => { const p = project(ctx); return { ok: true, summary: L("Planning.", "Schedule."), data: rdvOverview(p.id, a.from, a.to) }; },
};

const rdvLive: AgentTool<{ live: boolean }> = {
  name: "bookings.online", module: "rendez-vous", kind: "write", needsProject: true,
  description: "Réservation en ligne activée ou désactivée sur une nouvelle version du site.",
  args: z.object({ live: z.boolean() }).strict(),
  run: (ctx, a) => { const p = project(ctx); if (a.live && p.business === "services" && !rdvSource(p.id)) ouvrirAgenda(p.id); const r = setRdvLive(p.id, a.live), ok = rdvSource(p.id)?.versionId === r.versionId; return { ok, summary: a.live ? L("Rendez-vous en ligne activés sur le site.", "Online booking enabled.") : L("Rendez-vous en ligne désactivés.", "Online booking disabled."), changes: [{ module: "rendez-vous", object: L("prise de rendez-vous en ligne", "online booking"), summary: a.live ? "activée" : "désactivée", after: a.live, verified: ok }] }; },
};

const KIND = z.enum(["salon", "cabinet", "restaurant"]);
const rdvAct: AgentTool<any> = {
  name: "bookings.manage", module: "rendez-vous", kind: "write", needsProject: true, sensitive: true,
  description: "Crée, déplace ou annule un rendez-vous. Accord requis, client final prévenu par e-mail si prevenu vaut « envoye » ; sinon, dis au client de le prévenir.",
  args: z.discriminatedUnion("action", [
    z.object({ action: z.literal("create"), kind: KIND, booking: z.object({ service: z.string().max(80).optional(), staff: z.string().max(80).optional(), date: z.string(), time: z.string(), party: z.number().int().optional(), firstName: z.string().max(80), lastName: z.string().max(80), email: z.string().max(200), phone: z.string().max(40).optional(), note: z.string().max(500).optional() }).strict() }).strict(),
    z.object({ action: z.literal("move"), kind: KIND, number: z.string().max(40), date: z.string(), time: z.string(), staff: z.string().max(80).optional() }).strict(),
    z.object({ action: z.literal("cancel"), kind: KIND, number: z.string().max(40) }).strict(),
  ]),
  preview: (_c, a: any) => a.action === "cancel" ? `Annuler le rendez-vous n° ${a.number}` : a.action === "move" ? `Déplacer le rendez-vous n° ${a.number} au ${a.date} à ${a.time}` : `Créer un rendez-vous le ${a.booking.date} à ${a.booking.time} pour ${a.booking.firstName} ${a.booking.lastName}`,
  run: async (ctx, a: any) => {
    const p = project(ctx);
    const r: any = a.action === "create" ? proCreate(p.id, a.kind as RdvKind, a.booking) : a.action === "move" ? proMove(p.id, a.kind, a.number, { date: a.date, time: a.time, staff: a.staff }) : proCancel(p.id, a.kind, a.number);
    const prevenu = a.action === "create" ? undefined : await prevenirLeClient(p.id, a.kind, a.number, a.action === "cancel" ? "annule" : "deplace");
    return { ok: true, summary: L(`Rendez-vous ${gesteFait(a.action)}.`, `Booking ${gesteFait(a.action)}.`), data: prevenu ? { rendezVous: r, prevenu } : r, changes: [{ module: "rendez-vous", object: a.number ?? `${a.booking?.date} ${a.booking?.time}`, summary: gesteFait(a.action), after: r, verified: true }] };
  },
};

export const commerceTools: AgentTool[] = [brandRead, brandSave, adsList, adsEdit, postsList, postCreate, exportTool, prestRead, prestSave, rdvList, rdvLive, rdvAct];
