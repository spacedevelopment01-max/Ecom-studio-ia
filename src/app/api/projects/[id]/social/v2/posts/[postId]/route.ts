import { EditorialSchema } from "@/lib/social-v2/creative-contract";
import { z } from "zod";
import { HttpError } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { all, now, one, run } from "@/lib/db";
import { enqueue } from "@/lib/jobs";
import { L } from "@/lib/i18n-server";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import type { Project } from "@/lib/projects";
import { approve, deletePostV2, duplicatePostV2, editPostV2 } from "@/lib/social-v2/engine";
import { PLATFORMS, platformSpec } from "@/lib/social-v2/platforms";
import { attemptsOf, confirmUncertain, schedulePosts, unschedule } from "@/lib/social-v2/scheduler";
import { checkPost } from "@/lib/social-v2/quality";
import { annulerPubliee, copierPourReseau, marquerPubliee, poserLaMention, prixRelu, remettrePublication, remplacerProduit, retirerPublication } from "@/lib/social-v2/soi-meme";
import { publicationsHorsAngle } from "@/lib/marketing-strategy";
import { noterChiffres } from "@/lib/social-v2/ce-qui-marche";
import { postViewV2 } from "@/lib/social-v2/view";

export const runtime = "nodejs";
type PostCtx = Ctx<{ id: string; postId: string }>;

function view(p: Project, postId: string) {
  const r = one<any>("SELECT p.*, c.name AS connection_name FROM posts p LEFT JOIN connections c ON c.id = p.connection_id WHERE p.id = ? AND p.project_id = ?", postId, p.id);
  if (!r) throw new HttpError(404, L("Publication introuvable.", "Post not found."));
  // Variantes du même contenu éditorial (un réseau chacune) : visibles avant publication, avec ce qui les bloque.
  const variants = r.group_id
    ? all<any>("SELECT id, network, format, status FROM posts WHERE project_id = ? AND group_id = ? AND id != ? ORDER BY network", p.id, r.group_id, postId).map((x) => ({ id: x.id, network: x.network, label: platformSpec(x.network).label, format: x.format, status: x.status, blocking: checkPost(p, x.id).blocking }))
    : [];
  return { post: postViewV2(p, r, { gate: true, horsAngle: publicationsHorsAngle(p.id, postId) }), attempts: attemptsOf(postId), platform: platformSpec(r.network), variants };
}

export const GET = handle(async (_req: Request, ctx: PostCtx) => {
  const { project: p } = await projectFromCtx(ctx as Ctx);
  return ok(view(p, (await ctx.params).postId));
});

/** Modification manuelle (gratuite) : texte, hashtags, lien, médias (ordre), date (`null` : plus de jour), réseau, compte. */
export const PATCH = handle(async (req: Request, ctx: PostCtx) => {
  const { project: p } = await projectFromCtx(ctx as Ctx);
  const { postId } = await ctx.params;
  const b = await body(req, z.object({ title: z.string().max(200).optional(), caption: z.string().max(12000).optional(), editorial:EditorialSchema.optional(), hashtags: z.string().max(500).optional(), link: z.string().max(500).nullable().optional(), media: z.array(z.string().max(40)).max(10).optional(), scheduledAt: z.number().nullable().optional(), network: z.enum(PLATFORMS).optional(), connectionId: z.string().max(40).nullable().optional() }));
  try {
    const r = editPostV2(p, postId, b);
    return ok({ ...view(p, postId), reapproval: r.reapproval });
  } catch (e) {
    throw new HttpError(409, (e as Error).message);
  }
});

export const POST = handle(async (req: Request, ctx: PostCtx) => {
  const { user, project: p } = await projectFromCtx(ctx as Ctx);
  const { postId } = await ctx.params;
  const b = await body(req, z.object({ action: z.enum(["approve", "schedule", "unschedule", "duplicate", "duplicate_format", "delete", "publish_now", "confirm_uncertain", "publiee", "annuler_publiee", "copier_reseau", "prix_relu", "remplacer_produit", "mention", "retirer", "remettre", "chiffres"]), vues: z.number().nullable().optional(), reactions: z.number().nullable().optional(), clics: z.number().nullable().optional(), network: z.enum(PLATFORMS).optional(), lien: z.string().trim().max(500).optional(), ancien: z.string().max(160).optional(), par: z.string().max(160).nullable().optional(), aspect: z.enum(["1:1", "4:5", "9:16", "16:9"]).optional(), published: z.boolean().optional(), url: z.string().url().max(500).optional() }));
  if (!one("SELECT 1 FROM posts WHERE id = ? AND project_id = ?", postId, p.id)) throw new HttpError(404, L("Publication introuvable.", "Post not found."));
  try {
    switch (b.action) {
      case "approve": {
        const r = approve(p, [postId], user.id, { regarde: true });
        if (r.refused.length) throw new Error(r.refused[0].reason);
        break;
      }
      case "schedule": {
        requirePlan(user, p.id);
        const r = schedulePosts([postId], (pid) => checkPost(p, pid));
        if (r.refused.length) throw new Error(r.refused[0].reason);
        break;
      }
      case "unschedule":
        unschedule([postId]);
        break;
      case "duplicate":
        return ok({ id: duplicatePostV2(p, postId) });
      case "duplicate_format": {
        // Copie dans un autre format (gratuit, sans IA) : visuel recomposé, même texte, à relire.
        if (!b.aspect) throw new HttpError(400, L("Format manquant.", "Missing format."));
        const { duplicatePostInFormat } = await import("@/lib/social-v2/post-format");
        return ok(await duplicatePostInFormat(p, postId, b.aspect));
      }
      // Le client publie lui-même : il le dit, il peut revenir dessus (soi-meme.ts).
      case "publiee": {
        if (b.lien && !/^https?:\/\/\S+\.\S+$/i.test(b.lien)) throw new HttpError(400, L("Ce lien ne semble pas complet : il commence par https://.", "This link looks incomplete: it starts with https://."));
        marquerPubliee(p, postId, b.lien);
        break;
      }
      case "annuler_publiee":
        annulerPubliee(p, postId);
        break;
      // Ce qu'elle a fait sur le réseau : lu par lui dans l'application, noté ici (ce-qui-marche.ts).
      case "chiffres":
        noterChiffres(p, postId, { vues: b.vues, reactions: b.reactions, clics: b.clics });
        break;
      case "copier_reseau":
        if (!b.network) throw new HttpError(400, L("Choisissez le réseau.", "Choose the network."));
        return ok(copierPourReseau(p, postId, b.network));
      case "prix_relu":
        prixRelu(p, postId);
        break;
      case "remplacer_produit":
        if (!b.ancien) throw new HttpError(400, L("Choisissez le produit à remplacer.", "Choose the product to replace."));
        remplacerProduit(p, postId, b.ancien, b.par ?? null);
        break;
      case "mention":
        poserLaMention(p, postId);
        break;
      case "retirer":
        retirerPublication(p, postId);
        return ok({ deleted: true });
      case "remettre":
        remettrePublication(p, postId);
        break;
      case "delete":
        deletePostV2(p, postId);
        return ok({ deleted: true });
      case "publish_now": {
        // Publier maintenant : même chemin que la programmation (version approuvée, compte actif), échéance immédiate.
        requirePlan(user, p.id);
        const cur = one<{ scheduled_at: number | null }>("SELECT scheduled_at FROM posts WHERE id = ?", postId)!;
        run("UPDATE posts SET scheduled_at = ? WHERE id = ? AND status IN ('approved','review','paused')", now() + 1000, postId);
        const r = schedulePosts([postId], (pid) => checkPost(p, pid));
        if (r.refused.length) {
          run("UPDATE posts SET scheduled_at = ? WHERE id = ?", cur.scheduled_at, postId);
          throw new Error(r.refused[0].reason);
        }
        const job = enqueue({ userId: user.id, projectId: p.id, type: "post.publish", label: L("Publication immédiate", "Publishing now"), payload: { postId }, idempotencyKey: `publish-now:${postId}:${now()}`, maxAttempts: 1 });
        return ok({ ...view(p, postId), jobId: job.id });
      }
      case "confirm_uncertain":
        confirmUncertain(postId, !!b.published, b.url ?? null);
        break;
    }
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(409, (e as Error).message);
  }
  return ok(view(p, postId));
});
