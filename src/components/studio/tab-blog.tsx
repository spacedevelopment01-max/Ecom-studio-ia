"use client";
/**
 * Onglet Blog : articles écrits par l'IA pour aider à vendre (forfaits Développer et Dominer).
 * Compteur d'articles restants, « Écrire un article » (sujet proposé ou libre), liste, éditeur simple avec aperçu,
 * publication dans Shopify ou export (HTML à coller, fichier d'import WordPress).
 * Sans forfait ou avec Créer : présentation et « Inclus dans les forfaits Développer et Dominer ».
 */
import { useALEcran } from "./a-l-ecran";
import { AiWait } from "../wait-time";
import {useSearchParams} from "next/navigation";
import { startPolling } from "@/lib/poll";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bold, Check, ClipboardCopy, Download, ExternalLink, Eye, Heading2, Heading3, ImageIcon, Lightbulb, Link2, List, Newspaper, Pencil, RefreshCw, RotateCcw, Send, Sparkles, Trash2, TriangleAlert, Wand2, X,
} from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, Field, formatDate, Input, Ligne, LinkButton, Modal, Spinner, Textarea, useApi, useQuestion, useToast } from "../ui";
import { useLang, useT } from "../i18n";
import { useDireASina } from "./contenus-commun";
import { useProject } from "./project-context";
import { useBrouillon } from "./garde";
import { JobProgress, MediaPicker, useActive } from "./common";
import { useCostConfirm } from "./cost-confirm";
import { ContentLangPicker, useContentLang } from "./content-lang";
import { type PlanId } from "@/lib/plans";
import { countWords, sanitizeBlogHtml } from "@/lib/blog-html";
import { ContentPanel } from "./content-panel";
import { useAvantDeFermer } from "./publications-commun";
import { adresseDeLien, apresReponse } from "./saisie-publication";
import { SEO_DESCRIPTION_MAX, SEO_TITLE_MAX } from "@/lib/seo-limits";
import { enMotsSimples } from "@/lib/seo-v2/mots-simples";
import {startNativeBlog,type NativeBlogOperation} from "@/lib/native-blog-client";
import { insecables } from "@/lib/typographie";

type Article = {
  id: string;
  reecrivable: boolean;
  title: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  bodyHtml: string;
  tags: string[];
  cover: { id: string; url: string; thumbUrl: string } | null;
  language: string;
  status: "draft" | "ready" | "published";
  publishedUrl: string | null;
  onShopify: boolean;
  qcNotes: string[];
  words: number;
  placeholders: number;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
};
type BlogData = {
  articles: Article[];
  trash?: Article[];
  trashCount: number;
  access: { allowed: boolean; admin: boolean; plan: PlanId | null; reason: string | null };
  shopify: boolean;
  site: { apercu: boolean; existe: boolean; heberge: boolean; enLigne: boolean };
  ai: boolean;
  links: { title: string; url: string; kind: string }[];
};
type Topic = { title: string; kind: "question" | "usage" | "guide" | "comparison"; why: string; keyword?: string; intent?: "informationnelle" | "commerciale" | "transactionnelle" };

const STATUS: Record<Article["status"], { fr: string; en: string; tone: "neutral" | "info" | "ok" }> = {
  draft: { fr: "Brouillon", en: "Draft", tone: "neutral" },
  ready: { fr: "Prêt", en: "Ready", tone: "info" },
  published: { fr: "Publié", en: "Published", tone: "ok" },
};
const KIND: Record<Topic["kind"], { fr: string; en: string }> = {
  question: { fr: "Question d'acheteur", en: "Buyer question" },
  usage: { fr: "Usage", en: "How to use" },
  guide: { fr: "Guide", en: "Guide" },
  comparison: { fr: "Comparatif honnête", en: "Honest comparison" },
};

/** Mise en forme de l'article (aperçu et éditeur). */
const PROSE = "text-[15px] leading-relaxed text-ink [&_a]:text-signal [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-4 [&_h2]:mb-2 [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-1.5 [&_h3]:mt-4 [&_h3]:text-base [&_h3]:font-semibold [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5";

/** Télécharge un export (le serveur vérifie le forfait : son message s'affiche en cas de refus). */
async function download(url: string, onError: (m: string) => void) {
  const r = await fetch(url);
  if (!r.ok) {
    const j = await r.json().catch(() => null);
    return onError(j?.error ?? "");
  }
  const name = decodeURIComponent(r.headers.get("Content-Disposition")?.match(/filename\*=UTF-8''([^;]+)/)?.[1] ?? "article");
  const href = URL.createObjectURL(await r.blob());
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}

export default function TabBlog() {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const active = useActive(["blog.write", "content.v2"]);
  const requestedArticle=useSearchParams().get("article"),handledArticle=useRef<string|null>(null);
  const [showTrash, voirCorbeille] = useState(false);
  // La corbeille se garde dans l'adresse, après « # » : recharger la page ou revenir en arrière la retrouve.
  useEffect(() => { const lire = () => voirCorbeille(window.location.hash === "#corbeille"); lire(); window.addEventListener("hashchange", lire); return () => window.removeEventListener("hashchange", lire); }, []);
  const setShowTrash = (oui: boolean) => { voirCorbeille(oui); history.replaceState(null, "", `${window.location.pathname}${window.location.search}${oui ? "#corbeille" : ""}`); };
  const { data, reload, error } = useApi<BlogData>(`/api/projects/${id}/blog${showTrash ? "?trash=1" : ""}`,{poll:active.length?2000:15000});
  const [writeOpen, setWriteOpen] = useState(false);
  /** L'idée choisie dans la liste : la fenêtre de SINA s'ouvre avec elle. */
  const [idee, setIdee] = useState("");
  const [openId, setOpenId] = useState<string | null>(null), ouvert = useRef(openId); ouvert.current = openId;
  const [pending, setPending] = useState<string | null>(null);
  useEffect(()=>{if(!data||!requestedArticle)return;const key=id+":"+requestedArticle;if(handledArticle.current===key)return;handledArticle.current=key;if(data.articles.some(a=>a.id===requestedArticle))setOpenId(requestedArticle);else toast("bad", t("Article demandé absent ou retiré.","Requested article is missing or removed."));},[data,id,requestedArticle,t,toast]);
  // Un article créé depuis SINA reste visible si son panneau est fermé avant la fin.
  const activeKey=active.map(j=>j.id+":"+j.status).join("|"), lastActive=useRef(activeKey);
  useEffect(()=>{if(lastActive.current!==activeKey){lastActive.current=activeKey;void reload();}},[activeKey,reload]);
  const cost = useCostConfirm();

  // Fin d'une écriture : la liste se met à jour et l'article s'ouvre.
  useEffect(() => {
    if (!pending) return;
    // Une requête à la fois (jamais d'empilement si le serveur est lent).
    const poller = startPolling(async () => {
      try {
        const { job } = await api<{ job: { status: string; result: any; error: string | null } }>(`/api/jobs/${pending}`);
        if (["done", "failed", "cancelled"].includes(job.status)) {
          poller.stop();
          setPending(null);
          await reload();
          if (job.status === "done" && job.result?.articleId) {
            // Un autre article est ouvert, peut-être en pleine écriture : il reste à l'écran, le nouveau l'attend dans la liste.
            if (ouvert.current) toast("ok", t("L'article de SINA est prêt : il vous attend dans la liste.", "SINA's post is ready: it's waiting for you in the list."));
            else { setOpenId(job.result.articleId); toast("ok", t("Votre article est prêt : relisez-le avant de le publier.", "Your post is ready: review it before publishing.")); }
          } else if (job.status === "failed") toast("bad", job.error ?? t("L'article n'a pas pu être écrit.", "The post couldn't be written."));
        }
      } catch {}
    }, 2000);
    return () => poller.stop();
  }, [pending, reload, t, toast]);

  // Écrire soi-même : gratuit, sans IA, toujours possible (même pendant que SINA écrit).
  const [creation, setCreation] = useState(false);
  const ecrire = async (titre?: string) => {
    if (creation) return;
    setCreation(true);
    try { const r = await api<{ article: Article }>(`/api/projects/${id}/blog`, { method: "PUT", ...(titre ? { body: { titre } } : {}) }); await reload(); setShowTrash(false); setOpenId(r.article.id); }
    catch (e) { toast("bad", (e as Error).message); } finally { setCreation(false); }
  };

  const startJob = useCallback((jobId: string) => setPending(jobId), []);
  const busy = !!pending || active.length > 0;

  if (error && !data) return <Empty title={t("Blog indisponible", "Blog unavailable")} icon={<Newspaper className="size-5" />}>{error}</Empty>;
  if (!data) return <div className="grid place-items-center py-24 text-muted"><Spinner className="size-6" /></div>;
  const { access } = data;
  if (!access.allowed) return <BlogPresentation reason={access.reason} />;

  // Plus aucun compte d'articles par mois (15 décembre 2026) : le budget IA du projet décide, avec la carte de prix.
  const canWrite = data.ai && !busy;
  const why = !data.ai
    ? t("SINA ne peut pas écrire d'article pour l'instant. Vous pouvez écrire le vôtre vous-même dès maintenant.", "SINA can't write a post right now. You can write your own at any time.")
    : busy
        ? t("Un article est en cours d'écriture.", "A post is being written.")
        : null;
  const list = showTrash ? data.trash ?? [] : data.articles;
  const current = data.articles.find((a) => a.id === openId) ?? null;

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6">
      {active.map((j) => <JobProgress key={j.id} job={j} />)}
      {/* Les boutons passent dessous dès que la place manque (SINA à côté sur un petit ordinateur) : jamais le texte en colonne. */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex min-w-0 flex-1 basis-80 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-signal-soft text-signal"><Newspaper className="size-5" aria-hidden /></span>
          <div className="min-w-0">
            <p className="font-display text-xl font-semibold" data-blog-counter>
              {t("Vos articles de blog", "Your blog posts")}
            </p>
            <p className="mt-0.5 text-sm text-muted">{t("Écrivez-les vous-même, ou demandez-les à SINA. Elle part de ce que vous lui avez dit et n'invente rien : ce qui manque est marqué « [À compléter] ».", "Write them yourself, or ask SINA. She works from what you told her and makes nothing up: gaps are marked “[To complete]”.")}</p>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap gap-2">
          <Button icon={<Pencil className="size-4" />} loading={creation} onClick={() => void ecrire()} data-blog-ecrire>{t("Écrire moi-même", "Write it myself")}</Button>
          <Button variant="signal" icon={<Sparkles className="size-4" />} disabled={!canWrite} onClick={() => { setIdee(""); setWriteOpen(true); }} title={why ?? undefined} data-blog-sina>{t("Demander à SINA", "Ask SINA")}</Button>
        </div>
      </Card>
      {why && !busy && <p className="-mt-3 rounded-2xl border border-info/30 bg-info-soft px-4 py-3 text-sm text-info">{why}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">{showTrash ? t("Corbeille", "Trash") : t("Vos articles", "Your posts")}</h2>
        {(data.trashCount > 0 || showTrash) && (
          <button type="button" onClick={() => setShowTrash(!showTrash)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink">
            {showTrash ? <><X className="size-3.5" /> {t("Fermer la corbeille", "Close trash")}</> : <><Trash2 className="size-3.5" /> {t(`Corbeille (${data.trashCount})`, `Trash (${data.trashCount})`)}</>}
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <Empty title={showTrash ? t("La corbeille est vide", "The trash is empty") : t("Aucun article pour l'instant", "No posts yet")} icon={<Newspaper className="size-5" />}>
          {!showTrash && t("Racontez un savoir-faire, répondez à une question que vos clients vous posent souvent : écrivez-le vous-même, ou demandez-le à SINA.", "Share your know-how, answer a question customers often ask: write it yourself, or ask SINA.")}
        </Empty>
      ) : (
        <div className="grid gap-3">
          {list.map((a) => (
            <Card key={a.id} className="flex items-stretch overflow-hidden">
              <button type="button" disabled={showTrash} onClick={() => setOpenId(a.id)} className="flex min-w-0 flex-1 items-center gap-4 p-3 text-left enabled:hover:bg-paper-2">
                {/* Sur un téléphone, la place va au titre : pas de case vide sans image, l'état passe dessous. */}
                <span className={cx("size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper-2 text-muted", a.cover ? "grid" : "hidden sm:grid")}>
                  {a.cover ? <img src={a.cover.thumbUrl} alt="" className="size-full object-cover" /> : <Newspaper className="size-5" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-3 font-medium [overflow-wrap:anywhere]">{insecables(a.title)}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    <span className="sm:hidden"><Badge tone={STATUS[a.status].tone}>{t(STATUS[a.status].fr, STATUS[a.status].en)}</Badge></span>
                    <span>{formatDate(a.updatedAt, { day: "numeric", month: "short", year: "numeric" })} ·</span>
                    <span>{t(`${a.words} mot${a.words > 1 ? "s" : ""}`, `${a.words} word${a.words === 1 ? "" : "s"}`)} ·</span>
                    <span className="uppercase">{a.language}{a.placeholders > 0 && " ·"}</span>
                    {a.placeholders > 0 && <span className="text-warn">{t(`${a.placeholders} à compléter`, `${a.placeholders} to complete`)}</span>}
                  </span>
                </span>
                <span className="hidden shrink-0 sm:inline-flex"><Badge tone={STATUS[a.status].tone}>{t(STATUS[a.status].fr, STATUS[a.status].en)}</Badge></span>
              </button>
              {showTrash && (
                <div className="grid place-items-center border-l border-line px-3">
                  <Button size="sm" variant="secondary" icon={<RotateCcw className="size-3.5" />} onClick={async () => { try { await api(`/api/projects/${id}/blog/${a.id}`, { method: "PATCH", body: { restore: true } }); toast("ok", t("Article restauré.", "Post restored.")); reload(); } catch (e) { toast("bad", (e as Error).message); } }}>{t("Restaurer", "Restore")}</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {!showTrash && <IdeesDArticles titres={data.articles.map((a) => a.title)} sina={canWrite} occupe={creation} onSina={(titre) => { setIdee(titre); setWriteOpen(true); }} onMoi={(titre) => void ecrire(titre)} />}
      <WriteDialog open={writeOpen} idee={idee} onClose={() => setWriteOpen(false)} admin={access.admin} confirm={cost.confirm} onStarted={(j) => { setWriteOpen(false); startJob(j); }} />
      {current && <ArticleEditor key={current.id} article={current} data={data} busy={busy} confirm={cost.confirm} onClose={() => setOpenId(null)} onChanged={reload} onStarted={(j) => { setOpenId(null); startJob(j); }} />}
      {cost.dialog}
    </div>
  );
}

/** Des sujets tirés de son projet (gratuit, sans IA) : SINA l'écrit, ou lui. Un sujet déjà traité n'est plus proposé. */
function IdeesDArticles({ titres, sina, occupe, onSina, onMoi }: { titres: string[]; sina: boolean; occupe: boolean; onSina: (titre: string) => void; onMoi: (titre: string) => void }) {
  const { id } = useProject();
  const t = useT();
  const { data } = useApi<{ topics: Topic[] }>(`/api/projects/${id}/blog/topics`);
  const plat = (x: string) => x.trim().toLowerCase();
  const idees = (data?.topics ?? []).filter((x) => !titres.some((y) => plat(y) === plat(x.title))).slice(0, 5);
  if (!idees.length) return null;
  return (
    <Card className="p-5 sm:p-7" data-idees-articles>
      <h2 className="font-display text-xl font-semibold">{t("Des idées d'articles", "Post ideas")}</h2>
      <p className="mt-1 text-sm text-muted">{t("Ce que vos clients cherchent avant de vous choisir. Un article qui leur répond vous fait connaître.", "What your customers look up before choosing you. A post that answers them gets you known.")}</p>
      <ul className="mt-4 grid gap-2">
        {idees.map((x) => (
          <li key={x.title} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl border border-line p-4">
            <span className="min-w-0 flex-1 basis-64"><span className="block font-medium">{insecables(x.title)}</span>{x.why && <span className="mt-0.5 block text-xs text-muted">{insecables(x.why)}</span>}</span>
            <span className="flex min-w-0 flex-wrap gap-2">
              <Button size="sm" variant="secondary" icon={<Pencil className="size-3.5" />} disabled={occupe} onClick={() => onMoi(x.title)}>{t("L'écrire", "Write it")}</Button>
              <Button size="sm" variant="signal" icon={<Sparkles className="size-3.5" />} disabled={!sina} onClick={() => onSina(x.title)}>{t("Demander à SINA", "Ask SINA")}</Button>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Sans forfait ou avec Créer : ce que fait l'onglet et quels forfaits l'incluent. */
function BlogPresentation({ reason }: { reason: string | null }) {
  const t = useT();
  const { lang } = useLang();
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <Card className="overflow-hidden">
        <div className="grid gap-5 p-6 sm:p-8">
          <span className="grid size-12 place-items-center rounded-2xl bg-signal-soft text-signal"><Newspaper className="size-6" aria-hidden /></span>
          <div>
            <Badge tone="signal">{t("Inclus dans les forfaits Développer et Dominer", "Included in the Grow and Dominate plans")}</Badge>
            <h2 className="mt-3 font-display text-3xl font-semibold">{t("Des articles de blog qui aident à vendre", "Blog posts that help you sell")}</h2>
            <p className="mt-2 text-muted">{t("SINA écrit pour votre site des articles complets et optimisés pour Google, à partir de ce qui est vrai sur vos produits ou vos services.", "AI writes complete, Google-ready posts for your store, based on what's true about your products or services.")}</p>
          </div>
          <ul className="grid gap-2.5 text-sm">
            {[
              [t("Des sujets utiles proposés pour vous : questions des acheteurs, usages, guides pour choisir, comparatifs honnêtes.", "Useful topics suggested for you: buyer questions, how-tos, buying guides, honest comparisons."), Lightbulb],
              [t("Un article complet : titre, texte de 700 à 1 200 mots, description pour Google, liens vers vos produits.", "A complete post: title, 700 to 1,200 words, Google description, links to your products."), Pencil],
              [t("Aucune invention : pas de faux avis, pas de chiffres ni de promesses. Ce qui manque est signalé.", "Nothing made up: no fake reviews, no figures or promises. Anything missing is flagged."), Check],
              [t("Publié dans votre blog Shopify, ou exporté pour WordPress et les autres plateformes.", "Published to your Shopify blog, or exported for WordPress and other platforms."), Send],
            ].map(([text, Icon]: any, i) => (
              <li key={i} className="flex gap-3"><Icon className="mt-0.5 size-4 shrink-0 text-signal" aria-hidden /> <span>{text}</span></li>
            ))}
          </ul>
          {reason && <p className="rounded-2xl border border-info/30 bg-info-soft p-3 text-sm text-info">{reason}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <LinkButton href="/studio/compte#forfaits" variant="signal">{t("Voir les forfaits", "See the plans")}</LinkButton>
            <Button variant="secondary" disabled title={reason ?? undefined} icon={<Sparkles className="size-4" />}>{t("Écrire un article", "Write a post")}</Button>
          </div>
        </div>
      </Card>
      <ContentPanel types={["blog_article"]} title={t("Un brouillon d'article, gratuit", "A free post draft")} />
    </div>
  );
}

type Confirm = ReturnType<typeof useCostConfirm>["confirm"];

/** Choix du sujet : proposé par l'IA (gratuit) ou libre, puis lancement (1 article). */
function WriteDialog({ open, idee, onClose, onStarted, confirm }: { open: boolean; /** Le sujet déjà choisi dans la liste des idées. */ idee: string; onClose: () => void; onStarted: (jobId: string) => void; admin: boolean; confirm: Confirm }) {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const cl = useContentLang();
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [liste, setListe] = useState({ ici: 0, pages: 1 });
  const [loading, setLoading] = useState(false);
  const [chosen, setChosen] = useState<string>("");
  const [free, setFree] = useState("");
  const [brief, setBrief] = useState("");
  useBrouillon(`article:${id}`, { depart: "", valeur: { free, brief }, modifie: !!(free + brief).trim(), remettre: (v: { free: string; brief: string }) => { setFree(v.free); setBrief(v.brief); } });
  const [sending, setSending] = useState(false);
  const writeOperation=useRef<NativeBlogOperation["current"]>(null);

  const load = useCallback(async (suite = 0) => {
    setLoading(true);
    try {
      const r = await api<{ topics: Topic[]; /** Combien de listes : au-delà d'une, « Autres idées » passe à la suivante. */ pages?: number }>(`/api/projects/${id}/blog/topics${suite ? `?suite=${suite}` : ""}`, { lang: cl.lang });
      setTopics(r.topics); setListe({ ici: suite, pages: r.pages ?? 1 }); if (suite) setChosen("");
    } catch (e) {
      toast("bad", (e as Error).message);
      setTopics([]);
    } finally {
      setLoading(false);
    }
  }, [id, cl.lang, toast]);
  useEffect(() => {
    if (open && !topics && !loading) void load();
  }, [open, topics, loading, load]);
  // Fermée puis rouverte, la fenêtre garde le sujet écrit ; une idée choisie dans la liste, elle, prend sa place.
  useEffect(() => { if (open) { setChosen(idee); if (idee) setFree(""); } }, [open, idee]);
  useEffect(() => {
    if (!open) return;
    setTopics(null);
  }, [cl.lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const topic = free.trim() || chosen;
  const go = async () => {
    if (sending) return;
    setSending(true);
    try {
      // Sujet proposé choisi : sa requête et son intention de recherche partent avec la demande.
      const picked = !free.trim() ? topics?.find((x) => x.title === chosen) : undefined;
      const url=`/api/projects/${id}/blog`,input={topic:topic||undefined,brief:brief.trim()||undefined,keyword:picked?.keyword||undefined,intent:picked?.intent};
      const r=await startNativeBlog(url,input,writeOperation,confirm,body=>api(url,{body,lang:cl.lang}));
      if(!r)return;
      toast("ok", t("L'article est en cours d'écriture : comptez une à deux minutes.", "The post is being written: allow one to two minutes."));
      setChosen("");
      setFree("");
      setBrief("");
      onStarted(r.jobId);
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t("Demander un article à SINA", "Ask SINA for a post")} wide>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">{t("Sujets proposés pour votre projet", "Topics suggested for your project")}</p>
          {liste.pages > 1 && <Button size="sm" variant="ghost" icon={<RefreshCw className={cx("size-3.5", loading && "animate-spin")} />} disabled={loading} onClick={() => load((liste.ici + 1) % liste.pages)}>{t("Autres idées", "More ideas")}</Button>}
        </div>
        <AiWait busy={loading} label={t("Recherche de sujets pour votre projet…", "Finding topics for your project…")} waitKey="blog-topics" expectedMs={15000} />
        {loading && !topics?.length ? (
          <div className="py-2" />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {(topics ?? []).map((tp) => {
              const on = chosen === tp.title && !free.trim();
              return (
                <button key={tp.title} type="button" onClick={() => (setChosen(on ? "" : tp.title), setFree(""))} aria-pressed={on} className={cx("grid gap-1 rounded-2xl border p-3 text-left text-sm transition", on ? "border-signal bg-signal-soft" : "border-line hover:border-ink")}>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t(KIND[tp.kind].fr, KIND[tp.kind].en)}</span>
                  <span className="font-medium">{insecables(tp.title)}</span>
                  {tp.why && <span className="text-xs text-muted">{insecables(tp.why)}</span>}
                  {tp.keyword && <span className="text-xs text-ink-2">{t("Recherche visée : ", "Target search: ")}<span className="font-medium">{t(`« ${tp.keyword} »`, `"${tp.keyword}"`)}</span></span>}
                </button>
              );
            })}
          </div>
        )}
        <Field label={t("Ou votre propre sujet", "Or your own topic")} htmlFor="blog-free">
          <Ligne id="blog-free" value={free} onChange={(e) => setFree(e.target.value)} maxLength={200} placeholder={t("Ex. choisir la bonne taille", "E.g. choosing the right size")} />
        </Field>
        <Field label={t("Précisions pour SINA (facultatif)", "Notes for SINA (optional)")} htmlFor="blog-brief" hint={t("Ce que vous voulez mettre en avant, les questions de vos clients… SINA n'utilise que des informations vraies.", "What you want to highlight, your customers' questions… AI only uses true information.")}>
          <Textarea id="blog-brief" rows={3} value={brief} onChange={(e) => setBrief(e.target.value)} maxLength={1500} />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ContentLangPicker {...cl} />
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>{t("Annuler", "Cancel")}</Button>
            <Button variant="signal" icon={<Sparkles className="size-4" />} loading={sending} disabled={sending} onClick={go}>{topic ? t("Écrire l'article", "Write the post") : t("Laisser SINA choisir", "Let SINA choose")}</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** Un article vide s'ouvre sur une ligne prête à écrire : la première phrase est déjà un paragraphe. */
const LIGNE_VIDE = "<p><br></p>";
/** Éditeur simple : titre, extrait, corps (mise en forme de base) avec aperçu, méta SEO repliées. */
function ArticleEditor({ article, data, busy, confirm, onClose, onChanged, onStarted }: { article: Article; data: BlogData; busy: boolean; confirm: Confirm; onClose: () => void; onChanged: () => Promise<void> | void; onStarted: (jobId: string) => void }) {
  const { id } = useProject();
  const demander = useQuestion();
  const t = useT();
  const toast = useToast();
  const [a, setA] = useState(article);
  useALEcran("article", article.id);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [tags, setTags] = useState(article.tags.join(", "));
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pick, setPick] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [instruction, setInstruction] = useState("");
  const [publishing, setPublishing] = useState<"draft" | "live" | null>(null);
  const editor = useRef<HTMLDivElement>(null);
  const sina = useDireASina();
  const html = useRef(article.bodyHtml || LIGNE_VIDE);
  const [words, setWords] = useState(article.words);
  const courant = useRef({ a, tags }); courant.current = { a, tags };
  useAvantDeFermer(dirty);

  useEffect(() => {
    if (mode !== "edit" || !editor.current) return;
    // Chaque ligne est un paragraphe : sans cela, le navigateur les range autrement et elles se collaient à l'enregistrement.
    document.execCommand("defaultParagraphSeparator", false, "p");
    editor.current.innerHTML = html.current;
  }, [mode]);
  // Écrire l'adresse d'un lien fait perdre les mots choisis dans le texte : ils sont gardés, puis rendus au moment de poser le lien.
  const choisis = useRef<Range | null>(null), panneauLien = useRef(linkOpen); panneauLien.current = linkOpen;
  useEffect(() => {
    const suivre = () => { const s = window.getSelection(); if (s?.rangeCount && editor.current?.contains(s.anchorNode) && !(panneauLien.current && s.isCollapsed)) choisis.current = s.getRangeAt(0).cloneRange(); };
    document.addEventListener("selectionchange", suivre);
    return () => document.removeEventListener("selectionchange", suivre);
  }, []);

  const set = <K extends keyof Article>(k: K, v: Article[K]) => (setA((x) => ({ ...x, [k]: v })), setDirty(true));
  const onInput = () => {
    // Tout effacé : la prochaine phrase s'écrit de nouveau dans un paragraphe.
    if (/^(<br>)?$/.test(editor.current?.innerHTML ?? "") && document.activeElement === editor.current) document.execCommand("formatBlock", false, "<p>");
    const next = editor.current?.innerHTML ?? "";
    // Un simple clic (sortie du champ sans rien changer) ne marque pas l'article comme modifié.
    if (next === html.current) return;
    html.current = next;
    setWords(countWords(next));
    setDirty(true);
  };
  const cmd = (name: string, value?: string) => {
    editor.current?.focus();
    document.execCommand(name, false, value);
    onInput();
  };

  const save = async (extra: Record<string, unknown> = {}) => {
    const envoye = { ...courant.current, corps: html.current };
    setSaving(true);
    try {
      const r = await api<{ article: Article }>(`/api/projects/${id}/blog/${a.id}`, {
        method: "PATCH",
        body: { title: a.title, slug: a.slug, excerpt: a.excerpt, metaTitle: a.metaTitle, metaDescription: a.metaDescription, bodyHtml: html.current, tags: tags.split(",").map((x) => x.trim()).filter(Boolean), coverAssetId: a.cover?.id ?? null, ...extra },
      });
      // Ce qui a été écrit pendant l'envoi reste à l'écran, et reste à enregistrer.
      const { a: ici, tags: mots } = courant.current, corps = html.current === envoye.corps;
      setA(apresReponse(r.article, envoye.a, ici));
      if (corps) {
        html.current = r.article.bodyHtml || LIGNE_VIDE;
        if (editor.current && mode === "edit") editor.current.innerHTML = html.current;
      }
      setDirty(!corps || ici !== envoye.a || mots !== envoye.tags);
      await onChanged();
      return r.article;
    } catch (e) {
      toast("bad", (e as Error).message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const close = async () => {
    if (dirty && !(await demander({ titre: t("Fermer sans enregistrer ?", "Close without saving?"), texte: t("Ce que vous avez changé dans cet article sera perdu.", "What you changed in this post will be lost."), bouton: t("Fermer sans enregistrer", "Close without saving"), danger: true }))) return;
    onClose();
  };

  /** Où il en est, sans toucher à ce qui a été écrit pendant la mise en ligne. */
  const noterLEtat = (n: Article) => setA((x) => ({ ...x, status: n.status, publishedUrl: n.publishedUrl, onShopify: n.onShopify }));
  /** Article actuellement en ligne sur Shopify (même s'il a été modifié depuis). */
  const online = !!a.publishedUrl;

  const publish = async (live: boolean) => {
    // Repasser en brouillon un article en ligne le retire du blog public : confirmation explicite.
    if (!live && online && !(await demander({ titre: t("Retirer cet article de votre blog Shopify ?", "Remove this post from your Shopify blog?"), texte: t("Il ne sera plus visible en ligne. Il reste en brouillon, dans Shopify et ici.", "It will no longer be visible online. It stays as a draft, in Shopify and here."), bouton: t("Retirer l'article", "Remove the post"), danger: true }))) return;
    setPublishing(live ? "live" : "draft");
    try {
      if (dirty && !(await save())) return;
      const r = await api<{ article: Article; url: string; hasCover?: boolean; coverSent: boolean }>(`/api/projects/${id}/blog/${a.id}/publish`, { body: { publish: live, ...(!live && online ? { unpublish: true } : {}) } });
      noterLEtat(r.article);
      await onChanged();
      const msg = live
        ? t("Article publié dans votre blog Shopify.", "Post published to your Shopify blog.")
        : online
          ? t("Article retiré de votre blog Shopify (brouillon).", "Post removed from your Shopify blog (draft).")
          : t("Article envoyé en brouillon dans votre blog Shopify.", "Post sent as a draft to your Shopify blog.");
      const coverNote = r.hasCover && !r.coverSent ? t(" La couverture n'a pas été envoyée : ajoutez-la dans Shopify.", " The cover wasn't sent: add it in Shopify.") : "";
      toast(coverNote ? "info" : "ok", msg + coverNote);
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setPublishing(null);
    }
  };

  const visible = a.status === "published" || a.status === "ready";
  /** Site hébergé par le Studio : l'article y paraît, ou s'en retire, et le site public est remis à jour aussitôt. */
  const surMonSite = async (montrer: boolean, avecLesAutres = false, demande = true): Promise<boolean> => {
    if (publishing) return false;
    if (!montrer && !avecLesAutres && demande && online && !(await demander({ titre: t("Retirer cet article de votre site ?", "Remove this post from your site?"), texte: t("Il reste ici, en brouillon.", "It stays here as a draft."), bouton: t("Retirer l'article", "Remove the post"), danger: true }))) return false;
    setPublishing(montrer ? "live" : "draft");
    try {
      if (montrer && dirty && !(await save())) return false;
      const r = await api<{ article: Article; enLigne: boolean; url?: string | null }>(`/api/projects/${id}/blog/${a.id}/site`, { body: { visible: montrer, avecLesAutres } });
      noterLEtat(r.article); await onChanged();
      toast("ok", !montrer ? t("L'article n'est plus sur votre site.", "The post is no longer on your site.") : !data.site.heberge ? t("L'article est visible sur l'aperçu de votre site.", "The post now shows on your site preview.") : r.enLigne ? t("L'article est en ligne sur votre site.", "The post is live on your site.") : t("L'article est prêt : il paraîtra dès que votre site sera en ligne.", "The post is ready: it will appear as soon as your site is live."));
    } catch (e) {
      const x = e as Error & { code?: string };
      if (x.code === "autres_changements" && await demander({ titre: t("Tout mettre en ligne maintenant ?", "Put everything live now?"), texte: x.message, bouton: t("Tout mettre en ligne", "Put everything live") })) { setPublishing(null); return surMonSite(montrer, true); }
      if (x.code !== "autres_changements") toast("bad", x.message);
      return false;
    } finally { setPublishing(null); }
    return true;
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sanitizeBlogHtml(html.current));
      toast("ok", t("Texte HTML copié : collez-le dans l'éditeur de votre site (mode HTML ou code).", "HTML copied: paste it into your site's editor (HTML or code view)."));
    } catch {
      toast("bad", t("La copie n'est pas autorisée par le navigateur : utilisez « Fichier HTML ».", "The browser didn't allow copying: use \"HTML file\"."));
    }
  };

  const rewriteOperation=useRef<NativeBlogOperation["current"]>(null);
  const rewrite = async () => {
    if (dirty && !(await demander({ titre: t("Abandonner vos modifications ?", "Discard your changes?"), texte: t("La réécriture remplacera ce que vous n'avez pas enregistré.", "Rewriting will replace what you haven't saved."), bouton: t("Réécrire quand même", "Rewrite anyway"), danger: true }))) return;
    try {
      const url=`/api/projects/${id}/blog/${a.id}/rewrite`;
      const r=await startNativeBlog(url,{instruction:instruction.trim()||undefined},rewriteOperation,confirm,body=>api(url,{body}));
      if(!r)return;
      toast("ok", t("Réécriture en cours : comptez une à deux minutes.", "Rewriting: allow one to two minutes."));
      onStarted(r.jobId);
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };

  /** Un article écrit à la main (ou ancien) n'a pas de document à elle : SINA le reprend dans la conversation, et montre ce qu'elle change avant de l'enregistrer. */
  const parSina = async () => {
    if (dirty && !(await save())) return;
    if (await sina.dire(t(`Reprends mon article « ${a.title} »${instruction.trim() ? ` : ${instruction.trim()}` : " : corrige ce qui peut l'être, garde mes informations"}.`, `Rework my article “${a.title}”${instruction.trim() ? `: ${instruction.trim()}` : ": fix what can be fixed, keep my facts"}.`))) onClose();
  };

  const remove = async () => {
    // Le site hébergé par le Studio est entre nos mains : l'article en part vraiment. Sur Shopify, c'est à lui de l'y supprimer.
    const surNotreSite = online && data.site.heberge, surShopify = online && !data.site.heberge;
    const texte = surNotreSite
      ? t("Il disparaît aussi de votre site. Vous pourrez le restaurer.", "It also disappears from your site. You can restore it.")
      : surShopify
      ? t("Vous pourrez le restaurer. Il reste en ligne sur Shopify tant que vous ne l'y supprimez pas.", "You can restore it. It stays live on Shopify until you delete it there.")
      : t("Vous pourrez le restaurer.", "You can restore it.");
    if (!(await demander({ titre: t("Mettre cet article à la corbeille ?", "Move this post to the trash?"), texte, bouton: t("Mettre à la corbeille", "Move to the trash"), danger: true }))) return;
    if (surNotreSite && !(await surMonSite(false, false, false))) return;
    try {
      await api(`/api/projects/${id}/blog/${a.id}`, { method: "DELETE" });
      toast("ok", surShopify ? t("Article mis à la corbeille. Il reste en ligne sur Shopify tant que vous ne l'y supprimez pas.", "Post moved to the trash. It stays live on Shopify until you delete it there.") : t("Article mis à la corbeille.", "Post moved to the trash."));
      await onChanged();
      onClose();
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };

  // Ouvert sur un lien déjà posé, le panneau montre son adresse : elle se corrige, et vide, elle retire le lien.
  const [surUnLien, setSurUnLien] = useState(false);
  const ouvrirLien = () => {
    if (linkOpen) return setLinkOpen(false);
    const n = choisis.current?.commonAncestorContainer, lien = (n instanceof Element ? n : n?.parentElement)?.closest("a"), pose = lien && editor.current?.contains(lien) ? lien : null;
    if (pose) { choisis.current = document.createRange(); choisis.current.selectNodeContents(pose); }
    setLinkUrl((u) => pose?.getAttribute("href") ?? (surUnLien ? "" : u)); setSurUnLien(!!pose); setLinkOpen(true);
  };
  const insertLink = () => {
    const retirer = surUnLien && !linkUrl.trim(), url = retirer ? null : adresseDeLien(linkUrl), mots = choisis.current;
    if (!url && !retirer) return toast("bad", t("Cette adresse ne semble pas complète : elle commence par https://, ou par / pour une page de votre site.", "This address looks incomplete: it starts with https://, or with / for a page of your site."));
    if (!mots || mots.collapsed || !editor.current?.contains(mots.commonAncestorContainer)) return toast("info", t("Choisissez d'abord, dans le texte, les mots à transformer en lien.", "First select, in the text, the words to turn into a link."));
    editor.current.focus();
    const s = window.getSelection(); s?.removeAllRanges(); s?.addRange(mots);
    if (url) cmd("createLink", url); else cmd("unlink");
    setLinkOpen(false); setLinkUrl(""); setSurUnLien(false);
  };

  const tool = "grid size-9 place-items-center rounded-xl text-ink-2 hover:bg-paper-2 hover:text-ink";
  /** Le fichier vient de la version enregistrée : ce qui vient d'être écrit est gardé d'abord. */
  const exporter = async (f: "html" | "wxr") => {
    if (dirty && !(await save())) return;
    await download(`/api/projects/${id}/blog/${a.id}/export?format=${f}`, (m) => toast("bad", m || t("Le fichier n'a pas pu être préparé.", "The file couldn't be prepared.")));
  };

  return (
    <Modal open onClose={close} title={t("Article", "Post")} xl>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid min-w-0 content-start gap-4">
          {a.qcNotes.length > 0 && (
            <div className="rounded-2xl border border-warn/30 bg-warn-soft p-3 text-sm text-warn">
              <p className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-4" aria-hidden /> {t("À relire avant de publier", "Review before publishing")}</p>
              <ul className="mt-1.5 grid list-disc gap-1 pl-5 text-xs">{[...new Set(a.qcNotes.map(enMotsSimples))].slice(0, 8).map((n) => <li key={n}>{n.charAt(0).toUpperCase() + n.slice(1)}</li>)}</ul>
            </div>
          )}
          <Field label={t("Titre", "Title")} htmlFor="blog-title">
            <Ligne id="blog-title" value={a.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
          </Field>
          <Field label={t("Extrait", "Excerpt")} htmlFor="blog-excerpt" hint={t("Une ou deux phrases, affichées dans la liste des articles.", "One or two sentences, shown in the post list.")}>
            <Textarea id="blog-excerpt" rows={2} value={a.excerpt} onChange={(e) => set("excerpt", e.target.value)} maxLength={1000} />
          </Field>
          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">{t("Texte de l'article", "Post body")} <span className="font-normal text-muted">· {t(`${words} mot${words > 1 ? "s" : ""}`, `${words} word${words === 1 ? "" : "s"}`)}</span></span>
              <div className="flex rounded-full border border-line p-0.5 text-sm" role="tablist">
                <button type="button" role="tab" aria-selected={mode === "edit"} onClick={() => setMode("edit")} className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1", mode === "edit" && "bg-ink text-paper")}><Pencil className="size-3.5" /> {t("Modifier", "Edit")}</button>
                <button type="button" role="tab" aria-selected={mode === "preview"} onClick={() => setMode("preview")} className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1", mode === "preview" && "bg-ink text-paper")}><Eye className="size-3.5" /> {t("Aperçu", "Preview")}</button>
              </div>
            </div>
            {mode === "edit" ? (
              <div className="overflow-hidden rounded-2xl border border-line bg-card focus-within:border-ink">
                <div className="flex flex-wrap items-center gap-0.5 border-b border-line bg-paper-2/60 p-1">
                  <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("formatBlock", "<h2>")} title={t("Intertitre", "Heading")} aria-label={t("Intertitre", "Heading")}><Heading2 className="size-4" /></button>
                  <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("formatBlock", "<h3>")} title={t("Sous-titre", "Subheading")} aria-label={t("Sous-titre", "Subheading")}><Heading3 className="size-4" /></button>
                  <button type="button" className={cx(tool, "w-auto px-2 text-xs font-medium")} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("formatBlock", "<p>")} title={t("Paragraphe", "Paragraph")}>{t("Texte", "Text")}</button>
                  <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("bold")} title={t("Gras", "Bold")} aria-label={t("Gras", "Bold")}><Bold className="size-4" /></button>
                  <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("insertUnorderedList")} title={t("Liste", "List")} aria-label={t("Liste", "List")}><List className="size-4" /></button>
                  <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={ouvrirLien} title={t("Lien", "Link")} aria-label={t("Lien", "Link")}><Link2 className="size-4" /></button>
                </div>
                {linkOpen && (
                  <div className="flex flex-wrap items-center gap-2 border-b border-line p-2">
                    {data.links.length > 0 && (
                      <select className="h-9 min-w-0 flex-1 rounded-full border border-line bg-card px-3 text-sm" value="" onChange={(e) => setLinkUrl(e.target.value)} aria-label={t("Page de la boutique", "Store page")}>
                        <option value="">{t("Page de la boutique…", "Store page…")}</option>
                        {data.links.map((l) => <option key={l.url} value={l.url}>{l.title}</option>)}
                      </select>
                    )}
                    <Input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder={t("/products/… ou https://…", "/products/… or https://…")} aria-label={t("Adresse du lien", "Link address")} className="h-9 min-w-0 flex-1 basis-full sm:basis-0" />
                    <Button size="sm" onClick={insertLink} disabled={!linkUrl.trim() && !surUnLien}>{!surUnLien ? t("Ajouter le lien", "Add link") : linkUrl.trim() ? t("Changer le lien", "Change link") : t("Retirer le lien", "Remove link")}</Button>
                    <p className="w-full text-xs text-muted">{surUnLien ? t("Pour retirer ce lien, videz son adresse.", "To remove this link, clear its address.") : t("Sélectionnez d'abord les mots à transformer en lien.", "Select the words to turn into a link first.")}</p>
                  </div>
                )}
                <div ref={editor} contentEditable suppressContentEditableWarning onInput={onInput} onBlur={onInput} className={cx(PROSE, "min-h-[320px] max-h-[55dvh] overflow-y-auto px-4 py-2 outline-none")} aria-label={t("Texte de l'article", "Post body")} role="textbox" aria-multiline="true" />
              </div>
            ) : (
              <article className="rounded-2xl border border-line bg-card p-5">
                {a.cover && <img src={a.cover.url} alt="" className="mb-4 aspect-[16/9] w-full rounded-xl object-cover" />}
                <h1 className="font-display text-3xl font-semibold leading-tight">{insecables(a.title)}</h1>
                {a.excerpt && <p className="mt-2 text-muted">{a.excerpt}</p>}
                <div className={PROSE} dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(html.current) }} />
              </article>
            )}
          </div>
          <details className="rounded-2xl border border-line p-4">
            <summary className="cursor-pointer text-sm font-semibold">{t("Référencement Google (facultatif)", "Google search settings (optional)")}</summary>
            <div className="mt-4 grid gap-4">
              <Field label={t("Titre pour Google", "Title for Google")} htmlFor="blog-mt" hint={`${a.metaTitle.length}/${SEO_TITLE_MAX}`}>
                <Ligne id="blog-mt" value={a.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} maxLength={SEO_TITLE_MAX} />
              </Field>
              <Field label={t("Description pour Google", "Description for Google")} htmlFor="blog-md" hint={`${a.metaDescription.length}/${SEO_DESCRIPTION_MAX}`}>
                <Textarea id="blog-md" rows={2} value={a.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} maxLength={SEO_DESCRIPTION_MAX} />
              </Field>
              <Field label={t("Adresse de l'article", "Post address")} htmlFor="blog-slug" hint={`…/blogs/…/${a.slug}`}>
                <Input id="blog-slug" value={a.slug} onChange={(e) => set("slug", e.target.value)} maxLength={120} />
              </Field>
              <Field label={t("Étiquettes", "Tags")} htmlFor="blog-tags" hint={t("Séparées par des virgules.", "Separated by commas.")}>
                <Ligne id="blog-tags" value={tags} onChange={(e) => (setTags(e.target.value), setDirty(true))} />
              </Field>
            </div>
          </details>
        </div>

        <aside className="grid content-start gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS[a.status].tone}>{t(STATUS[a.status].fr, STATUS[a.status].en)}</Badge>
            {online && <a href={a.publishedUrl!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-signal underline">{t("Voir en ligne", "View online")} <ExternalLink className="size-3" /></a>}
          </div>
          {online && a.status !== "published" && (
            <p className="rounded-xl border border-warn/30 bg-warn-soft p-2.5 text-xs text-warn">{data.site.heberge ? t("Version en ligne différente : « Mettre à jour sur mon site » la remplace.", "The live version is different: \"Update on my site\" replaces it.") : t("Version en ligne différente : republiez avec « Mettre à jour sur Shopify » pour mettre le blog à jour.", "The live version is different: use \"Update on Shopify\" to update your blog.")}</p>
          )}
          <Button icon={<Check className="size-4" />} loading={saving} disabled={saving || !dirty} onClick={() => save()}>{t("Enregistrer", "Save")}</Button>
          {a.status === "draft" && !dirty && <Button variant="secondary" size="sm" disabled={saving} onClick={() => save({ status: "ready" })}>{t("Marquer comme prêt", "Mark as ready")}</Button>}

          <div className="grid gap-2 rounded-2xl border border-line p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("Image de couverture", "Cover image")}</p>
            <div className="grid aspect-[16/9] place-items-center overflow-hidden rounded-xl bg-paper-2 text-muted">{a.cover ? <img src={a.cover.thumbUrl} alt="" className="size-full object-cover" /> : <ImageIcon className="size-5" aria-hidden />}</div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setPick(true)}>{a.cover ? t("Changer", "Change") : t("Choisir", "Choose")}</Button>
              {a.cover && <Button size="sm" variant="ghost" onClick={() => set("cover", null)}>{t("Retirer", "Remove")}</Button>}
            </div>
          </div>

          {data.site.apercu && <Button variant="secondary" icon={<ExternalLink className="size-4" />} disabled={saving} onClick={async () => { const vu = dirty ? await save() : a; if (vu) window.open(`/preview/${id}/v/current/blogs/journal/${vu.slug}?es_article=${encodeURIComponent(vu.slug)}`, "_blank", "noopener"); }} data-blog-apercu>{t("Voir sur mon site (vous seul)", "See it on my site (only you)")}</Button>}
          <div className="grid gap-2 rounded-2xl border border-line p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("Publier", "Publish")}</p>
            {data.site.heberge ? (
              <>
                <Button variant="signal" icon={<Send className="size-4" />} loading={publishing === "live"} disabled={!!publishing} onClick={() => void surMonSite(true)} data-blog-montrer>{online ? t("Mettre à jour sur mon site", "Update on my site") : data.site.enLigne ? t("Publier sur mon site", "Publish on my site") : t("Prêt pour mon site", "Ready for my site")}</Button>
                {visible && <Button variant="ghost" size="sm" loading={publishing === "draft"} disabled={!!publishing} onClick={() => void surMonSite(false)} data-blog-retirer>{t("Retirer de mon site", "Remove from my site")}</Button>}
                {!data.site.enLigne && <p className="text-xs text-muted">{t("Votre site n'est pas encore en ligne : l'article paraîtra avec lui.", "Your site isn't live yet: the post will appear with it.")}</p>}
              </>
            ) : data.shopify ? (
              <>
                <Button variant="signal" icon={<Send className="size-4" />} loading={publishing === "live"} disabled={!!publishing} onClick={() => publish(true)}>{a.onShopify && online ? t("Mettre à jour sur Shopify", "Update on Shopify") : t("Publier sur Shopify", "Publish on Shopify")}</Button>
                {online ? (
                  <Button variant="ghost" size="sm" loading={publishing === "draft"} disabled={!!publishing} onClick={() => publish(false)}>{t("Retirer du blog (repasser en brouillon)", "Remove from blog (back to draft)")}</Button>
                ) : (
                  <Button variant="secondary" size="sm" loading={publishing === "draft"} disabled={!!publishing} onClick={() => publish(false)}>{t("Envoyer en brouillon sur Shopify", "Send as a draft to Shopify")}</Button>
                )}
                {visible && !online && <Button variant="ghost" size="sm" disabled={saving} onClick={() => save({ status: "draft" })} data-remettre-brouillon>{t("Remettre en brouillon", "Back to draft")}</Button>}
              </>
            ) : (
              <>
                {data.site.existe && <Button variant="signal" icon={<Eye className="size-4" />} loading={publishing === "live"} disabled={!!publishing || visible} onClick={() => void surMonSite(true)} data-blog-montrer>{visible ? t("Visible sur l'aperçu de votre site", "Shown on your site preview") : t("Montrer sur l'aperçu de mon site", "Show on my site preview")}</Button>}
                {visible && !online && <Button variant="ghost" size="sm" loading={publishing === "draft"} disabled={!!publishing} onClick={() => void surMonSite(false)} data-blog-retirer>{t("Retirer de l'aperçu", "Remove from preview")}</Button>}
                <p className="text-xs text-muted">{t("Pour vos visiteurs, l'article part avec Shopify (à brancher dans Connexions) ou avec un des fichiers ci-dessous.", "For your visitors, the post goes out through Shopify (connect it in Connections) or one of the files below.")}</p>
              </>
            )}
          </div>

          <div className="grid gap-2 rounded-2xl border border-line p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("Exporter", "Export")}</p>
            <Button variant="secondary" size="sm" icon={<ClipboardCopy className="size-3.5" />} onClick={copy}>{t("Copier le texte HTML", "Copy the HTML")}</Button>
            <Button variant="secondary" size="sm" icon={<Download className="size-3.5" />} onClick={() => void exporter("html")}>{t("Fichier HTML", "HTML file")}</Button>
            <Button variant="secondary" size="sm" icon={<Download className="size-3.5" />} onClick={() => void exporter("wxr")}>{t("WordPress / WooCommerce", "WordPress / WooCommerce")}</Button>
            <p className="text-[11px] text-muted">{t("WordPress : Outils › Importer › WordPress, puis choisissez le fichier.", "WordPress: Tools › Import › WordPress, then choose the file.")}</p>
          </div>

          <div className="grid gap-2 rounded-2xl border border-line p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("Demander une réécriture à SINA", "Ask SINA to rewrite")}</p>
            <Ligne value={instruction} onChange={(e) => setInstruction(e.target.value)} maxLength={1000} placeholder={t("Ex. plus court, plus doux", "E.g. shorter, softer")} aria-label={t("Consigne de réécriture", "Rewrite instruction")} />
            {a.reecrivable
              ? <Button variant="secondary" size="sm" icon={<Wand2 className="size-3.5" />} disabled={busy || !data.ai} onClick={rewrite}>{t("Réécrire", "Rewrite")}</Button>
              : <Button variant="secondary" size="sm" icon={<Wand2 className="size-3.5" />} loading={sina.busy} disabled={busy || !data.ai || (!words && !instruction.trim())} onClick={parSina} data-reecrire-sina>{t("L'écrire à SINA", "Write to SINA")}</Button>}
            {sina.error && <p role="alert" className="text-xs text-bad">{sina.error}</p>}
            <p className="text-[11px] text-muted">{t("Vos modifications à la main ne consomment rien.", "Your own edits don't use anything.")}</p>
          </div>

          <Button variant="danger" size="sm" icon={<Trash2 className="size-3.5" />} onClick={remove}>{t("Supprimer", "Delete")}</Button>
        </aside>
      </div>
      <MediaPicker open={pick} onClose={() => setPick(false)} kinds={["image"]} onPick={(list) => list[0] && set("cover", { id: list[0].id, url: list[0].url, thumbUrl: list[0].thumbUrl ?? list[0].url })} title={t("Image de couverture", "Cover image")} />
    </Modal>
  );
}
