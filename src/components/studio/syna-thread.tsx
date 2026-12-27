"use client";
/**
 * SINA agent (#492) : LE fil unique du projet. Discussion libre, pièces jointes (photos, vidéos, documents), actions
 * dans tous les modules, accords pour les actions sensibles et hors budget, changements vérifiés par module.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, Download } from "lucide-react";
import { api, Button, cx, Ligne, Portail, Textarea, useApi } from "../ui";
import { ThemeDemoViewer } from "./theme-demo-viewer";
import { BrandBoards, type BoardSet } from "./brand-boards";
import type { ThemeDemoStatus } from "@/lib/theme/theme-demos";
import type { DirectionCard } from "@/lib/theme/directions";
import { useT, useLang } from "../i18n";
import { formatPct } from "@/lib/budget-pct";
import { SinaParcours } from "./sina-parcours";
import type { ParcoursView } from "@/lib/syna-agent/parcours";
import type { ParcoursDecision } from "@/lib/syna-agent/parcours-actions";
import type { MissionView } from "@/lib/syna-agent/mission";
import type { Initiative } from "@/lib/syna-agent/initiatives";
import { MissionCard, InitiativeCard } from "./sina-mission";
import { StudioReview } from "./sina-review";
import { AngleCards, type Angles } from "./angle-cards";
import { DessinsDuSite, type DessinVu } from "./dessins-du-site";
import { MessagePretCarte } from "./message-pret";
import { DocumentPretCarte } from "./document-pret";
import { PhotoPreteCarte } from "./photo-prete";
import type { DossierVu } from "@/lib/suivi/photo-prete";
import type { DocumentVu } from "@/lib/gestion/brouillon";
import type { MessagePret } from "@/lib/suivi/messages";
import { useOptionalProject } from "./project-context";
import { EtoileDeSina, SinaAccueil, SinaEnDirect, SinaEtapes, SinaIci, SinaSaisie } from "./sina-conversation";
import { ideesPourLOnglet } from "@/lib/syna-agent/idees-par-onglet";
import { RichText } from "./sina-texte";
import { insecables } from "@/lib/typographie";
import { useCommandeDAffichage, type SynaCommandFeedback } from "./syna-command";
import { useAgentPanel } from "./agent-ui-context";
import { stepLabel } from "./journey-labels";
import { PHRASE_PLANCHE_INCOMPLETE, plancheDuBouton } from "@/lib/syna-agent/choix-planche";
import { pourSinaSeule } from "@/lib/syna-agent/phrase-d-outil";
import { aLEcran } from "./a-l-ecran";
import { ACompleter, choisirLePassage, crochetsDe } from "./a-completer";
import { auMoinsDEsquisses, basculer, messageDuChoix, messageDuChoixAvecPhrases, type PhraseSurLaCarte } from "@/lib/syna-agent/choix-esquisses";
import { copier, useRelecture } from "./publications-commun";
import { useBrouillon } from "./garde";

type Msg = { id: string; seq: number; role: "user" | "assistant" | "tool" | "event"; runId: string | null; content: any; createdAt: number };
type View = {
  projectIdea?: { id: string; text: string };
  mission?: MissionView | null;
  parcours?: ParcoursView | null;
  initiative?: Initiative;
  conversationId: string; projectId: string | null; messages: Msg[];
  run: { id: string; status: string; step: number; pending: any; error: string | null; fait?: string } | null;
  /** Le nouveau cerveau conduit la conversation : l'écran est une vraie conversation (sina-conversation.tsx). */
  natif?: boolean;
  /** Le numéro de la dernière ligne du fil : le pouls dit s'il y en a une nouvelle. */
  ligne?: number;
  /** Une création tourne en arrière-plan : le fil se relit, mais le client peut continuer à écrire. */
  background?: boolean;
  /** … et elle est en pause, depuis le suivi des tâches. */
  pause?: boolean;
  budget: { authorizedPct: number | null; spentPct: number | null; repliesPct: number | null; creationsPct: number | null; remainingPct: number | null };
  attachments: { id: string; kind: string; name: string; analysis: any }[];
  /** SINA prend les devants (planches incomplètes) : ses boutons ne se montrent que tant que la proposition tient. */
  devants?: { empreinte: string; ouverte: boolean } | null;
  /** Les messages et les documents qu'elle a préparés, dans leur état du moment (envoyés, émis ou non). */
  prets?: { messages: Record<string, MessagePret>; documents?: Record<string, DocumentVu>; photos?: Record<string, DossierVu>; envoiGeste: boolean } | null;
  journey?: { libre?: boolean; current: number; mode: "creation" | "refonte"; keep: string[]; steps: { n: number; fr: string; en: string; status: "todo" | "doing" | "review" | "done" | "skipped"; ready?: boolean }[]; identities?: Identities | null; brandKit?: Kit | null; angles?: Angles | null; posts?: PostsPlan | null; activity?: Activity | null; themes?: Themes | null; families?: Families | null; esquisses?: Esquisses | null; siteCopy?: { pages: Record<string, CopyPage> } | null };
};
type Face = { family: string; file: string; weight: number } | null;
type IdentityCard = { nameWhy?: string;
  /** Planche de marque (identités créées depuis le 12 novembre 2026) : affichée par BrandBoards. */
  board?: unknown;
  key: "A" | "B" | "C" | "D"; name: string; nameStyle: string; slogan: string; promise: string; territory: string; ground: "blanc" | "degrade" | "sombre" | "uni"; gradient?: { from: string; to: string };
  palette: { dark: string; primary: string; secondary: string; accent: string; light: string }; paletteFamily: string;
  fontStyle: string; tone: { adjectives: string[]; avoid: string[] }; logoStyleLabel: string; logoIdea: string; why: string;
  faces: { heading: Face; body: Face };
};
type Identities = { round: number; issues: string[]; chosen: { key: string; mix: Record<string, string> } | null; list: IdentityCard[]; final?: (IdentityCard & { mixLabel?: string }) | null;
  /** Les planches incomplètes (une image y manque) : un bouton d'un ancien message qui en choisit une est grisé. */
  incompletes?: { key: string; name: string; manque: string[] }[] };

/** Étape 1 : les 3 identités côte à côte, chacune dans SES couleurs et SES vraies polices. */
function IdentityCards({ ids, busy, onChoose }: { ids: Identities; busy: boolean; onChoose: (key: string) => void }) {
  const t = useT();
  const faces = [...ids.list, ...(ids.final ? [ids.final] : [])].flatMap((x) => [x.faces.heading, x.faces.body]).filter((f): f is NonNullable<Face> => !!f);
  const css = [...new Map(faces.map((f) => [f.file, f])).values()].map((f) => `@font-face{font-family:"SINA ${f.family}";src:url(/api/syna/fonts/${f.file}) format("truetype");font-weight:${f.weight};font-display:swap}`).join("");
  const fam = (f: Face, fallback: string) => (f ? `"SINA ${f.family}", ${fallback}` : fallback);
  const card = (x: IdentityCard, o: { key: string; label?: string; chosen?: boolean; faded?: boolean }) => {
    const { key, label, chosen, faded } = o;
    return (
            <article key={key} className={cx("overflow-hidden rounded-xl border", chosen ? "border-ink ring-2 ring-ink" : "border-line", faded && "opacity-60")} data-identity={key}>
        <div className="px-4 pb-4 pt-3" style={{ background: x.ground === "sombre" ? x.palette.dark : x.ground === "degrade" && x.gradient ? `linear-gradient(135deg, ${x.gradient.from}, ${x.gradient.to})` : x.palette.light, color: x.ground === "sombre" ? x.palette.light : x.ground === "degrade" && x.gradient ? readable(x.palette, [x.gradient.from, x.gradient.to]) : x.palette.dark, fontFamily: fam(x.faces.body, "sans-serif") }}>
          <p className="text-[11px] uppercase tracking-wider opacity-70">{label ?? `${t("Identité", "Identity")} ${x.key}`} · {t({ blanc: "fond blanc", degrade: "fond en dégradé", sombre: "fond sombre", uni: "fond clair coloré" }[x.ground] ?? "", { blanc: "white background", degrade: "gradient background", sombre: "dark background", uni: "tinted light background" }[x.ground] ?? "")} · {x.territory}</p>
          <h3 className="mt-2 text-3xl leading-tight" style={{ fontFamily: fam(x.faces.heading, "serif"), fontWeight: x.faces.heading?.weight ?? 600 }}>{x.name}</h3>
          <span className="mt-2 block h-1 w-10 rounded-full" style={{ background: x.palette.accent }} aria-hidden />
          <p className="mt-1 text-base">{x.slogan}</p>
          <p className="mt-3 text-sm opacity-90">{x.promise}</p>
          <span className="mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold" style={{ background: x.palette.primary, color: [x.palette.dark, x.palette.light, "#141414", "#FFFFFF"].reduce((a, b) => (ratioOf(b, x.palette.primary) > ratioOf(a, x.palette.primary) ? b : a)) }}>{t("Bouton d'exemple", "Sample button")}</span>
        </div>
        <div className="flex h-6 border-y border-black/10" aria-label={t("Palette", "Palette")}>
          {(["light", "dark", "primary", "secondary", "accent"] as const).map((r) => <span key={r} className={cx("flex-1", r === "light" && "border-r border-black/10")} style={{ background: x.palette[r] }} title={`${r} ${x.palette[r]}`} />)}
        </div>
        <dl className="space-y-1 bg-card px-4 py-3 text-xs">
          {!!x.nameWhy && <div><dt className="inline font-semibold">{t("Pourquoi ce nom\u00a0:", "Why this name:")} </dt><dd className="inline">{x.nameWhy}</dd></div>}
          <div><dt className="inline font-semibold">{t("Couleurs\u00a0:", "Colours:")} </dt><dd className="inline">{x.paletteFamily} — {x.ground === "degrade" && x.gradient ? `${t("dégradé", "gradient")} ${x.gradient.from} → ${x.gradient.to}` : `${t("fond", "background")} ${x.ground === "sombre" ? x.palette.dark : x.palette.light}`}, {t("texte", "text")} {x.ground === "sombre" ? x.palette.light : x.palette.dark}, {t("bouton", "button")} {x.palette.primary}, {t("surface", "surface")} {x.palette.secondary}, {t("accent", "accent")} {x.palette.accent}</dd></div>
          <div><dt className="inline font-semibold">{t("Polices\u00a0:", "Fonts:")} </dt><dd className="inline">{x.faces.heading?.family ?? "?"} / {x.faces.body?.family ?? "?"}{x.fontStyle ? ` — ${x.fontStyle}` : ""}</dd></div>
          <div><dt className="inline font-semibold">{t("Ton\u00a0:", "Tone:")} </dt><dd className="inline">{x.tone.adjectives.join(", ")} · {t("jamais\u00a0:", "never:")} {x.tone.avoid.join(", ")}</dd></div>
          {!!x.why && <div><dt className="inline font-semibold">{t("Pourquoi pour toi\u00a0:", "Why it fits you:")} </dt><dd className="inline">{x.why}</dd></div>}
        </dl>
        <div className="border-t border-line bg-card px-4 py-2">
          {chosen
            ? <p className="text-xs font-semibold">✓ {t("Ton identité, enregistrée comme marque du projet", "Your identity, saved as the project's brand")}</p>
            : !ids.chosen && <Button size="sm" variant="secondary" disabled={busy} onClick={() => onChoose(x.key)}>{t(`Je choisis ${x.key}`, `I choose ${x.key}`)}</Button>}
        </div>
      </article>
    );
  };
  return (
    <div className="@container mt-2 space-y-2" data-syna-identities={ids.round}>
      <style>{css}</style>
      {/* Largeur du fil (panneau étroit ou plein cadre), pas de l'écran : une carte par ligne dans le panneau. */}
      {ids.final && <div className="space-y-1" data-syna-identity-final>
        <p className="text-xs font-semibold">{t("Ton identité", "Your identity")}{ids.final.mixLabel ? ` · ${ids.final.mixLabel}` : ""}</p>
        {card(ids.final, { key: "final", label: t("Ton identité", "Your identity"), chosen: true })}
        <p className="pt-1 text-xs text-muted">{t("Les 3 propositions de départ :", "The 3 original proposals:")}</p>
      </div>}
      <div className="grid grid-cols-1 gap-2 @3xl:grid-cols-3">
        {ids.list.map((x) => card(x, { key: x.key, faded: !!ids.final }))}
      </div>
      {!ids.chosen && <p className="text-xs text-muted">{t("Tu peux aussi mélanger (par exemple le nom de A avec les couleurs de C), retoucher un nom ou un slogan, ou demander une nouvelle proposition : écris-le simplement.", "You can also mix (e.g. A's name with C's colours), tweak a name or tagline, or ask for a new proposal.")}</p>}
      {!!ids.issues.length && <p className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-ink dark:bg-amber-950/30" data-syna-identity-issues>{t("Points que le contrôle du Studio n'a pas pu valider\u00a0:", "Points the Studio check could not validate:")} {ids.issues.join(" ; ")}</p>}
    </div>
  );
}
type CalItem = { entryId: string; kind: "publication" | "publicite"; ymd: string; time: string; networkLabel: string; action: string; title: string; copyText: string; files: { assetId: string; fileName: string; kind: string; href: string; thumb: string }[]; status: "a_publier" | "publie" | "en_retard" | "introuvable"; statusLabel: string };
type CalView = { days: { ymd: string; label: string; today: boolean; items: CalItem[]; gaps?: string[] }[]; warnings: string[]; totals: { items: number; done: number; late: number; todo: number }; icsHref: string; printHref: string };

/**
 * Étape 11 : le calendrier de publication MANUEL dans le fil. Jour par jour : fichier à envoyer, texte à copier, case
 * « publié » que le client coche lui-même (gratuit, sans passer par SINA, permis pendant le chantier).
 */
function CalendarCard({ projectId, refreshKey }: { projectId: string; refreshKey: string }) {
  const t = useT();
  const [v, setV] = useState<CalView | null>(null), [all, setAll] = useState(false), [err, setErr] = useState(""), [copied, setCopied] = useState("");
  const lire = useCallback(() => api<CalView>(`/api/projects/${projectId}/calendrier`).then((x) => { setV(x); setErr(""); }).catch((e) => setErr(e.message)), [projectId]);
  useEffect(() => { void lire(); }, [lire, refreshKey]);
  async function tick(i: CalItem) {
    setErr("");
    try { const r = await api<{ view: CalView }>(`/api/projects/${projectId}/calendrier`, { body: { entryIds: [i.entryId], done: i.status !== "publie" } }); setV(r.view); } catch (e: any) { setErr(e.message); }
  }
  async function copy(i: CalItem) {
    if (!(await copier(i.copyText))) { setErr(t("Le texte n'a pas pu être copié : ton navigateur le refuse. Tu le retrouves dans ta liste à imprimer.", "The text couldn't be copied: your browser refuses it. It is in your printable list.")); return; }
    setCopied(i.entryId); setTimeout(() => setCopied(""), 1500);
  }
  if (!v) return err ? <p className="mt-2 text-xs text-bad">{err} <button type="button" className="underline" onClick={() => void lire()}>{t("Réessayer", "Try again")}</button></p> : null;
  const days = v.days.filter((d) => d.items.length);
  const shown = all ? days : days.slice(0, 7);
  return (
    <div className="mt-2 rounded-xl border border-line bg-card px-3 py-2 text-sm" data-syna-calendar>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{t(`${v.totals.done} publiée(s) · ${v.totals.todo} à publier${v.totals.late ? ` · ${v.totals.late} en retard` : ""}`, `${v.totals.done} posted · ${v.totals.todo} to post${v.totals.late ? ` · ${v.totals.late} late` : ""}`)}</span>
        <span className="flex gap-3"><a className="underline" href={v.icsHref}>{t("Ajouter à mon agenda", "Add to my calendar")}</a><a className="underline" href={v.printHref}>{t("Liste à imprimer", "Printable list")}</a></span>
      </div>
      {!!v.warnings.length && <p className="mt-2 rounded-lg bg-warn-soft px-2 py-1.5 text-xs text-warn" role="status">{v.warnings.join(" ")}</p>}
      {err && <p className="mt-2 text-xs text-bad" role="alert">{err}</p>}
      <ol className="mt-2 space-y-3">
        {shown.map((d) => (
          <li key={d.ymd} data-calendar-day={d.ymd}>
            <p className={cx("text-xs font-semibold first-letter:uppercase", d.today && "text-signal")}>{d.label}{d.today ? ` · ${t("aujourd'hui", "today")}` : ""}</p>
            {d.gaps?.map((gap, i) => <p key={i} className="mt-1 text-xs font-medium text-warn">{gap}</p>)}
            <ul className="mt-1 space-y-2">
              {d.items.map((i) => (
                <li key={i.entryId} className={cx("rounded-lg border px-2 py-2", i.status === "publie" ? "border-line opacity-70" : i.status === "en_retard" ? "border-amber-400" : "border-line")} data-calendar-entry={i.entryId} data-status={i.status}>
                  <div className="flex items-start gap-2">
                    {i.files[0] && <a href={i.files[0].href} download={i.files[0].fileName} title={t("Télécharger", "Download")}><img src={i.files[0].thumb} alt={i.files[0].fileName} className="h-14 w-14 rounded object-cover" loading="lazy" /></a>}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs"><b>{i.time}</b> · {i.action}</p>
                      {i.title && <p className="break-words text-xs text-muted">{i.title}</p>}
                      <div className="mt-1 flex flex-wrap gap-2 text-xs">
                        {i.files.map((f) => <a key={f.assetId} className="underline" href={f.href} download={f.fileName}>{f.fileName}</a>)}
                        {!!i.copyText && <button type="button" className="underline" onClick={() => copy(i)}>{copied === i.entryId ? t("Texte copié", "Text copied") : t("Copier le texte", "Copy the text")}</button>}
                      </div>
                    </div>
                    {i.status !== "introuvable" && <label className="flex shrink-0 items-center gap-1 text-xs"><input type="checkbox" checked={i.status === "publie"} onChange={() => tick(i)} />{t("Publié", "Posted")}</label>}
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {days.length > 7 && <button type="button" className="mt-2 text-xs underline" onClick={() => setAll((x) => !x)}>{all ? t("Voir moins", "Show less") : t(`Voir les ${days.length} jours`, `Show all ${days.length} days`)}</button>}
      {!days.length && <p className="text-xs text-muted">{t("Rien à publier pour l'instant.", "Nothing to post yet.")}</p>}
    </div>
  );
}


type PostsPlan = { round: number; judged: "juges" | "non_juges"; nonRelu?: number[]; groups: { subject: string; title: string; points: string[]; cta: string; caption: string; hashtags: string[]; visual: string; product?: string | null; doubt?: string }[]; created: { id: string; network: string; title: string; images: string[] }[] | null };
const POST_SUBJECT: Record<string, [string, string]> = { produit: ["Le produit", "The product"], conseil: ["Un conseil", "A tip"], coulisses: ["Les coulisses", "Behind the scenes"], usage: ["L'usage", "How to use"], erreurs: ["Les erreurs à éviter", "Mistakes to avoid"], question: ["Une question", "A question"] };

/**
 * Étape 9 : le plan des 3 groupes de publications, montré AVANT toute image (le client voit ce qui sera créé et payé),
 * puis les publications créées, par réseau. Un groupe que SINA a refusé à la relecture porte son doute, dit franchement.
 */
function PostsPlanCard({ plan }: { plan: PostsPlan }) {
  const t = useT();
  return (
    <div className="@container mt-2 space-y-2" data-syna-posts>
      <p className="text-xs text-muted">{plan.created ? t("Tes publications, dans le format de chacun de tes réseaux.", "Your posts, in each network's format.") : plan.nonRelu?.length ? t("Le plan de tes 3 publications, pas encore relu : je ne te le présente pas comme prêt. Aucune image n'est créée.", "The plan of your 3 posts, not reviewed yet: I am not presenting it as ready. No image is created.") : t("Le plan de tes 3 publications. Aucune image n'est encore créée : dis-moi s'il te convient.", "The plan of your 3 posts. No image is created yet: tell me if it suits you.")}</p>
      <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-3">
        {plan.groups.map((g, i) => {
          const band = ANGLE_BANDS[i % ANGLE_BANDS.length];
          return (
            <article key={i} className="overflow-hidden rounded-xl border border-line bg-card text-xs" data-post-group={i + 1}>
              <header className="px-4 py-3 text-white" style={{ background: band }}>
                <p className="text-[10px] font-semibold uppercase tracking-wide opacity-90">{t(POST_SUBJECT[g.subject]?.[0] ?? g.subject, POST_SUBJECT[g.subject]?.[1] ?? g.subject)}</p>
                <h4 className="mt-0.5 text-base font-bold leading-tight">{g.title}</h4>
              </header>
              <div className="space-y-2 px-4 py-3">
                {!!g.points.length && <ul className="list-disc space-y-0.5 pl-4 text-ink/90">{g.points.map((x) => <li key={x}>{x}</li>)}</ul>}
                <p><span className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold text-white" style={{ background: band }}>{g.cta}</span></p>
                <p className="whitespace-pre-line text-ink/90">{g.caption}</p>
                <p className="break-words text-[11px] text-muted">{g.hashtags.join(" ")}</p>
                <p className="text-[11px] text-muted"><strong>{t("La photo prévue\u00a0:", "The planned photo:")} </strong>{g.visual}</p>
                {!!g.product && <p className="text-[11px] text-muted" data-post-product={i + 1}><strong>{t("Ton produit\u00a0:", "Your product:")} </strong>{g.product}{t(", à partir de ta photo (sans elle, « Ta photo ici » tient sa place)", ", from your photo (until then, “Your photo here” holds its place)")}</p>}
                {!!plan.nonRelu?.includes(i) && <p className="rounded-md border border-line bg-card px-3 py-2 text-[11px] text-muted" data-post-non-relu={i + 1}>{t("Pas encore relu.", "Not reviewed yet.")}</p>}
                {!!g.doubt && <p className="rounded-md border border-line bg-card px-3 py-2 text-[11px] text-muted" data-post-doubt={i + 1}><strong>{t("Mon doute sur celle-ci\u00a0:", "My doubt about this one:")} </strong>{g.doubt}</p>}
              </div>
            </article>
          );
        })}
      </div>
      {!!plan.created?.some((x) => x.images.length) && (
        <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4" data-syna-posts-created>
          {plan.created.filter((x) => x.images.length).map((x) => (
            <figure key={x.id} className="overflow-hidden rounded-lg border border-line bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.images[0]} alt={x.title} className="block w-full" loading="lazy" />
              <figcaption className="px-2 py-1 text-[11px] text-muted">{x.network}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

/** Couleurs des bandeaux du plan des publications. */
const ANGLE_BANDS = ["#9C3343", "#74533F", "#43644A", "#B46D25", "#73507F"];

/** Les esquisses de logo (méthode des graphistes) : numérotées, jamais une refusée ; au plus `max` à choisir. */
export type Esquisses = { max: number; choix: number[]; list: { numero: number; href: string; piste: string; phrase?: { texte: string; ok: boolean; lignes?: string[] } }[]; logos: { numero: number; ok: boolean; href: string | null }[]; phrases?: Record<string, unknown> };

/**
 * Le choix des esquisses de logo, sur le modèle de ThemeCards : une grille numérotée, au plus N cases à cocher (2, 3 ou
 * 4 selon le forfait ; moins est permis), et un bouton « Je choisis les esquisses 3, 7 et 11 » qui envoie ce message.
 * Le bouton s'étire sur sa hauteur (jamais coupé, sur téléphone comme sur ordinateur).
 */
export function EsquissesCards({ esquisses, busy, onChoose }: { esquisses: Esquisses; busy: boolean; onChoose: (text: string) => void }) {
  const t = useT();
  const [sel, setSel] = useState<number[]>([]);
  // La phrase sous le nom de chaque logo coché (24 novembre 2026 au soir) : rien (SINA décide), celle d'une esquisse, aucune, ou la sienne.
  const [phr, setPhr] = useState<Record<number, PhraseSurLaCarte | undefined>>({});
  const choisies = esquisses.choix;
  const fini = choisies.length > 0;
  const plein = sel.length >= esquisses.max;
  // Une seule esquisse cochée partait, et le Studio la refusait toujours : une réponse de SINA dépensée pour rien.
  const auMoins = auMoinsDEsquisses(esquisses.max, esquisses.list.length), une = esquisses.max === 1;
  // Ses cases et la phrase qu'il écrit l'attendent : un détour par un autre onglet les effaçait.
  useBrouillon(`esquisses:${esquisses.list[0]?.href ?? ""}`, { depart: choisies, valeur: { sel, phr }, modifie: !fini && sel.length > 0,
    remettre: (b) => { setSel(b.sel.filter((n) => esquisses.list.some((e) => e.numero === n))); setPhr(b.phr); } });
  const proposables = esquisses.list.filter((e) => e.phrase?.ok);
  const message = (lang: "fr" | "en") => messageDuChoixAvecPhrases(sel, phr, lang);
  // « de:5 » : toutes les lignes de la phrase de l'esquisse 5, dans l'ordre ; « de:5:2 » : seulement sa ligne 2.
  const valeur = (p: PhraseSurLaCarte | undefined) => (!p ? "" : "aucune" in p ? "aucune" : "de" in p ? `de:${p.de}${p.ligne ? `:${p.ligne}` : ""}` : "sienne");
  const changer = (logo: number, v: string) => setPhr((x) => {
    const [, n, l] = v.split(":");
    const e = v.startsWith("de:") ? proposables.find((y) => y.numero === Number(n)) : undefined;
    const ligne = l ? Number(l) : 0, lignes = e?.phrase?.lignes;
    return { ...x, [logo]: v === "aucune" ? { aucune: true } : v === "sienne" ? { sienne: "" } : e?.phrase ? (ligne && lignes?.[ligne - 1] ? { de: e.numero, texte: lignes[ligne - 1], ligne } : { de: e.numero, texte: e.phrase.texte }) : undefined };
  });
  return (
    <div className="@container mt-2 space-y-2" data-syna-esquisses>
      <p className="text-xs text-muted">{fini
        ? t("Les esquisses que tu as choisies sont entourées.", "The sketches you chose are outlined.")
        : une ? t("Voici les pistes de ton logo, numérotées. Coche celle que tu préfères. Je la transforme ensuite en vrai logo, relu avant de te le montrer.", "Here are your logo directions, numbered. Tick your favourite. I then turn it into a real logo, reviewed before you see it.")
        : t(`Voici les pistes de ton logo, numérotées. Coche celles que tu préfères : ${esquisses.max} au plus${esquisses.max > auMoins && auMoins > 1 ? ", deux au moins" : ""}. Je les transforme ensuite en vrais logos, relus avant de te les montrer.`, `Here are your logo directions, numbered. Tick your favourites: ${esquisses.max} at most${esquisses.max > auMoins && auMoins > 1 ? ", two at least" : ""}. I then turn them into real logos, reviewed before you see them.`)}</p>
      <div className="grid grid-cols-2 gap-2 @md:grid-cols-3 @2xl:grid-cols-4">
        {esquisses.list.map((e) => {
          const coche = fini ? choisies.includes(e.numero) : sel.includes(e.numero);
          const bloque = !fini && !coche && plein;
          return (
            <label key={e.numero} className={cx("relative block overflow-hidden rounded-xl border bg-card", coche ? "border-accent ring-2 ring-accent" : "border-line", (bloque || (fini && !coche)) && "opacity-60", !fini && !bloque && "cursor-pointer")} data-esquisse={e.numero}>
              <img src={e.href} alt={t(`Esquisse ${e.numero}`, `Sketch ${e.numero}`)} className="aspect-square w-full bg-white object-contain" loading="lazy" />
              <span className="absolute left-2 top-2 rounded-md bg-ink px-2 py-0.5 text-xs font-bold text-paper">{e.numero}</span>
              {!fini && <input type="checkbox" className="absolute right-2 top-2 size-5 accent-[var(--accent)]" checked={coche} disabled={busy || bloque} onChange={() => setSel((x) => basculer(x, e.numero, esquisses.max))} aria-label={t(`Choisir l'esquisse ${e.numero}`, `Choose sketch ${e.numero}`)} data-esquisse-case={e.numero} />}
              {e.phrase && (e.phrase.ok
                ? <span className="block border-t border-line px-2 py-1 text-[11px] text-muted" data-esquisse-phrase={e.numero}>«&nbsp;{e.phrase.texte}&nbsp;»</span>
                : <span className="block border-t border-line px-2 py-1 text-[11px] text-muted" data-esquisse-phrase-douteuse={e.numero}>{t("Sa phrase n'est pas proposée telle quelle : son orthographe n'est pas sûre.", "Its line is not offered as is: its spelling is not certain.")}</span>)}
            </label>
          );
        })}
      </div>
      {!fini && sel.length > 0 && <div className="space-y-2 rounded-xl border border-line p-3" data-esquisses-phrases>
        <p className="text-xs text-muted">{t("Tu peux combiner librement : le logo d'une esquisse avec la phrase d'une autre, sans phrase, ou avec ta propre phrase, que je reprendrai mot pour mot.", "You can mix freely: the logo of one sketch with the line of another, no line, or your own line, which I will keep word for word.")}</p>
        {sel.map((logo) => {
          const p = phr[logo];
          return (
            <div key={logo} className="flex flex-wrap items-center gap-2 text-xs" data-esquisse-phrase-choix={logo}>
              <span className="font-semibold">{t(`Logo ${logo}`, `Logo ${logo}`)}</span>
              <select className="max-w-full rounded-md border border-line bg-card px-2 py-1" value={valeur(p)} disabled={busy} onChange={(ev) => changer(logo, ev.target.value)} aria-label={t(`La phrase sous le nom du logo ${logo}`, `The line under the name of logo ${logo}`)}>
                <option value="">{t("Je laisse SINA décider", "Let SINA decide")}</option>
                <option value="aucune">{t("Sans phrase", "No line")}</option>
                {proposables.flatMap((e) => [<option key={e.numero} value={`de:${e.numero}`}>{t(`La phrase de l'esquisse ${e.numero} : « ${e.phrase!.texte} »`, `The line from sketch ${e.numero}: “${e.phrase!.texte}”`)}</option>,
                  // Une phrase de plusieurs lignes : il peut n'en garder qu'une.
                  ...(e.phrase!.lignes && e.phrase!.lignes.length > 1 ? e.phrase!.lignes.map((l, i) => <option key={`${e.numero}:${i + 1}`} value={`de:${e.numero}:${i + 1}`}>{t(`Seulement la ligne ${i + 1} de l'esquisse ${e.numero} : « ${l} »`, `Only line ${i + 1} from sketch ${e.numero}: “${l}”`)}</option>) : [])])}
                <option value="sienne">{t("Ma phrase à moi", "My own line")}</option>
              </select>
              {p && "sienne" in p && <div className="min-w-0 basis-full"><Ligne petite maxLength={500} className="!rounded-md !px-2" value={p.sienne} disabled={busy} onChange={(ev) => setPhr((x) => ({ ...x, [logo]: { sienne: ev.target.value } }))} placeholder={t("Écris ta phrase", "Write your line")} aria-label={t(`Ta phrase sous le logo ${logo}`, `Your line under logo ${logo}`)} data-esquisse-phrase-sienne={logo} /><p className="mt-1 text-[11px] text-muted">{t("Je la reprends mot pour mot. Un « / » passe à la ligne.", "I keep it word for word. A “/” starts a new line.")}</p></div>}
            </div>
          );
        })}
      </div>}
      {!fini && <div className="flex flex-wrap items-start gap-2">
        <Button size="sm" className={CHOIX_ENTIER} disabled={busy || sel.length < auMoins} onClick={() => onChoose(t(message("fr"), message("en")))} data-esquisses-choisir>
          {sel.length >= auMoins ? t(message("fr"), message("en")) : auMoins < 2 ? t("Coche une esquisse", "Tick a sketch") : sel.length ? t("Coche encore une esquisse : il en faut deux au moins", "Tick one more sketch: you need at least two") : t("Coche au moins deux esquisses", "Tick at least two sketches")}
        </Button>
      </div>}
    </div>
  );
}

type Themes = { list: { id: string; name: string; tagline: string; preview: string; why: string; recommended: boolean; allowed: boolean; blocked?: string; demo: boolean }[]; recommendedId: string | null; all: boolean; chosen: string | null };

/**
 * Étape 6 : les thèmes du Studio TELS QU'ILS SONT (consigne du propriétaire : images et textes d'origine de leur
 * démonstration, jamais recomposés avec le projet du client), la démonstration complète, puis le choix du client :
 * un thème ou un thème sur mesure, jamais fait à sa place.
 */
function ThemeCards({ themes, busy, onChoose, onAll, onMockup }: { themes: Themes; busy: boolean; onChoose: (name: string) => void; onAll: () => void; onMockup: () => void }) {
  const t = useT();
  // Démo complète de chaque thème (ordinateur ou téléphone, toutes ses pages) : la visionneuse de la galerie du Studio.
  const { data: demoData } = useApi<{ demos: ThemeDemoStatus[] }>("/api/theme-demos");
  const demos = Object.fromEntries((demoData?.demos ?? []).map((x) => [x.id, x]));
  const [viewing, setViewing] = useState<string | null>(null);
  const shown = viewing ? themes.list.find((x) => x.id === viewing) : null;
  const shownDemo = viewing ? demos[viewing] : null;
  return (
    <div className="@container mt-2 space-y-2" data-syna-themes>
      <p className="text-xs text-muted">{t("Voici les thèmes du Studio tels qu'ils sont, avec les images et les textes de leur démonstration. Choisir un thème est gratuit : ton site s'y compose ensuite avec ta marque et tes produits. Tu peux aussi préférer un thème sur mesure : conçu pour toi dans la famille que tu choisis (Classique ou Moderne), modifiable sur demande (la conception, les textes et les photos nouvelles sont payants, prix montré avant).", "Here are the Studio themes as they are, with their demo images and copy. Choosing a theme is free; you can also prefer a custom theme (design, copy and new photos are paid, price shown first).")}</p>
      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-3">
        {themes.list.map((th) => {
          const chosen = themes.chosen === th.id;
          return (
            <article key={th.id} className={cx("overflow-hidden rounded-xl border bg-card text-xs", chosen ? "border-accent ring-2 ring-accent" : "border-line", themes.chosen && !chosen && "opacity-60")} data-theme={th.id}>
              <button type="button" className="relative block aspect-[4/3] w-full overflow-hidden bg-paper-2 disabled:cursor-default" disabled={!demos[th.id]?.ready} onClick={() => setViewing(th.id)} title={t("Voir la démo complète (ordinateur ou téléphone)", "See the full demo (desktop or phone)")} data-theme-open={th.id}>
                <img src={th.preview} alt={t(`Démonstration du thème ${th.name}`, `${th.name} theme demo`)} className="h-full w-full object-cover object-top" loading="lazy" />
                {th.recommended && <span className="absolute left-2 top-2 rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-paper">{t("Recommandé", "Recommended")}</span>}
              </button>
              <div className="space-y-1 px-3 py-2">
                <h4 className="text-sm font-bold">{th.name} <span className="font-normal text-muted">· {th.tagline}</span></h4>
                <p>{th.why}</p>
                {!th.allowed && <p className="text-warn">{th.blocked ?? t("Non inclus dans ton forfait.", "Not included in your plan.")}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2">
                {demos[th.id]?.ready
                  ? <Button size="sm" variant="ghost" onClick={() => setViewing(th.id)} data-theme-demo={th.id}>{t("Voir la démo (ordinateur / téléphone)", "See the demo (desktop / phone)")}</Button>
                  : demoData && <span className="text-muted">{demos[th.id]?.preparing ? t("Démo en préparation…", "Demo being prepared…") : t("Démo pas encore disponible", "Demo not available yet")}</span>}
                {themes.chosen
                  ? chosen && <p className="font-semibold">✓ {t("Thème choisi", "Theme chosen")}</p>
                  : th.allowed && <Button size="sm" variant={th.recommended ? "primary" : "secondary"} disabled={busy} onClick={() => onChoose(th.name)} data-theme-pick={th.id}>{t("Choisir ce thème", "Choose this theme")}</Button>}
              </div>
            </article>
          );
        })}
      </div>
      {shown && shownDemo && <ThemeDemoViewer theme={{ id: shown.id, name: shown.name } as DirectionCard} status={shownDemo} onClose={() => setViewing(null)} current={themes.chosen === shown.id} blocked={shown.allowed ? null : shown.blocked ?? null} onChoose={themes.chosen || !shown.allowed ? undefined : () => { setViewing(null); onChoose(shown.name); }} choosing={busy} />}
      {!themes.chosen && <div className="flex flex-wrap items-center gap-2">
        {!themes.all && <Button size="sm" variant="ghost" disabled={busy} onClick={onAll} data-themes-all>{t("Voir tous les thèmes", "See all themes")}</Button>}
        {/* Après avoir vu les thèmes, le client peut préférer un thème sur mesure. */}
        <Button size="sm" variant="secondary" disabled={busy} onClick={onMockup} data-themes-mockup>{t("Je préfère un thème sur mesure", "I'd rather have a custom theme")}</Button>
      </div>}
    </div>
  );
}

type Families = { cards: { family: string; style: string; title: string; titleEn: string; pitch: string; pitchEn: string; mood: string; preview: string; demo?: string; previews?: string[]; examples?: { label: string; labelEn: string; demo: string }[]; sections: number }[]; chosen: string | null };

/**
 * Étape 6 : les deux familles de sections EN IMAGE (Classique, Moderne, avec leurs exemples à ouvrir en vrai). Le client
 * choisit le style qu'il préfère ; le thème n'est ensuite monté qu'avec les sections de cette famille (jamais de mélange).
 */
function FamilyCards({ families, busy, onChoose }: { families: Families; busy: boolean; onChoose: (title: string) => void }) {
  const t = useT();
  return (
    <div className="@container mt-2 space-y-2" data-syna-families>
      <p className="text-xs text-muted">{t("Deux familles de styles pour ton site, qui ne se mélangent jamais. Ouvre chaque exemple en vrai (pages, panier, téléphone), puis choisis la famille qui te ressemble : ton site sera conçu dans cette famille, de A à Z, avec ta marque et tes produits. Choisir la famille est gratuit.", "Two style families for your site, never mixed. Open each theme live (pages, cart, phone), then pick the one that feels like you: it will use your colours, brand and products. It's free.")}</p>
      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
        {families.cards.map((c) => {
          const key = c.family, chosen = (families.chosen ?? "").split(":")[0] === c.family;
          return (
            <article key={key} className={cx("overflow-hidden rounded-xl border bg-card text-xs", chosen ? "border-accent ring-2 ring-accent" : "border-line", families.chosen && !chosen && "opacity-60")} data-family={key}>
              <div className={cx("grid gap-px bg-line", (c.previews?.length ?? 1) > 1 && "grid-cols-2")}>
                {(c.previews?.length ? c.previews : [c.preview]).map((src, i) => <img key={src} src={src} alt={t(`Aperçu de la famille ${c.title}${(c.previews?.length ?? 1) > 1 ? ` (exemple ${i + 1})` : ""}`, `${c.titleEn} family preview`)} className={cx("block w-full object-cover object-top", (c.previews?.length ?? 1) > 1 ? "aspect-[4/5]" : "aspect-[16/10]")} loading="lazy" />)}
              </div>
              <div className="space-y-1 px-3 py-2">
                <h4 className="text-sm font-bold">{t(c.title, c.titleEn)}</h4>
                <p>{t(c.pitch, c.pitchEn)}</p>
                <p className="text-muted">{c.mood} · {t(`${c.sections} sections au choix`, `${c.sections} sections to choose from`)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2">
                {(c.examples?.length ? c.examples : c.demo ? [{ label: "Voir le thème en vrai", labelEn: "See the live theme", demo: c.demo }] : []).map((x) => <a key={x.demo} className="underline" href={x.demo} target="_blank" rel="noreferrer" data-family-demo={key}>{t(x.label, x.labelEn)}</a>)}
                {families.chosen
                  ? chosen && <p className="font-semibold">✓ {t("Famille choisie", "Family chosen")}</p>
                  : <Button size="sm" variant="secondary" disabled={busy} onClick={() => onChoose(c.title)} data-family-pick={key}>{t("Je préfère cette famille", "I prefer this family")}</Button>}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/** Une retouche plus récente que la création montre déjà le site : une seule carte du site dans le fil. */
function lastCustomAfter(messages: { id: string }[], site: string | undefined, custom: string | undefined): boolean {
  if (!site || !custom) return false;
  return messages.findIndex((m) => m.id === custom) > messages.findIndex((m) => m.id === site);
}

type CustomThemeView = { href: string; boutique?: string; open: string; rev: number; choisi: boolean; pages: { key: string; label: string }[] };

/** Les pages de son site, dites en une ligne. */
const nomsDesPages = (pages: { key: string; label: string }[], t: (fr: string, en: string) => string) => {
  // Une boutique a une fiche par produit : au-delà de quatre, elles se comptent au lieu de se nommer.
  const fiches = pages.filter((p) => /^product/.test(p.key)), nommees = fiches.length > 4 ? pages.filter((p) => !fiches.includes(p)) : pages;
  return [...nommees.map((p) => p.label), ...(fiches.length > 4 ? [t(`${fiches.length} fiches produit`, `${fiches.length} product pages`)] : [])].join(" · ");
};

/**
 * Le site du client dans le fil (lot 4) : un aperçu, et le chemin vers son site en grand, où il clique sur n'importe quel
 * élément pour demander un changement à SINA (« ça c'est obligatoire et pour chaque détail des sections »).
 */
function CustomThemeCard({ card, busy, onSend }: { card: CustomThemeView; busy: boolean; onSend: (text: string) => void }) {
  const t = useT(), router = useRouter();
  return (
    <div className="mt-2 overflow-hidden rounded-xl border border-line bg-card text-xs" data-syna-custom-theme>
      <div className="relative h-56 overflow-hidden border-b border-line bg-white">
        <iframe key={card.rev} title={t("Ton site", "Your site")} src={card.href} className="pointer-events-none absolute left-0 top-0 h-[1120px] w-[1280px] origin-top-left scale-[0.33]" loading="lazy" tabIndex={-1} />
      </div>
      <div className="space-y-2 px-3 py-2">
        <p><b className="text-sm">{t("Ton site", "Your site")}{card.choisi ? ` · ✓ ${t("validé", "approved")}` : ""}</b> · {nomsDesPages(card.pages, t)}</p>
        <p className="text-muted">{t("Ouvre-le en grand, sur ordinateur ou sur téléphone, et clique sur ce que tu veux changer : un titre, un texte, une photo, un bouton. Je ne touche qu'à lui.", "Open it full size and click anything you want changed: I only touch that.")}</p>
        <div className="flex flex-wrap gap-2">
          {card.boutique && <Button size="sm" onClick={() => router.push(card.boutique!)} data-ct-boutique>{t("Voir mon site et le retoucher", "View and edit my site")}</Button>}
          <a className="inline-flex items-center underline" href={card.open} target="_blank" rel="noreferrer">{t("Ouvrir dans un nouvel onglet", "Open in a new tab")}</a>
          {!card.choisi && <Button size="sm" variant="secondary" disabled={busy} onClick={() => onSend(t("Mon site me plaît, je le valide.", "I like my site, I approve it."))}>{t("Je valide mon site", "I approve my site")}</Button>}
        </div>
      </div>
    </div>
  );
}

/**
 * Le site dans le fil : la carte se construit depuis l'état du site du projet (celle du message de SINA en attendant). Validé ou retouché depuis, avec elle ou
 * dans son onglet, elle le dit : elle reproposait « Je valide mon site » à un site déjà validé.
 */
function SiteCard({ projectId, card, busy, onSend }: { projectId: string; card?: CustomThemeView; busy: boolean; onSend: (text: string) => void }) {
  const { data: info, reload } = useApi<{ rev: number; chosen: boolean; pages: { key: string; label: string }[] } | null>(`/api/projects/${projectId}/custom-theme/info`);
  const occupee = useRef(busy);
  useEffect(() => { if (occupee.current && !busy) void reload(); occupee.current = busy; }, [busy, reload]);
  useRelecture(reload, /custom-theme|parcours/);
  if (!info) return card ? <CustomThemeCard card={card} busy={busy} onSend={onSend} /> : null;
  return <CustomThemeCard busy={busy} onSend={onSend} card={{ href: `/api/projects/${projectId}/custom-theme?studio=1&embed=1&rev=${info.rev}`, boutique: `/studio/${projectId}/boutique`, open: `/api/projects/${projectId}/custom-theme?rev=${info.rev}`, rev: info.rev, choisi: info.chosen, pages: info.pages }} />;
}

type ConceptView = { href: string; open: string; idee: string; pages: { key: string; label: string; sections: string[] }[] };

/**
 * Deux concepts de thème sur mesure côte à côte (décision du propriétaire du 10 novembre 2026) : l'accueil de chacun,
 * l'idée en une phrase, ses pages, et le choix du client (SINA monte ensuite tout le site sur ce concept).
 */
function ConceptCards({ concepts, busy, onChoose }: { concepts: Record<"A" | "B", ConceptView>; busy: boolean; onChoose: (k: "A" | "B") => void }) {
  const t = useT();
  return (
    <div className="mt-2 grid gap-3 sm:grid-cols-2" data-syna-concepts>
      {(["A", "B"] as const).map((k) => { const c = concepts[k]; return (
        <div key={k} className="overflow-hidden rounded-xl border border-line bg-card text-xs" data-syna-concept={k}>
          <div className="relative h-56 overflow-hidden border-b border-line bg-white">
            <iframe title={t(`Concept ${k}`, `Concept ${k}`)} src={c.href} className="pointer-events-none absolute left-0 top-0 h-[1120px] w-[1280px] origin-top-left scale-[0.33]" loading="lazy" tabIndex={-1} />
          </div>
          <div className="space-y-2 px-3 py-2">
            <p><b className="text-sm">{t("Concept", "Concept")} {k}</b></p>
            <p>{c.idee}</p>
            {c.pages.map((pg) => <p key={pg.key} className="text-muted"><b className="text-ink">{pg.label}</b> · {pg.sections.length} {t("sections", "sections")}</p>)}
            <p className="text-[11px] text-muted">{t("Photos d'exemple : tes vraies images viendront sur le concept choisi.", "Sample photos: your real images come with the chosen concept.")}</p>
            <div className="flex flex-wrap gap-2">
              <a className="inline-flex items-center underline" href={c.open} target="_blank" rel="noreferrer">{t("Ouvrir en grand", "Open full size")}</a>
              <Button size="sm" disabled={busy} onClick={() => onChoose(k)} data-syna-concept-choose={k}>{t(`Je choisis le concept ${k}`, `I choose concept ${k}`)}</Button>
            </div>
          </div>
        </div>
      ); })}
    </div>
  );
}

type CopyPage = { seo: { title: string; description: string }; sections: { section: string; title: string | null; text: string | null; button: string | null; items: { title: string; text: string | null }[] }[] };
const COPY_PAGE_LABELS: Record<string, string> = { home: "Accueil" };

/** Étape 6, maquettes : les textes de la page, en entier, avant toute image (le client les lit et les valide). */
function CopyCard({ pages }: { pages: Record<string, CopyPage> }) {
  const t = useT();
  return (
    <div className="mt-2 space-y-3 rounded-xl border border-line bg-card px-4 py-3 text-xs" data-syna-copy>
      {Object.entries(pages).map(([key, c]) => (
        <section key={key} className="space-y-2">
          <h4 className="text-sm font-bold">{t("Textes de la page", "Page copy")} «&nbsp;{COPY_PAGE_LABELS[key] ?? key}&nbsp;»</h4>
          <p className="text-muted">{t("Référencement\u00a0:", "SEO:")} <b className="text-ink">{c.seo.title}</b> — {c.seo.description}</p>
          {c.sections.map((s, i) => (
            <div key={i} className="border-t border-line pt-2">
              <p className="text-[10px] uppercase tracking-wide text-muted">{s.section}</p>
              {s.title && <p className="font-semibold">{s.title}</p>}
              {s.text && <p>{s.text}</p>}
              {!!s.items.length && <ul className="list-disc space-y-0.5 pl-4">{s.items.map((x, k) => <li key={k}><b className="font-medium">{x.title}</b>{x.text ? ` — ${x.text}` : ""}</li>)}</ul>}
              {s.button && <p className="mt-1 inline-block rounded-full border border-line px-2 py-0.5">{s.button}</p>}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

type Activity = {
  company: Record<string, string | undefined>; none?: string[]; missing: { key: string; question: string; required: boolean }[];
  angle: { title: string; goal: string; message: string; story: string; cta: string; others: string[] } | null;
  keyMessages: string[]; objections: { objection: string; answer: string }[]; offer: { price: string | null; facts: string[] };
  products: { id: string; title: string; price: number | null; status: string }[]; gaps: string[]; validated: boolean;
  services?: { name: string; price: string | null; duration: string | null }[];
};
const COMPANY_LABELS: [string, string][] = [["legalName", "Entreprise"], ["email", "E-mail"], ["phone", "Téléphone"], ["address", "Adresse"], ["siret", "SIRET"], ["shipping", "Livraison"], ["returns", "Retours"]];

/** Étape 5 : « Ton activité » — ce que le site va dire, réuni en une carte, puis la validation du client. */
function ActivityCard({ a, busy, onValidate }: { a: Activity; busy: boolean; onValidate: () => void }) {
  const t = useT();
  const block = (title: string, body: React.ReactNode) => <section className="space-y-1"><h5 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{title}</h5>{body}</section>;
  return (
    <div className="mt-2 space-y-3 rounded-xl border border-line bg-card p-4 text-xs" data-syna-activity>
      <h4 className="text-base font-semibold">{t("Ton activité", "Your business")}</h4>
      {block(t("L'entreprise", "The company"), <dl className="grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2">{COMPANY_LABELS.map(([k, label]) => <div key={k}><dt className="inline font-semibold">{label}&nbsp;: </dt><dd className={cx("inline", !a.company[k] && a.missing.some((m) => m.key === k) && "text-warn", !a.company[k] && !a.missing.some((m) => m.key === k) && "text-muted")}>{a.company[k] || (a.missing.some((m) => m.key === k) ? t("à compléter", "to complete") : (a.none ?? []).includes(k) ? t("pas sur le site", "not on the site") : t("plus tard", "later"))}</dd></div>)}</dl>)}
      {a.angle && block(t("Angle principal", "Main angle"), <div><p className="text-sm font-semibold">{a.angle.title}{a.angle.goal ? <span className="font-normal text-muted"> — {a.angle.goal}</span> : null}</p>{!!a.angle.message && <p className="italic">«&nbsp;{a.angle.message}&nbsp;»</p>}{!!a.angle.cta && <p>{t("Appel à l'action\u00a0:", "Call to action:")} {a.angle.cta}</p>}{!!a.angle.others.length && <p className="text-muted">{t("Aussi retenus\u00a0:", "Also selected:")} {a.angle.others.join(", ")}</p>}</div>)}
      {!!a.keyMessages.length && block(t("Messages clés", "Key messages"), <ul className="list-disc pl-4">{a.keyMessages.map((m) => <li key={m}>{m}</li>)}</ul>)}
      {!!a.objections.length && block(t("Objections et réponses", "Objections and answers"), <ul className="space-y-1">{a.objections.map((o) => <li key={o.objection}><span className="font-semibold">«&nbsp;{o.objection}&nbsp;»</span> — {o.answer}</li>)}</ul>)}
      {block(t("L'offre", "The offer"), <div>{a.offer.price && <p>{t("Prix confirmé\u00a0:", "Confirmed price:")} {a.offer.price}</p>}{!!a.offer.facts.length && <ul className="list-disc pl-4">{a.offer.facts.map((f) => <li key={f}>{f}</li>)}</ul>}</div>)}
      {a.services ? block(t("Prestations", "Services"), a.services.length ? <ul className="space-y-0.5">{a.services.map((x, i) => <li key={i} className="flex justify-between gap-2"><span>{x.name}{x.duration ? ` · ${x.duration}` : ""}</span><span className={x.price ? "" : "text-warn"}>{x.price ?? t("prix à compléter", "price missing")}</span></li>)}</ul> : <p className="text-warn">{t("Aucune prestation pour l'instant.", "No service yet.")}</p>) : block(t("Produits (onglet Produits)", "Products"), a.products.length ? <ul className="space-y-0.5">{a.products.map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{x.title}</span><span className={x.price == null ? "text-warn" : ""}>{x.price == null ? t("prix à compléter", "price missing") : `${String(x.price.toFixed(2)).replace(".", ",")} €`}</span></li>)}</ul> : <p className="text-warn">{t("Aucun produit pour l'instant.", "No product yet.")}</p>)}
      {a.validated ? <p className="font-semibold">✓ {t("Activité validée", "Business validated")}</p> : a.gaps.length ? <p className="text-warn" data-activity-gaps>{t("Encore à compléter\u00a0:", "Still to complete:")} {a.gaps.join(" ; ")}</p> : <Button size="sm" disabled={busy} onClick={onValidate}>{t("Je valide mon activité", "I validate my business")}</Button>}
    </div>
  );
}

/** Une tâche de la marque vient de finir, et quelque chose y a changé. Un changement d'images qui n'a pas réussi laisse la planche où elle était dans le fil. */
const marqueRefaite = (data: unknown): boolean => (Array.isArray(data) ? data : []).some((x: { type?: string; result?: { refaites?: unknown[] } | null }) => x?.type === "syna.brand" && !(Array.isArray(x.result?.refaites) && !x.result.refaites.length));

type Kit = { validated: boolean; notes: string[]; items: { key: string; label: string; href: string; dark?: boolean; downloadHref?: string }[]; board: string | null; book: string | null; pages: string[] };

/** Étape 3 : l'image de marque complète (planche, déclinaisons du logo, charte PDF), puis la validation du client. */
function BrandKitCard({ kit, darkBg, busy, onValidate }: { kit: Kit; darkBg: string; busy: boolean; onValidate: () => void }) {
  const t = useT();
  return (
    <div className="@container mt-2 space-y-2 rounded-xl border border-line bg-card p-3" data-syna-brand-kit>
      {kit.board && <a href={kit.board} target="_blank" rel="noreferrer"><img src={kit.board} alt={t("Planche de marque", "Brand board")} className="w-full rounded-lg border border-line" data-kit-board /></a>}
      <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4">
        {kit.items.filter((x) => !x.downloadHref).map((x) => (
          <figure key={x.key} className="overflow-hidden rounded-lg border border-line" data-kit-item={x.key}>
            <div className="flex h-28 items-center justify-center p-2" style={{ background: x.dark ? darkBg : x.key === "favicon-32" ? "#F4F4F2" : "#FFFFFF" }}>
              <img src={x.href} alt={x.label} className={cx("max-h-full max-w-full object-contain", x.key === "avatar" && "h-24 w-24 rounded-full", x.key === "favicon-32" && "h-8 w-8")} />
            </div>
            <figcaption className="border-t border-line px-2 py-1 text-[11px]">{x.label}</figcaption>
          </figure>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {kit.book && <a className="underline" href={kit.book} target="_blank" rel="noreferrer" data-kit-book>{t(`Ouvrir la charte de marque (PDF, ${kit.pages.length} pages)`, `Open the brand book (PDF, ${kit.pages.length} pages)`)}</a>}
        {kit.items.filter((x) => x.downloadHref).map((x) => <a key={x.key} className="underline" href={x.downloadHref} data-kit-download={x.key}>{t("Télécharger\u00a0:", "Download:")} {x.label}</a>)}
      </div>
      {!!kit.notes.length && <ul className="list-disc pl-4 text-xs text-warn" data-kit-notes>{kit.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      {kit.validated ? <p className="text-xs font-semibold">✓ {t("Marque validée", "Brand validated")}</p> : <Button size="sm" disabled={busy} onClick={onValidate}>{t("Je valide ma marque", "I validate my brand")}</Button>}
    </div>
  );
}

/** Texte le plus lisible sur les deux couleurs d'un dégradé. */
function readable(p: { dark: string; light: string }, bgs: string[]) {
  const worst = (fg: string) => Math.min(...bgs.map((b) => ratioOf(fg, b)));
  return worst(p.dark) >= worst(p.light) ? p.dark : p.light;
}
function ratioOf(a: string, b: string) {
  const lum = (h: string) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
}
/** Texte lisible sur une couleur (clair ou sombre de la palette). */
function contrastText(bg: string, dark: string, light: string) {
  const lum = (h: string) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  return ratio(bg, dark) >= ratio(bg, light) ? dark : light;
}
const WORKING = ["queued", "running", "waiting_jobs"];

/** Frise du parcours actuel. Les services facultatifs restent accessibles après validation du site. */
function JourneyBar({ journey, compact }: { journey: NonNullable<View["journey"]>; compact: boolean }) {
  const t = useT();
  const cur = journey.steps.find((s) => s.n === journey.current);
  const started = cur && cur.status !== "todo";
  return (
    <div className="border-b border-line px-3 py-2" data-syna-journey>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">{started ? `${t("Étape", "Step")} ${journey.current} ${t("sur", "of")} ${journey.steps.length}` : t("Prochaine étape", "Next step")} · {cur ? t(cur.fr, cur.en) : ""}{cur && !started && cur.ready === false ? ` · ${t("bientôt disponible", "coming soon")}` : ""}</span>
        {journey.mode === "refonte" && <span className="text-muted">{t("Refonte · gardé tel quel\u00a0:", "Redesign · kept as is:")} {journey.keep.join(", ")}</span>}
      </div>
      <ol className={cx("mt-1.5 flex gap-1", compact ? "" : "sm:gap-1.5")} aria-label={t("Étapes du parcours", "Journey steps")}>
        {journey.steps.map((s) => (
          <li key={s.n} className="min-w-0 flex-1" title={`${s.n}. ${t(s.fr, s.en)} — ${stepLabel(s, journey.current, t)}`} data-step={s.n} data-status={s.status}>
            <span className={cx("block h-1.5 rounded-full",
              s.status === "done" ? "bg-ink" : s.status === "doing" ? "bg-signal" : s.n === journey.current && s.status === "todo" ? "bg-signal opacity-40" : s.status === "review" ? "bg-warn" : s.status === "skipped" ? "bg-line opacity-50" : "bg-line")} />
            <span className="sr-only">{s.n}. {t(s.fr, s.en)}&nbsp;: {stepLabel(s, journey.current, t)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
/** Autant de fichiers par message, au plus (la demande au serveur ne reçoit pas davantage). */
const PIECES = 12;
const ACCEPT = "image/*,video/mp4,video/quicktime,video/webm,application/pdf,.docx,.xlsx,.txt,.md,.csv";

export function SynaThread({ projectId, compact = false, subscriptionKey, confirmation }: { projectId: string | null; compact?: boolean; subscriptionKey?: string; /** La confirmation d'une commande d'affichage, partagée avec la barre du bas : elle suit le client quand la commande change d'affichage. */ confirmation?: { mot: SynaCommandFeedback; dire: (f: SynaCommandFeedback) => void } }) {
  const t = useT(), router = useRouter(), project = useOptionalProject();

  const { lang } = useLang();
  // Elle suit l'onglet où il est : ce qu'il peut lui demander n'est pas la même chose devant un devis et devant une publicité.
  const onglet = usePathname()?.split("/")[3] ?? null;
  const fmt = (n: number | null | undefined) => n == null ? "—" : formatPct(n, lang);
  const [v, setV] = useState<View | null>(null);
  const idees = ideesPourLOnglet(onglet, project?.data?.business, lang, !!v?.parcours?.delivery?.enLigne);
  const [delegate, setDelegate] = useState(false);
  /** Les endroits à remplir de la demande prête qu'il vient de choisir. */
  const [trous, setTrous] = useState<string[]>([]);
  const [discussion, setDiscussion] = useState(false);
  const [text, setText] = useState(""), [files, setFiles] = useState<{ id: string; name: string; kind: string }[]>([]);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [budgetEdit, setBudgetEdit] = useState<string | null>(null);
  /** Le fichier qui part en ce moment. */
  const [envoi, setEnvoi] = useState("");
  const end = useRef<HTMLDivElement>(null), fileInput = useRef<HTMLInputElement>(null), lastRun = useRef<string>("");

  const { open, suggestion, offer, demande, demander } = useAgentPanel();
  // « Grand écran », « mode sombre » : compris ici même, sans appeler personne, et annulable.
  const commande = useCommandeDAffichage(), [ici, setIci] = useState<SynaCommandFeedback>(null), affichage = confirmation ? confirmation.mot : ici, setAffichage = confirmation?.dire ?? setIci;
  const proposed = open && suggestion?.projectId === projectId ? suggestion : null;
  const composer = useRef<HTMLDivElement>(null);
  /** Le fil est ouvert, et ce qu'il écrivait est revenu dans la zone de saisie : une suggestion s'y ajoute sans rien remplacer. */
  const [ready, setReady] = useState(false);
  const [idea, setIdea] = useState<View["projectIdea"]>();
  const seenIdea = useRef<string | null>(null);
  useEffect(() => {
    const draft = v?.projectIdea;
    if (projectId || !draft || draft.id === seenIdea.current || busy) return;
    seenIdea.current = draft.id;
    setIdea(draft);
    setText((current) => current || draft.text);
  }, [v?.projectIdea, projectId, busy]);

  async function removeIdea() {
    if (!idea || busy) return;
    setBusy(true);
    try {
      await api("/api/syna/idee", { method: "DELETE", body: { ideaId: idea.id } });
      setText((current) => current === idea.text ? "" : current);
      setIdea(undefined);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!proposed || !ready || text.trim() || files.length || busy) return;
    const trous = crochetsDe(proposed.text);
    setText(proposed.text);
    setTrous(trous);
    offer(null);
    const field = composer.current?.querySelector("textarea");
    if (field) field.focus();
    // Une demande prête à compléter : le premier endroit est déjà sélectionné, il tape par-dessus.
    if (trous[0]) requestAnimationFrame(() => choisirLePassage(composer.current?.querySelector("textarea"), trous[0]));
  }, [proposed, ready, text, files.length, busy, offer]);

  // Ce qu'il écrivait l'attend : une page rechargée, ou un détour par « Mon compte », effaçait son message et ses pièces jointes.
  const fil = v?.conversationId;
  useBrouillon(`sina:${fil}`, { depart: fil ? "" : null, valeur: { text, files, trous }, modifie: !!text.trim() || !!files.length,
    remettre: (b) => { setText(b.text); setTrous(b.trous); setFiles(b.files.filter((f) => v?.attachments.some((a) => a.id === f.id))); } });
  useEffect(() => { if (fil) setReady(true); }, [fil]);
  const load = useCallback(async () => {
    const view = await api<View>("/api/syna/open", { body: { projectId, ...(projectId ? {} : subscriptionKey ? { subscriptionKey } : {}) } });
    setV(view);
  }, [projectId, subscriptionKey]);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);
  // Demande envoyée depuis un autre onglet (désignation dans la Boutique) : le fil se relit et suit SINA en direct. Ce qu'il lui a dit depuis son téléphone, ou ce
  // qu'une tâche vient de finir, s'y lit aussi : la conversation restait la seule page à ne pas se relire.
  useRelecture(() => void load().catch(() => undefined), /\/tache-finie$/);

  // Suivi de l'exécution : relecture régulière tant que SINA travaille, puis rafraîchissement des onglets du Studio.
  const background = !!v?.background;
  const working = !!v?.run && WORKING.includes(v.run.status) && !background;
  // Brouillon : dès que SINA a créé le projet, le client est emmené dans son projet, où la même conversation continue
  // (sinon l'accueil, qui affiche alors « Mes projets », ferait disparaître le fil en pleine étape 0).
  const moved = useRef(false), manquees = useRef(0);
  useEffect(() => {
    if (!projectId && v?.projectId && !moved.current) { moved.current = true; router.push(`/studio/${v.projectId}/pilote`); }
  }, [projectId, v?.projectId, router]);
  useEffect(() => {
    if (!v) return;
    if (!working && !background) {
      if (lastRun.current && lastRun.current === v.run?.id) { lastRun.current = ""; project?.reload?.(); if (v.projectId && v.projectId !== projectId) router.push(`/studio/${v.projectId}/pilote`); router.refresh(); }
      return;
    }
    lastRun.current = v.run!.id;
    // La nouvelle conversation suit SINA de près par son pouls (plus bas) ; ici, une relecture de secours seulement. Une relecture manquée (réseau coupé une
    // seconde) se refait, de plus en plus espacée : « Ta création se prépare… » restait affiché pour toujours.
    const h = setTimeout(() => api<View>(`/api/syna/${v.conversationId}`).then((x) => { manquees.current = 0; setV(x); }).catch(() => { manquees.current++; setV((x) => x && { ...x }); }), (v.natif && working ? 15_000 : 1800) * Math.min(8, 1 + manquees.current));
    return () => clearTimeout(h);
  }, [v, working, background, project, router, projectId]);
  // Le pouls : ce qu'elle fait et ce qu'elle écrit, plusieurs fois par seconde ; le fil se relit dès qu'il a une ligne de plus.
  const [direct, setDirect] = useState<{ fait?: string; ecrit?: string } | null>(null);
  const suivre = !!v?.natif && working ? v.conversationId : null, vue = useRef<{ ligne: number; status?: string; run?: string }>({ ligne: 0 });
  useEffect(() => { vue.current = { ligne: v?.ligne ?? 0, status: v?.run?.status, run: v?.run?.id }; }, [v?.ligne, v?.run?.status, v?.run?.id]);
  useEffect(() => {
    if (!suivre) { setDirect(null); return; }
    let fini = false, h: ReturnType<typeof setTimeout> | undefined;
    const battre = async () => {
      try {
        const p = await api<{ run: string | null; status: string | null; ligne: number; fait?: string; ecrit?: string }>(`/api/syna/${suivre}/direct`);
        if (fini) return;
        if (p.ligne !== vue.current.ligne || p.status !== vue.current.status || p.run !== vue.current.run) { const frais = await api<View>(`/api/syna/${suivre}`); if (fini) return; setV(frais); }
        setDirect({ fait: p.fait, ecrit: p.ecrit });
      } catch { /* la relecture de secours prend le relais */ }
      if (!fini) h = setTimeout(battre, 450);
    };
    battre();
    return () => { fini = true; clearTimeout(h); };
  }, [suivre]);
  // Le dernier mot se montre dans la conversation, jamais en faisant défiler la page autour. Un fil encore vide garde son accueil en haut (vu le
  // 23 décembre 2026 : un compte tout neuf arrivait au milieu de la page, le titre de SINA coupé).
  const toutEnBas = useCallback(() => { const cadre = end.current?.closest<HTMLElement>("[data-sina-fil]"); if (cadre?.querySelector("[data-syna-user], [data-syna-assistant]")) cadre.scrollTop = cadre.scrollHeight; }, []);
  useEffect(() => { toutEnBas(); }, [v?.messages.length, toutEnBas]);
  // Pendant qu'elle écrit, l'écran descend avec elle, sauf s'il est remonté lire plus haut.
  useEffect(() => {
    const cadre = end.current?.closest<HTMLElement>("[data-sina-fil]");
    if (direct?.ecrit && cadre && cadre.scrollHeight - cadre.scrollTop - cadre.clientHeight < 160) toutEnBas();
  }, [direct?.ecrit, toutEnBas]);
  // Une image qui arrive, une carte qui s'ouvre, une ligne d'idées au-dessus de la saisie : s'il lisait le dernier message, il le lit encore en entier.
  const ouvert = !!v;
  useEffect(() => {
    const cadre = end.current?.closest<HTMLElement>("[data-sina-fil]"), dedans = cadre?.firstElementChild;
    if (!cadre || !dedans || typeof ResizeObserver === "undefined") return;
    // Seul un geste vers le haut fait quitter le bas : une image arrivée entre-temps allonge le fil sans qu'il ait bougé.
    let enBas = !!dedans.querySelector("[data-syna-user], [data-syna-assistant]"), avant = cadre.scrollTop;
    const noter = () => { if (cadre.scrollHeight - cadre.scrollTop - cadre.clientHeight < 48) enBas = true; else if (cadre.scrollTop < avant - 2) enBas = false; avant = cadre.scrollTop; };
    const o = new ResizeObserver(() => { if (enBas) cadre.scrollTop = cadre.scrollHeight; });
    o.observe(cadre); o.observe(dedans); cadre.addEventListener("scroll", noter, { passive: true });
    return () => { o.disconnect(); cadre.removeEventListener("scroll", noter); };
  }, [ouvert]);

  async function parcoursAction(body: ParcoursDecision) {
    if (!v || !projectId || projectId!==v.projectId || discussion || busy || working || background || v.run?.pending) return;
    setBusy(true); setError("");
    try {
      setV(await api<View>(`/api/syna/${v.conversationId}/parcours`, {body}));
      router.refresh();
    } catch (e: any) {
      setError(e.message);
      await load().catch(()=>undefined);
    } finally {setBusy(false);}
  }
  async function missionAction(action:"resume"|"preview"|"hide",answer?:string) {
    if(!v||busy||action==="resume"&&discussion)return;
    const body=action==="resume"
      ? {action,runId:v.mission?.id,step:v.run?.step,answer:answer??(text.trim()||undefined),attachmentIds:answer?[]:files.map(f=>f.id)}
      : {action,key:v.initiative?.key};
    setBusy(true);setError("");
    try {
      setV(await api<View>(`/api/syna/${v.conversationId}/mission`,{body}));
      if(action==="resume"&&!answer){setText("");setFiles([]);if(proposed)offer(null);}
      setDelegate(false);
    } catch(e:any){setError(e.message);await load().catch(()=>undefined);} finally { setBusy(false); }
  }
  /** `message` : un bouton, une idée, une demande déjà validée. Elle part toujours à SINA, jamais prise pour une commande d'affichage (le choix « Sombre » d'une question). */
  async function send(message?: string): Promise<boolean> {
    const body = (message ?? text).trim();
    if (!v || !body || busy) return false;
    const fait = message || files.length ? null : commande(body);
    if (fait) { setAffichage(fait); setText(""); return true; }
    setAffichage(null);
    setBusy(true); setError("");
    try {
      const startMission = !message && delegate && !discussion && !background && !v.run?.pending && !v.mission?.resumable;
      const next = await api<View>(`/api/syna/${v.conversationId}`, {
        body: { requestId: crypto.randomUUID(), text: body, discussion, ...(!message && idea && !projectId ? { ideaId: idea.id } : {}), ...(startMission ? {mission:true} : {}), attachmentIds: message ? [] : files.map((f) => f.id), ecran: aLEcran() }
      });
      setV(next); setDelegate(false); if (!message) { setIdea(undefined); setText(""); setFiles([]); if (proposed) offer(null); }
      return true;
    } catch (e: any) { setError(e.message); return false; } finally { setBusy(false); }
  }
  // Une demande validée dans la barre « Écris à SINA… » : elle part dès que le fil est prêt, même si SINA travaille (elle la
  // lit en route) ; avec l'ancien cerveau, elle attend dans la zone de saisie, visible, plutôt que de se perdre.
  useEffect(() => {
    if (!demande || demande.projectId !== projectId || !v || busy) return;
    demander(null);
    // Un envoi qui n'aboutit pas ne perd pas ses mots : ils l'attendent dans la zone de saisie.
    const attendre = () => setText((x) => [x, demande.text].filter(Boolean).join("\n\n"));
    if (v.natif) void send(demande.text).then((parti) => { if (!parti) attendre(); }); else attendre();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demande, projectId, !!v, busy, working]);
  async function attach(list: FileList | null) {
    if (!v || !list?.length) return;
    if (busy) { setError(t("Un envoi est déjà en route : joins ton fichier juste après.", "Something is already being sent: attach your file right after.")); return; }
    const choisis = Array.from(list), place = Math.max(0, PIECES - files.length), refus = choisis.length > place ? [t(`Un message porte ${PIECES} fichiers au plus : envoie d'abord ceux-ci, puis les autres.`, `A message carries ${PIECES} files at most: send these first, then the others.`)] : [];
    setBusy(true); setError("");
    // Un fichier refusé n'arrête pas les autres, et il est nommé.
    for (const f of choisis.slice(0, place)) {
      setEnvoi(f.name);
      const form = new FormData(); form.append("file", f);
      if (discussion) form.append("discussion", "1");
      try { const a = await api<{ id: string; kind: string; name: string }>(`/api/syna/${v.conversationId}/attachments`, { form }); setFiles((x) => [...x, a]); }
      catch (e: any) { refus.push(`« ${f.name} » : ${e.message}`); }
    }
    setEnvoi(""); setBusy(false); setError(refus.join(" "));
    if (fileInput.current) fileInput.current.value = "";
  }
  /** Retiré avant l'envoi : SINA ne s'en sert plus, et il ne reste pas non plus dans ses fichiers. */
  function retirer(id: string) {
    const piece = files.find((x) => x.id === id);
    if (!v || !piece) return;
    setFiles((x) => x.filter((y) => y.id !== id)); setError("");
    api(`/api/syna/${v.conversationId}/attachments`, { method: "DELETE", body: { id } }).catch((e) => { setFiles((x) => [...x, piece]); setError(`« ${piece.name} » : ${e.message}`); });
  }
  async function decide(pendingId: string, approve: boolean) {
    if (!v || busy) return; setBusy(true); setError("");
    // Déjà répondu ailleurs (un autre onglet, le téléphone) : la carte se relit au lieu de rester avec des boutons sans effet.
    try { setV(await api<View>(`/api/syna/${v.conversationId}/decision`, { body: { pendingId, approve } })); } catch (e: any) { setError(e.message); await load().catch(() => undefined); } finally { setBusy(false); }
  }
  /** « Oui, finis-les » (la carte d'accord à 0 % s'ouvre) ou « Plus tard ». */
  async function devants(empreinte: string, oui: boolean) {
    if (!v || busy) return; setBusy(true); setError("");
    try { setV(await api<View>(`/api/syna/${v.conversationId}/devants`, { body: { empreinte, oui } })); } catch (e: any) { setError(e.message); load().catch(() => undefined); } finally { setBusy(false); }
  }
  async function saveBudget() {
    if (!v || budgetEdit == null) return;
    setError("");
    try { setV(await api<View>(`/api/syna/${v.conversationId}/budget`, { body: { pct: Number(budgetEdit.replace(",", ".")) } })); setBudgetEdit(null); } catch (e: any) { setError(e.message); }
  }
  async function stop() {
    if (!v) return;
    setError("");
    try { setV(await api<View>(`/api/syna/${v.conversationId}/stop`, { body: {} })); } catch (e: any) { setError(t(`SINA n'a pas pu être arrêtée. ${e.message}`, `SINA couldn't be stopped. ${e.message}`)); }
  }

  // Les résultats d'outils d'une même exécution sont regroupés sous la réponse de SINA, par module.
  const items = useMemo(() => groupThread(v?.messages ?? []), [v?.messages]);
  // Cartes des identités : sous la DERNIÈRE proposition réussie (les anciennes sont remplacées).
  const lastCalendar = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && String(m.content?.tool ?? "").startsWith("calendar.") && m.content?.ok)?.id, [v?.messages]);
  // Étape 9 : le plan arrive à la fin de sa tâche, les images à la fin de la production ; la carte suit le dernier résultat.
  const lastPosts = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.ok && ((m.content?.tool === "jobs.wait" && /syna\.posts\.plan|social\.v2\.produce/.test(JSON.stringify(m.content?.data ?? ""))) || m.content?.tool === "posts.plan"))?.id, [v?.messages]);
  // Les cartes des angles arrivent à la fin de leur tâche de fond ; relire des angles prêts les remontre.
  const lastAngles = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.ok && ((m.content?.tool === "jobs.wait" && /syna\.angles/.test(JSON.stringify(m.content?.data ?? ""))) || (m.content?.tool === "angles.propose" && m.content?.data?.angles)))?.id, [v?.messages]);
  const lastActivity = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.tool === "activity.plan" && m.content?.ok)?.id, [v?.messages]);
  const lastCopy = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.tool === "mockup.copy" && m.content?.ok)?.id, [v?.messages]);
  const lastCustom = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && String(m.content?.tool ?? "").startsWith("custom.") && m.content?.ok && m.content?.data?.customTheme)?.id, [v?.messages]);
  // Le site arrive à la fin de sa tâche de fond (site.create).
  const lastSite = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.ok && m.content?.tool === "jobs.wait" && /"syna\.site"/.test(JSON.stringify(m.content?.data ?? "")))?.id, [v?.messages]);
  const lastConcepts = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.tool === "custom.concepts" && m.content?.ok && m.content?.data?.concepts)?.id, [v?.messages]);
  const lastFamilies = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.tool === "theme.families" && m.content?.ok)?.id, [v?.messages]);
  const lastEsquisses = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.ok && ((m.content?.tool === "jobs.wait" && JSON.stringify(m.content?.data ?? "").includes("syna.logo.graphistes")) || m.content?.tool === "logo.choisir" || m.content?.data?.remis === "esquisses"))?.id, [v?.messages]);
  const lastThemes = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.tool === "theme.propose" && m.content?.ok)?.id, [v?.messages]);
  // Identités : sous la fin de la tâche de fond de la chaîne (ou sous une proposition déjà rangée dans le fil).
  const lastIdentity = useMemo(() => [...(v?.messages ?? [])].reverse().find((m) => m.role === "tool" && m.content?.ok && ((m.content?.tool === "identity.propose" && !m.content?.jobs?.length) || m.content?.data?.remis === "planches" || (m.content?.tool === "jobs.wait" && marqueRefaite(m.content?.data))))?.id, [v?.messages]);
  if (!v) return <div className="p-4 text-sm text-muted">{error || t("Ouverture du fil SINA…", "Opening SINA thread…")}{error && <> <button type="button" className="underline underline-offset-2 hover:text-ink" onClick={() => { setError(""); load().catch((e) => setError(e.message)); }}>{t("Réessayer", "Try again")}</button></>}</div>;
  const pending = v.run?.status === "waiting_confirmation" ? v.run.pending : null;
  // Une question à laquelle il a répondu ne garde pas ses boutons ; ce qui n'a pas marché ne s'affiche que si SINA ne l'a pas dit.
  const derniere = items.at(-1), dernierMot = items.findLastIndex((x) => x.kind === "user"), aParle = new Map<string, number>();
  for (const m of v.messages) if (m.role === "assistant" && m.runId && `${m.content?.message ?? ""}${m.content?.question?.text ?? ""}`.trim()) aParle.set(m.runId, m.seq);
  const resumeOn = !discussion && v.mission?.resumable ? v.messages.findLast(m => m.role==="assistant" && m.runId===v.mission?.id)?.id : null;

  return (
    <div className={cx("flex h-full min-h-0 flex-col", compact ? "text-sm" : "")} data-syna-thread data-syna-size={compact ? "compact" : "large"} data-sina-natif={v.natif ? "" : undefined}
      onDragOver={v.natif ? (e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); } : undefined} onDrop={v.natif ? (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); attach(e.dataTransfer.files); } } : undefined}>
      {!v.natif && <div className={cx("flex items-center justify-between gap-2 border-b border-line py-2 text-xs text-muted", compact ? "px-3" : "px-5 sm:px-7")}>
        {budgetEdit == null
          ? <button type="button" aria-label={t("Modifier le budget des réponses", "Edit reply budget") + " · " + fmt(v.budget.authorizedPct)} className="underline-offset-2 hover:underline" onClick={() => setBudgetEdit(String(v.budget.authorizedPct ?? 10))} data-syna-budget>
              <span className="block text-left">{t("Réponses", "Replies")} · {fmt(v.budget.repliesPct)} / {fmt(v.budget.authorizedPct)} {t("autorisés", "authorised")}</span>
              <span className="block text-left">{t("Créations", "Creations")} · {fmt(v.budget.creationsPct)} · {t("Total du fil", "Thread total")} {fmt(v.budget.spentPct)}</span>
            </button>
          : <span className="flex items-center gap-1">{t("Budget autorisé (%)", "Authorised budget (%)")}<input className="w-14 rounded border border-line bg-card px-1" value={budgetEdit} onChange={(e) => setBudgetEdit(e.target.value)} inputMode="decimal" aria-label={t("Budget autorisé en pourcentage", "Authorised budget in percent")} /><Button size="sm" variant="secondary" onClick={saveBudget}>OK</Button></span>}
        {(working || background) && <Button size="sm" variant="ghost" onClick={stop}>{t("Arrêter", "Stop")}</Button>}
      </div>}
      {v.journey && (v.natif ? <SinaEtapes journey={v.journey} /> : <JourneyBar journey={v.journey} compact={compact} />)}

      <div className={cx("min-h-0 flex-1 overflow-y-auto", compact ? "px-3 py-3" : "px-5 py-6 petit:py-3 sm:px-7", v.natif && compact && "px-4")} aria-live="polite" data-sina-fil><div className={cx(v.natif ? (compact ? "space-y-5" : "mx-auto max-w-2xl space-y-7") : compact ? "space-y-3" : "mx-auto max-w-3xl space-y-4")}>
        {!items.length && v.natif && <SinaAccueil projet={!!projectId && !v.journey?.steps.some((s) => s.n === 1 && s.status !== "done" && s.status !== "skipped")} idees={idees} compact={compact} disabled={busy || working} onSend={(m) => send(m)} />}
        {!items.length && !v.natif && <p className="text-muted">{t("Décris ton objectif, joins une photo, une vidéo ou un document : SINA choisit les outils du Studio, les enchaîne et te montre ce qui a changé.", "Describe your goal or attach a photo, video or document.")}</p>}
        {items.map((it, rang) => it.kind === "user"
          ? <div key={it.m.id} className={cx("w-fit max-w-[85%] rounded-2xl bg-ink text-paper", compact ? "ml-auto px-3 py-2" : "ml-auto px-4 py-2.5")} data-syna-user>
              {it.m.content.discussion && <span className="block text-xs font-medium opacity-80">{t("Discussion seule", "Discussion only")}</span>}
              <MotDuClient texte={insecables(it.m.content.text ?? "")} />
              {!!it.m.content.attachments?.length && <p className="mt-1 text-xs opacity-80">📎 {it.m.content.attachments.map((aid: string) => v.attachments.find((a) => a.id === aid)?.name ?? aid).join(", ")}</p>}
            </div>
          : it.kind === "assistant"
          ? <div key={it.m.id} className={cx("space-y-2", v.natif ? "" : compact ? "mr-4" : "mr-[8%]")} data-syna-assistant>
              {!!it.m.content.message && (v.natif ? <div className={cx("leading-relaxed", compact ? "text-[15px]" : "text-base")}><RichText text={it.m.content.message} /></div> : <div className={cx("rounded-2xl border border-line bg-card", compact ? "px-3 py-2" : "px-4 py-3")}><RichText text={it.m.content.message} /></div>)}
              {it.tools.filter(estPret).map((tm) => <PretSousSonMot key={tm.id} v={v} m={tm} />)}
              {it.m.content.question && <div className={v.natif ? "pt-0.5" : cx("rounded-2xl border border-signal/40 bg-signal-soft", compact ? "px-3 py-2" : "px-4 py-3")} data-syna-question>
                {!!it.m.content.question.text && <p className={v.natif ? cx(/\?\s*$/.test(it.m.content.question.text) && "font-semibold", "leading-snug", compact ? "text-[15px]" : "text-base") : cx("font-medium", !compact && "text-[1.05em]")}>{insecables(it.m.content.question.text)}</p>}
                {!!it.m.content.question.choices?.length && (!v.natif || rang > dernierMot) && <ChoixDeLaQuestion choices={it.m.content.question.choices} incompletes={v.journey?.identities?.incompletes ?? []} disabled={busy || working} onSend={(c) => it.m.id===resumeOn ? missionAction("resume",c) : send(c)} />}
              </div>}
              {/* SINA prend les devants : le message posé par le Studio quand des planches sont incomplètes. */}
              {it.m.content.devants?.kind === "planches" && v.devants?.ouverte && v.devants.empreinte === it.m.content.devants.empreinte && <div className="flex flex-wrap items-start gap-2" data-syna-devants>
                <Button size="sm" className={CHOIX_ENTIER} disabled={busy || working} onClick={() => devants(it.m.content.devants.empreinte, true)}>{it.m.content.devants.pronom === "les" || !it.m.content.devants.pronom ? t("Oui, finis-les", "Yes, finish them") : t(`Oui, finis-${it.m.content.devants.pronom}`, "Yes, finish it")}</Button>
                <Button size="sm" variant="secondary" className={CHOIX_ENTIER} disabled={busy || working} onClick={() => devants(it.m.content.devants.empreinte, false)}>{t("Plus tard", "Later")}</Button>
              </div>}
              {v.natif && <SesNotes outils={it.tools} />}
              {it.tools.map((tm) => v.natif && estUneNote(tm) ? null : estPret(tm) ? null : <div key={tm.id}>
                <ToolResult m={tm} projectId={v.projectId} onChoose={(n) => send(t(`Je choisis le thème sur mesure ${n}.`, `I choose custom theme ${n}.`))} busy={busy || working} natif={!!v.natif} parle={(aParle.get(tm.runId ?? "") ?? -1) > tm.seq} />
                {tm.id === lastActivity && v.journey?.activity && <ActivityCard a={v.journey.activity} busy={busy || working} onValidate={() => send(t("Je valide mon activité.", "I validate my business."))} />}
                {tm.id === lastPosts && v.journey?.posts && <PostsPlanCard plan={v.journey.posts} />}
                {tm.id === lastAngles && v.journey?.angles && <AngleCards angles={v.journey.angles} busy={busy || working} onChoose={(title) => send(t(`Je choisis l'angle « ${title} ».`, `I choose the angle "${title}".`))} />}
                {tm.id === lastCopy && v.journey?.siteCopy && <CopyCard pages={v.journey.siteCopy.pages} />}
                {tm.id === lastCustom && v.projectId && !(projectId && v.parcours?.comparison) && <SiteCard projectId={v.projectId} card={tm.content.data.customTheme} busy={busy || working} onSend={(text) => send(text)} />}
                {tm.id === lastSite && !lastCustomAfter(v.messages, lastSite, lastCustom) && v.projectId && !(projectId && v.parcours?.comparison) && <SiteCard projectId={v.projectId} busy={busy || working} onSend={(text) => send(text)} />}
                {tm.id === lastConcepts && v.projectId && <ConceptCards concepts={tm.content.data.concepts} busy={busy || working} onChoose={(k) => send(t(`Je choisis le concept ${k}.`, `I choose concept ${k}.`))} />}
                {tm.id === lastFamilies && v.journey?.families && v.projectId && <FamilyCards families={v.journey.families} busy={busy || working} onChoose={(title) => send(t(`Je préfère la famille ${title}.`, `I prefer the ${title} family.`))} />}
                {tm.id === lastEsquisses && v.journey?.esquisses && <EsquissesCards esquisses={v.journey.esquisses} busy={busy || working} onChoose={(text) => send(text)} />}
                {tm.id === lastThemes && v.journey?.themes && v.projectId && <ThemeCards themes={v.journey.themes} busy={busy || working} onChoose={(name) => send(t(`Je choisis le thème ${name}.`, `I choose the ${name} theme.`))} onAll={() => send(t("Je veux voir tous les thèmes.", "I want to see all themes."))} onMockup={() => send(t("Je préfère un thème sur mesure.", "I'd rather have a custom theme."))} />}
                {tm.id === lastCalendar && v.projectId && <CalendarCard projectId={v.projectId} refreshKey={tm.id} />}
                {/* Une planche gardée de côté (une image y manque) n'arrive pas ici : jamais une planche incomplète, ni une carte vide. */}
                {tm.id === lastIdentity && v.journey?.identities && v.journey.identities.list.length > 0 && (v.journey.identities.list.some((x) => x.board)
                  ? <BrandBoards ids={v.journey.identities as unknown as BoardSet} busy={busy || working} onChoose={(k) => send(t(`Je choisis l'identité ${k}.`, `I choose identity ${k}.`))} />
                  : <IdentityCards ids={v.journey.identities} busy={busy || working} onChoose={(k) => send(t(`Je choisis l'identité ${k}.`, `I choose identity ${k}.`))} />)}
                {/* La marque finie : sa charte (déclinaisons du logo, favicons, avatar, charte PDF) sous sa planche complète. */}
                {tm.id === lastIdentity && v.journey?.brandKit && (v.journey.identities as { final?: { finished?: boolean } } | null | undefined)?.final?.finished && <BrandKitCard kit={v.journey.brandKit} darkBg={v.journey.identities?.final?.palette.dark ?? "#16161A"} busy={busy || working} onValidate={() => send(t("Je valide ma marque.", "I validate my brand."))} />}
              </div>)}
            </div>
          : v.natif && it.m.content.kind === "waiting_jobs" ? null : <EventLine key={it.m.id} m={it.m} />)}
        {projectId && projectId===v.projectId && v.parcours && !discussion && !pending && <SinaParcours projectId={projectId} view={v.parcours} sobre={!!v.natif} disabled={busy||working||background} onDecision={parcoursAction} />}
        {v.mission && !(projectId && v.run?.status==="failed" && !v.mission.steps.length) && <MissionCard mission={v.mission} />}
        {v.initiative && !pending && !discussion && <InitiativeCard card={v.initiative} busy={busy||working} onDecide={missionAction} onPrompt={(prompt)=>{
          if(text.length + prompt.length + 2>8000){setError(t("Ton message est trop long pour y ajouter la suggestion.","Your message is too long to add the suggestion."));return;}
          if(!text.includes(prompt))setText([text,prompt].filter(Boolean).join("\n\n"));
          composer.current?.querySelector("textarea")?.focus();
        }} />}
        {pending && <div className={v.natif ? "rounded-2xl border border-ink/20 bg-card px-4 py-4 text-ink shadow-[0_14px_34px_-22px_rgb(0_0_0/0.45)]" : "rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-ink dark:bg-amber-950/30"} data-syna-confirmation>
          <p className={v.natif ? "text-[13px] font-medium text-signal" : "font-medium"}>{pending.reason === "cost" ? t("Avant de lancer cette création", "Before starting this creation") : pending.reason === "budget" ? (v.natif ? t("On continue ?", "Shall we carry on?") : t("Budget des réponses de SINA atteint", "SINA's reply budget is used up")) : v.natif ? t("J'attends ton accord", "Waiting for your go-ahead") : t("Action à confirmer", "Action to confirm")}</p>
          {pending.items?.length ? <StudioReview items={pending.items} undo={pending.tool === "studio.undo"} /> :
            <p className="mt-1 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{pending.preview}</p>}
          {pending.reason === "cost" && <p className="mt-1 text-xs opacity-80">{t("Ça se prend sur ton budget d'IA du mois : tu ne paies rien de plus.", "It uses this month's AI budget: nothing more to pay.")}</p>}
          {pending.tool === "budget.raise" && v.natif
            ? <div className="mt-2 flex flex-wrap gap-2" data-sina-continuer><Button size="sm" className={CHOIX_ENTIER} onClick={() => decide(pending.id, true)} disabled={busy}>{t("Oui, continue", "Yes, carry on")}</Button><Button size="sm" variant="secondary" className={CHOIX_ENTIER} onClick={() => decide(pending.id, false)} disabled={busy}>{t("Non, garde-le pour mes créations", "No, keep it for my creations")}</Button></div>
            : pending.tool === "budget.raise"
            ? <p className="mt-2 text-xs">{t("Augmente le budget autorisé ci-dessus, puis demande à SINA de continuer.", "Raise the budget above, then ask SINA to continue.")}</p>
            : <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={() => decide(pending.id, true)} disabled={busy}>{pending.tool === "studio.apply" ? (pending.items?.length===1?t("Appliquer", "Apply"):t("Appliquer ensemble", "Apply together")) : pending.tool === "studio.undo" ? t("Restaurer la sélection", "Restore selection") : t("Confirmer", "Confirm")}</Button><Button size="sm" variant="secondary" onClick={() => decide(pending.id, false)} disabled={busy}>{t("Refuser", "Decline")}</Button></div>}
        </div>}
        {background && v.natif && <div className="flex items-center justify-between gap-3 rounded-2xl bg-paper-2 px-3.5 py-2.5 text-sm" data-syna-background><span className="flex items-center gap-2"><EtoileDeSina vive={!v.pause} />{v.pause ? t("Ta création est en pause. Elle repart avec « Reprendre », dans le suivi des tâches.", "Your creation is paused. It starts again with “Resume” in the task tracker.") : t("Ta création se prépare. On peut continuer à parler : je te la montre dès qu'elle est prête.", "Your creation is on its way. We can keep talking: I will show it as soon as it is ready.")}</span><button type="button" className="shrink-0 text-xs text-muted underline underline-offset-2 hover:text-ink" onClick={stop}>{t("Arrêter", "Stop")}</button></div>}
        {background && !v.natif && <p className="text-xs text-muted" data-syna-background>{v.mission?t("SINA reprendra après la création. Une nouvelle demande interrompra la suite du plan.","SINA will resume after creation. A new request will pause the remaining work."):t("Ta création avance en arrière-plan. Tu peux continuer à me parler : je te montre le résultat dès qu'il est prêt.", "Your creation is running in the background. You can keep talking to me: I will show you the result as soon as it is ready.")}</p>}
        {working && v.natif && <SinaEnDirect fait={direct?.fait ?? v.run?.fait} ecrit={direct?.ecrit} rendre={(x) => <div className={cx("leading-relaxed", compact ? "text-[15px]" : "text-base")}><RichText text={x} /></div>} />}
        {working && !v.natif && <p className="text-xs text-muted" data-syna-working>{v.run?.status === "waiting_jobs" ? t("SINA attend la fin d'une création (images, vidéo ou site) puis reprend seule…", "SINA is waiting for a creation to finish…") : v.run?.fait ?? t("SINA travaille…", "SINA is working…")}</p>}
        {v.run?.status === "failed" && !(projectId && v.messages.some(m=>m.role==="event" && m.content?.kind==="error" && m.runId===v.run?.id)) && <p className="text-xs text-bad">{t("Je n'ai pas pu aller au bout : ", "I couldn't finish: ")}{v.run.error}</p>}
        <div ref={end} />
      </div></div>

      <div ref={composer} className={cx("border-t border-line", compact ? "p-3" : "px-5 py-4 sm:px-7")}><div className={cx(!compact && "mx-auto max-w-3xl")}>
        {idea && !projectId && (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted" data-sina-idee>
            <span>{t("Ton idée est prête. Tu peux la modifier avant l’envoi.", "Your idea is ready. Edit it before sending.")}</span>
            <button type="button" className="underline" disabled={busy} onClick={removeIdea}>{t("Oublier l’idée", "Forget idea")}</button>
          </div>
        )}
        {proposed && (text.trim() || files.length > 0) && <div className="mb-2 rounded-xl border border-line p-2 text-xs" data-sina-suggestion>
          <p className="line-clamp-2 [overflow-wrap:anywhere]">{proposed.text}</p>
          <div className="mt-1 flex flex-wrap gap-3">
            <button type="button" className="underline" disabled={busy || text.length + proposed.text.length + 2 > 8000}
              onClick={() => { setText((v) => [v,proposed.text].filter(Boolean).join("\n\n")); offer(null); composer.current?.querySelector("textarea")?.focus(); }}>
              {t("Ajouter au brouillon","Add to draft")}
            </button>
            <button type="button" className="underline" onClick={() => offer(null)}>{t("Ignorer","Dismiss")}</button>
          </div>
        </div>}
        {affichage && <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted" role="status" data-sina-affichage>
          <span>{affichage.text}</span>
          {affichage.undo && <button type="button" className="underline underline-offset-2 hover:text-ink" onClick={() => { affichage.undo!(); setAffichage(null); }}>{t("Annuler", "Undo")}</button>}
          {affichage.options?.map((o) => <button key={o.command} type="button" className="rounded-full border border-line bg-card px-3 py-1 text-ink transition hover:border-ink" onClick={() => setAffichage(commande(o.command))}>{o.label}</button>)}
        </div>}
        {!!trous.length && !!text.trim() && <ACompleter texte={text} attendus={trous} champ={() => composer.current?.querySelector("textarea")} />}
        {v.natif && !!projectId && !!items.length && !!onglet && onglet !== "pilote" && !working && !pending && !text.trim() && !files.length && !(derniere?.kind === "assistant" && derniere.m.content.question?.choices?.length) && <SinaIci idees={idees} disabled={busy} onSend={(m) => send(m)} />}
        {v.natif && <SinaSaisie value={text} onChange={setText} onSend={() => (v.mission?.resumable && text.trim() ? missionAction("resume") : send())} onStop={stop} onFiles={attach} onRemove={retirer} mot={envoi ? t(`« ${envoi} » part…`, `“${envoi}” is on its way…`) : files.length && !text.trim() ? t("Ajoute un mot pour me dire quoi en faire.", "Add a word to tell me what to do with it.") : null} files={files} busy={busy} working={working} compact={compact} />}
        {!v.natif && <>
        {!!files.length && <div className="mb-2 flex flex-wrap gap-1">{files.map((f) => <span key={f.id} className="rounded-full border border-line px-2 py-0.5 text-xs">{f.kind === "video" ? "🎬" : f.kind === "image" ? "🖼" : "📄"} {f.name} <button type="button" aria-label={t("Retirer", "Remove")} onClick={() => retirer(f.id)}>×</button></span>)}</div>}
        <label className="mb-2 flex cursor-pointer items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 accent-blue-600" checked={discussion} disabled={busy || !!files.length} onChange={(e) => {setDiscussion(e.target.checked);setDelegate(false);}} />
          <span>{t("En discuter seulement", "Discuss only")}
            {discussion && <span className="block text-xs opacity-80">{t("SINA ne modifie rien pour cette demande. Les réponses utilisent ton budget IA.", "SINA makes no changes for this request. Replies use your AI budget.")}</span>}
          </span>
        </label>
        {v.projectId && !discussion && !pending && !working && !background && !v.mission?.resumable &&
          <label className="mb-2 flex cursor-pointer items-start gap-2 text-sm" data-sina-delegate>
            <input type="checkbox" className="mt-1 accent-blue-600" checked={delegate} disabled={busy} onChange={(e)=>setDelegate(e.target.checked)} />
            <span>{t("Confier une mission","Delegate a task")}
            {delegate && <span className="block text-xs text-muted">{t("SINA suit un plan et s’arrête si elle a besoin de toi. Ses réponses utilisent ton budget IA.","SINA follows a plan and pauses when she needs you. Replies use your AI budget.")}</span>}</span>
          </label>}
        {!!files.length && <span className="mb-1 block text-xs text-muted">{t("Envoie ou retire tes pièces jointes pour changer de mode.", "Send or remove attachments to switch modes.")}</span>}
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={compact ? 3 : 4} maxLength={8000} placeholder={t("Écris à SINA…", "Write to SINA…")} aria-label={t("Message à SINA", "Message to SINA")}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if(v.mission?.resumable&&!discussion&&text.trim())missionAction("resume");else send(); } }} />
        {v.mission?.resumable && !discussion && <div className="mt-2 flex flex-wrap items-center gap-2" data-sina-resume>
          <Button size="sm" onClick={()=>missionAction("resume")} disabled={busy||working}>
            {text.trim()||files.length?t("Répondre et reprendre","Reply and resume"):t("Reprendre la mission","Resume task")}
          </Button>
        </div>}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <input ref={fileInput} type="file" accept={ACCEPT} multiple className="sr-only" aria-label={t("Joindre des fichiers", "Attach files")} onChange={(e) => attach(e.target.files)} />
          <Button size="sm" variant="ghost" onClick={() => fileInput.current?.click()} disabled={busy}>📎 {t("Photo, vidéo, document", "Photo, video, document")}</Button>
          <Button size="sm" onClick={() => send()} disabled={busy || working || !text.trim()}>{v.mission?.resumable&&!discussion?t("Nouvelle demande","New request"):t("Envoyer", "Send")}</Button>
        </div>
        </>}
        {error && <p className="mt-2 text-xs text-bad" role="alert">{error}</p>}
      </div></div>
    </div>
  );
}

/**
 * Les boutons d'une question de SINA. Un bouton qui choisit une planche incomplète est grisé, sans effet, avec la phrase de
 * SINA dessous ; il redevient actif tout seul dès que la planche est complète (la liste est relue avec le fil).
 */
/** Son message, entier s'il est court ; long (une liste, un texte collé), il se replie : la réponse de SINA reste sous les yeux. */
export function MotDuClient({ texte }: { texte: string }) {
  const t = useT(), [entier, setEntier] = useState(false), long = texte.length > 480 || texte.split("\n").length > 9;
  return <>
    <p className={cx("whitespace-pre-wrap [overflow-wrap:anywhere]", long && !entier && "line-clamp-6")}>{texte}</p>
    {long && <button type="button" className="mt-1 min-h-7 text-xs font-medium underline underline-offset-4 opacity-85 hover:opacity-100" aria-expanded={entier} onClick={() => setEntier((v) => !v)}>{entier ? t("Replier", "Fold") : t("Lire tout le message", "Read the whole message")}</button>}
  </>;
}
export function ChoixDeLaQuestion({ choices, incompletes, disabled, onSend }: { choices: string[]; incompletes: { key: string; name: string }[]; disabled: boolean; onSend: (c: string) => void }) {
  const t = useT();
  return <div className="mt-2 flex flex-wrap items-start gap-2">{choices.map((c) => {
    const incomplete = plancheDuBouton(c, incompletes);
    return incomplete
      ? <div key={c} className="flex max-w-full flex-col items-start gap-1" data-syna-choix-incomplet={incomplete}>
          <Button size="sm" variant="secondary" disabled aria-disabled className={CHOIX_ENTIER}>{insecables(c)}</Button>
          <p className="max-w-full text-xs text-muted sm:max-w-sm" data-syna-choix-phrase>{t(PHRASE_PLANCHE_INCOMPLETE.fr, PHRASE_PLANCHE_INCOMPLETE.en)}</p>
        </div>
      : <Button key={c} size="sm" variant="secondary" className={CHOIX_ENTIER} disabled={disabled} onClick={() => onSend(c)} data-syna-choix>{insecables(c)}</Button>;
  })}</div>;
}

/** Jamais un bouton coupé : le texte d'un bouton de réponse revient à la ligne et le bouton grandit, sur téléphone comme sur ordinateur. */
const CHOIX_ENTIER = "!h-auto min-h-8 max-w-full !whitespace-normal py-1.5 text-left";



type Item = { kind: "user" | "event"; m: Msg } | { kind: "assistant"; m: Msg; tools: Msg[] };
function groupThread(ms: Msg[]): Item[] {
  const out: Item[] = [], prets = new Map<string, Msg[]>();
  for (const [i, m] of ms.entries()) {
    // Un message ou un devis prêt se pose sous le mot de SINA qui le présente (sa réponse suivante, dans la même demande).
    if (m.role === "tool" && estPret(m)) {
      // Le même brouillon corrigé plusieurs fois ne se montre qu'à son dernier état, là où elle en parle en dernier.
      const quoi = m.content.data.documentPret ? "documentPret" : "photoPrete", doc = m.content.data[quoi]?.id;
      if (doc && ms.slice(i + 1).some((x) => x.role === "tool" && x.content?.data?.[quoi]?.id === doc)) continue;
      const suite = ms.slice(i + 1).find((x) => x.role === "assistant" && x.runId === m.runId && x.content?.message);
      if (suite) { const deja = prets.get(suite.id) ?? []; prets.set(suite.id, [...deja, m]); continue; }
    }
    if (m.role === "tool") {
      const last = [...out].reverse().find((x) => x.kind === "assistant") as Extract<Item, { kind: "assistant" }> | undefined;
      // Un geste fait avant sa réponse se lit avec elle : jamais sous la réponse d'avant, au-dessus de ce qu'il vient de demander.
      const suite = last?.m.runId === m.runId ? undefined : ms.slice(i + 1).find((x) => x.role === "assistant" && x.runId === m.runId && x.content?.message);
      if (suite) { prets.set(suite.id, [...(prets.get(suite.id) ?? []), m]); continue; }
      if (last) last.tools.push(m);
      continue;
    }
    if (m.role === "assistant") { out.push({ kind: "assistant", m, tools: [...(prets.get(m.id) ?? [])] }); continue; }
    if (m.role === "event" && !["error", "stopped", "waiting_jobs"].includes(m.content.kind)) continue;
    out.push({ kind: m.role === "user" ? "user" : "event", m });
  }
  return out;
}

/** Ce qu'elle note de lui : une seule ligne par réponse, sans vocabulaire interne (le détail est sur son tableau de bord). */
const NOTES = /^(start\.(answer|note|keep|confirm)|client\.wording|rappel\.noter)$/;
const estUneNote = (m: Msg) => !!m.content?.ok && !m.content?.internal && NOTES.test(String(m.content?.tool ?? ""));
function SesNotes({ outils }: { outils: Msg[] }) {
  const notes = [...new Set(outils.filter(estUneNote).map((m) => String(m.content.summary ?? "").trim()).filter(Boolean))];
  return notes.length ? <p className="text-xs text-muted" data-syna-noted data-syna-ok="1">✓ {notes.join(" ")}</p> : null;
}

const READ_TOOLS = /^(site\.outline|site\.versions|catalogue\.list|ads\.list|posts\.list|brand\.read|files\.(list|folders)|videos\.list|bookings\.(services|list)|calendar\.read|pilot\.state|strategy\.read|jobs\.status|attachment\.read|contenus\.lire|demandes\.lire|prix\.(calculer|demander)|gestion\.lire|studio\.(inspect|performance)|partout\.chercher|project\.(impact|history)|custom\.sections?)$/;

/** Ce qu'elle a préparé pour lui : un message à envoyer, un devis ou une facture à relire, tout ce qui sort d'une photo. */
function estPret(m: Msg): boolean { return !!(m.content?.data?.messagePret || m.content?.data?.documentPret || m.content?.data?.photoPrete); }
/** À sa place sous la réponse de SINA ; effacé depuis, il ne laisse rien derrière lui. */
function PretSousSonMot({ v, m }: { v: View; m: Msg }) {
  const message = v.prets?.messages[m.content.data.messagePret?.id], doc = v.prets?.documents?.[m.content.data.documentPret?.id];
  const photo = v.prets?.photos?.[m.content.data.photoPrete?.id];
  if (!v.projectId) return null;
  if (photo) return <PhotoPreteCarte projectId={v.projectId} d={photo} />;
  return doc ? <DocumentPretCarte projectId={v.projectId} d={doc} /> : message ? <MessagePretCarte projectId={v.projectId} message={message} envoiGeste={!!v.prets?.envoiGeste} /> : null;
}

function ToolResult({ m, projectId, onChoose, busy, natif = false, parle = false }: { m: Msg; projectId: string | null; onChoose: (n: number) => void; busy: boolean; natif?: boolean; /** SINA a répondu depuis : ce qui n'a pas marché, elle l'a lu et le dit elle-même. */ parle?: boolean }) {
  const t = useT(), c = m.content;
  // Erreur de SINA elle-même (argument mal formé) : elle se corrige seule, le client ne la voit jamais.
  if (c.internal || (natif && !c.ok && parle)) return null;
  // Ce que SINA est allée lire sur Internet : une ligne discrète, avec les pages, pour qu'il puisse vérifier.
  if (c.discret) return <p className="text-xs text-muted" data-syna-read={c.tool}>🔎 {c.summary}{((c.pages ?? []) as { titre: string; url: string }[]).map((p, i) => <span key={p.url}>{i ? ", " : " — "}<a className="underline" href={p.url} target="_blank" rel="noreferrer nofollow">{p.titre}</a></span>)}</p>;
  if (READ_TOOLS.test(c.tool) && c.ok) return <p className="text-xs text-muted" data-syna-read={c.tool}>🔎 {c.summary}</p>;
  const mockups: any[] | undefined = c.data?.mockups;
  const dessins = (c.data?.etape === "dessins" || c.data?.etape === "pages") && Array.isArray(c.data?.images) && c.data.images.length > 0;
  const changes: any[] = c.changes ?? [];
  // Prise de connaissance : ce que SINA note dans la fiche du client se dit en une ligne discrète (le détail est sur
  // son tableau de bord), sans vocabulaire interne.
  if (c.ok && /^(start\.(answer|note|keep|confirm)|client\.wording)$/.test(c.tool)) return <p className="text-xs text-muted" data-syna-tool={c.tool} data-syna-ok="1" data-syna-noted>✓ {c.summary}</p>;
  const detail = natif ? changes.length > 1 || /^studio\.(apply|undo)$/.test(c.tool) : false;
  return (
    <div className={natif ? "space-y-2 text-sm" : cx("rounded-xl border px-3 py-2 text-sm", c.ok ? "border-line bg-paper-2" : "border-red-300 bg-red-50 dark:bg-red-950/30")} data-syna-tool={c.tool} data-syna-ok={c.ok ? "1" : "0"}>
      {natif
        ? !pourSinaSeule(c.summary) && <p className="flex items-start gap-1.5 text-[13px] leading-snug text-muted">{c.ok && <Check className="mt-0.5 size-3.5 shrink-0 text-signal" aria-hidden />}<span className="min-w-0 [overflow-wrap:anywhere]">{c.summary}</span></p>
        : <p className={cx("text-xs font-medium", c.ok ? "text-muted" : "text-bad")}>{c.ok ? "✓" : "✕"} {c.summary}</p>}
      {detail && <details className="text-[13px] text-muted" data-syna-changements><summary className="w-fit cursor-pointer underline underline-offset-2 hover:text-ink">{t(changes.length > 1 ? `Voir les ${changes.length} changements` : "Voir le changement", changes.length > 1 ? `See the ${changes.length} changes` : "See the change")}</summary>
        <ul className="mt-2 space-y-1.5">{changes.map((x, i) => <li key={i} data-syna-change={x.module} className="[overflow-wrap:anywhere]"><b className="font-medium text-ink">{x.object}</b>&nbsp;: {x.summary}{x.verified ? "" : ` (${t("pas encore vérifié", "not checked yet")})`}</li>)}</ul></details>}
      {!natif && !!changes.length && <ul className="mt-1 space-y-0.5 text-xs">{changes.map((x, i) => <li key={i} data-syna-change={x.module}><b className="font-semibold">{x.module}</b> · {x.object} — {x.summary}{x.verified ? " ✓" : ` (${t("non vérifié", "not verified")})`}</li>)}</ul>}
      {mockups && projectId && <div className="mt-2 grid grid-cols-1 gap-2" data-syna-mockups>{mockups.filter((x) => x.versionId).map((x) => (
        <div key={x.versionId} className="overflow-hidden rounded-lg border border-line bg-card">
          <div className="relative h-40 overflow-hidden"><iframe title={x.name} src={x.preview} className="pointer-events-none absolute left-0 top-0 h-[640px] w-[1280px] origin-top-left scale-[0.25]" loading="lazy" /></div>
          <div className="flex items-center justify-between gap-2 px-2 py-1 text-xs"><span>{x.n}. {x.name}</span><span className="flex gap-1"><a className="underline" href={x.preview} target="_blank" rel="noreferrer">{t("Voir", "View")}</a><Button size="sm" variant="secondary" disabled={busy} onClick={() => onChoose(x.n)}>{t("Choisir", "Choose")}</Button></span></div>
        </div>))}</div>}
      {/* Images de maquette : en grand (le client doit voir sa page), libellées avec ses mots ; « Choisir » seulement
          quand la maquette est complète (sinon le choix serait refusé). */}
      {mockups && mockups.some((x) => x.href && !x.versionId) && <div className="mt-2 grid grid-cols-1 gap-3" data-syna-mockup-images>{mockups.filter((x) => x.href && !x.versionId).map((x) => (
        <figure key={x.assetId} className="overflow-hidden rounded-xl border border-line bg-card">
          <a href={x.href} target="_blank" rel="noreferrer" title={t("Ouvrir en grand", "Open full size")}><img src={x.href} alt={`${t("Thème sur mesure", "Custom theme")} ${x.name ?? x.direction} — ${x.label ?? ""}`} className="w-full" loading="lazy" /></a>
          <figcaption className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
            <span><b className="font-semibold">{x.name ? t(`Thème sur mesure « ${x.name} »`, `Custom theme “${x.name}”`) : x.direction}</b>{x.label ? ` · ${x.label}` : ""}</span>
            <span className="flex items-center gap-2"><a className="underline" href={x.href} target="_blank" rel="noreferrer">{t("Ouvrir en grand", "Open full size")}</a>{c.data?.complete !== false && <Button size="sm" variant="secondary" disabled={busy} onClick={() => onChoose(x.n)}>{t("Choisir", "Choose")}</Button>}</span>
          </figcaption>
        </figure>))}</div>}
      {/* Les dessins de son site (l'accueil, puis toutes ses pages), entiers, une page à la fois, à agrandir. */}
      {dessins && <div className="mt-2" data-syna-dessin><DessinsDuSite images={c.data!.images as DessinVu[]} /></div>}
      {!dessins && Array.isArray(c.data?.images) && c.data.images.length > 0 && <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2" data-syna-dessin>{(c.data.images as { href: string; label: string }[]).map((x) => (
        <figure key={x.href} className="overflow-hidden rounded-xl border border-line bg-card">
          <a href={x.href} target="_blank" rel="noreferrer" title={t("Ouvrir en grand", "Open full size")}><img src={x.href} alt={x.label} className="max-h-[520px] w-full object-cover object-top" loading="lazy" /></a>
          <figcaption className="px-3 py-2 text-xs"><span className="block">{x.label}</span><a className="underline" href={x.href} target="_blank" rel="noreferrer">{t("Ouvrir en grand", "Open full size")}</a></figcaption>
        </figure>))}</div>}
      {c.data?.preview && !mockups && <a className="mt-1 inline-block text-xs underline" href={c.data.preview} target="_blank" rel="noreferrer">{t("Voir l'aperçu", "Open preview")}</a>}
      {c.data?.href && <a className={natif ? "inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border border-line bg-card px-4 py-1.5 font-medium transition hover:border-ink" : "mt-1 inline-block text-xs underline"} href={c.data.href} data-syna-download>{natif && <Download className="size-4 shrink-0" aria-hidden />}<span className="min-w-0 [overflow-wrap:anywhere]">{t("Télécharger", "Download")} {natif && c.data.name ? `« ${c.data.name} »` : c.data.name ?? ""}</span></a>}
    </div>
  );
}

function EventLine({ m }: { m: Msg }) {
  const t = useT(), c = m.content;
  if (c.kind === "error") return <p className="text-xs text-bad">{t("Je me suis arrêtée : ", "I had to stop: ")}{c.message}</p>;
  if (c.kind === "stopped") return <p className="text-xs text-muted">{t("Arrêté à ta demande.", "Stopped.")}{c.running ? ` ${t("Une création déjà commencée se termine (son coût est engagé) ; SINA ne reprendra pas seule.", "A creation already started will finish (its cost is committed); SINA won't resume on her own.")}` : ""}</p>;
  if (c.kind === "waiting_jobs") return <p className="text-xs text-muted">⏳ {t("Tâche lancée en arrière-plan ; je reprends dès qu'elle est finie.", "Task running in the background; I'll resume when it's done.")}</p>;
  return null;
}
