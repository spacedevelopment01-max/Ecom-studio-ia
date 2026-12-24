import { z } from "zod";
import {HttpError} from "@/lib/auth";
import {id,now,one,run,tx} from "@/lib/db";
import {quoteNativeBlog,checkNativeBlog,signedNativeBlog,previousNativeBlog,nativeBlogRequestHash} from "@/lib/seo-v2/native-blog-consent";
import { body, handle, ok } from "@/lib/http";
import { enqueue } from "@/lib/jobs";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { aiReady } from "@/lib/ai/llm";
import { boutiqueDuProjet } from "@/lib/integrations/boutique-du-projet";
import { articleView, blogAccess, countTrashed, blogPlanReason, INTENTS, getArticle, listArticles, storeLinks, uniqueSlug } from "@/lib/engine/blog";
import { L,contentLang } from "@/lib/i18n-server";
import { gateBlogPlan, gateBlogWrite } from "./gate";
import { currentTheme, loadProject } from "@/lib/projects";
import { loadCustomTheme } from "@/lib/syna-agent/custom-theme/theme";
import { livePublication } from "@/lib/sites/store";

const SANS_TITRE = () => L("Nouvel article", "New post");

/** Articles du projet, droits du compte (forfait, articles restants) et possibilités de publication. */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  const trash = new URL(req.url).searchParams.get("trash") === "1";
  const a = blogAccess(user.id, p.id);
  return ok({
    articles: listArticles(p.id).map(articleView),
    trash: trash ? listArticles(p.id, true).map(articleView) : undefined,
    trashCount: countTrashed(p.id),
    access: { allowed: a.allowed, admin: a.admin, plan: a.plan, reason: blogPlanReason(user.id, p.id) },
    shopify: !!boutiqueDuProjet(user.id, p.id),
    ai: aiReady().llm,
    links: storeLinks(p.id),
    // Le site du client : l'article s'y lit dans l'aperçu ; un site hébergé par le Studio le reçoit d'un geste.
    site: { apercu: !!currentTheme(p.id), existe: !!currentTheme(p.id) || !!loadCustomTheme(p.id), heberge: loadProject(p.id).business === "services", enLigne: !!livePublication(p.id) },
  });
});

/** Écrire soi-même : un brouillon vide, gratuit, sans IA (avec le titre d'une idée, s'il en a choisi une). Encore vide, il est rouvert au lieu d'en créer un second (double clic compris). */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  gateBlogPlan(user.id, p.id);
  const { titre = SANS_TITRE() } = z.object({ titre: z.string().trim().min(1).max(200).optional() }).catch({}).parse(await req.json().catch(() => ({})));
  const article = tx(() => {
    const vide = one<{ id: string }>("SELECT id FROM blog_articles WHERE project_id=? AND deleted_at IS NULL AND status='draft' AND body_html='' AND excerpt='' AND cover_asset_id IS NULL AND title=? ORDER BY created_at DESC LIMIT 1", p.id, titre);
    const aid = vide?.id ?? id();
    if (!vide) run("INSERT INTO blog_articles (id, project_id, user_id, title, slug, excerpt, body_html, tags, language, status, created_at, updated_at) VALUES (?,?,?,?,?,'','','[]',?,'draft',?,?)", aid, p.id, user.id, titre, uniqueSlug(p.id, titre), contentLang(), now(), now());
    return getArticle(p.id, aid)!;
  });
  return ok({ article: articleView(article) });
});

/** Écrire un article (tâche de fond, SEO Engine V2) : sujet proposé ou libre. Consomme 1 article écrit par l'IA. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  // Sujet proposé : sa requête et son intention de recherche suivent jusqu'à la rédaction (et sont enregistrées).
  const b = await body(req, z.object({ action:z.enum(["quote","write"]).default("write"),operationId:z.string().min(8).max(100).optional(),confirmation:z.boolean().optional(),approvalToken:z.string().max(200000).optional(),topic: z.string().trim().max(200).optional(), brief: z.string().trim().max(1500).optional(), keyword: z.string().trim().max(80).optional(), intent: z.enum(INTENTS).optional() }));
  // SEO & Copywriting Engine V2 (article de blog) : faits vérifiés, contrôles, document éditable et versionné, rangé
  // dans le blog (relecture, couverture, publication). Le mot-clé donné reste une hypothèse, jamais un volume vérifié.
  const request = {
    type: "blog_article" as const,lang:contentLang(),
    request: [b.topic, b.brief].filter(Boolean).join(" — ") || null, titre: b.topic || null,
    keyword: b.keyword ? { term: b.keyword.toLowerCase(), intent: b.intent === "transactionnelle" ? ("transactional" as const) : b.intent === "commerciale" ? ("commercial" as const) : ("informational" as const), source: "semantic_hypothesis" as const, metrics: null, basis: "choisi par le client" } : null,
  };
  return tx(()=>{
    if(!b.operationId)throw new HttpError(409,L("Le prix de cet article est à accepter avant de l'écrire.", "This article's price must be accepted before writing it."),"blog_consent_required");
    const previous=previousNativeBlog(user.id,p.id,b.operationId,request);
    if(b.action==='quote'&&previous)return ok({jobId:previous.id,engine:'seo-v2'});
    if(b.action==='write'&&b.confirmation!==true)throw new HttpError(409,L("Le prix de cet article est à accepter avant de l'écrire.", "This article's price must be accepted before writing it."),"blog_consent_required");
    if(previous){signedNativeBlog(user.id,p.id,b.operationId,request,b.approvalToken);return ok({jobId:previous.id,engine:'seo-v2'});}
    gateBlogWrite(user.id,p.id);
    if(b.action==='quote')return ok(quoteNativeBlog(user,p.id,b.operationId,request));
    const approval=checkNativeBlog(user.id,p.id,b.operationId,request,b.approvalToken);
    const job=enqueue({userId:user.id,projectId:p.id,type:'content.v2',label:L("Article de blog","Blog post"),idempotencyKey:'native-blog:'+b.operationId,maxAttempts:1,payload:{projectId:p.id,request,costCapMicro:approval.capMicro,nativeBlogQuote:{operationId:b.operationId,requestHash:nativeBlogRequestHash(request),token:b.approvalToken}}});
    return ok({jobId:job.id,engine:'seo-v2'});
  });
});
