"use client";
/**
 * LE CALENDRIER DES PUBLICATIONS (refait le 22 décembre 2026). Mois, semaine, jour, liste. La grille s'adapte à la place réelle :
 * quand elle est étroite (téléphone, ou SINA ouverte à côté), le mois devient un petit calendrier où l'on touche un jour, avec ses
 * publications dessous. Une publication se déplace à la souris ou au doigt, et le déplacement s'annule d'un geste.
 */
import { useEffect, useMemo, useState } from "react";
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameMonth, parse, startOfMonth, startOfWeek } from "date-fns";
import { enUS, fr } from "date-fns/locale";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { CalendarPlus, ChevronLeft, ChevronRight, GripVertical, Pencil, Plus, Send, Sparkles, Type } from "lucide-react";
import { api, Badge, Button, cx, Empty, Portail, useToast } from "../ui";
import { useLang, useT } from "../i18n";
import { useProject } from "./project-context";
import { AssetThumb } from "./common";
import { Dot, estRelie, ETATS, etatDe, NET } from "./publications-commun";
import { useGarde } from "./garde";
import { useGlisser } from "./glisser";
import type { Data, PostV } from "./social-studio";

type Vue = "month" | "week" | "day" | "list";
const VUES: [Vue, string, string][] = [["month", "Mois", "Month"], ["week", "Semaine", "Week"], ["day", "Jour", "Day"], ["list", "Liste", "List"]];
const FIXES = new Set(["publishing", "published", "uncertain"]);
const cle = (d: Date) => format(d, "yyyy-MM-dd");

export function CalendarPanel({ data, reload, onOpen, onPublier, onRange, onNouvelle, onPlanifier, onRetour, children }: { data: Data; reload: () => void; onOpen: (id: string) => void; onPublier: (id: string) => void; onRange: (r: { from: number; to: number }) => void; onNouvelle: (jour?: string) => void; onPlanifier: () => void; onRetour: (texte: string, annuler: () => Promise<void>) => void; children?: React.ReactNode }) {
  const { id } = useProject();
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const locale = lang === "en" ? enUS : fr;
  const tz = data.timezone || "Europe/Paris", relie = estRelie(data.accounts);
  const aujourdhui = formatInTimeZone(Date.now(), tz, "yyyy-MM-dd");
  // L'affichage choisi l'attend à la visite d'après ; ouvrir un jour depuis la grille n'est qu'un passage.
  const [gardee, garderVue] = useGarde<Vue>("publications:calendrier", "month", VUES.map((x) => x[0]));
  const [passage, setPassage] = useState(false);
  const vue: Vue = passage ? "day" : gardee;
  const [ici, setIci] = useState(() => parse(aujourdhui, "yyyy-MM-dd", new Date()));
  const [net, setNet] = useState("all");
  /** Déplacées à l'écran tout de suite, en attendant la réponse. */
  const [enRoute, setEnRoute] = useState<Record<string, number>>({});
  const posts = useMemo(() => data.posts.filter((p) => net === "all" || p.network === net).map((p) => (enRoute[p.id] ? { ...p, scheduledAt: enRoute[p.id] } : p)), [data.posts, net, enRoute]);
  const parJour = useMemo(() => {
    const m = new Map<string, PostV[]>();
    for (const p of posts) if (p.scheduledAt) { const k = formatInTimeZone(p.scheduledAt, tz, "yyyy-MM-dd"); m.set(k, [...(m.get(k) ?? []), p]); }
    for (const l of m.values()) l.sort((a, b) => a.scheduledAt! - b.scheduledAt!);
    return m;
  }, [posts, tz]);
  const jours = useMemo(() => {
    if (vue === "day") return [ici];
    const de = startOfWeek(vue === "week" ? ici : startOfMonth(ici), { weekStartsOn: 1 }), a = endOfWeek(vue === "week" ? ici : endOfMonth(ici), { weekStartsOn: 1 });
    const out: Date[] = []; for (let d = de; d <= a; d = addDays(d, 1)) out.push(d); return out;
  }, [vue, cle(ici)]);
  useEffect(() => { onRange({ from: addDays(jours[0], -1).getTime(), to: addDays(jours[jours.length - 1], 2).getTime() + (vue === "list" ? 90 * 86_400_000 : 0) }); }, [cle(jours[0]), jours.length, vue]);

  const poser = async (postId: string, at: number) => { await api(`/api/projects/${id}/social/v2/posts/${postId}`, { method: "PATCH", body: { scheduledAt: at } }); };
  const deplacer = async (postId: string, jour: string) => {
    const p = data.posts.find((x) => x.id === postId);
    if (!p?.scheduledAt || FIXES.has(p.status) || formatInTimeZone(p.scheduledAt, tz, "yyyy-MM-dd") === jour) return;
    if (jour < aujourdhui) return toast("info", t("Ce jour est passé : posez-la sur un jour à venir.", "That day has passed: drop it on a coming day."));
    const avant = p.scheduledAt; let at = fromZonedTime(`${jour}T${formatInTimeZone(avant, tz, "HH:mm")}:00`, tz).getTime();
    // Posée sur aujourd'hui à une heure déjà passée : la prochaine heure ronde, pour que le geste marche.
    if (jour === aujourdhui && at < Date.now()) { const h = Math.ceil((Date.now() + 300_000) / 3_600_000) * 3_600_000; if (formatInTimeZone(h, tz, "yyyy-MM-dd") === jour) at = h; }
    setEnRoute((x) => ({ ...x, [postId]: at }));
    const lisible = format(parse(jour, "yyyy-MM-dd", new Date()), lang === "en" ? "EEEE, MMMM d" : "EEEE do MMMM", { locale });
    try {
      await poser(postId, at); await reload();
      const fait = t(`Déplacée au ${lisible}, à ${formatInTimeZone(at, tz, "HH:mm")}.`, `Moved to ${lisible}, ${formatInTimeZone(at, tz, "HH:mm")}.`);
      // Elle était en retard : son ancien jour est passé, on ne propose pas un retour que le Studio refuserait.
      if (avant > Date.now()) onRetour(fait, async () => { await poser(postId, avant); }); else toast("ok", fait);
    } catch (e) { toast("bad", (e as Error).message); } finally { setEnRoute((x) => { const y = { ...x }; delete y[postId]; return y; }); }
  };
  const { vol, carte, poignee } = useGlisser((pid, jour) => void deplacer(pid, jour));
  const enVol = vol && data.posts.find((p) => p.id === vol.id);

  const pas = (s: 1 | -1) => setIci((d) => (vue === "month" || vue === "list" ? addMonths(d, s) : addDays(d, s * (vue === "week" ? 7 : 1))));
  const titre = vue === "day" ? format(ici, lang === "en" ? "EEEE, MMMM d" : "EEEE do MMMM", { locale })
    : vue === "week" ? (isSameMonth(jours[0], jours[6]) ? t(`${format(jours[0], "d")} au ${format(jours[6], "do MMMM yyyy", { locale })}`, `${format(jours[0], "MMMM d", { locale })} to ${format(jours[6], "d, yyyy")}`) : t(`${format(jours[0], "d MMM", { locale })} au ${format(jours[6], "d MMM yyyy", { locale })}`, `${format(jours[0], "MMM d", { locale })} to ${format(jours[6], "MMM d, yyyy", { locale })}`))
    : vue === "list" ? t("À partir d'aujourd'hui", "From today") : format(ici, "MMMM yyyy", { locale });
  const ouvrir = (p: PostV) => (etatDe(p, relie).cle === "publier" ? onPublier(p.id) : onOpen(p.id));
  const reseaux = [...new Set(data.posts.map((p) => p.network))];
  const duMois = vue === "month" ? jours.filter((d) => isSameMonth(d, ici)) : jours;
  const vide = vue !== "list" && !duMois.some((d) => parJour.get(cle(d))?.length);
  const listeJours = vue === "list" ? [...parJour.keys()].filter((k) => k >= aujourdhui).sort() : [];
  const choisi = cle(ici);

  // Fonctions et non composants : la carte tenue sous le doigt ne doit pas être recréée pendant qu'elle voyage.
  const vignette = (p: PostV, className: string) => p.media[0] ? <AssetThumb a={p.media[0]} className={cx("shrink-0 rounded-lg", className)} /> : <span className={cx("grid shrink-0 place-items-center rounded-lg bg-paper-2 text-muted", className)}><Type className="size-4" aria-hidden /></span>;
  /** Dans une case de la grille : l'essentiel sur deux lignes. */
  const puce = (p: PostV) => { const e = etatDe(p, relie), fixe = FIXES.has(p.status); return (
    <button key={p.id} type="button" data-carte data-post={p.id} {...(fixe ? {} : carte(p.id))} onClick={() => ouvrir(p)} title={`${t(e.fr, e.en)} · ${p.title || p.caption.slice(0, 80)}`} className={cx("relative grid w-full min-w-0 gap-1 overflow-hidden rounded-xl border border-line bg-card py-1.5 pl-2.5 pr-1.5 text-left transition hover:border-ink", !fixe && "cursor-grab", vol?.id === p.id && "opacity-30", p.status === "published" && "opacity-70")}>
      <span className={cx("absolute inset-y-0 left-0 w-1", e.barre)} aria-hidden />
      <span className="flex items-center gap-1.5 text-xs"><span className="font-semibold tabular-nums">{formatInTimeZone(p.scheduledAt!, tz, "HH:mm")}</span><Dot n={p.network} className="ml-auto" /><span className="sr-only">{NET[p.network]?.label}, {t(e.fr, e.en)}</span></span>
      {/* En semaine, la hauteur ne manque pas : la photo au-dessus, la phrase dessous sur toute la case, au lieu de « Le pre… ». */}
      <span className={cx("flex min-w-0 gap-1.5", vue === "month" ? "items-center" : "flex-col items-start @5xl:flex-row @5xl:items-center")}>{vignette(p, vue === "month" ? "size-7" : "size-10")}<span className={cx("min-w-0 text-xs leading-tight text-ink-2", vue === "month" ? "truncate" : "line-clamp-4 [overflow-wrap:anywhere] @5xl:line-clamp-2")}>{p.title || p.caption.slice(0, 80) || t("Sans texte", "No text")}</span></span>
    </button>
  ); };
  /** En ligne : téléphone, jour, liste. */
  const ligne = (p: PostV) => { const e = etatDe(p, relie), fixe = FIXES.has(p.status); return (
    <div key={p.id} data-carte data-agenda-post={p.id} {...(fixe ? {} : carte(p.id))} className={cx("relative flex min-w-0 items-stretch overflow-hidden rounded-2xl border border-line bg-card", vol?.id === p.id && "opacity-30")}>
      <span className={cx("w-1 shrink-0", e.barre)} aria-hidden />
      <button type="button" onClick={() => ouvrir(p)} className="flex min-w-0 flex-1 items-center gap-3 p-2.5 text-left">
        {vignette(p, "size-14")}
        <span className="grid min-w-0 flex-1 gap-1"><span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted"><b className="text-sm font-semibold tabular-nums text-ink">{formatInTimeZone(p.scheduledAt!, tz, "HH:mm")}</b><span className="inline-flex items-center gap-1"><Dot n={p.network} />{NET[p.network]?.label}</span><Badge tone={e.ton}>{t(e.fr, e.en)}</Badge></span><span className="line-clamp-2 break-words text-sm">{p.title || p.caption.slice(0, 120) || t("Sans texte", "No text")}</span></span>
      </button>
      {e.cle === "publier" && <button type="button" onClick={() => onPublier(p.id)} className="m-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 self-center rounded-full bg-signal px-3.5 text-sm font-medium text-signal-ink"><Send className="size-4" aria-hidden />{t("Publier", "Post")}</button>}
      {!fixe && <span {...poignee(p.id)} role="img" aria-label={t("Glisser vers un autre jour", "Drag to another day")} title={t("Glisser vers un autre jour", "Drag to another day")} data-poignee className="grid w-11 shrink-0 cursor-grab touch-none place-items-center text-muted"><GripVertical className="size-5" aria-hidden /></span>}
    </div>
  ); };
  const ajouter = (jour: string, className?: string) => jour < aujourdhui ? null : <button type="button" onClick={() => onNouvelle(jour)} className={cx("grid size-7 place-items-center rounded-full text-muted hover:bg-paper-2 hover:text-ink", className)} aria-label={t(`Ajouter une publication le ${format(parse(jour, "yyyy-MM-dd", new Date()), "do MMMM", { locale })}`, `Add a post on ${format(parse(jour, "yyyy-MM-dd", new Date()), "MMMM d", { locale })}`)}><Plus className="size-4" /></button>;
  const accueille = (k: string) => ({ "data-depot": k });
  const surCase = (k: string) => k >= aujourdhui && vol?.cible === k && "bg-signal-soft ring-2 ring-inset ring-signal";
  const semaine = [1, 2, 3, 4, 5, 6, 0];
  const nomJour = (d: number) => t(["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"][d], ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]);

  return (
    <div className="@container grid min-w-0 grid-cols-1 gap-4" data-social-calendar>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex items-center gap-1">
          {vue !== "list" && <><button type="button" onClick={() => pas(-1)} className="grid size-11 place-items-center rounded-full hover:bg-paper-2" aria-label={t("Avant", "Previous")}><ChevronLeft className="size-5" /></button><button type="button" onClick={() => pas(1)} className="grid size-11 place-items-center rounded-full hover:bg-paper-2" aria-label={t("Après", "Next")}><ChevronRight className="size-5" /></button></>}
          <h3 className="px-1 font-display text-xl font-semibold first-letter:uppercase @2xl:text-2xl" aria-live="polite" data-titre-periode>{titre}</h3>
        </div>
        {vue !== "list" && choisi !== aujourdhui && <button type="button" onClick={() => setIci(parse(aujourdhui, "yyyy-MM-dd", new Date()))} className="min-h-11 text-sm underline underline-offset-4">{t("Aujourd'hui", "Today")}</button>}
        <div className="flex w-full flex-wrap items-center gap-2 @2xl:ml-auto @2xl:w-auto">
          <div className="flex flex-1 rounded-full border border-line bg-card p-1 @2xl:flex-none" role="group" aria-label={t("Affichage", "View")}>{VUES.map(([v, frl, enl]) => <button key={v} type="button" data-view={v} aria-pressed={vue === v} onClick={() => { garderVue(v); setPassage(false); }} className={cx("min-h-9 flex-1 rounded-full px-3 text-sm", vue === v ? "bg-ink text-paper" : "text-ink-2 hover:text-ink")}>{t(frl, enl)}</button>)}</div>
          {reseaux.length > 1 && <select value={net} onChange={(e) => setNet(e.target.value)} data-net-filter aria-label={t("Réseau", "Network")} className="h-11 rounded-full border border-line bg-card px-4 text-sm"><option value="all">{t("Tous les réseaux", "All networks")}</option>{reseaux.map((n) => <option key={n} value={n}>{NET[n]?.label ?? n}</option>)}</select>}
        </div>
      </div>

      {vide && <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-paper-2 p-5" data-calendrier-vide>
        <div className="min-w-0"><p className="font-medium">{vue === "month" ? t("Rien de prévu ce mois-ci", "Nothing planned this month") : vue === "week" ? t("Rien de prévu cette semaine", "Nothing planned this week") : t("Rien de prévu ce jour-là", "Nothing planned that day")}</p><p className="text-sm text-muted">{t("Écrivez une publication, ou préparez-en plusieurs d'un coup.", "Write a post, or prepare several at once.")}</p></div>
        <div className="flex flex-wrap gap-2"><Button icon={<Pencil className="size-4" />} onClick={() => onNouvelle(choisi >= aujourdhui ? choisi : undefined)}>{t("Écrire une publication", "Write a post")}</Button><Button variant="secondary" icon={<Sparkles className="size-4" />} onClick={onPlanifier}>{t("En préparer plusieurs", "Prepare several")}</Button></div>
      </div>}

      {vue === "list" ? (
        listeJours.length ? <div className="grid gap-5" data-social-liste>{listeJours.map((k) => <section key={k} {...accueille(k)} className={cx("grid gap-2 rounded-2xl", surCase(k))}><h4 className={cx("text-sm font-semibold first-letter:uppercase", k === aujourdhui ? "text-signal" : "text-ink")}>{format(parse(k, "yyyy-MM-dd", new Date()), lang === "en" ? "EEEE, MMMM d" : "EEEE do MMMM", { locale })}{k === aujourdhui && ` · ${t("aujourd'hui", "today")}`}</h4>{parJour.get(k)!.map((p) => ligne(p))}</section>)}</div>
          : <Empty icon={<CalendarPlus className="size-5" />} title={t("Rien à venir", "Nothing coming up")} action={<Button onClick={() => onNouvelle()}>{t("Écrire une publication", "Write a post")}</Button>}>{t("Vos prochaines publications s'afficheront ici, dans l'ordre.", "Your next posts will show here, in order.")}</Empty>
      ) : vue === "day" ? (
        <section data-day={choisi} {...accueille(choisi)} className="grid gap-2">{(parJour.get(choisi) ?? []).map((p) => ligne(p))}{!vide && choisi >= aujourdhui && <button type="button" onClick={() => onNouvelle(choisi)} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-sm text-muted hover:border-ink hover:text-ink"><Plus className="size-4" />{t("Ajouter une publication ce jour-là", "Add a post that day")}</button>}</section>
      ) : (
        <>
          {/* Large : la grille des sept jours. */}
          <div className="hidden overflow-hidden rounded-3xl border border-line bg-card @2xl:block" data-grille>
            <div className="grid grid-cols-7 border-b border-line text-center text-xs font-medium text-muted">{semaine.map((d) => <div key={d} className="truncate px-1 py-2.5">{nomJour(d)}</div>)}</div>
            <div className="grid grid-cols-7">
              {jours.map((d, i) => { const k = cle(d), l = parJour.get(k) ?? [], dehors = vue === "month" && !isSameMonth(d, ici), maxi = vue === "month" ? 3 : 30; return (
                <div key={k} data-day={k} {...accueille(k)} className={cx("group/jour min-w-0 border-line p-1.5", i % 7 !== 6 && "border-r", i < jours.length - 7 && "border-b", vue === "month" ? "min-h-32" : "min-h-96", dehors && "bg-paper-2/60", surCase(k))}>
                  <div className="mb-1 flex h-7 items-center justify-between"><button type="button" aria-current={k === aujourdhui ? "date" : undefined} onClick={() => (setIci(d), setPassage(true))} className={cx("grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-sm tabular-nums", k === aujourdhui ? "bg-signal font-semibold text-signal-ink" : dehors || k < aujourdhui ? "text-muted hover:text-ink" : "font-medium hover:bg-paper-2")} aria-label={format(d, "do MMMM", { locale })}>{format(d, "d")}</button>{ajouter(k, "opacity-0 focus-visible:opacity-100 group-hover/jour:opacity-100")}</div>
                  <div className="grid min-w-0 gap-1.5">{l.slice(0, maxi).map((p) => puce(p))}{l.length > maxi && <button type="button" onClick={() => (setIci(d), setPassage(true))} className="rounded-lg px-1.5 py-1 text-left text-xs text-muted hover:bg-paper-2 hover:text-ink">{t(`et ${l.length - maxi} de plus`, `and ${l.length - maxi} more`)}</button>}</div>
                </div>
              ); })}
            </div>
          </div>
          {/* Étroit : un petit calendrier à toucher, puis les publications du jour. */}
          <div className="grid gap-4 @2xl:hidden" data-social-agenda>
            <div className="rounded-3xl border border-line bg-card p-2">
              <div className="grid grid-cols-7 text-center text-xs text-muted" aria-hidden>{semaine.map((d) => <span key={d} className="py-1.5">{nomJour(d).slice(0, lang === "en" ? 2 : 1)}</span>)}</div>
              <div className="grid grid-cols-7 gap-0.5">{jours.map((d) => { const k = cle(d), l = parJour.get(k) ?? [], dehors = vue === "month" && !isSameMonth(d, ici); return (
                <button key={k} type="button" data-day={k} {...accueille(k)} onClick={() => setIci(d)} aria-pressed={k === choisi} aria-label={t(`${format(d, "EEEE do MMMM", { locale })}, ${l.length} publication${l.length > 1 ? "s" : ""}`, `${format(d, "EEEE, MMMM d", { locale })}, ${l.length} post${l.length > 1 ? "s" : ""}`)} className={cx("grid h-13 content-center justify-items-center gap-1 rounded-xl text-sm tabular-nums", k === choisi ? "bg-ink text-paper" : k === aujourdhui ? "font-semibold text-signal" : dehors ? "text-muted/60" : "", surCase(k))}>
                  {format(d, "d")}<span className="flex h-1.5 gap-0.5" aria-hidden>{l.slice(0, 3).map((p) => <span key={p.id} className={cx("size-1.5 rounded-full", k === choisi ? "bg-paper" : etatDe(p, relie).barre)} />)}</span>
                </button>); })}</div>
            </div>
            {!vide && <section className="grid gap-2" data-jour-choisi={choisi}>
              <div className="flex items-center justify-between"><h4 className="text-sm font-semibold first-letter:uppercase">{format(ici, lang === "en" ? "EEEE, MMMM d" : "EEEE do MMMM", { locale })}</h4>{ajouter(choisi, "size-11")}</div>
              {(parJour.get(choisi) ?? []).map((p) => ligne(p))}
              {!parJour.get(choisi)?.length && <p className="rounded-2xl bg-paper-2 px-4 py-5 text-sm text-muted">{t("Rien ce jour-là. Touchez un jour marqué d'un point pour voir ses publications.", "Nothing that day. Tap a day with a dot to see its posts.")}</p>}
            </section>}
          </div>
          {!vide && <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted" data-calendar-legend>{[ETATS.relire, ETATS.prete, ETATS.publier, ETATS.publiee, ETATS.corriger].map((e) => <span key={e.cle} className="inline-flex items-center gap-1.5"><span className={cx("size-2.5 rounded-full", e.barre)} aria-hidden />{t(e.fr, e.en)}</span>)}</div>}
        </>
      )}
      {children}
      {vol && enVol && <Portail><div className="pointer-events-none fixed z-[95] rounded-2xl border border-signal bg-card p-2 shadow-soft" style={{ left: Math.min(vol.x + 10, window.innerWidth - vol.largeur - 8), top: vol.y + 10, width: vol.largeur }} data-en-vol><div className="flex items-center gap-2">{vignette(enVol, "size-9")}<span className="line-clamp-2 min-w-0 text-xs">{enVol.title || enVol.caption.slice(0, 60)}</span></div></div></Portail>}
    </div>
  );
}
