"use client";
/** Éléments partagés entre les espaces du studio. */
import { useEffect, useRef, useState } from "react";
import { Check, Search, Film, FileText, Sparkles, Upload } from "lucide-react";
import { api, Badge, Button, coupable, cx, formatBytes, Input, Modal, Progress, Spinner, useApi } from "../ui";
import { useProject, type JobView } from "./project-context";
import { currentLang, useLang, useT } from "../i18n";
import { useBilling } from "../billing-client";
import { TimeInfo } from "../wait-time";
import { pick, type Lang } from "@/lib/i18n";
import { nomDuRole } from "@/lib/nom-de-fichier";

export type AssetView = {
  id: string;
  /** Le nom à lire (nom-de-fichier.ts) ; `fileName` : celui sous lequel il est enregistré. */
  name: string;
  fileName?: string;
  kind: string;
  role: string | null;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  folderId: string | null;
  origin: string;
  status: string;
  starred: boolean;
  version: number;
  versionOf: string | null;
  sourceAssetId: string | null;
  createdAt: number;
  url: string;
  thumbUrl: string | null;
  downloadUrl: string;
  meta: any;
  usages?: { target_type: string; target_id: string; label: string }[];
};

/** Libellé d'un rôle de média, dit comme dans Fichiers (`nom-de-fichier.ts`) ; une photo du client reste « Photo originale ». */
export const roleLabel = (role: string | null | undefined, lang: Lang = currentLang()) => (role === "original" ? pick(lang, "Photo originale", "Original photo") : nomDuRole(role, lang));

/** Les mêmes libellés, lus dans la langue courante de l'interface (`ROLE_LABEL[role]`). */
export const ROLE_LABEL: Record<string, string> = new Proxy({} as Record<string, string>, { get: (_, k) => (typeof k === "string" ? roleLabel(k) : undefined) });

export const ASSET_STATUS: Record<string, { label: string; labelEn: string; tone: any }> = {
  ready: { label: "Prêt", labelEn: "Ready", tone: "neutral" },
  review: { label: "À valider", labelEn: "To review", tone: "warn" },
  approved: { label: "Validé", labelEn: "Approved", tone: "ok" },
  rejected: { label: "Écarté", labelEn: "Rejected", tone: "bad" },
};

export function AssetThumb({ a, className }: { a: AssetView; className?: string }) {
  const t = useT();
  if (a.kind === "video") {
    return (
      <div className={cx("@container relative overflow-hidden bg-ink", className)}>
        {a.thumbUrl ? <img src={a.thumbUrl} alt={a.name} className="size-full object-cover" loading="lazy" /> : <Film className="absolute inset-0 m-auto size-6 text-paper" />}
        {/* Sur une petite vignette, le mot entier la cachait : un signe et la durée suffisent. */}
        <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] text-white @min-[7rem]:bottom-1.5 @min-[7rem]:left-1.5 @min-[7rem]:px-2"><Film className="size-3 @min-[7rem]:hidden" aria-label={t("vidéo", "video")} /><span className="hidden @min-[7rem]:inline">{a.meta?.format ?? t("vidéo", "video")}{a.duration ? " · " : ""}</span>{a.duration ? `${a.duration.toFixed(0)} s` : ""}</span>
      </div>
    );
  }
  if (a.thumbUrl || a.kind === "image" || a.kind === "logo") {
    return (
      <div className={cx("overflow-hidden bg-[conic-gradient(var(--paper-2)_25%,var(--card)_0_50%,var(--paper-2)_0_75%,var(--card)_0)] bg-[length:16px_16px]", className)}>
        <img src={a.thumbUrl ?? a.url} alt={a.name} className={cx("size-full", a.kind === "logo" || a.role === "logo" ? "object-contain p-2" : "object-cover")} loading="lazy" />
      </div>
    );
  }
  return (
    <div className={cx("grid place-items-center bg-paper-2 text-muted", className)}>
      <FileText className="size-6" />
      <span className="text-[10px] uppercase">{(a.fileName ?? a.name).split(".").pop()}</span>
    </div>
  );
}

/**
 * Une photo montrée EN ENTIER, quelle que soit la forme de sa case : un produit n'est jamais coupé. Ce qui reste autour
 * est rempli par la même photo, agrandie et floue, au lieu d'une bande vide.
 */
export const FondDeLImage = ({ src }: { src: string | null | undefined }) => (src ? <span aria-hidden className="absolute -inset-8 bg-cover bg-center blur-xl" style={{ backgroundImage: `url(${JSON.stringify(src)})` }} /> : null);
export function PhotoEntiere({ src, alt }: { src: string; alt: string }) {
  return (
    <span className="relative block size-full overflow-hidden" data-photo-entiere>
      <FondDeLImage src={src} />
      <img src={src} alt={alt} className="relative size-full object-contain" />
    </span>
  );
}

/** Sélecteur de médias de la bibliothèque, utilisable depuis tous les espaces. */
/** Ce qu'il cherche d'abord : ses photos, puis les images créées pour lui, puis ses vidéos ; les fichiers de sa marque ferment la marche. */
export type FamilleDeFichier = "photos" | "creees" | "videos" | "marque";
export const familleDuFichier = (a: Pick<AssetView, "kind" | "role" | "origin">): FamilleDeFichier =>
  a.kind === "logo" || /^(logo|brand|favicon|social-avatar)/.test(a.role ?? "") ? "marque" : a.kind === "video" ? "videos" : a.origin === "generated" ? "creees" : "photos";
const FAMILLES: FamilleDeFichier[] = ["photos", "creees", "videos", "marque"];

export function MediaPicker({ open, onClose, onPick, multiple, kinds, title }: { open: boolean; onClose: () => void; onPick: (a: AssetView[]) => void; multiple?: boolean; kinds?: ("image" | "video" | "logo")[]; title?: string }) {
  const t = useT();
  const { lang } = useLang();
  const { id } = useProject();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<AssetView[]>([]);
  // Ajouter ses photos depuis cette fenêtre : sans quitter la fiche en cours ni passer par l'onglet Fichiers.
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false), [error, setError] = useState(""), [conseils, setConseils] = useState<{ id: string; nom: string; conseil: string }[]>([]);
  const accept = kinds && !kinds.includes("video") ? "image/*" : kinds && !kinds.includes("image") && !kinds.includes("logo") ? "video/*" : "image/*,video/*";
  const { data, loading, error: panne, reload } = useApi<{ assets: AssetView[] }>(open ? `/api/projects/${id}/files?q=${encodeURIComponent(q)}` : null);
  const tous = (data?.assets ?? []).filter((a) => !kinds || kinds.includes(a.kind as any)).filter((a) => a.status !== "rejected");
  // Ses photos d'abord, l'ordre de la bibliothèque gardé dans chaque famille ; une famille se montre seule d'un geste.
  const [famille, setFamille] = useState<FamilleDeFichier | null>(null);
  // Refermée, elle oublie tout : rouverte pour une autre image, « Utiliser ce fichier » posait celle cochée puis annulée la fois d'avant.
  useEffect(() => { if (!open) { setSel([]); setQ(""); setFamille(null); setError(""); setConseils([]); } }, [open]);
  const presentes = FAMILLES.filter((f) => tous.some((a) => familleDuFichier(a) === f)), choisie = famille && presentes.includes(famille) ? famille : null;
  const list = presentes.filter((f) => !choisie || f === choisie).flatMap((f) => tous.filter((a) => familleDuFichier(a) === f));
  const nomDe: Record<FamilleDeFichier, string> = { photos: t("Vos photos", "Your photos"), creees: t("Images créées", "Created images"), videos: t("Vidéos", "Videos"), marque: t("Logo et marque", "Logo and brand") };
  const toggle = (a: AssetView) => (multiple ? setSel((s) => (s.some((x) => x.id === a.id) ? s.filter((x) => x.id !== a.id) : [...s, a])) : setSel([a]));
  const add = async (files: FileList | null) => {
    if (!files?.length || sending) return;
    setSending(true); setError(""); setConseils([]);
    try {
      const fd = new FormData();
      Array.from(files).slice(0, multiple ? 30 : 1).forEach((f) => fd.append("files", f));
      const r = await api<{ assets: AssetView[]; conseils?: { id: string; nom: string; conseil: string }[] }>(`/api/projects/${id}/files`, { form: fd });
      setQ(""); setConseils(r.conseils ?? []);
      const ok = r.assets.filter((a) => !kinds || kinds.includes(a.kind as any));
      setSel((s) => (multiple ? [...s, ...ok] : ok.slice(0, 1)));
      // Une vidéo choisie pour une photo partait dans Fichiers sans un mot : la fenêtre restait vide.
      const ailleurs = r.assets.find((a) => !ok.includes(a));
      setError([ailleurs && t(`« ${ailleurs.name} » est rangé dans vos fichiers, mais ne peut pas servir ici.`, `“${ailleurs.name}” is saved in your files, but can't be used here.`),
        multiple && files.length > 30 && t("30 fichiers au plus à la fois : ajoutez les suivants maintenant.", "30 files at most at a time: add the next ones now.")].filter(Boolean).join(" "));
      await reload();
    } catch (e) { setError((e as Error).message); } finally { setSending(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={title ?? t("Choisir dans la bibliothèque", "Choose from the library")} wide>
      <div className="mb-4 flex flex-wrap items-center gap-2">
      <Button variant="secondary" loading={sending} icon={<Upload className="size-4" />} onClick={() => input.current?.click()} data-media-ajouter>{multiple ? t("Ajouter depuis mon appareil", "Add from my device") : t("Prendre sur mon appareil", "Take from my device")}</Button>
      <input ref={input} type="file" className="hidden" accept={accept} multiple={multiple} aria-label={t("Fichiers à ajouter", "Files to add")} onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
      <div className="relative min-w-52 flex-1">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Rechercher par nom", "Search by name")} aria-label={t("Rechercher par nom", "Search by name")} className="pl-10" />
      </div>
      </div>
      {presentes.length > 1 && <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label={t("Montrer", "Show")} data-media-familles>
        {[null, ...presentes].map((f) => <button key={f ?? "tout"} type="button" aria-pressed={choisie === f} onClick={() => setFamille(f)} className={cx("min-h-9 rounded-full border px-3.5 text-sm", choisie === f ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}>{f ? nomDe[f] : t("Tout", "All")}</button>)}
      </div>}
      {error && <p role="alert" className="mb-3 text-sm text-bad">{error}</p>}
      {conseils.length > 0 && <ul className="mb-3 space-y-1 rounded-xl bg-paper-2 px-3.5 py-2.5 text-sm" data-conseils-photo>{conseils.slice(0, 4).map((c) => <li key={c.id}><span className="font-display text-base text-signal">Sina</span> <b className="font-medium">{c.nom}</b>&nbsp;: {c.conseil}</li>)}</ul>}
      {loading && !data ? (
        <div className="grid place-items-center py-16"><Spinner /></div>
      ) : (
        <div className="grid max-h-[55dvh] grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-5">
          {list.map((a) => {
            const on = sel.some((x) => x.id === a.id);
            return (
              <button key={a.id} onClick={() => toggle(a)} className={cx("relative overflow-hidden rounded-2xl border-2 text-left transition", on ? "border-signal" : "border-transparent hover:border-line")} aria-pressed={on}>
                <AssetThumb a={a} className="aspect-square w-full" />
                <span className="mx-1.5 my-1 line-clamp-3 text-[11px] leading-snug text-muted [overflow-wrap:anywhere]">{roleLabel(a.role, lang) ?? coupable(a.name)}</span>
                {on && <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-signal text-signal-ink"><Check className="size-3.5" /></span>}
              </button>
            );
          })}
          {!list.length && <p className="col-span-full py-10 text-center text-sm text-muted">{panne && !data ? <>{panne} <button type="button" className="underline hover:text-ink" onClick={reload}>{t("Réessayer", "Try again")}</button></> : q ? t("Aucun fichier à ce nom.", "No file with this name.") : t("Rien ici pour l'instant : ajoutez vos photos depuis votre appareil.", "Nothing here yet: add your photos from your device.")}</p>}
        </div>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>{t("Annuler", "Cancel")}</Button>
        <Button disabled={!sel.length} onClick={() => (onPick(sel), setSel([]), onClose())}>{sel.length > 1 ? t(`Utiliser les ${sel.length} fichiers`, `Use the ${sel.length} files`) : t("Utiliser ce fichier", "Use this file")}</Button>
      </div>
    </Modal>
  );
}

export function JobProgress({ job, className }: { job: JobView | null | undefined; className?: string }) {
  const t = useT();
  if (!job) return null;
  return (
    <div className={cx("rounded-2xl border border-line bg-card p-4", className)} role="status">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 font-medium">{job.status === "running" || job.status === "queued" ? <Spinner className="text-signal" /> : <span className={cx("size-2 rounded-full", job.status === "done" ? "bg-ok" : "bg-warn")} aria-hidden />} {job.label || job.type}</span>
        <span className="text-xs text-muted">{job.status === "done" && job.result?.delivery?.state === "partial" ? t("Partiel", "Partial") : t(`${Math.round(job.progress * 100)} %`, `${Math.round(job.progress * 100)}%`)}</span>
      </div>
      <p className="mt-1 text-xs text-muted">{job.message}</p>
      <Progress value={job.progress} className="mt-3" />
      {/* Temps écoulé et temps restant estimé (durée habituelle de cette préparation, corrigée par l'avancement). */}
      {(job.status === "running" || job.status === "queued" || job.status === "paused") && <TimeInfo startedAt={job.startedAt ?? job.createdAt} progress={job.progress} estimate={job.estimate} paused={job.status === "paused"} className="mt-2" />}
    </div>
  );
}

/** Tâches actives d'un type donné, pour afficher l'avancement dans un espace. */
export function useActive(prefix: string | string[]) {
  const { data } = useProject();
  const list = Array.isArray(prefix) ? prefix : [prefix];
  return (data?.active ?? []).filter((j) => list.some((p) => j.type.startsWith(p)));
}

export function SectionTitle({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-2xl font-semibold">{title}</h2>
        {children && <p className="mt-1 max-w-2xl text-sm text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}

/**
 * Bandeau d'information de l'espace : projet sans forfait (ses informations restent, SINA n'y travaille plus), ou SINA momentanément absente.
 * Jamais un mot de machine (« installation », « moteur ») : ce que le client peut faire, tout de suite.
 */
export function EngineNotice() {
  const t = useT();
  const { data } = useProject();
  const { billing } = useBilling();
  if (!data) return null;
  // Forfait du PROJET (un abonnement = un projet) ; l'ancien abonnement du compte seulement s'il n'est pas connu.
  const plan = "plan" in data ? data.plan : billing?.plan;
  if (!data.ai.llm && plan)
    return (
      <div className="mb-6 rounded-2xl border border-info/30 bg-info-soft px-4 py-3 text-sm text-info" data-engine-notice>
        {t("SINA n'est pas disponible pour l'instant. Remplissez cette page vous-même : tout le Studio s'en sert déjà.", "SINA isn't available right now. Fill in this page yourself: the whole Studio already uses it.")}
      </div>
    );
  if ("plan" in data ? !!plan : !billing || billing.plan) return null;
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-info/30 bg-info-soft px-4 py-3.5 text-sm text-info sm:flex-row sm:items-center" data-engine-notice>
      <p className="min-w-0 flex-1">
        <strong>{t("Ce projet n'a pas de forfait.", "This project has no plan.")}</strong>{" "}
        {t("Vos informations restent enregistrées. Avec un forfait, SINA crée votre marque, votre site, vos publications et vos publicités, puis s'en occupe avec vous.", "Your information stays saved. With a plan, SINA creates your brand, your website, your posts and your ads, then looks after them with you.")}
      </p>
      <a href="/studio/compte#forfaits" className="plan-sparkle inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start whitespace-nowrap rounded-full bg-signal px-4 text-sm font-semibold text-signal-ink sm:self-auto">
        <Sparkles className="size-4" aria-hidden /> {t("Voir les forfaits", "See the plans")}
      </a>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const { lang } = useLang();
  const s = ASSET_STATUS[status] ?? ASSET_STATUS.ready;
  return <Badge tone={s.tone}>{lang === "en" ? s.labelEn : s.label}</Badge>;
}

export { formatBytes };
