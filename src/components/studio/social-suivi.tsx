"use client";
/** Vue d'ensemble, liste à relire et à publier, chiffres : les écrans où l'on sait en trois secondes quoi faire (22 décembre 2026). */
import { useMemo, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { enUS, fr } from "date-fns/locale";
import { ArrowRight, CalendarDays, CalendarPlus, Check, Clapperboard, ExternalLink, ImageIcon, Pencil, Search, Send, Sparkles, Type } from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, Input, Toggle, useToast } from "../ui";
import { useLang, useT } from "../i18n";
import { useProject } from "./project-context";
import { AssetThumb } from "./common";
import { aFaire, Dot, estRelie, ETATS, etatDe, FORMATS, NET, type Etat } from "./publications-commun";
import type { Data, PostV } from "./social-studio";
import { contient } from "@/lib/recherche";
import { insecables } from "@/lib/typographie";

const JOUR = 86_400_000;
/** Les chiffres qu'il a notés sous une publication en ligne ; null quand il n'en a noté aucun. */
const chiffresLus = (p: PostV) => { const c = p.chiffres, l = ([[c?.vues, "vues", "views"], [c?.reactions, "réactions", "reactions"], [c?.clics, "clics ou messages", "clicks or messages"]] as [number | null | undefined, string, string][]).filter((x): x is [number, string, string] => x[0] != null); return l.length ? l : null; };
type Gestes = { onOpen: (id: string) => void; onPublier: (id: string) => void; onGo: (s: string) => void };

function Rangee({ p, e, tz, onOpen, onPublier, coche }: { p: PostV; e: Etat; tz: string; onOpen: (id: string) => void; onPublier: (id: string) => void; coche?: React.ReactNode }) {
  const t = useT(); const { lang } = useLang();
  const quand = p.status === "published" ? p.publishedAt ?? p.scheduledAt : p.scheduledAt;
  return (
    <div className="flex min-w-0 items-center gap-3 p-3 sm:px-4" data-rangee={p.id} data-etat={e.cle}>
      {coche}
      <button type="button" onClick={() => onOpen(p.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" data-post={p.id}>
        {p.media[0] ? <AssetThumb a={p.media[0]} className="size-14 shrink-0 rounded-xl" /> : <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-paper-2 text-muted"><Type className="size-5" aria-hidden /></span>}
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="line-clamp-2 break-words text-sm font-medium sm:line-clamp-1">{p.title || p.caption.slice(0, 110) || t("Sans texte", "No text")}</span>
          <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted"><Dot n={p.network} />{NET[p.network]?.label} · {t(...(FORMATS[p.format] ?? [p.format, p.format]))} ·{quand ? <span className="tabular-nums">{formatInTimeZone(quand, tz, lang === "en" ? "EEE, MMM d, HH:mm" : "EEE d MMM à HH:mm", { locale: lang === "en" ? enUS : fr })}</span> : <span>{t("sans date", "no date")}</span>}</span>
          {p.status === "published" && chiffresLus(p) && <span className="text-xs font-medium tabular-nums" data-chiffres>{chiffresLus(p)!.map(([n, fr, en]) => `${n.toLocaleString(lang === "en" ? "en-GB" : "fr-FR")} ${t(fr, en)}`).join(" · ")}</span>}
          {p.blocking.length > 0 && p.status !== "published" && <span className="line-clamp-2 text-xs text-warn first-letter:uppercase">{p.blocking[0]}</span>}
          {["uncertain", "failed"].includes(p.status) && p.error && <span className="line-clamp-2 text-xs text-bad">{insecables(p.error)}</span>}
        </span>
      </button>
      <span className="hidden shrink-0 sm:block"><Badge tone={e.ton}>{t(e.fr, e.en)}</Badge></span>
      {p.status === "published" && !chiffresLus(p) && <Button size="sm" variant="ghost" className="min-h-11 shrink-0 sm:min-h-0" onClick={() => onPublier(p.id)} data-noter-chiffres>{t("Ses chiffres", "Its figures")}</Button>}
      {p.status === "published" ? p.remoteUrl && <a href={p.remoteUrl} target="_blank" rel="noreferrer" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-paper-2" aria-label={t("Voir sur le réseau", "View on the network")}><ExternalLink className="size-4" /></a>
        : (e.cle === "publier" || e.cle === "prete") && <Button size="sm" className="min-h-11 shrink-0 sm:min-h-0" variant={e.cle === "publier" ? "signal" : "secondary"} icon={<Send className="size-4" />} onClick={() => onPublier(p.id)}>{t("Publier", "Post")}</Button>}
    </div>
  );
}

/** SINA ouverte à côté, les rubriques tiennent dans une liste fermée : sans ces gestes, rien ne disait plus où créer une publication. */
const CREER = [["image", "Avec une image", "With an image", ImageIcon], ["video", "En vidéo", "As a video", Clapperboard], ["soi", "Écrire la mienne", "Write my own", Pencil], ["planifier", "Plusieurs d'un coup", "Several at once", CalendarPlus]] as const;

export function SocialOverview({ data, onOpen, onPublier, onGo }: { data: Data } & Gestes) {
  const t = useT(); const relie = estRelie(data.accounts), tz = data.timezone || "Europe/Paris";
  const vus = useMemo(() => data.posts.map((p) => ({ p, e: etatDe(p, relie) })), [data.posts, relie]);
  const aPublier = vus.filter((x) => x.e.cle === "publier").sort((a, b) => a.p.scheduledAt! - b.p.scheduledAt!);
  const aRelire = vus.filter((x) => aFaire(x.e)).sort((a, b) => (a.p.scheduledAt ?? 9e15) - (b.p.scheduledAt ?? 9e15));
  // Celles qu'il doit relire sont déjà au-dessus : ici, seulement ce qui est prêt à partir.
  const aVenir = vus.filter((x) => !aFaire(x.e) && x.p.scheduledAt && x.p.scheduledAt > Date.now() && x.p.scheduledAt < Date.now() + 7 * JOUR && x.p.status !== "published").sort((a, b) => a.p.scheduledAt! - b.p.scheduledAt!);
  const publiees = data.stats.counts.published ?? 0;
  if (!vus.length) return (
    <Empty icon={<Pencil className="size-5" />} title={t("Votre première publication commence ici", "Your first post starts here")} action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => onGo("soi")} data-premiere>{t("Écrire ma publication", "Write my post")}</Button><Button variant="secondary" icon={<Sparkles className="size-4" />} onClick={() => onGo("planifier")}>{t("En préparer plusieurs", "Prepare several")}</Button></div>}>{t("Une photo, quelques mots, un réseau. Le Studio garde tout prêt, et vous publiez d'un geste.", "A photo, a few words, a network. The Studio keeps it all ready, and you post in one tap.")}</Empty>
  );
  const Bloc = ({ titre, liste, plus, vers }: { titre: string; liste: typeof vus; plus: string; vers: string }) => (
    <Card className="overflow-hidden"><div className="flex items-center justify-between gap-3 px-4 pt-4"><h3 className="font-display text-lg font-semibold">{titre}</h3><button type="button" onClick={() => onGo(vers)} className="inline-flex min-h-11 items-center gap-1 text-sm underline-offset-4 hover:underline">{plus}<ArrowRight className="size-4" /></button></div><div className="divide-y divide-line">{liste.slice(0, 3).map((x) => <Rangee key={x.p.id} {...x} tz={tz} onOpen={onOpen} onPublier={onPublier} />)}</div></Card>
  );
  return (
    <div className="grid min-w-0 gap-5" data-overview>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-paper-2 p-5 sm:p-6">
        <div className="min-w-0"><h3 className="font-display text-2xl font-semibold" data-quoi-faire>{aPublier.length ? t(`${aPublier.length} publication${aPublier.length > 1 ? "s" : ""} à publier`, `${aPublier.length} post${aPublier.length > 1 ? "s" : ""} to publish`) : aRelire.length ? t(`${aRelire.length} publication${aRelire.length > 1 ? "s" : ""} à relire`, `${aRelire.length} post${aRelire.length > 1 ? "s" : ""} to review`) : aVenir.length ? t("Tout est prêt", "Everything is ready") : t("Rien de prévu cette semaine", "Nothing planned this week")}</h3>
          <p className="mt-1 text-sm text-muted">{aPublier.length ? (aPublier.length > 1 ? t("Leur moment est arrivé : les images et les textes sont prêts.", "Their time has come: the images and texts are ready.") : t("Son moment est arrivé : l'image et le texte sont prêts.", "Its time has come: the image and the text are ready.")) : aRelire.length ? (aRelire.length > 1 ? t("Un coup d'œil, et elles sont prêtes.", "One look, and they're ready.") : t("Un coup d'œil, et elle est prête.", "One look, and it's ready.")) : aVenir.length ? (aVenir.length > 1 ? t("Chaque publication attend son jour.", "Each post is waiting for its day.") : t("Elle attend son jour.", "It is waiting for its day.")) : t("Écrivez une publication, ou préparez-en plusieurs.", "Write a post, or prepare several.")}</p></div>
        {aPublier.length ? <Button variant="signal" icon={<Send className="size-4" />} onClick={() => onPublier(aPublier[0].p.id)}>{aPublier.length > 1 ? t("Publier la première", "Post the first one") : t("Publier", "Post")}</Button> : aRelire.length ? <Button onClick={() => onGo("publications")}>{t("Relire", "Review")}</Button> : <Button onClick={() => onGo("soi")} icon={<Pencil className="size-4" />}>{t("Écrire ma publication", "Write my post")}</Button>}
      </div>
      <div data-creer-publication>
        <h3 className="mb-2 text-sm font-medium">{t("Créer une publication", "Create a post")}</h3>
        <div className="flex flex-wrap gap-2">
          {CREER.map(([vers, frl, enl, Icone]) => <Button key={vers} size="sm" variant="secondary" className="min-h-11" icon={<Icone className="size-4" />} onClick={() => onGo(vers)}>{t(frl, enl)}</Button>)}
        </div>
      </div>
      {aPublier.length > 0 && <Bloc titre={t("À publier", "To post")} liste={aPublier} plus={t("Tout voir", "See all")} vers="publications" />}
      {aRelire.length > 0 && <Bloc titre={t("À relire", "To review")} liste={aRelire} plus={t(`Tout voir (${aRelire.length})`, `See all (${aRelire.length})`)} vers="publications" />}
      {aVenir.length > 0 && <Bloc titre={t("Prêtes pour les 7 prochains jours", "Ready for the next 7 days")} liste={aVenir} plus={t("Calendrier", "Calendar")} vers="calendrier" />}
      {!aVenir.length && <button type="button" onClick={() => onGo("calendrier")} className="inline-flex min-h-11 items-center gap-1 justify-self-start text-sm underline-offset-4 hover:underline">{t("Voir le calendrier", "See the calendar")}<ArrowRight className="size-4" aria-hidden /></button>}
      <p className="text-sm text-muted">{publiees ? t(`${publiees} publication${publiees > 1 ? "s" : ""} déjà en ligne.`, `${publiees} post${publiees > 1 ? "s" : ""} already out.`) : t("Aucune publication en ligne pour l'instant.", "No post out yet.")}</p>
    </div>
  );
}

const REGLES: [string, string, string, string, string][] = [
  ["prepare_next_week", "Préparer la semaine suivante", "Prepare next week", "Des brouillons à relire, sans l'IA.", "Drafts to review, without AI."],
  ["require_validation", "Me rappeler ce qui est à relire", "Remind me what to review", "Un message dans vos notifications.", "A message in your notifications."],
  ["schedule_approved", "Programmer ce que j'ai validé", "Schedule what I approved", "Sur vos comptes reliés, à l'heure prévue.", "On your linked accounts, at the planned time."],
  ["notify_errors", "Me prévenir d'un envoi raté", "Tell me if a send fails", "Un message dans vos notifications.", "A message in your notifications."],
];

export function PostsPanel({ data, reload, toutesLues, lireToutes, onOpen, onPublier, onGo }: { data: Data; reload: () => Promise<unknown> | void; /** Les publiées anciennes sont là aussi, ou se demandent. */ toutesLues: boolean; lireToutes: () => void } & Gestes) {
  const { id } = useProject(); const t = useT(); const toast = useToast();
  const relie = estRelie(data.accounts), tz = data.timezone || "Europe/Paris";
  const vus = useMemo(() => data.posts.map((p) => ({ p, e: etatDe(p, relie) })), [data.posts, relie]);
  const onglets = [
    ["relire", t("À relire", "To review"), (x: Etat) => aFaire(x)],
    ["publier", t("À publier", "To post"), (x: Etat) => x.cle === "publier"],
    ["pretes", t("Prêtes", "Ready"), (x: Etat) => ["prete", "programmee", "pause", "envoi"].includes(x.cle)],
    ["publiees", t("Publiées", "Posted"), (x: Etat) => x.cle === "publiee"],
    ["toutes", t("Toutes", "All"), () => true],
  ] as const;
  const [onglet, setOnglet] = useState<string>(() => (vus.some((x) => x.e.cle === "publier") ? "publier" : "relire"));
  const [coches, setCoches] = useState<Set<string>>(new Set());
  const [mots, setMots] = useState("");
  const [nombre, setNombre] = useState(40);
  const [occupe, setOccupe] = useState<string | null>(null);
  /** Les interrupteurs touchés, à leur nouvelle place le temps de l'enregistrement : chacun pour soi, le second n'attend pas le premier. */
  const [reglees, setReglees] = useState<Record<string, boolean>>({});
  const garde = onglets.find((o) => o[0] === onglet)![2];
  const liste = vus.filter((x) => garde(x.e) && contient(`${x.p.title} ${x.p.caption} ${NET[x.p.network]?.label}`, mots)).sort((a, b) => onglet === "publiees" ? (b.p.publishedAt ?? 0) - (a.p.publishedAt ?? 0) : (a.p.scheduledAt ?? 9e15) - (b.p.scheduledAt ?? 9e15));
  const validables = liste.filter((x) => ["relire", "brouillon", "idee"].includes(x.e.cle) && !x.p.blocking.length);
  const valider = async (action: "approve" | "schedule", ids: string[]) => {
    if (occupe || !ids.length) return; setOccupe(action);
    try {
      const r = await api<{ approved?: string[]; scheduled?: string[]; refused?: { id: string; reason: string }[] }>(`/api/projects/${id}/social/v2`, { body: { action, ids } });
      const n = (r.approved ?? r.scheduled ?? []).length, non = r.refused ?? [];
      if (n) toast("ok", action === "approve" ? t(`${n} publication${n > 1 ? "s" : ""} prête${n > 1 ? "s" : ""}.`, `${n} post${n > 1 ? "s" : ""} ready.`) : t(`${n} programmée${n > 1 ? "s" : ""}.`, `${n} scheduled.`));
      if (non.length) toast("bad", t(`${non.length} à corriger d'abord : ${non[0].reason}`, `${non.length} to fix first: ${non[0].reason}`));
      await reload(); setCoches(new Set());
    } catch (e) { toast("bad", (e as Error).message); } finally { setOccupe(null); }
  };
  /** La règle de ce genre : celle qui tourne, s'il en reste plusieurs d'avant. */
  const regleDe = (genre: string) => data.automations.find((x) => x.kind === genre && x.status === "active") ?? data.automations.find((x) => x.kind === genre);
  const regle = async (genre: string, oui: boolean) => {
    if (genre in reglees) return;
    setReglees((x) => ({ ...x, [genre]: oui }));
    const a = regleDe(genre);
    try { await api(`/api/projects/${id}/social/v2`, { body: a ? { action: "automation_status", automationId: a.id, status: oui ? "active" : "paused" } : { action: "automation", kind: genre } }); await reload(); }
    catch (e) { toast("bad", (e as Error).message); } finally { setReglees(({ [genre]: _fini, ...x }) => x); }
  };
  const vide: Record<string, [string, string]> = { relire: [t("Tout est relu", "Everything is reviewed"), t("Les prochaines publications à relire arriveront ici.", "The next posts to review will come here.")], publier: [t("Rien à publier maintenant", "Nothing to post right now"), t("Une publication prête arrive ici quand son heure est venue.", "A ready post comes here when its time has come.")], pretes: [t("Aucune publication prête", "No post ready"), t("Validez une publication : elle attendra son jour ici.", "Approve a post: it will wait for its day here.")], publiees: [t("Rien de publié pour l'instant", "Nothing posted yet"), t("Dites « C'est publié » après l'avoir mise en ligne : elle se range ici.", "Say “It's posted” once it's out: it is kept here.")], toutes: [t("Aucune publication", "No posts"), t("Écrivez la première.", "Write the first one.")] };
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4" data-social-posts>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t("Trier les publications", "Sort posts")}>{onglets.map(([k, mot, f]) => { const ici = vus.filter((x) => f(x.e)).length, n = k === "publiees" && !toutesLues ? Math.max(ici, data.stats.counts.published ?? 0) : ici; return <button key={k} type="button" role="tab" aria-selected={onglet === k} data-filter={k} onClick={() => { setOnglet(k); setCoches(new Set()); setNombre(40); if (k === "publiees" || k === "toutes") lireToutes(); }} className={cx("min-h-11 shrink-0 rounded-full px-4 text-sm", onglet === k ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2")}>{mot} <span className="tabular-nums opacity-60">{n}</span></button>; })}</div>
      {(vus.length > 12 || mots) && <div className="relative"><Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden /><Input type="search" value={mots} onChange={(e) => setMots(e.target.value)} placeholder={t("Un mot, un produit, un réseau", "A word, a product, a network")} aria-label={t("Chercher une publication", "Search a post")} className="pl-11" /></div>}
      {onglet === "relire" && validables.length > 1 && <div className="flex flex-wrap items-center gap-2 text-sm" data-valider-lot>
        <label className="flex min-h-11 items-center gap-3 pl-3 sm:pl-4"><input type="checkbox" className="size-5 accent-[var(--signal)]" checked={coches.size > 0 && validables.every((x) => coches.has(x.p.id))} onChange={(e) => setCoches(new Set(e.target.checked ? validables.map((x) => x.p.id) : []))} />{t("Tout choisir", "Select all")}</label>
        <span className="flex-1" />
        <Button size="sm" className="min-h-11 sm:min-h-0" icon={<Check className="size-4" />} loading={occupe === "approve"} disabled={!coches.size} onClick={() => valider("approve", [...coches])} data-action="approve-selected">{coches.size ? t(`Valider (${coches.size})`, `Approve (${coches.size})`) : t("Valider", "Approve")}</Button>
      </div>}
      {relie && onglet === "pretes" && liste.some((x) => x.p.status === "approved") && <div className="flex justify-end"><Button size="sm" icon={<CalendarDays className="size-4" />} loading={occupe === "schedule"} onClick={() => valider("schedule", liste.filter((x) => x.p.status === "approved").map((x) => x.p.id))} data-action="schedule-selected">{t("Programmer sur mes comptes", "Schedule on my accounts")}</Button></div>}
      {liste.length === 0 ? (mots.trim() ? <Empty icon={<Search className="size-5" />} title={t("Aucune publication avec ces mots", "No post with these words")} action={<Button variant="secondary" onClick={() => setMots("")}>{t("Effacer la recherche", "Clear the search")}</Button>} /> : <Empty icon={<Check className="size-5" />} title={vide[onglet][0]} action={<Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => onGo("soi")}>{t("Écrire ma publication", "Write my post")}</Button>}>{vide[onglet][1]}</Empty>)
        : <Card className="divide-y divide-line overflow-hidden">{liste.slice(0, nombre).map(({ p, e }) => <Rangee key={p.id} p={p} e={e} tz={tz} onOpen={onOpen} onPublier={onPublier} coche={onglet === "relire" && validables.length > 1 ? <input type="checkbox" className="size-5 shrink-0 accent-[var(--signal)] disabled:opacity-20" disabled={!validables.some((x) => x.p.id === p.id)} checked={coches.has(p.id)} onChange={(ev) => setCoches((s) => { const n = new Set(s); if (ev.target.checked) n.add(p.id); else n.delete(p.id); return n; })} aria-label={t(`Choisir « ${p.title || p.caption.slice(0, 40)} »`, `Select “${p.title || p.caption.slice(0, 40)}”`)} /> : undefined} />)}</Card>}
      {liste.length > nombre && <Button variant="secondary" className="justify-self-center" onClick={() => setNombre((n) => n + 40)}>{t(`Voir la suite (${liste.length - nombre})`, `Show more (${liste.length - nombre})`)}</Button>}
      <Card className="grid gap-4 p-5" data-automatismes>
        <div><h3 className="font-display text-lg font-semibold">{t("Ce que le Studio fait pour vous", "What the Studio does for you")}</h3><p className="text-sm text-muted">{t("Gratuit. Rien n'est publié sans vous.", "Free. Nothing is posted without you.")}</p></div>
        {REGLES.filter(([k]) => relie || !["schedule_approved", "notify_errors"].includes(k)).map(([k, frl, enl, dfr, den]) => { const a = regleDe(k), oui = reglees[k] ?? a?.status === "active"; return <div key={k} className="flex items-center justify-between gap-4" data-regle={k}><div className="grid min-w-0 gap-1"><Toggle checked={oui} disabled={k in reglees} onChange={(v) => regle(k, v)} label={t(frl, enl)} /><p className="pl-14 text-sm text-muted">{t(dfr, den)}{oui && data.enPause && ["prepare_next_week", "schedule_approved"].includes(k) ? ` ${t("En pause avec votre communication automatique : elle reprendra avec elle.", "Paused with your automatic communication: it resumes with it.")}` : a?.status === "active" && a.last_result ? ` ${a.last_result}` : ""}</p></div></div>; })}
      </Card>
    </div>
  );
}

export function StatsPanel({ data, onGo }: { data: Data; onGo: (s: string) => void }) {
  const t = useT(); const relie = estRelie(data.accounts);
  const lignes = data.platforms.map((pl) => { const l = data.posts.filter((p) => p.network === pl.id); return { id: pl.id, label: pl.label, publiees: data.stats.byPlatform.find((x) => x.platform === pl.id)?.published ?? l.filter((p) => p.status === "published").length, venir: l.filter((p) => ["prete", "publier", "programmee"].includes(etatDe(p, relie).cle)).length, mesures: Object.entries(data.stats.byPlatform.find((x) => x.platform === pl.id)?.metrics ?? {}).filter(([, m]) => m.value != null) }; }).filter((x) => x.publiees || x.venir);
  const total = lignes.reduce((n, x) => n + x.publiees, 0), maxi = Math.max(1, ...lignes.map((x) => x.publiees));
  const MESURES: Record<string, [string, string]> = { reach: ["Personnes touchées", "Reach"], impressions: ["Affichages", "Impressions"], views: ["Vues", "Views"], likes: ["J'aime", "Likes"], comments: ["Commentaires", "Comments"], shares: ["Partages", "Shares"], saves: ["Enregistrements", "Saves"], clicks: ["Clics", "Clicks"], interactions: ["J'aime et commentaires", "Likes and comments"], engagement: ["Réactions", "Engagement"], followers: ["Abonnés", "Followers"] };
  if (!lignes.length) return <Empty icon={<Send className="size-5" />} title={t("Vos chiffres commencent à la première publication", "Your numbers start with the first post")} action={<Button onClick={() => onGo("soi")}>{t("Écrire ma publication", "Write my post")}</Button>}>{t("Le Studio compte ce que vous publiez, réseau par réseau.", "The Studio counts what you post, network by network.")}</Empty>;
  return (
    <Card className="grid gap-6 p-5 sm:p-7" data-social-stats>
      <div><h3 className="font-display text-2xl font-semibold">{t(`${total} publication${total > 1 ? "s" : ""} en ligne`, `${total} post${total > 1 ? "s" : ""} out`)}</h3><p className="mt-1 text-sm text-muted">{t("Ce que vous avez publié, réseau par réseau.", "What you posted, network by network.")}</p></div>
      <div className="grid gap-4">{lignes.map((l) => <div key={l.id} className="grid gap-1.5"><p className="flex flex-wrap items-center gap-2 text-sm"><Dot n={l.id} /><span className="font-medium">{l.label}</span><span className="ml-auto tabular-nums">{t(`${l.publiees} publiée${l.publiees > 1 ? "s" : ""}`, `${l.publiees} posted`)}{l.venir ? <span className="text-muted">{t(`, ${l.venir} à venir`, `, ${l.venir} to come`)}</span> : null}</span></p><div className="h-2 overflow-hidden rounded-full bg-paper-2"><div className="h-full rounded-full" style={{ width: `${(l.publiees / maxi) * 100}%`, background: NET[l.id]?.color }} /></div>{l.mesures.length > 0 && <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">{l.mesures.map(([k, m]) => <div key={k} className="flex gap-1.5"><dt className="text-muted">{t(...(MESURES[k] ?? [k, k]))}</dt><dd className="tabular-nums">{m.value}</dd></div>)}</dl>}</div>)}</div>
      {!lignes.some((l) => l.mesures.length) && <p className="rounded-2xl bg-paper-2 p-4 text-sm text-muted">{t("Les vues, les mentions J'aime et les clics se lisent dans chaque réseau. Le Studio n'affiche que ce qu'il sait compter.", "Views, likes and clicks are read in each network. The Studio only shows what it can count.")}</p>}
    </Card>
  );
}
