"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpenText, GraduationCap, PlayCircle, X } from "lucide-react";
import { cx, Modal } from "../ui";
import { useAgentUi } from "./agent-ui-context";
import { useLang, useT } from "../i18n";
import { guide, TUTORIAL_IDS, tutorialFile, tutorialFor, tutorialTab, type TutorialId, type TutorialTiming } from "@/lib/tutorials";
import { spaceVisible } from "@/lib/studio-nav";
import { useOptionalProject } from "./project-context";
import { contactModesOf } from "@/lib/project-types";
import { insecables } from "@/lib/typographie";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** « Chaque écran a son guide » se dit une seule fois par appareil : une bulle à chaque nouvel onglet fatiguerait. */
const VU = "ecs-guide-vu";

/** Le bouton « Guide » de l'en-tête, et sa bulle à la toute première visite. */
export function TutorialButton({ tab, business }: { tab: string; business?: "products" | "services" }) {
  const t = useT();
  // Le tableau de bord n'a pas de guide : SINA y guide le client elle-même.
  const id = tutorialFor(tab, business);
  const [open, setOpen] = useState<TutorialId | null>(null);
  const [nudge, setNudge] = useState(false);
  useEffect(() => {
    if (!id) return;
    try { setNudge(!localStorage.getItem(VU)); } catch { setNudge(false); }
  }, [id]);
  if (!id) return null;
  const seen = () => { try { localStorage.setItem(VU, "1"); } catch {} setNudge(false); };
  const show = () => { seen(); setOpen(id); };
  const filme = !!guide(id).filme;
  return (
    <>
      {/* Le bouton bat une seule fois dans la vie du client (avec la bulle), puis reste calme. */}
      <button type="button" onClick={show} className={cx("tuto-bouton flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-sm font-medium transition hover:border-ink", nudge && "tuto-blink")} title={t("Le guide de cet écran", "The guide to this screen")} data-guide={id}>
        {filme ? <PlayCircle className="size-4 text-signal" aria-hidden /> : <BookOpenText className="size-4 text-signal" aria-hidden />}
        <span className="hidden md:inline">{t("Guide", "Guide")}</span>
        <span className="sr-only md:hidden">{t("Le guide de cet écran", "The guide to this screen")}</span>
      </button>
      {/* Portail : l'en-tête floute son fond (backdrop-filter), ce qui piégerait un élément « fixed » à l'intérieur. */}
      {/* Sur l'écran « Marque », SINA guide elle-même : pas de bulle posée sur la marque du client (le bouton reste). */}
      {nudge && tab !== "marque" && createPortal(<TutorialNudge onWatch={show} onClose={seen} />, document.body)}
      {open && createPortal(<TutorialPlayer id={open} business={business} onPick={setOpen} onClose={() => setOpen(null)} />, document.body)}
    </>
  );
}

/** Entrée « Guides » du menu : ouvre le guide de l'onglet affiché, avec la liste des autres. */
export function TutorialsMenuLink({ tab, business, folded }: { tab: string; business?: "products" | "services"; folded?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState<TutorialId | null>(null);
  const label = t("Guides du Studio", "Studio guides");
  return (
    <>
      <button type="button" onClick={() => setOpen(tutorialFor(tab, business) ?? "marque")} title={folded ? label : undefined} aria-label={folded ? label : undefined} className={cx("flex items-center gap-3 rounded-xl py-2 text-left text-sm text-ink-2 hover:bg-paper-2 short:py-1.5", folded ? "justify-center" : "px-3")}>
        <GraduationCap className="size-4 shrink-0" />{!folded && ` ${label}`}
      </button>
      {open && createPortal(<TutorialPlayer id={open} business={business} onPick={setOpen} onClose={() => setOpen(null)} />, document.body)}
    </>
  );
}

function TutorialNudge({ onWatch, onClose }: { onWatch: () => void; onClose: () => void }) {
  const t = useT();
  const agentEnabled = useAgentUi();
  const { lang } = useLang();
  return (
    // Téléphone : carte compacte en haut de l'écran, pour ne jamais recouvrir la zone de saisie (en bas).
    <div data-tuto-nudge className={cx("fixed right-3 top-[calc(4.25rem+env(safe-area-inset-top))] z-[60] flex w-[min(360px,calc(100vw-1.5rem))] items-center gap-3 rounded-2xl border border-line bg-card p-2.5 shadow-soft lg:right-5 lg:top-auto lg:w-[min(360px,calc(100vw-2.5rem))] lg:items-start lg:p-4", agentEnabled ? "lg:bottom-24" : "lg:bottom-5")}>
      <span className="hidden size-9 shrink-0 place-items-center rounded-xl bg-signal-soft text-signal lg:grid"><BookOpenText className="size-5" aria-hidden /></span>
      <div className="flex min-w-0 flex-1 items-center gap-2 lg:block">
        <p className="min-w-0 flex-1 text-sm font-semibold">{t("Première visite ?", "First time here?")}<span className="font-normal text-muted lg:hidden"> {t("Chaque écran a son guide.", "Every screen has its guide.")}</span></p>
        <p className="mt-0.5 hidden text-sm text-muted lg:block">{t("Chaque écran a son guide : l'essentiel en quelques lignes, toujours en haut de la page.", "Every screen has its guide: the essentials in a few lines, always at the top of the page.")}</p>
        <button type="button" onClick={onWatch} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-signal px-4 text-sm font-semibold text-signal-ink lg:mt-2.5"><BookOpenText className="size-4" aria-hidden /> {t("Lire", "Read")}</button>
      </div>
      <button type="button" onClick={onClose} className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-paper-2 hover:text-ink" aria-label={t("Masquer", "Dismiss")} lang={lang}><X className="size-4" /></button>
    </div>
  );
}

/** Le guide d'un onglet : ses étapes (avec la vidéo quand elle est à jour), ce qui bloque, et les guides des autres onglets. */
export function TutorialPlayer({ id, business, onPick, onClose }: { id: TutorialId; business?: "products" | "services"; onPick: (id: TutorialId) => void; onClose: () => void }) {
  const t = useT();
  const { lang } = useLang();
  const L = lang === "en" ? "en" : "fr";
  const def = guide(id);
  const video = useRef<HTMLVideoElement>(null);
  const [timing, setTiming] = useState<TutorialTiming | null>(null);
  const [unplayable, setUnplayable] = useState(false);
  const [now, setNow] = useState(0);
  const ecrit = !def.filme;
  useEffect(() => {
    setTiming(null); setUnplayable(false); setNow(0);
    if (ecrit) return;
    let alive = true;
    fetch(tutorialFile(id, L, "json")).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => alive && setTiming(j)).catch(() => {}); // sans minutage : la vidéo reste lisible, seules les étapes ne sont plus cliquables
    return () => { alive = false; };
  }, [id, L, ecrit]);
  const current = timing ? timing.steps.reduce((acc, s, i) => (now >= s ? i : acc), -1) : -1;
  // La liste des étapes suit la vidéo : l'étape en cours reste visible dans sa colonne (sans faire défiler la fenêtre).
  const list = useRef<HTMLDivElement>(null);
  // Un autre guide, choisi tout en bas de la fenêtre, se lit depuis son début.
  useEffect(() => { list.current?.closest("[role=dialog]")?.scrollTo(0, 0); }, [id]);
  useEffect(() => {
    const box = list.current;
    const el = box?.querySelector<HTMLElement>(`[data-step="${current}"]`);
    if (!box || !el) return;
    if (box.scrollHeight > box.clientHeight + 1) {
      // Ordinateur : la colonne des étapes défile seule, à côté de la vidéo.
      const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
      if (top < box.scrollTop + 24 || top + el.offsetHeight > box.scrollTop + box.clientHeight - 24) box.scrollTo({ top: Math.max(0, top - box.clientHeight / 3), behavior: "smooth" });
      return;
    }
    // Téléphone : la vidéo reste en haut ; la fenêtre suit l'étape en cours si l'on suivait déjà les étapes (étape précédente visible).
    const dlg = box.closest<HTMLElement>("[role=dialog]");
    const sticky = dlg?.querySelector<HTMLElement>("[data-tuto-video]");
    if (!dlg || !sticky) return;
    const floor = sticky.getBoundingClientRect().bottom + 8;
    const ceil = dlg.getBoundingClientRect().bottom - 8;
    const prev = box.querySelector<HTMLElement>(`[data-step="${current - 1}"]`)?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const following = !prev || (prev.bottom > floor && prev.top < ceil);
    if (following && (r.top < floor || r.bottom > ceil)) dlg.scrollBy({ top: r.top - floor, behavior: "smooth" });
  }, [current]);
  const seek = (i: number) => {
    const v = video.current;
    if (!v || !timing) return;
    v.currentTime = timing.steps[i];
    void v.play().catch(() => {});
  };
  // Les guides des onglets que ce projet a vraiment.
  const projet = useOptionalProject()?.data, menu = { business, direction: projet?.theme?.direction, contactModes: contactModesOf(projet?.services), contenus: projet?.contenus };
  const others = TUTORIAL_IDS.filter((x) => x !== id && (business === "services" ? x !== "produit" && x !== "boutique" : x !== "activite" && x !== "site") && spaceVisible(tutorialTab(x), menu));
  return (
    <Modal open onClose={onClose} title={`${t("Guide", "Guide")} · ${def.title[L]}`} {...(ecrit ? { wide: true } : { xl: true })}>
      <p className="-mt-2 mb-4 text-sm text-muted">{def.summary[L]}</p>
      {/* Vidéo et étapes côte à côte, toujours visibles ensemble : la colonne des étapes a la hauteur de la vidéo et défile seule
          (elle suit l'étape en cours) ; sur téléphone, la vidéo reste en haut pendant qu'on fait défiler les étapes. */}
      <div className={cx("grid gap-4", !ecrit && "lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6")}>
        {!ecrit && <div data-tuto-video className="sticky -top-5 z-10 -mx-5 min-w-0 bg-card px-5 pb-2 sm:-top-7 sm:-mx-7 sm:px-7 lg:static lg:mx-0 lg:px-0 lg:pb-0">
          {unplayable ? (
            <div className="grid aspect-[16/10] place-items-center rounded-2xl border border-dashed border-line bg-paper-2 p-6 text-center text-sm text-muted">
              <p>
                {t("La vidéo n'a pas pu être chargée. Un bloqueur de publicités ou de contenus peut l'empêcher : autorisez ce site, ou ", "The video couldn't be loaded. An ad or content blocker may be preventing it: allow this site, or ")}
                <a href={tutorialFile(id, L, "mp4")} target="_blank" rel="noreferrer" className="font-medium text-signal underline underline-offset-4">{t("ouvrez la vidéo dans un onglet", "open the video in a new tab")}</a>.
              </p>
            </div>
          ) : (
            <video key={`${id}-${L}`} ref={video} src={tutorialFile(id, L, "mp4")} poster={tutorialFile(id, L, "jpg")} controls autoPlay playsInline preload="metadata" onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} onError={() => setUnplayable(true)} className="aspect-[16/10] max-h-[45dvh] w-full rounded-2xl border border-line bg-[#0A1024] object-contain lg:max-h-[calc(92dvh-12rem)]">
              {t("Votre navigateur ne lit pas cette vidéo.", "Your browser can't play this video.")}
            </video>
          )}
        </div>}
        <div className="relative min-w-0">
          <div ref={list} className={cx("flex flex-col", !ecrit && "lg:absolute lg:inset-0 lg:overflow-y-auto lg:pr-1")} data-tuto-ecrit={ecrit || undefined}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[.14em] text-muted">{t("Les étapes", "Steps")}</p>
          <ol className="grid gap-1.5 pb-1">
            {def.steps.map((s, i) => (
              <li key={i} data-step={i}>
                <button type="button" aria-current={current === i ? "step" : undefined} onClick={() => seek(i)} disabled={!timing} className={cx("flex w-full gap-3 rounded-xl border p-2.5 text-left text-sm transition", current === i ? "border-signal bg-signal-soft" : "border-transparent hover:bg-paper-2", !timing && "cursor-default")}>
                  <span className={cx("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold", current === i ? "bg-signal text-signal-ink" : "bg-paper-2 text-ink-2")}>{i + 1}</span>
                  <span className="min-w-0 flex-1 leading-snug">{insecables(s[L])}</span>
                  {timing && <span className="shrink-0 text-xs tabular-nums text-muted">{fmt(timing.steps[i])}</span>}
                </button>
              </li>
            ))}
          </ol>
          </div>
        </div>
      </div>
      {def.faq?.length ? (
        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[.14em] text-muted">{t("Vous bloquez ?", "Stuck?")}</p>
          <div className="grid gap-2 md:grid-cols-2">
            {def.faq.map((f, i) => (
              <details key={i} className="group rounded-2xl border border-line p-4">
                <summary className="cursor-pointer list-none text-sm font-semibold">{insecables(f.q[L])}</summary>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{insecables(f.a[L])}</p>
              </details>
            ))}
          </div>
        </div>
      ) : null}
      {others.length > 0 && (
        <div className="mt-6 border-t border-line pt-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[.14em] text-muted">{t("Les autres guides", "Other guides")}</p>
          <div className="flex flex-wrap gap-2">
            {others.map((x) => (
              <button key={x} type="button" onClick={() => onPick(x)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink">{guide(x).title[L]}</button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
