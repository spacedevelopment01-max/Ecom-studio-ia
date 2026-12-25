"use client";
/**
 * LES TEXTES DES PAGES, pour être trouvé sur Google (Produit, Activité, et brouillons gratuits d'un compte sans blog). Un site monté par
 * SINA porte ses propres textes : ils se changent dessus, ce panneau montre alors comment on le trouve (`etre-trouve.tsx`) et garde
 * les textes déjà écrits ici. Avec un ancien thème, écrire passe par SINA (elle dit son prix avant) ; sans IA, un brouillon gratuit.
 * L'éditeur : titres, paragraphes, listes, questions, liens, gras, italique, versions, aperçu. Changer à la main n'appelle jamais l'IA.
 */
import {useSearchParams} from "next/navigation";
import { startPolling } from "@/lib/poll";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Bold, Download, Eye, FileText, Italic, Link2, MessageCircle, MessageSquare, Plus, RotateCcw, Save, Sparkles, Trash2 } from "lucide-react";
import { api, Badge, Button, Card, cx, Field, formatDate, Input, Ligne, Select, Spinner, Textarea, useApi, useQuestion, useToast } from "../ui";
import { useT } from "../i18n";
import { useProject } from "./project-context";
import { JobProgress } from "./common";
import { AiWait } from "../wait-time";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { EtreTrouve } from "./etre-trouve";
import { toHtml } from "@/lib/seo-v2/doc-html";
import { enMotsSimples } from "@/lib/seo-v2/mots-simples";
import { Rate } from "./contenus-commun";
import { useAvantDeFermer, useEnCours } from "./publications-commun";

type Lang = "fr" | "en" | "es";
type PageRef = { key: string; title: string; url: string | null; kind: string; status: "existing" | "planned" };
type Block =
  | { id: string; kind: "h1" | "h2" | "h3" | "p"; text: string }
  | { id: string; kind: "ul" | "ol"; items: string[] }
  | { id: string; kind: "faq"; q: string; a: string }
  | { id: string; kind: "cta"; text: string; url: string | null };
type Doc = { version: number; type: string; lang: Lang; page: PageRef; primaryKeyword: string | null; meta: { seoTitle: string; metaDescription: string; slug: string; canonical: string | null; robots: string }; blocks: Block[]; schema: Record<string, unknown>[]; links: PageRef[]; meta2: { source: string; by: string; runId: string | null; createdFrom: string | null; contract?: { request: string; target: string; contextHash: string; checks: { checked: string[]; issues: string[]; unchecked: string[] } } } };
type Version = { version: number; source: string; verdict: string | null; note: string; createdAt: number; title: string; type: string; docKey: string; lang: string };
type Overview = {
  lang: Lang;
  ai: boolean;
  trouver: import("@/lib/seo-v2/etre-trouve").EtreTrouve;
  siteDeSina: boolean;
  pages: PageRef[];
  contents: Version[];
  topics: { title: string; keyword: string; covered: boolean }[];
};
type DocView = { docKey: string; doc: Doc; version: Version; versions: Version[]; html: string; indicators: { codes: string[]; issues: string[]; measures: Record<string, number | string | null>; links: { to: PageRef; note: string }[] }; edit?: { applied: boolean; summary: string; needsAi: boolean } };

const TYPE_LABEL: Record<string, [string, string]> = {
  product_page: ["Fiche produit", "Product page"],
  category_page: ["Page de collection", "Collection page"],
  service_page: ["Page de prestation", "Service page"],
  home_page: ["Page d'accueil", "Home page"],
  brand_page: ["Page « À propos »", "About page"],
  local_page: ["Page pour votre zone", "Page for your area"],
  blog_article: ["Article de blog", "Blog post"],
  faq: ["Questions et réponses", "Questions and answers"],
  metadata: ["Titre et résumé pour Google", "Title and summary for Google"],
};
const KIND_FOR: Record<string, string[]> = { product_page: ["product"], category_page: ["collection"], service_page: ["service"], home_page: ["home"], brand_page: ["brand"], local_page: ["local"] };
/** Petits menus de la barre d'outils d'un bloc (compacts, sur une ligne). */
const MINI = "h-8 w-auto max-w-[9.5rem] shrink-0 rounded-lg border border-line bg-card px-2 text-xs text-ink";
const VERDICT: Record<string, ["ok" | "info" | "warn" | "bad", string, string]> = {
  FINAL: ["ok", "Validé", "Approved"],
  PROVISIONAL: ["warn", "À relire", "To review"],
  REJECTED: ["bad", "Refusé", "Rejected"],
  RETRY: ["warn", "En correction", "Needs correction"],
};

export function ContentPanel({ types, title }: { types: string[]; title?: string }) {
  const { id, data: projectData } = useProject();
  const questionner = useQuestion();
  const t = useT();
  const toast = useToast();
  // La langue de son projet d'abord ; il peut en choisir une autre pour ce texte.
  const [choisie, setLang] = useState<Lang | null>(null), lang: Lang = choisie ?? (projectData?.settings.language === "en" ? "en" : "fr");
  const { data, reload, error } = useApi<Overview>(`/api/projects/${id}/content/v2?lang=${lang}`);
  // La page choisie et la demande commencée l'attendent quand il va voir ailleurs et qu'il revient.
  const [{ type = types[0], pageKey = "", ask = "" }, noter] = useEnCours<{ type: string; pageKey: string; ask: string }>(`${id}:textes:${types.join(",")}`);
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null), nonEnregistre = useRef(false);
  /** Changer de texte n'emporte jamais ce qui vient d'être écrit sans le demander. */
  const ouvrir = async (cle: string | null) => { if (nonEnregistre.current && cle !== open && !(await questionner({ titre: t("Fermer sans enregistrer ?", "Close without saving?"), texte: t("Ce que vous avez changé dans ce texte sera perdu.", "What you changed in this text will be lost."), bouton: t("Fermer sans enregistrer", "Close without saving"), danger: true }))) return; nonEnregistre.current = false; setOpen(cle); };
  const search=useSearchParams(),openedLink=useRef<string|null>(null),requestedContent=search.get('content');
  useEffect(()=>{if(!requestedContent||!data?.contents.some(c=>c.docKey===requestedContent&&types.includes(c.type)))return;const key=id+':'+requestedContent;if(openedLink.current===key)return;openedLink.current=key;ouvrir(requestedContent);},[id,data,requestedContent,types]);
  const sina = useAgentUi(), { offer } = useAgentPanel();

  useEffect(() => {
    if (!job) return;
    // Une requête à la fois (jamais d'empilement si le serveur est lent).
    const poller = startPolling(async () => {
      try {
        const { job: j } = await api<{ job: { status: string; result: any; error: string | null } }>(`/api/jobs/${job}`);
        if (["done", "failed", "cancelled"].includes(j.status)) {
          poller.stop();
          setJob(null);
          await reload();
          // Un autre texte est en pleine écriture : il reste ouvert, le nouveau l'attend dans la liste.
          if (j.status === "done" && j.result?.docKey) { if (!nonEnregistre.current) setOpen(j.result.docKey); if (j.result.delivery) toast(j.result.delivery.state === "ready" ? "ok" : "info", j.result.delivery.message); }
          else if (j.status === "failed") toast("bad", j.error ?? t("La rédaction a échoué.", "Writing failed."));
        }
      } catch {}
    }, 2000);
    return () => poller.stop();
  }, [job, reload, t, toast]);

  if (!data) return error ? <Rate message={error} reessayer={reload} /> : <Card className="grid place-items-center p-10 text-muted"><Spinner className="size-5" /></Card>;
  const pages = data.pages.filter((p) => (KIND_FOR[type] ?? []).includes(p.kind));
  const list = data.contents.filter((c) => types.includes(c.type));
  const blog = types.includes("blog_article");
  // Écrire ici ne sert qu'à un ancien thème, ou au brouillon gratuit d'un compte sans blog ; ailleurs, les textes vivent sur le site.
  const generateur = blog || (!data.siteDeSina && !!projectData?.theme);
  // Avec l'IA, c'est SINA qui écrit : elle dit son prix, il l'accepte, elle s'en occupe.
  const parSina = data.ai && !blog && sina;
  const demander = () => {
    // La page que la liste montre, même sans y avoir touché.
    const page = (pages.find((x) => x.key === pageKey) ?? pages[0])?.title ?? "", quoi = t(TYPE_LABEL[type]?.[0] ?? "", TYPE_LABEL[type]?.[1] ?? "");
    offer({ projectId: id, text: t(`Écris les textes de ma page « ${page || quoi} » pour qu'on la trouve sur Google.${ask.trim() ? ` ${ask.trim()}` : ""}`, `Write the copy for my "${page || quoi}" page so people find it on Google.${ask.trim() ? ` ${ask.trim()}` : ""}`) });
  };

  const generate = async () => {
    if (busy || job) return;
    setBusy(true);
    try {
      const r = await api<{ docKey?: string; jobId?: string; notes?: string[]; delivery?: { state: string; message: string } }>(`/api/projects/${id}/content/v2`, { body: { type, pageKey: type === "blog_article" ? null : pageKey || pages[0]?.key || null, lang, request: ask || null, keyword: type === "blog_article" && pageKey ? pageKey : null } });
      if (r.jobId) setJob(r.jobId);
      else if (r.docKey) {
        await reload();
        ouvrir(r.docKey);
        toast(r.delivery?.state === "ready" ? "ok" : "info", r.delivery?.message ?? t("Texte enregistré, à relire et compléter.", "Content saved, review and complete it."));
      }
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-w-0 gap-6">
    {!blog && <EtreTrouve vue={data.trouver} siteDeSina={data.siteDeSina} />}
    {(generateur || list.length > 0) && (
    <Card className="min-w-0 p-5 sm:p-7" data-content-panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold">{title ?? (generateur ? t("Les textes de vos pages", "Your page copy") : t("Textes gardés ici", "Copy kept here"))}</h3>
          <p className="mt-1 text-sm text-muted">{generateur
            ? t("Écrits avec vos seules informations : rien n'est inventé, ce qui manque est marqué « À compléter ». Ce que vous changez n'est jamais écrasé.", "Written from your information only: nothing is made up, anything missing is marked “To complete”. Your edits are never overwritten.")
            : t("Ils ont été écrits à part de votre site et ne s'y affichent pas. Copiez ce qui vous sert.", "They were written apart from your website and don't appear on it. Copy whatever is useful.")}</p>
        </div>
        {generateur && !parSina && (
          <Select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t("Langue du contenu", "Content language")} className="h-9 w-auto text-sm">
            <option value="fr">Français</option>
            <option value="en">English</option>
            <option value="es">Español</option>
          </Select>
        )}
      </div>

      {generateur && (
      <div className="mt-5 grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Field label={t("Texte à écrire", "Copy to write")} htmlFor="cnt-type">
          <Select id="cnt-type" value={type} onChange={(e) => noter({ type: e.target.value, pageKey: "" })}>
            {types.map((x) => <option key={x} value={x}>{t(TYPE_LABEL[x]?.[0] ?? x, TYPE_LABEL[x]?.[1] ?? x)}</option>)}
          </Select>
        </Field>
        {type === "blog_article" ? (
          <Field label={t("Sujet", "Topic")} htmlFor="cnt-topic">
            <Select id="cnt-topic" value={pageKey} onChange={(e) => noter({ pageKey: e.target.value })}>
              <option value="">{t("Premier sujet proposé", "First suggested topic")}</option>
              {data.topics.map((x) => <option key={x.keyword} value={x.keyword}>{x.title}{x.covered ? t(" (déjà traité)", " (already covered)") : ""}</option>)}
            </Select>
          </Field>
        ) : pages.length > 1 ? (
          <Field label={t("Page", "Page")} htmlFor="cnt-page">
            <Select id="cnt-page" value={pageKey} onChange={(e) => noter({ pageKey: e.target.value })}>
              {pages.map((p) => <option key={p.key} value={p.key}>{p.title}{p.status === "planned" ? t(" (prévue)", " (planned)") : ""}</option>)}
            </Select>
          </Field>
        ) : <div />}
        <Field label={t("Demande particulière (facultatif)", "Specific request (optional)")} htmlFor="cnt-ask">
          <Ligne id="cnt-ask" value={ask} maxLength={600} onChange={(e) => noter({ ask: e.target.value })} placeholder={t("Ex. rassurer sur l'entretien", "E.g. reassure about care")} />
        </Field>
        <div className="flex items-end">
          {parSina
            ? <Button variant="signal" icon={<MessageCircle className="size-4" />} onClick={demander} data-texte-sina>{t("Demander à SINA", "Ask SINA")}</Button>
            : <Button variant="signal" icon={<Sparkles className="size-4" />} loading={busy || !!job} onClick={generate}>{t("Préparer un brouillon (gratuit)", "Prepare a draft (free)")}</Button>}
        </div>
      </div>
      )}
      {(() => {
        // Rédaction en cours : avancement et temps de la tâche (IA), sinon temps de la rédaction directe.
        const running = job ? projectData?.active.find((x) => x.id === job) : null;
        return running ? <JobProgress job={running} className="mt-3" /> : <AiWait busy={busy || !!job} label={t("Rédaction du texte…", "Writing the text…")} waitKey="content-write" expectedMs={30000} className="mt-3" />;
      })()}

      {list.length > 0 && (
        <ul className="mt-5 grid gap-2">
          {list.map((c) => (
            <li key={c.docKey}>
              <button type="button" aria-expanded={open === c.docKey} onClick={() => ouvrir(open === c.docKey ? null : c.docKey)} className={cx("flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left hover:border-ink", open === c.docKey ? "border-ink" : "border-line")}>
                <FileText className="size-4 shrink-0 text-muted" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words font-medium">{c.title}</span>
                  <span className="text-xs text-muted">{t(TYPE_LABEL[c.type]?.[0] ?? c.type, TYPE_LABEL[c.type]?.[1] ?? c.type)} · {t(`version ${c.version}`, `version ${c.version}`)}{c.lang !== "fr" ? ` · ${c.lang.toUpperCase()}` : ""}{c.source !== "engine" ? t(" · modifié par vous", " · edited by you") : ""}</span>
                </span>
                {c.verdict && VERDICT[c.verdict] && <Badge tone={VERDICT[c.verdict][0]}>{t(VERDICT[c.verdict][1], VERDICT[c.verdict][2])}</Badge>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && <DocEditor key={open} projectId={id} docKey={open} onSaved={reload} onEcrit={(oui) => { nonEnregistre.current = oui; }} />}
    </Card>
    )}
    </div>
  );
}

function DocEditor({ projectId, docKey, onSaved, onEcrit }: { projectId: string; docKey: string; onSaved: () => void; /** Il reste (ou non) quelque chose à enregistrer. */ onEcrit: (oui: boolean) => void }) {
  const demander = useQuestion();
  const t = useT();
  const toast = useToast();
  const base = `/api/projects/${projectId}/content/v2/${encodeURIComponent(docKey)}`;
  const { data, setData, error, reload } = useApi<DocView>(base);
  const [doc, setDoc] = useState<Doc | null>(null), courant = useRef(doc); courant.current = doc;
  const [dirty, setDirty] = useState(false);
  useAvantDeFermer(dirty);
  useEffect(() => { onEcrit(dirty); }, [dirty]);
  /** La réponse est le texte enregistré : l'écran la prend tout de suite. Ce qui a été écrit pendant l'envoi reste, à enregistrer. */
  const recevoir = (v: DocView, parti: Doc | null) => { setData(v); if (courant.current === parti) { setDoc(v.doc); setDirty(false); } };
  const [preview, setPreview] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [chat, setChat] = useState("");
  const [busy, setBusy] = useState(false);
  const { offer } = useAgentPanel(), sina = useAgentUi();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (data && !dirty) setDoc(data.doc);
  }, [data, dirty]);

  const update = useCallback((fn: (d: Doc) => Doc) => {
    setDoc((d) => (d ? fn(d) : d));
    setDirty(true);
  }, []);
  if (!data || !doc) return error && !data ? <Rate message={error} reessayer={reload} /> : <div className="grid place-items-center py-8 text-muted"><Spinner className="size-5" /></div>;

  const setBlock = (id: string, patch: Partial<Block>) => update((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? ({ ...b, ...patch } as Block) : b)) }));
  const move = (i: number, dir: -1 | 1) => update((d) => {
    const blocks = [...d.blocks];
    const j = i + dir;
    if (j < 0 || j >= blocks.length) return d;
    [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
    return { ...d, blocks };
  });
  const remove = (id: string) => update((d) => ({ ...d, blocks: d.blocks.filter((b) => b.id !== id) }));
  const add = (i: number, kind: Block["kind"]) => update((d) => {
    const nid = `u${Math.random().toString(36).slice(2, 10)}`;
    const b: Block = kind === "ul" || kind === "ol" ? { id: nid, kind, items: [""] } : kind === "faq" ? { id: nid, kind, q: "", a: "" } : kind === "cta" ? { id: nid, kind, text: "", url: null } : { id: nid, kind, text: "" };
    const blocks = [...d.blocks];
    blocks.splice(i + 1, 0, b);
    return { ...d, blocks };
  });
  // Mise en forme du texte sélectionné dans un paragraphe (aucune IA).
  const wrap = async (id: string, kind: "bold" | "italic" | "link") => {
    const b = doc.blocks.find((x) => x.id === id);
    if (!b || !("text" in b)) return;
    // Passage sélectionné dans le paragraphe (la sélection reste dans le champ quand on clique sur le bouton).
    const el = root.current?.querySelector<HTMLTextAreaElement>(`textarea[data-block="${id}"]`);
    const [s, e] = el ? [el.selectionStart, el.selectionEnd] : [0, 0];
    if (s === e) return toast("bad", t("Sélectionnez d'abord le texte à mettre en forme.", "Select the text to format first."));
    const sel = b.text.slice(s, e);
    let out = sel;
    if (kind === "bold") out = `**${sel}**`;
    else if (kind === "italic") out = `*${sel}*`;
    else {
      const url = await demander({ titre: t("Où mène ce lien ?", "Where does this link go?"), raison: t("Adresse de la page", "Page address"), exemple: t("/products/mon-produit", "/products/my-product"), max: 500, bouton: t("Poser le lien", "Add the link") });
      if (!url) return;
      if (!/^\/(?!\/)\S*$|^https:\/\/\S+$/.test(url)) return toast("bad", t("Cette adresse n'est pas possible : une page du site (« /… ») ou une adresse qui commence par https://.", "This address isn't possible: a page of the site (\"/…\") or an address starting with https://."));
      out = `[${sel}](${url})`;
    }
    setBlock(id, { text: b.text.slice(0, s) + out + b.text.slice(e) });
  };

  const save = async () => {
    if (busy) return false;
    setBusy(true);
    try {
      recevoir(await api<DocView>(base, { method: "PUT", body: { doc, expectedVersion: data.version.version } }), doc);
      onSaved();
      toast("ok", t("Enregistré : nouvelle version créée.", "Saved: new version created."));
      return true;
    } catch (e) {
      toast("bad", (e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  /** Un fichier vient de la version enregistrée : ce qui vient d'être écrit est gardé d'abord. */
  const exporter = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!dirty) return;
    const { href } = e.currentTarget;
    e.preventDefault();
    if (await save()) window.location.href = href;
  };
  const send = async () => {
    if (!chat.trim() || busy) return;
    if (dirty) return toast("bad", t("Enregistrez d'abord vos modifications.", "Save your changes first."));
    setBusy(true);
    try {
      const r = await api<DocView>(base, { body: { action: "edit", request: chat, selected } });
      // Une vraie réécriture : SINA s'en charge, avec son prix avant. Sa demande part telle qu'il l'a écrite.
      if (r.edit?.needsAi && sina) { offer({ projectId, text: t(`Dans mon texte « ${doc.page.title} » : ${chat.trim()}`, `In my text "${doc.page.title}": ${chat.trim()}`) }); setChat(""); return; }
      setChat("");
      recevoir(r, doc);
      onSaved();
      toast(r.edit?.applied ? "ok" : "bad", r.edit?.summary ?? "");
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const restore = async (v: number) => {
    if (busy || (dirty && !(await demander({ titre: t("Abandonner vos modifications ?", "Discard your changes?"), texte: t("Cette version remplacera ce que vous n'avez pas enregistré.", "This version will replace what you haven't saved."), bouton: t("Revenir à cette version", "Go back to this version"), danger: true })))) return;
    setBusy(true);
    try {
      recevoir(await api<DocView>(base, { body: { action: "restore", version: v } }), doc);
      onSaved();
      toast("ok", t(`Version ${v} restaurée (copie : rien n'est perdu).`, `Version ${v} restored (copy: nothing is lost).`));
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const ind = data.indicators;
  const count = (n: number, max: number) => <span className={cx("text-xs", n > max ? "text-warn" : "text-muted")}>{n}/{max}</span>;

  return (
    <div ref={root} className="mt-5 grid gap-5 border-t border-line pt-5" data-content-editor>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="signal" icon={<Save className="size-4" />} loading={busy} disabled={!dirty} onClick={save}>{t("Enregistrer", "Save")}</Button>
        <Button size="sm" variant="secondary" icon={<Eye className="size-4" />} onClick={() => setPreview((v) => !v)}>{preview ? t("Modifier", "Edit") : t("Aperçu", "Preview")}</Button>
        <a className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink" href={`${base}?export=html`} onClick={exporter}><Download className="size-3.5" /> {t("Page web", "Web page")}</a>
        <a className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink" href={`${base}?export=md`} onClick={exporter}><Download className="size-3.5" /> {t("Texte seul", "Text only")}</a>
        <a className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink" href={`${base}?export=json`} onClick={exporter}><Download className="size-3.5" /> {t("Pour un développeur", "For a developer")}</a>
        {dirty && <span className="text-xs text-warn">{t("Modifications non enregistrées", "Unsaved changes")}</span>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Titre affiché par Google", "Title shown by Google")} htmlFor="seo-title" hint={count(doc.meta.seoTitle.length, 60)}>
          <Ligne id="seo-title" value={doc.meta.seoTitle} onChange={(e) => update((d) => ({ ...d, meta: { ...d.meta, seoTitle: e.target.value } }))} />
        </Field>
        <Field label={t("Fin de l'adresse de la page", "End of the page address")} htmlFor="seo-slug">
          <Input id="seo-slug" value={doc.meta.slug} onChange={(e) => update((d) => ({ ...d, meta: { ...d.meta, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-") } }))} />
        </Field>
        <div className="sm:col-span-2">
          <Field label={t("Résumé affiché par Google", "Summary shown by Google")} htmlFor="seo-desc" hint={count(doc.meta.metaDescription.length, 155)}>
            <Textarea id="seo-desc" rows={2} value={doc.meta.metaDescription} onChange={(e) => update((d) => ({ ...d, meta: { ...d.meta, metaDescription: e.target.value } }))} />
          </Field>
        </div>
        <p className="text-xs text-muted sm:col-span-2">{t("60 et 155 signes sont des repères : Google affiche ce qu'il veut.", "60 and 155 characters are guides: Google shows what it wants.")}{doc.primaryKeyword ? t(` Recherche visée : « ${doc.primaryKeyword} ».`, ` Target search: “${doc.primaryKeyword}”.`) : ""}</p>
      </div>

      {doc.meta2.contract && (doc.meta2.contract.request || doc.meta2.contract.checks.checked.length > 0) && <div className="rounded-xl border border-line p-3 text-sm">
        <p className="font-medium">{t("Votre demande", "Your request")}</p>
        {doc.meta2.contract.request && <p className="mt-1 whitespace-pre-wrap">{doc.meta2.contract.request}</p>}
        {!!doc.meta2.contract.checks.checked.length && <p className="mt-2">{t("Vérifié : ", "Checked: ")}{doc.meta2.contract.checks.checked.join(" ; ")}</p>}
        {[...doc.meta2.contract.checks.issues, ...doc.meta2.contract.checks.unchecked].map((text, i) => <p key={i} className="mt-1 text-muted">{enMotsSimples(text)}</p>)}
      </div>}

      {preview ? (
        <article className="text-[15px] leading-relaxed [&_a]:text-signal [&_a]:underline [&_details]:my-2 [&_h1]:font-display [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-5 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:font-semibold [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_summary]:font-medium [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: toHtml(doc) }} />
      ) : (
        <ol className="grid gap-3">
          {doc.blocks.map((b, i) => (
            <li key={b.id} className={cx("rounded-2xl border p-3", selected.includes(b.id) ? "border-signal" : "border-line")}>
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <label className="mr-1 inline-flex items-center gap-1 text-xs text-muted">
                  <input type="checkbox" checked={selected.includes(b.id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, b.id] : s.filter((x) => x !== b.id)))} />
                  {t("choisir", "pick")}
                </label>
                {"text" in b && b.kind !== "cta" ? (
                  <select value={b.kind} onChange={(e) => setBlock(b.id, { kind: e.target.value as "p" })} className={MINI} aria-label={t("Genre du passage", "Passage type")}>
                    <option value="h1">{t("Grand titre", "Main title")}</option>
                    <option value="h2">{t("Titre", "Heading")}</option>
                    <option value="h3">{t("Petit titre", "Small heading")}</option>
                    <option value="p">{t("Paragraphe", "Paragraph")}</option>
                  </select>
                ) : (
                  <Badge>{b.kind === "faq" ? t("Question", "Question") : b.kind === "cta" ? t("Bouton", "Button") : t("Liste", "List")}</Badge>
                )}
                {b.kind === "p" && (
                  <>
                    <button type="button" className="rounded-lg p-1 hover:bg-paper-2" title={t("Gras", "Bold")} onClick={() => wrap(b.id, "bold")}><Bold className="size-3.5" /></button>
                    <button type="button" className="rounded-lg p-1 hover:bg-paper-2" title={t("Italique", "Italic")} onClick={() => wrap(b.id, "italic")}><Italic className="size-3.5" /></button>
                    <button type="button" className="rounded-lg p-1 hover:bg-paper-2" title={t("Lien", "Link")} onClick={() => wrap(b.id, "link")}><Link2 className="size-3.5" /></button>
                  </>
                )}
                <span className="flex-1" />
                <button type="button" className="rounded-lg p-1 hover:bg-paper-2" title={t("Monter", "Move up")} onClick={() => move(i, -1)}><ArrowUp className="size-3.5" /></button>
                <button type="button" className="rounded-lg p-1 hover:bg-paper-2" title={t("Descendre", "Move down")} onClick={() => move(i, 1)}><ArrowDown className="size-3.5" /></button>
                <select value="" onChange={(e) => e.target.value && add(i, e.target.value as Block["kind"])} className={MINI} aria-label={t("Ajouter un passage après", "Add a passage after")}>
                  <option value="">{t("+ ajouter", "+ add")}</option>
                  <option value="p">{t("Paragraphe", "Paragraph")}</option>
                  <option value="h2">{t("Titre", "Heading")}</option>
                  <option value="ul">{t("Liste", "List")}</option>
                  <option value="faq">{t("Question", "Question")}</option>
                </select>
                <button type="button" className="rounded-lg p-1 text-bad hover:bg-bad-soft" title={t("Supprimer", "Delete")} onClick={() => remove(b.id)}><Trash2 className="size-3.5" /></button>
              </div>
              {(b.kind === "h1" || b.kind === "h2" || b.kind === "h3") && <Ligne value={b.text} onChange={(e) => setBlock(b.id, { text: e.target.value })} className={cx("font-semibold", b.kind === "h1" && "text-lg")} />}
              {b.kind === "p" && <Textarea autoGrow rows={3} data-block={b.id} value={b.text} onChange={(e) => setBlock(b.id, { text: e.target.value })} />}
              {(b.kind === "ul" || b.kind === "ol") && <Textarea autoGrow rows={3} value={b.items.join("\n")} onChange={(e) => setBlock(b.id, { items: e.target.value.split("\n") })} aria-label={t("Une ligne par élément", "One line per item")} />}
              {b.kind === "faq" && (
                <div className="grid gap-2">
                  <Ligne value={b.q} onChange={(e) => setBlock(b.id, { q: e.target.value })} placeholder={t("Question", "Question")} />
                  <Textarea autoGrow rows={2} value={b.a} onChange={(e) => setBlock(b.id, { a: e.target.value })} placeholder={t("Réponse", "Answer")} />
                </div>
              )}
              {b.kind === "cta" && <Ligne value={b.text} onChange={(e) => setBlock(b.id, { text: e.target.value })} />}
            </li>
          ))}
          <li><Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => add(doc.blocks.length - 1, "p")}>{t("Ajouter un paragraphe", "Add a paragraph")}</Button></li>
        </ol>
      )}

      <div className="grid gap-2 rounded-2xl border border-line p-4" data-content-chat>
        <p className="flex items-center gap-2 font-semibold"><MessageSquare className="size-4" /> {t("Demander une retouche", "Ask for an edit")}</p>
        <p className="text-xs text-muted">{t("Gratuit et tout de suite : « Raccourcis ce paragraphe », « Ajoute des questions », « Remplace “bleu” par “bleu nuit” ». Pour réécrire, SINA s'en charge et vous dit son prix avant.", "Free and instant: “Shorten this paragraph”, “Add a FAQ”, “Replace “blue” with “navy””. To rewrite, SINA takes care of it and tells you the price first.")}</p>
        <div className="flex gap-2">
          <Ligne value={chat} onChange={(e) => setChat(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder={selected.length ? t(selected.length > 1 ? `Pour ces ${selected.length} passages…` : "Pour ce passage…", selected.length > 1 ? `For these ${selected.length} passages…` : "For this passage…") : t("Votre demande", "Your request")} />
          <Button loading={busy} onClick={send}>{t("Envoyer", "Send")}</Button>
        </div>
        <AiWait busy={busy} label={t("Retouche du texte…", "Editing the text…")} waitKey="content-edit" expectedMs={15000} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-paper-2 p-4 text-sm" data-seo-indicators>
          <p className="font-semibold">{t("Ce que Google regarde", "What Google looks at")}</p>
          <p className="mt-1 text-muted">{t(`${ind.measures.words ?? 0} mot${Number(ind.measures.words ?? 0) > 1 ? "s" : ""}`, `${ind.measures.words ?? 0} word${Number(ind.measures.words) === 1 ? "" : "s"}`)}{ind.measures.placeholders ? t(` · ${ind.measures.placeholders} à compléter`, ` · ${ind.measures.placeholders} to complete`) : ""}</p>
          {ind.issues.length ? <ul className="mt-2 list-disc pl-5 text-warn">{ind.issues.slice(0, 10).map((x) => <li key={x}>{enMotsSimples(x)}</li>)}</ul> : <p className="mt-2 text-ok">{t("Aucun défaut trouvé.", "No problem found.")}</p>}
          {ind.links.length > 0 && (
            <>
              <p className="mt-3 font-semibold">{t("Liens utiles vers vos autres pages", "Useful links to your other pages")}</p>
              <ul className="mt-1 list-disc pl-5">{ind.links.map((l) => <li key={l.to.key}>{l.to.title} — <span className="text-muted">{l.note}</span></li>)}</ul>
            </>
          )}
        </div>
        <div className="rounded-2xl bg-paper-2 p-4 text-sm">
          <p className="font-semibold">{t("Versions", "Versions")}</p>
          <ul className="mt-2 grid max-h-56 gap-1.5 overflow-auto">
            {data.versions.map((v) => (
              <li key={v.version} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 break-words">{t(`Version ${v.version}`, `Version ${v.version}`)} · {formatDate(v.createdAt, { day: "numeric", month: "short" })} · {v.source === "engine" ? t("écrite par le Studio", "written by the Studio") : t("changée par vous", "changed by you")}</span>
                {v.version !== data.version.version && <Button size="sm" variant="secondary" icon={<RotateCcw className="size-3.5" />} onClick={() => restore(v.version)}>{t("Restaurer", "Restore")}</Button>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
