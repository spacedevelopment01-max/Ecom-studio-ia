import { z } from "zod";
import { id, now, one, readSnapshot, run, tx } from "../../db";
import { L } from "../../i18n-server";
import { strategyStamp } from "../../strategy-consumption";
import type { Project } from "../../projects";
import { revision } from "../revisions";
import { refusVerrou } from "../verrous";
import type { AgentTool, ToolContext, ToolResult } from "../types";
import { checkSignature, hash, key, requireThat, scoped, signed, type Target, type Restore } from "./core";
import {
  identityEdits,
  identityTarget,
  productEdit,
  productTarget,
  priceEdit,
  priceTarget,
  serviceEdit,
  serviceTarget,
} from "./offer";
import { contentEdits, contentTarget } from "./content";
import { creativeEdits, creativeTarget } from "./creative";
import { campaignEdit, campaignTarget } from "./campaign";
import { contenuEdit, contenuTarget } from "./contenu";
import { partoutTarget, refaireLesRendus } from "./partout";
import { editsDePartout, editsPartout, faitSchema, imagesPourSina, type Endroit, type Fait, type Partout } from "../partout";
import { getProduct } from "../../products/catalog";
import { enqueue } from "../../jobs";

/** Un fait change : tout ce qui l'écrivait encore à l'ancienne façon suit. Une ligne pour lui, toutes les corrections derrière. */
const partoutEdit = z.object({ kind: z.literal("partout"), fait: faitSchema, endroits: z.array(z.string().min(1).max(260)).min(1).max(80).optional() }).strict();
const demandables = [
  ...identityEdits,
  productEdit,
  priceEdit,
  serviceEdit,
  ...contentEdits,
  ...creativeEdits,
  campaignEdit,
  contenuEdit,
] as const;
/** Ce que le journal garde : les modifications ordinaires et celles que le Studio a préparées lui-même. */
const edit = z.discriminatedUnion("kind", [...demandables, ...editsDePartout]);
const proposal = z.object({ edits: z.array(z.discriminatedUnion("kind", [...demandables, partoutEdit])).min(1).max(24) }).strict();
const selection = z.object({ revisionIds: z.array(key).min(1).max(80) }).strict();
type Edit = z.infer<typeof edit>;
type Proposal = z.infer<typeof proposal>;
type Selection = z.infer<typeof selection>;
type Request = Proposal | Selection;
type Item = { edit: Edit; restore?: Restore; partout?: boolean };
function resolve(ctx: ToolContext, p: Project, e: Edit, restore?: Restore): Target {
  switch (e.kind) {
    case "brand":
    case "palette":
    case "fonts":
    case "logo":
      return identityTarget(p, e, restore);
    case "product":
      return productTarget(p, e, restore);
    case "price":
      return priceTarget(p, e, restore);
    case "service":
      return serviceTarget(p, e, restore);
    case "video":
    case "visual":
      return creativeTarget(p, e, restore);
    case "campaign":
      return campaignTarget(ctx, p, e, restore);
    case "contenu":
      return contenuTarget(p, e, restore);
    case "texte_publication":
    case "texte_article":
    case "texte_campagne":
    case "texte_publicite":
    case "texte_site":
    case "texte_theme":
      return partoutTarget(ctx, p, e, restore);
    default:
      return contentTarget(ctx, p, e, restore);
  }
}
function recover(ctx: ToolContext, revisionId: string): Item {
  const r = revision(ctx, revisionId);
  requireThat(
    r?.tool === "studio.apply",
    L(
      "Sélectionne un point de retour de cette opération dans l’historique.",
      "Choose a restore point for this operation in the history.",
    ),
  );
  const record = JSON.parse(r.before_json);
  requireThat(record.kind === "studio" && record.key === r.target);
  return { edit: edit.parse(record.edit), restore: { revisionId, previous: record.previous, afterHash: r.after_hash }, partout: !!record.partout };
}
/** Le prix annoncé partout est celui de la fiche, ou celui que cette même proposition lui donne : jamais un troisième. */
function memePrix(p: Project, fait: Fait, edits: Proposal["edits"]) {
  if (fait.quoi !== "prix" || !fait.produit) return;
  const r = getProduct(p.id, fait.produit),
    prix = [r.data.price, ...r.variants.map((v) => v.price)],
    neuf = Math.round(fait.nouveau * 100);
  const donne = edits.some(
    (e) =>
      e.kind === "price" &&
      e.productId === fait.produit &&
      (e.price !== undefined
        ? Math.round(e.price * 100) === neuf
        : prix.some((x) => x != null && Math.round((x * (10000 + Math.round((e.percent ?? 0) * 100))) / 10000) === neuf)),
  );
  requireThat(
    donne || prix.includes(neuf),
    L(
      "Le nouveau prix écrit partout doit être celui de la fiche : change-le dans la même proposition.",
      "The new price shown everywhere must match the product: change it in the same proposal.",
    ),
  );
}
/** Une ligne « partout » devient toutes ses corrections précises, relues à l'instant. */
type Images = Partout["aRefaire"];
function deplier(p: Project, edits: Proposal["edits"]): { items: Item[]; aRegarder: Endroit[]; images: Images } {
  const aRegarder: Endroit[] = [], images: Images = [];
  const items = edits.flatMap((e): Item[] => {
    if (e.kind !== "partout") return [{ edit: e }];
    memePrix(p, e.fait, edits);
    const r = editsPartout(p.id, e.fait, e.endroits);
    requireThat(!r.perdus.length, L("Un endroit a changé depuis : cherche de nouveau avec partout.chercher.", "Something changed: search again."));
    aRegarder.push(...r.aRegarder);
    images.push(...r.aRefaire);
    return r.edits.map((x) => ({ edit: edit.parse(x), partout: true }));
  });
  // Ce qui demande un coup d'œil ne bloque jamais le reste : le prix de la fiche change quand même.
  requireThat(
    items.length,
    aRegarder.length
      ? L(
          `Rien de sûr à corriger tout seul. À lire d'abord, puis à redonner dans « endroits » si c'est bien de cela qu'il s'agit : ${enClair(aRegarder)}.`,
          `Nothing safe to fix on its own. Read these first, then pass them in "endroits": ${enClair(aRegarder)}.`,
        )
      : L("L'ancienne valeur n'est plus écrite nulle part : rien à corriger.", "The old value is no longer written anywhere."),
  );
  return { items, aRegarder, images };
}
const enClair = (l: Endroit[]) => l.slice(0, 12).map((e) => `${e.cle} (${e.nom} : « ${e.extraits[0]?.avant ?? ""} », ${e.doute ?? ""})`).join(" ; ");
function prepare(ctx: ToolContext, request: Request) {
  const p = scoped(ctx),
    undo = "revisionIds" in request;
  const { items, aRegarder, images }: { items: Item[]; aRegarder: Endroit[]; images: Images } = undo ? { items: request.revisionIds.map((id) => recover(ctx, id)), aRegarder: [], images: [] } : deplier(p, request.edits);
  const keys = new Set<string>();
  const plans = items.map(({ edit, restore, partout }) => {
    const target = resolve(ctx, p, edit, restore);
    requireThat(
      !keys.has(target.key),
      L("Regroupe les retouches du même élément.", "Combine edits to the same item.") + " " + target.label,
    );
    keys.add(target.key);
    // Ce qu'il a validé ne se refait pas sans lui. Une information corrigée partout ne refait rien : il voit chaque phrase, avant et
    // après, sur la carte qu'il accepte (22 décembre 2026 : une fois ses publications validées, son nouveau prix ne pouvait plus y aller).
    const lock = partout
      ? null
      : (refusVerrou(ctx.conversationId, target.source) ??
        (target.source === "brand.save" ? refusVerrou(ctx.conversationId, "identity.choose") : null));
    requireThat(!lock, lock?.summary);
    const state = hash(target.read());
    requireThat(
      !restore || state === restore.afterHash,
      L("Cet élément a changé depuis. Aucune restauration.", "This item has changed. Nothing restored.") + " " + target.label,
    );
    requireThat(target.detail.trim(), L("Aucun changement visible à valider.", "No visible change to review."));
    return { edit, restore, partout, target, state };
  });
  const render = plans.some(({ edit: e }) => e.kind === "video" || e.kind === "visual");
  const reste = aRegarder.length ? L(`Pas encore changé, à regarder ensemble : ${[...new Set(aRegarder.map((e) => e.nom))].slice(0, 8).join(", ")}.`, `Not changed yet, to look at together: ${[...new Set(aRegarder.map((e) => e.nom))].slice(0, 8).join(", ")}.`) : "";
  // L'ancien est dessiné dans des images entières : elles ne se corrigent pas d'un clic gratuit. Il le sait avant d'accepter.
  const dessine = images.length
    ? L(
        `L'ancien reste dessiné dans ${images.length > 1 ? `${images.length} images` : "une image"} : ${images.slice(0, 6).map((x) => x.nom.replace(/^Image /, "")).join(", ")}. ${images.length > 1 ? "Elles se corrigent" : "Elle se corrige"} juste après, à un prix dit avant.`,
        `The old one is still drawn in ${images.length} image(s): ${images.slice(0, 6).map((x) => x.nom).join(", ")}. Fixed right after, at a price shown first.`,
      )
    : "";
  const itemsForReview = [
    ...plans.map(({ target: { label, detail, module, swatches, logos } }) => ({ label, detail, module, swatches, logos })),
    ...[reste, dessine].filter(Boolean).map((detail) => ({ label: "", detail, module: "", swatches: undefined, logos: undefined, note: true })),
  ];
  const lines = plans.map(({ target: t }, i) => i + 1 + ". " + t.module + " · " + t.label + "\n" + t.detail);
  const preview = [
    undo
      ? L("Restaurer uniquement cette sélection ?", "Restore only this selection?")
      : L("Appliquer ensemble ces changements dans le Studio ?", "Apply these changes together in the Studio?"),
    ...lines,
    reste,
    dessine,
    render
      ? L(
          "Les montages restent modifiables. Leurs fichiers se créent ensuite.",
          "The edits stay editable. Their files are created afterwards.",
        )
      : "",
    L(
      "Aucune publication ni dépense. Si un élément échoue, tout reste en l’état.",
      "No publishing or spending. On failure everything stays as it was.",
    ),
  ]
    .filter(Boolean)
    .join("\n\n");
  requireThat(
    preview.length <= 48000,
    L(
      "La proposition est trop longue pour une seule confirmation. Découpe-la et précise cette limite.",
      "The proposal is too long for one approval. Split it and explain the limit.",
    ),
  );
  const signature = signed(ctx, undo ? "undo" : "apply", [
    request,
    strategyStamp(p.id),
    itemsForReview,
    plans.map(({ target: t, state }) => [t.key, t.source, state, t.dependencies, t.after, t.detail, t.label]),
  ]);
  return { plans, undo, signature, preview, render, itemsForReview, aRegarder, images };
}
function review(ctx: ToolContext, request: Request) {
  return readSnapshot(() => {
    const { signature, preview, itemsForReview } = prepare(ctx, request);
    return { stateHash: signature, preview, items: itemsForReview };
  });
}
function execute(ctx: ToolContext, request: Request): ToolResult {
  return tx(() => {
    const { plans, signature, undo, render, aRegarder, images } = prepare(ctx, request);
    checkSignature(ctx, signature);
    // Seules des opérations SQLite synchrones participent à cette transaction. Tous les contrôles finaux ont lieu
    // APRÈS la dernière écriture pour détecter aussi les modifications collatérales.
    for (const { target } of plans) target.write();
    const revisions: string[] = [];
    const changes = plans.map(({ target: t, edit, restore, partout }) => {
      const after = t.read();
      requireThat(
        hash(after.value) === hash(t.after),
        L("La relecture ne correspond pas à la demande. Tout est annulé.", "Readback failed. All changes rolled back.") +
          " " +
          t.label,
      );
      if (restore) {
        requireThat(
          run(
            "UPDATE syna_revisions SET restored_at=? WHERE conversation_id=? AND id=? AND restored_at IS NULL",
            now(),
            ctx.conversationId,
            restore.revisionId,
          ).changes === 1,
        );
      } else {
        const revisionId = id();
        run(
          "INSERT INTO syna_revisions(id,conversation_id,run_id,tool,target,label,before_json,after_hash,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
          revisionId,
          ctx.conversationId,
          ctx.runId,
          "studio.apply",
          t.key,
          (t.module + " · " + t.label).slice(0, 180),
          JSON.stringify({ kind: "studio", key: t.key, edit, previous: t.before, ...(partout ? { partout: true } : {}) }),
          hash(after),
          now(),
        );
        revisions.push(revisionId);
      }
      return {
        module: t.module,
        object: t.label,
        summary: t.detail.length > 260 ? t.detail.slice(0, 256) + "…" : t.detail,
        verified: true,
      };
    });
    const sources = [...new Set(plans.map((x) => x.target.source))];
    const pendingRenders = plans.flatMap(({ edit: e }) =>
      e.kind === "visual" || e.kind === "video" ? [{ kind: e.kind, docKey: e.docKey }] : [],
    );
    return {
      ok: true,
      summary:
        (undo
          ? L("Éléments restaurés et vérifiés", "Items restored and checked")
          : L("Modifications enregistrées et vérifiées", "Changes saved and checked")) +
        " · " +
        plans.length +
        ". " +
        L("Aucune diffusion.", "Nothing published.") +
        (render ? L(" Leurs fichiers se créent à part.", " Their files are created separately.") : ""),
      data: { sources, revisions, pendingRenders, ...(aRegarder.length ? { aRegarder: aRegarder.slice(0, 20).map((e) => ({ cle: e.cle, ou: `${e.module} · ${e.nom}`, extrait: e.extraits[0]?.avant, pourquoi: e.doute })) } : {}), ...(images.length ? { imagesARefaire: imagesPourSina(images) } : {}) },
      changes,
      ...(aRegarder.length || images.length ? { hint: [images.length ? "imagesARefaire : l'ancien est encore dessiné dans ces images. Propose tout de suite de les corriger : images.corriger avec ces fichiers et ces textes, sa carte donne le prix." : "", !aRegarder.length ? "" : "aRegarder : ces endroits portent encore l'ancienne valeur et n'ont pas changé. Lis chaque extrait : si c'est bien de cela qu'il parle, propose-les tout de suite avec une ligne {kind:\"partout\", fait, endroits:[leurs clés]} ; sinon laisse-les, et dis-lui en une phrase ce que tu as laissé et pourquoi."].filter(Boolean).join(" ") } : {}),
    };
  });
}
/**
 * Quand un fait a été corrigé partout, les visuels et les vidéos sont refaits d'eux-mêmes, sur place et sans IA : la
 * publicité ne garde pas l'ancien prix en image. Un rendu raté se dit, il n'annule rien.
 */
async function refaire(ctx: ToolContext, r: ToolResult): Promise<ToolResult | null> {
  const rendus = (r.data as { pendingRenders?: { kind: string; docKey: string }[] } | undefined)?.pendingRenders ?? [];
  if (!rendus.length) return null;
  const p = scoped(ctx),
    jobs: string[] = [];
  const { faits, rates } = await refaireLesRendus(p, ctx.user.id, rendus.filter((x) => x.kind === "visual").map((x) => x.docKey));
  for (const v of rendus.filter((x) => x.kind === "video")) {
    const cur = one<{ id: string }>("SELECT id FROM video_documents WHERE project_id=? AND doc_key=? ORDER BY version DESC LIMIT 1", p.id, v.docKey);
    if (cur)
      jobs.push(
        enqueue({
          userId: p.userId,
          projectId: p.id,
          type: "video.v2.render",
          label: L("Vidéo mise à jour", "Video update"),
          payload: { projectId: p.id, docKey: v.docKey, expectedVersionId: cur.id, costCapMicro: 0 },
          maxAttempts: 1,
        }).id,
      );
  }
  return {
    ...r,
    summary:
      r.summary.replace(L(" Leurs fichiers se créent à part.", " Their files are created separately."), "") +
      (faits ? L(` ${faits} visuel${faits > 1 ? "s refaits" : " refait"}.`, ` ${faits} image(s) redone.`) : "") +
      (rates ? L(` ${rates} visuel${rates > 1 ? "s" : ""} à refaire depuis son onglet.`, ` ${rates} image(s) to redo from their tab.`) : "") +
      (jobs.length ? L(" La vidéo se refait en arrière-plan.", " The video is re-rendering in the background.") : ""),
    data: { ...(r.data as object), pendingRenders: [], visuelsRefaits: faits, visuelsRates: rates },
    ...(jobs.length ? { jobs } : {}),
  };
}
const apply: AgentTool<Proposal> = {
  name: "studio.apply",
  module: "projet",
  kind: "write",
  needsProject: true,
  sensitive: true,
  args: proposal,
  review,
  description:
    "Une carte, puis tout ou rien. Marque, fiches, prix (price en devise ou percent sur la fiche et ses variantes, variantIds pour cibler les seules variantes choisies), prestations, textes de sections, articles, brouillons sociaux, calendrier manuel, fichiers, visuels, vidéos, campagnes. Cibles explicites. Aucune diffusion. Relire avant studio.render.",
  confirmationState: (ctx, a) => readSnapshot(() => prepare(ctx, a).signature),
  preview: (ctx, a) => readSnapshot(() => prepare(ctx, a).preview),
  run: execute,
  apres: (ctx, a, r) => (a.edits.some((e) => e.kind === "partout") ? refaire(ctx, r) : Promise.resolve(null)),
};
/** Ces points de retour viennent-ils d'une correction « partout » ? */
const retourDePartout = (ctx: ToolContext, a: Selection) =>
  a.revisionIds.some((x) =>
    one("SELECT 1 FROM syna_revisions WHERE conversation_id=? AND id=? AND json_extract(before_json,'$.partout')=1", ctx.conversationId, x),
  );
const undo: AgentTool<Selection> = {
  name: "studio.undo",
  module: "projet",
  kind: "write",
  needsProject: true,
  sensitive: true,
  args: selection,
  review,
  description:
    "Restaure ensemble les seules révisions studio.apply choisies dans project.history, si elles sont encore intactes.",
  confirmationState: (ctx, a) => readSnapshot(() => prepare(ctx, a).signature),
  preview: (ctx, a) => readSnapshot(() => prepare(ctx, a).preview),
  run: execute,
  // Annuler une correction faite partout refait aussi ses visuels : ils redisent ce que dit le texte.
  apres: (ctx, a, r) => (retourDePartout(ctx, a) ? refaire(ctx, r) : Promise.resolve(null)),
};
const preview: AgentTool<Proposal> = {
  name: "studio.preview",
  module: "projet",
  kind: "read",
  needsProject: true,
  args: proposal,
  description: "Simulation des modifications groupées de studio.apply, sans écriture ni réservation.",
  run: (ctx, a) =>
    readSnapshot(() => {
      const plan = prepare(ctx, a);
      return {
        ok: true,
        summary: L("Simulation uniquement. Rien n’a été modifié.", "Preview only. Nothing changed."),
        data: { preview: plan.preview },
      };
    }),
};
export const studioActions = [apply, undo, preview];
