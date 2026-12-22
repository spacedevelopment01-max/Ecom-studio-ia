"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Heart, Search, Sparkles, Save, Trash2, ArrowRight } from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, Input, Select, Textarea, useApi, useToast } from "../ui";
import { useProject } from "./project-context";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { useT } from "../i18n";
import { ContentLangPicker, useContentLang } from "./content-lang";

type P = { id: string; sector: string; sectorLabel: string; category: string; categoryLabel: string; group: string; target: string; title: string; body: string; mine?: boolean; context?: string; objective?: string };
type Data = { prompts: P[]; favorites: string[]; sectors: { id: string; label: string }[]; categories: { id: string; label: string; group: string }[] };

/** L'onglet où le résultat d'une demande se retrouve. */
const TARGET_TAB: Record<string, string> = { produit: "produit", marque: "marque", boutique: "boutique", images: "images", videos: "videos", social: "publications", publicites: "publicites", calendrier: "calendrier" };
/** Variables du projet encore vides : où les compléter. */
const MISSING_WHERE: Record<string, [string, string]> = {
  cible: ["clients visés (onglet Marque)", "target customers (Brand tab)"],
  ton: ["ton de la marque (onglet Marque)", "brand tone (Brand tab)"],
  palette: ["palette (onglet Marque)", "palette (Brand tab)"],
  faits: ["informations confirmées (onglet Produit ou Activité)", "confirmed information (Product or Business tab)"],
  medias: ["photos (onglet Fichiers)", "photos (Files tab)"],
  lien: ["adresse du site publié", "published site address"],
  objectifs: ["objectifs (à écrire dans la demande)", "goals (write them in the request)"],
};
const TARGET_LABEL: Record<string, string> = { produit: "Produit", marque: "Marque", boutique: "Site", images: "Images", videos: "Vidéos", social: "Publications", publicites: "Publicités", calendrier: "Calendrier" };
const TARGET_LABEL_EN: Record<string, string> = { produit: "Product", marque: "Brand", boutique: "Website", images: "Images", videos: "Videos", social: "Posts", publicites: "Ads", calendrier: "Calendar" };

export default function TabPrompts() {
  const { id, data: project } = useProject();
  const toast = useToast();
  const t = useT();
  const cl = useContentLang();
  const targetLabel = (k: string) => t(TARGET_LABEL[k], TARGET_LABEL_EN[k]);
  const { data, error: listError, reload } = useApi<Data>("/api/prompts");
  const [q, setQ] = useState("");
  const [sector, setSector] = useState(project?.product.sector ?? "");
  // Le projet se charge parfois après l'onglet : le filtre prend alors son secteur (une seule fois, sans écraser un choix).
  const sectorInit = useRef(!!project?.product.sector);
  useEffect(() => {
    if (sectorInit.current || !project?.product.sector) return;
    sectorInit.current = true;
    setSector(project.product.sector);
  }, [project?.product.sector]);
  const [cat, setCat] = useState("");
  const [only, setOnly] = useState<"" | "fav" | "mine">("");
  const [sel, setSel] = useState<P | null>(null);
  const [text, setText] = useState("");
  const [filled, setFilled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [nom, setNom] = useState<string | null>(null);
  const { offer } = useAgentPanel();
  const sina = useAgentUi();
  const fav = new Set(data?.favorites ?? []);
  const results = useMemo(() => {
    const words = q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/).filter(Boolean);
    return (data?.prompts ?? []).filter((p) => {
      if (sector && p.sector !== sector && !p.mine) return false;
      if (cat && p.category !== cat) return false;
      if (only === "fav" && !fav.has(p.id)) return false;
      if (only === "mine" && !p.mine) return false;
      if (!words.length) return true;
      const hay = `${p.title} ${p.body} ${p.categoryLabel} ${p.sectorLabel}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      return words.every((w) => hay.includes(w));
    });
  }, [data, q, sector, cat, only, fav]);
  const open = (p: P) => {
    setSel(p);
    setText(p.body);
    setFilled(false);
    setMissing([]);
    setNom(null);
    // Le client lit tout de suite sa demande avec son projet, jamais un repère entre accolades (gratuit, sans IA).
    const tour = ++ouverture.current;
    api<{ body: string; missing: string[] }>(`/api/projects/${id}/prompt-fill`, { body: { body: p.body }, lang: cl.lang })
      .then((r) => { if (tour !== ouverture.current) return; setText((x) => (x === p.body ? r.body : x)); setFilled(true); setMissing(r.missing ?? []); })
      .catch(() => {});
    // Sur un écran étroit, la demande ouverte est sous la liste : on y amène le client.
    requestAnimationFrame(() => { const haut = fiche.current?.getBoundingClientRect().top ?? 0; if (haut < 0 || haut > window.innerHeight * 0.6) fiche.current?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  };
  const ouverture = useRef(0);
  const fiche = useRef<HTMLDivElement>(null);
  const fill = async () => {
    if (!sel) return;
    setBusy(true);
    try {
      const r = await api<{ body: string; missing: string[] }>(`/api/projects/${id}/prompt-fill`, { body: { body: text }, lang: cl.lang });
      setText(r.body);
      setFilled(true);
      setMissing(r.missing ?? []);
      toast("ok", t("Demande complétée avec votre projet.", "Request completed with your project."));
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  /** La demande, complétée avec le projet, est posée dans la conversation : le client la relit et l'envoie lui-même. */
  const envoyer = async () => {
    if (!sel) return;
    setBusy(true);
    try {
      const body = filled && !text.includes("{{") ? text : (await api<{ body: string }>(`/api/projects/${id}/prompt-fill`, { body: { body: text }, lang: cl.lang })).body;
      offer({ projectId: id, text: body });
      toast("ok", t("Votre demande est écrite dans la conversation : relisez-la, puis envoyez-la.", "Your request is in the conversation: read it over, then send it."));
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const favori = async () => {
    if (!sel) return;
    try {
      await api(`/api/prompts/${encodeURIComponent(sel.id)}`, { method: "PATCH", body: { favorite: !fav.has(sel.id) } });
      reload();
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast("ok", t("Demande copiée.", "Request copied."));
    } catch {
      toast("bad", t("Copie impossible ici : sélectionnez le texte et copiez-le.", "Couldn't copy here: select the text and copy it."));
    }
  };
  const enregistrer = async () => {
    const title = nom?.trim();
    if (!sel || !title || busy) return;
    setBusy(true);
    try {
      if (sel.mine) await api(`/api/prompts/${encodeURIComponent(sel.id)}`, { method: "PATCH", body: { title, body: text } });
      else await api("/api/prompts", { body: { title, sector: sel.sector, category: sel.category, target: sel.target, body: text, basedOn: sel.id } });
      toast("ok", t("Enregistrée dans « Mes demandes ».", "Saved to “My requests”."));
      setNom(null);
      reload();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const supprimer = async () => {
    if (!sel || !window.confirm(t(`Supprimer « ${sel.title} » ?`, `Delete “${sel.title}”?`))) return;
    try {
      await api(`/api/prompts/${encodeURIComponent(sel.id)}`, { method: "DELETE" });
      setSel(null);
      reload();
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  return (
    <div className="@container mx-auto grid max-w-7xl gap-5" data-demandes>
    <p className="max-w-3xl text-sm text-ink-2">{t("Pas sûr de ce que vous pouvez demander à SINA ? Prenez une demande déjà écrite pour votre métier : le Studio y met le nom de votre marque et de vos produits, vous la relisez, et SINA s'en occupe.", "Not sure what you can ask SINA? Pick a request already written for your trade: the Studio adds your brand and product names, you read it over, and SINA takes care of it.")}</p>
    <div className="grid gap-6 @[56rem]:grid-cols-[1fr_1.1fr]">
      <div>
        <div className="grid gap-2 pb-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Rechercher une demande…", "Search requests…")} className="pl-10" aria-label={t("Rechercher", "Search")} />
          </div>
          <div className="grid gap-2 @[34rem]:grid-cols-3">
            <Select value={sector} onChange={(e) => setSector(e.target.value)} aria-label={t("Secteur", "Sector")}>
              <option value="">{t("Tous les secteurs", "All sectors")}</option>
              {data?.sectors.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </Select>
            <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t("Type de tâche", "Task type")}>
              <option value="">{t("Toutes les tâches", "All tasks")}</option>
              {data?.categories.map((c) => <option key={c.id} value={c.id}>{c.group} · {c.label}</option>)}
            </Select>
            <Select value={only} onChange={(e) => setOnly(e.target.value as any)} aria-label={t("Filtre", "Filter")}>
              <option value="">{t("Toutes les demandes", "All requests")}</option>
              <option value="fav">{t("Mes favorites", "My favorites")}</option>
              <option value="mine">{t("Mes demandes", "My requests")}</option>
            </Select>
          </div>
          <p className="text-xs text-muted">{data ? t(`${results.length} ${results.length > 1 ? "demandes" : "demande"}`, `${results.length} request${results.length === 1 ? "" : "s"}`) : listError ? t("Les demandes n'ont pas pu s'afficher. Rechargez la page.", "Requests couldn't be shown. Reload the page.") : t("Les demandes arrivent…", "Loading requests…")}</p>
        </div>
        <ul className="grid gap-2 @[56rem]:max-h-[70vh] @[56rem]:overflow-y-auto @[56rem]:pr-1">
          {data && results.length === 0 && <li className="rounded-2xl border border-line p-5 text-sm">{only === "mine" ? t("Vous n'avez pas encore enregistré de demande. Ouvrez-en une, changez-la à votre goût, puis « Garder ma version ».", "You haven't saved any request yet. Open one, change it as you like, then “Keep my version”.") : t("Aucune demande ne correspond.", "No matching request.")} <button type="button" className="underline underline-offset-2" onClick={() => { setQ(""); setSector(""); setCat(""); setOnly(""); }}>{t("Tout afficher", "Show all")}</button></li>}
          {results.slice(0, 80).map((p) => (
            <li key={p.id}>
              <button type="button" aria-pressed={sel?.id === p.id} onClick={() => open(p)} className={cx("w-full rounded-2xl border p-4 text-left transition", sel?.id === p.id ? "border-ink bg-card" : "border-line bg-card hover:border-ink")}>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium">{p.title}</p>
                  {fav.has(p.id) && <Heart className="size-4 shrink-0 fill-signal text-signal" />}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge>{targetLabel(p.target)}</Badge>
                  <Badge tone="neutral">{p.sectorLabel}</Badge>
                  {p.mine && <Badge tone="signal">{t("à vous", "yours")}</Badge>}
                </div>
              </button>
            </li>
          ))}
          {results.length > 80 && <li className="py-3 text-center text-xs text-muted">{t(`Affinez la recherche pour voir les ${results.length - 80} autres.`, `Refine your search to see the other ${results.length - 80}.`)}</li>}
        </ul>
      </div>
      <div ref={fiche} className="min-w-0 scroll-mt-32">
        {sel ? (
          <Card className="flex h-full flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold">{sel.title}</h2>
                <p className="mt-1 text-xs text-muted">{sel.sectorLabel} · {sel.categoryLabel}</p>
                <p className="mt-2 text-sm text-ink-2">{t("Le résultat se retrouve dans", "The result lands in")} <a className="underline underline-offset-2" href={`/studio/${id}/${TARGET_TAB[sel.target] ?? "boutique"}`}>{targetLabel(sel.target)}</a>.</p>
              </div>
              <button
                type="button"
                onClick={favori}
                className="grid size-10 shrink-0 place-items-center rounded-full border border-line"
                aria-label={fav.has(sel.id) ? t("Retirer des favoris", "Remove from favorites") : t("Ajouter aux favoris", "Add to favorites")}
                aria-pressed={fav.has(sel.id)}
              >
                <Heart className={cx("size-4", fav.has(sel.id) && "fill-signal text-signal")} />
              </button>
            </div>
            <Textarea value={text} onChange={(e) => setText(e.target.value)} className="mt-4 min-h-[300px] flex-1 text-sm leading-relaxed" aria-label={t("Texte de la demande", "Request text")} />
            {filled && !text.includes("{{") && <p className="mt-2 text-xs text-ok">{t("Complétée avec vos produits, votre marque et vos images.", "Completed with your products, brand and images.")}</p>}
            {filled && missing.length > 0 && (
              <p className="mt-1 text-xs text-warn">{t("Encore vide dans votre projet (laissé entre crochets) : ", "Still empty in your project (left in brackets): ")}{missing.map((k) => (MISSING_WHERE[k] ? t(MISSING_WHERE[k][0], MISSING_WHERE[k][1]) : k)).join(", ")}.</p>
            )}
            <ContentLangPicker {...cl} className="mt-3" />
            <div className="mt-4 flex flex-wrap gap-2">
              {sina && <Button variant="signal" icon={<ArrowRight className="size-4" />} onClick={envoyer} loading={busy} disabled={busy || !text.trim()} data-demande-sina>{t("Écrire à SINA", "Write to SINA")}</Button>}
              <Button variant="secondary" icon={<Sparkles className="size-4" />} onClick={fill} disabled={busy || (filled && !text.includes("{{"))}>{t("Compléter avec mon projet", "Complete with my project")}</Button>
              <Button variant="ghost" icon={<Copy className="size-4" />} onClick={copier}>{t("Copier", "Copy")}</Button>
              <Button variant="ghost" icon={<Save className="size-4" />} onClick={() => setNom(sel.mine ? sel.title : `${sel.title} ${t("(ma version)", "(my version)")}`)}>{t("Garder ma version", "Keep my version")}</Button>
              {sel.mine && <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={supprimer}>{t("Supprimer", "Delete")}</Button>}
            </div>
            {nom !== null && (
              <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void enregistrer(); }}>
                <Input autoFocus value={nom} maxLength={120} onChange={(e) => setNom(e.target.value)} aria-label={t("Nom de votre demande", "Name of your request")} className="min-w-0 flex-1" />
                <Button type="submit" size="sm" disabled={busy || !nom.trim()}>{t("Enregistrer", "Save")}</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setNom(null)}>{t("Annuler", "Cancel")}</Button>
              </form>
            )}
            <p className="mt-3 text-xs text-muted">{t("Rien ne part tout seul : la demande s'écrit dans la conversation, vous l'envoyez. Si SINA doit créer quelque chose, elle annonce d'abord sa part de votre budget IA du mois.", "Nothing is sent by itself: the request is written in the conversation and you send it. If SINA needs to create something, she first tells you its share of your monthly AI budget.")}</p>
          </Card>
        ) : (
          <Empty title={t("Choisissez une demande", "Choose a request")} icon={<Sparkles className="size-5" />}>{t("Elle s'ouvre ici : vous la relisez, vous la changez si vous voulez, puis vous l'écrivez à SINA.", "It opens here: read it, change it if you like, then write it to SINA.")}</Empty>
        )}
      </div>
    </div>
    </div>
  );
}
