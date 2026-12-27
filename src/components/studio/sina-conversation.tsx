"use client";
/**
 * L'ÉCRAN DE LA CONVERSATION AVEC SINA (22 décembre 2026). Avant : deux lignes de budgets en pourcentage, une « commande
 * rapide », deux cases à cocher (« En discuter seulement », « Confier une mission ») et un grand cadre vide. Le client devait
 * comprendre le Studio avant de parler. Maintenant : il écrit, il voit SINA réfléchir puis écrire, et il répond d'un geste.
 *
 *  - `SinaSaisie` : la zone où il écrit. Entrée envoie (sur téléphone, Entrée va à la ligne) ; une photo se joint, se colle
 *    ou se dépose ; il peut dicter (`dictee.ts`) ; pendant qu'elle travaille, il peut continuer à lui écrire, et le même bouton, sans texte, l'arrête.
 *  - `SinaEnDirect` : ce qu'elle fait, puis ce qu'elle écrit, au fur et à mesure.
 *  - `SinaAccueil` : le premier écran, avec de vraies phrases à envoyer d'un geste.
 *  - `SinaIci` : ce qu'il peut demander sur l'onglet où il est.
 *  - `SinaEtapes` : où on en est, en une ligne ; rien quand il n'y a plus d'étape à franchir.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { ArrowUp, FileText, Film, Image as ImageIcon, Mic, Paperclip, Square, X } from "lucide-react";
import { cx } from "../ui";
import { useT } from "../i18n";
import { useDictee } from "./dictee";
import { useGarde } from "./garde";

const ACCEPTE = "image/*,video/mp4,video/quicktime,video/webm,application/pdf,.docx,.xlsx,.txt,.md,.csv";
/** Un message, au plus. */
const LONGUEUR = 8000;
export type FichierJoint = { id: string; name: string; kind: string };

/** L'étoile de SINA, petite : elle dit que c'est elle qui parle, et elle bat quand elle réfléchit. */
export function EtoileDeSina({ vive = false, className }: { vive?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cx("size-4 shrink-0 text-signal", vive && "motion-safe:animate-pulse", className)} aria-hidden data-sina-etoile={vive ? "vive" : ""}>
      <path fill="currentColor" d="M12 1.8c.7 5.6 3.9 9 9.9 10.2-6 1.2-9.2 4.6-9.9 10.2C11.3 16.600 8.100 13.200 2.100 12 8.100 10.800 11.300 7.400 12 1.800Z" />
    </svg>
  );
}

export function SinaSaisie({ value, onChange, onSend, onStop, onFiles, onRemove, files, busy, working, compact, placeholder, mot, children }: {
  value: string; onChange: (v: string) => void; onSend: () => void; onStop: () => void;
  onFiles: (l: FileList | null) => void; onRemove: (id: string) => void; files: FichierJoint[];
  /** Un envoi est en route. */ busy: boolean; /** SINA travaille : il peut quand même lui écrire, elle le lira en route ; sans texte, le bouton l'arrête. */ working: boolean;
  compact: boolean; placeholder?: string; /** Une ligne sous ce qu'il écrit : le fichier qui part, ce qu'il manque pour envoyer. */ mot?: string | null; children?: ReactNode;
}) {
  const t = useT(), zone = useRef<HTMLTextAreaElement>(null), choix = useRef<HTMLInputElement>(null), dictee = useDictee(value, onChange, LONGUEUR);
  // La zone grandit avec le texte, jusqu'à un tiers d'écran environ ; ensuite elle défile.
  const ajuster = useCallback(() => {
    const z = zone.current;
    if (!z) return;
    z.style.height = "auto";
    if (z.scrollHeight) z.style.height = `${Math.min(z.scrollHeight, compact ? 200 : 260)}px`;
  }, [compact]);
  useLayoutEffect(ajuster, [value, ajuster]);
  // Repliée, SINA n'a rien à mesurer : vidée à ce moment-là, la zone restait écrasée à zéro au retour, impossible d'y écrire. Elle se remesure quand sa largeur change.
  useEffect(() => {
    const cadre = zone.current?.parentElement;
    if (!cadre || typeof ResizeObserver === "undefined") return;
    let largeur = cadre.clientWidth;
    const o = new ResizeObserver(() => { if (cadre.clientWidth !== largeur) { largeur = cadre.clientWidth; ajuster(); } });
    o.observe(cadre);
    return () => o.disconnect();
  }, [ajuster]);
  const pret = !!value.trim() && !busy;
  return (
    <div className="rounded-[1.6rem] border border-line bg-card px-3 pb-2 pt-3 transition focus-within:border-signal has-[textarea:focus-visible]:shadow-[0_0_0_1px_var(--signal)]" data-sina-saisie>
      {children}
      {!!files.length && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label={t("Fichiers joints", "Attached files")}>
          {files.map((f) => {
            const Icone = f.kind === "video" ? Film : f.kind === "image" ? ImageIcon : FileText;
            return (
              <li key={f.id} className="flex max-w-full items-center gap-1.5 rounded-full bg-paper-2 py-1 pl-2.5 pr-1 text-xs">
                <Icone className="size-3.5 shrink-0 text-muted" aria-hidden /><span className="min-w-0 truncate">{f.name}</span>
                <button type="button" className="grid size-6 place-items-center rounded-full text-muted hover:text-ink" aria-label={`${t("Retirer", "Remove")} ${f.name}`} onClick={() => onRemove(f.id)}><X className="size-3.5" aria-hidden /></button>
              </li>
            );
          })}
        </ul>
      )}
      <textarea
        ref={zone} rows={1} maxLength={LONGUEUR} value={value} aria-label={t("Message à SINA", "Message to SINA")} placeholder={placeholder ?? (working ? t("Tu peux ajouter quelque chose, elle le lira…", "You can add something, she'll read it…") : t("Écris à SINA…", "Write to SINA…"))}
        className="block max-h-[40dvh] w-full resize-none bg-transparent px-1 text-base leading-6 text-ink outline-none placeholder:text-muted sm:text-[15px]"
        onChange={(e) => onChange(e.target.value)}
        onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); onFiles(e.clipboardData.files); } }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          // Sur un écran tactile, Entrée va à la ligne : l'envoi se fait au bouton, jamais par erreur.
          const tactile = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
          if (e.metaKey || e.ctrlKey || (!e.shiftKey && !tactile)) { e.preventDefault(); if (pret) onSend(); }
        }}
      />
      {mot && <p role="status" className="mt-1 px-1 text-xs text-muted" data-saisie-mot>{mot}</p>}
      {dictee.mot && <p role="status" className="mt-1 px-1 text-xs text-muted" data-dictee-mot>{dictee.mot}</p>}
      <div className="mt-1.5 flex items-center gap-2">
        <input ref={choix} type="file" accept={ACCEPTE} multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
        <button type="button" className="flex h-9 items-center gap-1.5 rounded-full px-2.5 text-sm text-muted transition hover:bg-paper-2 hover:text-ink disabled:opacity-40" disabled={busy} onClick={() => choix.current?.click()} aria-label={t("Joindre une photo, une vidéo ou un document", "Attach a photo, a video or a document")}>
          <Paperclip className="size-4" aria-hidden /><span className="hidden sm:inline">{t("Joindre", "Attach")}</span>
        </button>
        {dictee.possible && <button type="button" aria-pressed={dictee.ecoute} onClick={dictee.basculer} aria-label={dictee.ecoute ? t("Arrêter la dictée", "Stop dictating") : t("Dicter ton message", "Dictate your message")} data-dicter={dictee.ecoute ? "ecoute" : ""} className={cx("flex h-9 items-center gap-1.5 rounded-full px-2.5 text-sm transition", dictee.ecoute ? "bg-signal-soft text-signal" : "text-muted hover:bg-paper-2 hover:text-ink")}>
          <Mic className={cx("size-4", dictee.ecoute && "motion-safe:animate-pulse")} aria-hidden /><span className="hidden sm:inline">{dictee.ecoute ? t("J'ai fini", "I'm done") : t("Dicter", "Dictate")}</span>
        </button>}
        <span className="flex-1" />
        {working && !value.trim()
          ? <button type="button" className="grid size-9 place-items-center rounded-full bg-ink text-paper transition hover:opacity-85" onClick={onStop} aria-label={t("Arrêter SINA", "Stop SINA")} title={t("Arrêter", "Stop")} data-sina-arreter><Square className="size-3 fill-current" aria-hidden /></button>
          : <button type="button" className="grid size-9 place-items-center rounded-full bg-ink text-paper transition hover:opacity-85 disabled:opacity-25" disabled={!pret} onClick={onSend} aria-label={t("Envoyer", "Send")} title={t("Envoyer", "Send")} data-sina-envoyer><ArrowUp className="size-4" aria-hidden /></button>}
      </div>
    </div>
  );
}

/** Ce qu'elle fait en ce moment, puis ce qu'elle écrit. Le texte définitif remplace celui-ci dès qu'il est enregistré. */
export function SinaEnDirect({ fait, ecrit, rendre }: { fait?: string; ecrit?: string; rendre: (texte: string) => ReactNode }) {
  const t = useT();
  return ecrit
    ? <div className="[&_p:last-child]:after:ml-0.5 [&_p:last-child]:after:inline-block [&_p:last-child]:after:h-4 [&_p:last-child]:after:w-[3px] [&_p:last-child]:after:translate-y-0.5 [&_p:last-child]:after:rounded-full [&_p:last-child]:after:bg-signal motion-safe:[&_p:last-child]:after:animate-pulse" data-sina-ecrit>{rendre(ecrit)}</div>
    : <p className="flex items-center gap-2 text-sm text-muted" data-syna-working><EtoileDeSina vive />{fait ?? t("SINA réfléchit…", "SINA is thinking…")}</p>;
}

type Etape = { n: number; fr: string; en: string; status: string; ready?: boolean };
/** Où on en est dans la création, en une ligne. Un projet déjà fait (ou commencé sans elle) n'a pas d'étape : rien ne s'affiche. */
export function SinaEtapes({ journey }: { journey: { /** Projet d'avant SINA : elle y travaille à la demande, sans chemin à montrer. */ libre?: boolean; current: number; mode: string; keep: string[]; steps: Etape[] } }) {
  const t = useT(), { steps } = journey, cur = steps.find((s) => s.n === journey.current);
  if (journey.libre || !cur || !steps.some((s) => s.status === "todo" || s.status === "doing" || s.status === "review")) return null;
  const total = steps.length;
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-2.5 text-xs" data-syna-journey title={journey.mode === "refonte" && journey.keep.length ? `${t("Gardé tel quel :", "Kept as is:")} ${journey.keep.join(", ")}` : undefined}>
      <p className="min-w-0 break-words"><span className="text-muted">{t(`Étape ${cur.n} sur ${total}`, `Step ${cur.n} of ${total}`)}</span> <span className="font-medium">{t(cur.fr, cur.en)}</span></p>
      {/* Les traits se resserrent avant que le nom de l'étape ne soit coupé (« La mise e… » sur un téléphone de 360 points). */}
      <ol className="flex min-w-[4.5rem] shrink-[100000] items-center gap-1" style={{ flexBasis: `${total + 0.5}rem` }} aria-label={t("Étapes de la création", "Creation steps")}>
        {steps.map((s) => (
          <li key={s.n} className={cx("min-w-0", s.n === cur.n ? "flex-[2]" : "flex-1")} title={`${s.n}. ${t(s.fr, s.en)}`} data-step={s.n} data-status={s.status}>
            <span className={cx("block h-1 w-full rounded-full transition-all", s.n === cur.n ? "bg-signal" : s.status === "done" ? "bg-ink" : s.status === "review" ? "bg-warn" : "bg-line")} />
            <span className="sr-only">{s.n}. {t(s.fr, s.en)}&nbsp;: {s.status === "done" ? t("fait", "done") : s.status === "review" ? t("à valider", "to approve") : s.n === cur.n ? t("en cours", "in progress") : s.status === "skipped" ? t("passée", "skipped") : t("à venir", "to come")}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Le premier écran : elle se présente en une phrase, et il répond d'un geste ou avec ses mots. */
export function SinaAccueil({ projet, idees, compact, disabled, onSend }: { /** Un projet existe déjà (sinon tout commence ici). */ projet: boolean; /** Ce qui se demande sur l'onglet où il est. */ idees: string[]; compact: boolean; disabled: boolean; onSend: (texte: string) => void }) {
  const t = useT();
  const phrases = projet ? idees
    : [t("Je vends des produits", "I sell products"), t("Je propose un service", "I offer a service"), t("J'ai déjà un site ou une boutique", "I already have a site or a shop"), t("Je n'ai encore qu'une idée", "I only have an idea so far")];
  return (
    <div className={cx("flex flex-col gap-4", compact ? "py-4" : "py-2 petit:gap-3 petit:py-0 sm:py-10")} data-sina-accueil>
      <EtoileDeSina className={compact ? "size-6" : "size-8 petit:hidden"} />
      <p className={cx("font-medium leading-snug", compact ? "text-lg" : "text-2xl petit:text-xl")}>{projet ? t("Qu'est-ce qu'on fait pour ton projet ?", "What shall we do for your project?") : t("Raconte-moi ton projet, même en vrac.", "Tell me about your project, even roughly.")}</p>
      <p className={cx("text-muted", !compact && "petit:text-sm")}>{projet
        ? t("Demande-moi ce que tu veux : un conseil, un calcul, un texte, une image, un prix à changer partout. Tu peux aussi m'envoyer une photo.", "Ask me anything: advice, a calculation, a text, an image, a price to change everywhere. You can also send me a photo.")
        : t("Ce que tu vends ou ce que tu fais, pour qui, et ce que tu as déjà. Je m'occupe du reste avec toi : ton nom, ton logo, ton site, tes publications.", "What you sell or do, for whom, and what you already have. I take care of the rest with you: name, logo, site, posts.")}</p>
      <div className="flex flex-wrap gap-2">
        {phrases.map((p) => <button key={p} type="button" className="min-h-9 rounded-full border border-line bg-card px-3.5 py-1.5 text-left text-sm transition hover:border-ink disabled:opacity-50" disabled={disabled} onClick={() => onSend(p)}>{p}</button>)}
      </div>
    </div>
  );
}

/** Ce qu'il peut demander ici, selon l'onglet ouvert : une ligne discrète au-dessus de la saisie, qui se masque d'un geste et revient avec « Réglages par défaut ». */
export function SinaIci({ idees, disabled, onSend }: { idees: string[]; disabled: boolean; onSend: (texte: string) => void }) {
  const t = useT(), [proposees, proposer] = useGarde("cadre:idees", "oui", ["oui", "non"]), rangee = useRef<HTMLDivElement>(null), montrees = proposees !== "non" && idees.length > 0;
  // La rangée a la hauteur de sa première phrase : trop longue pour l'écran, celle-ci passe sur deux lignes au lieu de finir par « … ».
  useLayoutEffect(() => {
    const el = rangee.current; if (!el) return;
    const poser = () => { const premiere = el.firstElementChild as HTMLElement | null; if (premiere?.offsetHeight) el.style.height = `${premiere.offsetHeight}px`; };
    poser(); if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(poser); ro.observe(el); if (el.firstElementChild) ro.observe(el.firstElementChild); return () => ro.disconnect();
  }, [montrees, idees.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!montrees) return null;
  const masquer = () => proposer("non");
  return (
    <div className="mb-2 flex items-center gap-1.5" data-sina-ici>
      {/* Une seule rangée, et seulement des phrases entières : celle qui ne tient pas passe dessous, cachée, jamais coupée au bord. */}
      <div ref={rangee} className="flex h-8 min-w-0 flex-1 flex-wrap items-start gap-1.5 overflow-hidden">
        {idees.slice(0, 3).map((p) => <button key={p} type="button" disabled={disabled} onClick={() => onSend(p)} className="min-h-8 max-w-full rounded-2xl bg-paper-2 px-3 py-1 text-left text-[13px] leading-tight text-ink-2 transition hover:text-ink disabled:opacity-50">{p}</button>)}
      </div>
      <button type="button" onClick={masquer} className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-paper-2 hover:text-ink" aria-label={t("Ne plus proposer d'idées ici", "Stop suggesting ideas here")} title={t("Ne plus proposer d'idées ici", "Stop suggesting ideas here")}><X className="size-3.5" aria-hidden /></button>
    </div>
  );
}
