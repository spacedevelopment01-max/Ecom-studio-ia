"use client";
/**
 * Onglet « Réalisations » (artisans : Atelier Rive, APLAT, PHASE, #239 phase 3) : chaque projet saisi une fois — titre,
 * résumé, demande, travail réalisé, catégorie, lieu et date si vous souhaitez les communiquer, photos du projet, photo
 * « avant » facultative. L'accueil, la page « Réalisations » (filtrable par catégorie) et la fiche de chaque projet les
 * affichent toutes seules, sans toucher au thème.
 */
import { useALEcran } from "./a-l-ecran";
import { useState } from "react";
import { Archive, ArrowDown, ArrowUp, Plus, Save, Send, X, ChevronLeft } from "lucide-react";
import { api, Badge, Button, Card, Empty, Input, Ligne, Modal, Spinner, Textarea, useApi, useToast } from "../ui";
import { useProject } from "./project-context";
import { useFicheGardee } from "./saisie";
import { useRelecture } from "./publications-commun";
import { SiteAJour } from "./site-a-jour";
import { useT } from "../i18n";
import { MediaPicker } from "./common";
import { dansLOrdre, deplace, useGestes } from "./gestes";
import { LigneContenu, nb, OuCaParait, Rate, Vignette } from "./contenus-commun";

type Status = "draft" | "published" | "withdrawn" | "archived";
type Photo = { assetId: string; alt: string };
type Real = { id: string; handle: string; title: string; summary: string; need: string; work: string; category: string; location: string; period: string; photos: Photo[]; before: Photo | null; status: Status; updatedAt?: number };
const STATUS: Record<Status, { fr: string; en: string; tone: "neutral" | "ok" | "warn" | "bad" }> = {
  draft: { fr: "Brouillon", en: "Draft", tone: "neutral" }, published: { fr: "En ligne", en: "Live", tone: "ok" },
  withdrawn: { fr: "Retirée", en: "Withdrawn", tone: "warn" }, archived: { fr: "Archivée", en: "Archived", tone: "bad" },
};
const PHOTOS_AU_PLUS = 12;
const EMPTY: Omit<Real, "id" | "handle" | "status"> = { title: "", summary: "", need: "", work: "", category: "", location: "", period: "", photos: [], before: null };

export default function TabRealisations() {
  const t = useT();
  const toast = useToast();
  const { id, data: project } = useProject();
  const [archives, setArchives] = useState(false);
  const { data, reload, error, loading, setData } = useApi<{ realisations: Real[] }>(`/api/projects/${id}/realisations${archives ? "?archives=1" : ""}`);
  useRelecture(() => void reload(), /tache-finie/);
  const [editing, setEditing] = useState<Partial<Real> | null>(null);
  const { busy, faire } = useGestes(reload);
  const versionId = project?.theme?.versionId ?? null, direction = project?.theme?.direction ?? "";
  const post = (payload: Record<string, unknown>, done?: string) => {
    faire(String(payload.id ?? payload.action), () => api(`/api/projects/${id}/realisations`, { body: payload })).then(() => { if (done) toast("ok", done); }, (e) => toast("bad", (e as Error).message));
  };
  if (!data) return error ? <Rate message={error} reessayer={reload} /> : <div className="grid place-items-center py-20"><Spinner /></div>;
  const list = data.realisations.filter((r) => r.status !== "archived"), archived = data.realisations.filter((r) => r.status === "archived");
  // La fiche change de place tout de suite : un second appui repart de l'ordre qu'il voit.
  const move = (i: number, dir: -1 | 1) => {
    const ids = deplace(list.map((x) => x.id), i, dir);
    if (!ids) return;
    setData((v) => v && { ...v, realisations: dansLOrdre(v.realisations, ids) });
    post({ action: "order", ids });
  };
  // L'aperçu par fiche n'existe que dans les présentations du Studio qui ont une page « Réalisations ».
  const montre = !!versionId && ["rive", "aplat", "phase"].includes(direction);
  const preview = (r?: Real) => montre ? `/preview/${id}/v/${versionId}/pages/${r && r.status === "published" ? r.handle : "realisations"}${r && r.status !== "published" ? `?es_realisation=${r.id}` : ""}` : null;

  return (
    <div className="mx-auto max-w-5xl" data-tab-realisations>
      <SiteAJour suit={data} />
      <Card className="mb-5 grid gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-xl flex-1 basis-64">
            <p className="font-semibold">{t("Ce que vous avez déjà réalisé", "What you have already done")}</p>
            <p className="mt-1 text-sm text-muted">{t("Une fiche par chantier : quelques photos, ce qu'on vous a demandé, ce que vous avez fait. C'est ce qu'un futur client regarde en premier.", "One entry per job: a few photos, what was asked, what you did. It's the first thing a future client looks at.")}</p>
          </div>
          {!!list.length && <Button icon={<Plus className="size-4" />} onClick={() => setEditing({ ...EMPTY })}>{t("Ajouter une réalisation", "Add a project")}</Button>}
        </div>
        <OuCaParait genre="realisations" theme={montre} apercu={preview()} demande={t("Ajoute une partie avec mes réalisations sur mon site.", "Add a section with my projects to my site.")} />
      </Card>

      {!list.length ? <Empty title={t("Montrez votre premier chantier", "Show your first job")} action={<Button icon={<Plus className="size-4" />} onClick={() => setEditing({ ...EMPTY })}>{t("Ajouter une réalisation", "Add a project")}</Button>}>{t("Deux ou trois photos et une phrase suffisent. Si vous avez une photo d'avant, le site montre l'avant et l'après.", "Two or three photos and one sentence are enough. With a “before” photo, the site shows before and after.")}</Empty> : (
        <ul className="grid gap-2">
          {list.map((r, i) => (
            <li key={r.id}>
              <LigneContenu data-realisation={r.title} image={<Vignette id={r.photos[0]?.assetId} vide={t("Sans photo", "No photo")} />} gestes={<>
                <Button size="sm" variant="ghost" aria-label={t(`Monter ${r.title}`, `Move ${r.title} up`)} disabled={i === 0} icon={<ArrowUp className="size-4" />} onClick={() => move(i, -1)} />
                <Button size="sm" variant="ghost" aria-label={t(`Descendre ${r.title}`, `Move ${r.title} down`)} disabled={i === list.length - 1} icon={<ArrowDown className="size-4" />} onClick={() => move(i, 1)} />
                {preview(r) && <a className="inline-flex h-8 items-center gap-1 px-2 text-[13px] underline" href={preview(r)!} target="_blank" rel="noreferrer">{t("Aperçu", "Preview")}</a>}
                <Button size="sm" variant="secondary" onClick={() => setEditing(r)}>{t("Modifier", "Edit")}</Button>
                {r.status !== "published" && <Button size="sm" loading={busy === r.id} onClick={() => (r.photos.length ? post({ action: "status", id: r.id, status: "published" }, t(`« ${r.title} » est en ligne.`, `“${r.title}” is live.`)) : setEditing(r))}>{t("Publier", "Publish")}</Button>}
                {r.status === "published" && <Button size="sm" variant="ghost" loading={busy === r.id} onClick={() => post({ action: "status", id: r.id, status: "withdrawn" }, t("Retirée du site. Elle reste ici.", "Withdrawn from the site. It stays here."))}>{t("Retirer", "Withdraw")}</Button>}
                {r.status !== "published" && <Button size="sm" variant="ghost" aria-label={t(`Archiver ${r.title}`, `Archive ${r.title}`)} icon={<Archive className="size-4" />} onClick={() => post({ action: "status", id: r.id, status: "archived" }, t("Archivée. Vous la retrouvez dans les archives.", "Archived. You'll find it in the archives."))} />}
              </>}>
                <p className="font-medium">{r.title}</p>
                <p className="mt-1 flex flex-wrap gap-1"><Badge tone={STATUS[r.status].tone} dot>{t(STATUS[r.status].fr, STATUS[r.status].en)}</Badge>{r.category && <Badge>{r.category}</Badge>}{r.before && <Badge tone="signal">{t("Avant et après", "Before and after")}</Badge>}{!r.photos.length && <Badge tone="warn">{t("Photo à ajouter", "Photo to add")}</Badge>}</p>
                <p className="mt-1 text-xs text-muted">{[r.summary, r.location, r.period, r.photos.length ? t(nb(r.photos.length, "photo"), nb(r.photos.length, "photo")) : ""].filter(Boolean).join(" · ")}</p>
              </LigneContenu>
            </li>
          ))}
        </ul>
      )}
      <Button className="mt-4" size="sm" variant="ghost" icon={<Archive className="size-4" />} aria-pressed={archives} onClick={() => setArchives((v) => !v)}>{archives ? t("Fermer les archives", "Close archives") : t("Voir les archives", "See archives")}</Button>
      {archives && <ul className="mt-2 grid gap-2" data-realisations-archives>
        {archived.map((r) => <li key={r.id}><LigneContenu image={<Vignette id={r.photos[0]?.assetId} vide={t("Sans photo", "No photo")} />} gestes={<Button size="sm" variant="secondary" loading={busy === r.id} onClick={() => post({ action: "status", id: r.id, status: "draft" }, t(`« ${r.title} » est revenue, en brouillon.`, `“${r.title}” is back as a draft.`))}>{t("Sortir des archives", "Unarchive")}</Button>}><p className="font-medium">{r.title}</p></LigneContenu></li>)}
        {!archived.length && <li className="text-sm text-muted">{loading ? <Spinner /> : t("Rien dans les archives.", "Nothing in the archives.")}</li>}
      </ul>}
      {/* Sans clé : la même fenêtre reste ouverte quand une fiche créée n'a pas pu être publiée, et la raison s'y lit. */}
      {editing && <RealModal real={editing} onClose={() => setEditing(null)} onSave={async (realisation, publish) => {
        let rid = editing.id;
        try {
          if (rid) await api(`/api/projects/${id}/realisations`, { body: { action: "update", id: rid, realisation } });
          else rid = (await api<{ realisation: Real }>(`/api/projects/${id}/realisations`, { body: { action: "create", realisation } })).realisation.id;
          if (publish) await api(`/api/projects/${id}/realisations`, { body: { action: "status", id: rid, status: "published" } });
          toast("ok", publish ? t("La réalisation est en ligne.", "The project is live.") : t("Réalisation enregistrée.", "Project saved."));
          setEditing(null); await reload(); return null;
        } catch (e) {
          // La fiche déjà créée n'est jamais créée deux fois : la suite la modifie.
          if (!editing.id && rid) setEditing({ ...(realisation as Partial<Real>), id: rid, status: "draft" });
          await reload(); return (e as Error).message;
        }
      }} />}
    </div>
  );
}

function RealModal({ real, onClose, onSave }: { real: Partial<Real>; onClose: () => void; onSave: (r: Record<string, unknown>, publish: boolean) => Promise<string | null> }) {
  const t = useT(), toast = useToast();
  const [f, setF] = useState<Omit<Real, "id" | "handle" | "status">>({ ...EMPTY, ...real });
  const { id } = useProject(), oublier = useFicheGardee(`realisation:${id}:${real.id ?? "nouvelle"}`, f, setF), fermer = () => { oublier(); onClose(); };
  const [picker, setPicker] = useState<"photos" | "before" | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const live = real.status === "published";
  useALEcran("realisation", real.id, real.title);
  const save = async (publish: boolean) => {
    if (busy) return; // un double clic ne crée pas deux fiches
    if (!f.title.trim()) return setError(t("Donnez un titre à cette réalisation.", "Give this project a title."));
    if (publish && !f.photos.length) return setError(t("Pour la publier, ajoutez au moins une photo.", "To publish it, add at least one photo."));
    if (publish && !f.summary.trim() && !f.work.trim()) return setError(t("Pour la publier, écrivez une phrase, ou ce que vous avez fait.", "To publish it, write one sentence, or the work done."));
    setBusy(true); setError(null);
    const echec = await onSave(f, publish);
    if (echec) { setError(echec); setBusy(false); } else oublier();
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  /** `avancer` : la photo passe devant celle d'avant. La première est celle qu'on voit en grand, et rien ne permettait de la choisir. */
  const thumb = (p: Photo, onRemove: () => void, onAlt: (alt: string) => void, label: string, avancer?: () => void) => (
    <li key={p.assetId} className="grid w-full grid-cols-[7rem_minmax(0,1fr)] items-start gap-3 text-xs sm:w-44 sm:grid-cols-1 sm:content-start sm:gap-1.5">
      <span className="relative"><img src={`/api/files/${p.assetId}?thumb=1`} alt="" className="h-20 w-full rounded-lg object-cover sm:h-28" />
        <button type="button" className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white" aria-label={t(`Retirer ${label}`, `Remove ${label}`)} onClick={onRemove}><X className="size-3" /></button>
        {avancer && <button type="button" className="absolute left-1 top-1 rounded-full bg-black/60 p-0.5 text-white" aria-label={t(`Mettre ${label} avant la précédente`, `Move ${label} before the previous one`)} title={t("Mettre avant", "Move before")} onClick={avancer}><ChevronLeft className="size-3" /></button>}</span>
      <Ligne petite className="!px-3" placeholder={t("Ce qu'on voit", "What it shows")} aria-label={t(`Description de ${label}`, `Description of ${label}`)} value={p.alt} onChange={(e) => onAlt(e.target.value)} />
    </li>
  );
  return (
    <Modal open onClose={fermer} title={real.id ? t("Modifier la réalisation", "Edit project") : t("Nouvelle réalisation", "New project")}>
      <div className="grid gap-3" data-realisation-form>
        <label className="grid gap-1 text-sm">{t("Titre", "Title")}<Ligne placeholder={t("ex. Séjour repeint en vert sauge", "e.g. Living room painted sage green")} value={f.title} onChange={set("title")} /></label>
        <label className="grid gap-1 text-sm">{t("En une phrase", "In one sentence")}<Ligne value={f.summary} onChange={set("summary")} maxLength={160} /></label>
        <label className="grid gap-1 text-sm">{t("Ce qu'on vous a demandé (si vous voulez)", "The client's request (optional)")}<Textarea rows={2} value={f.need} onChange={set("need")} /></label>
        <label className="grid gap-1 text-sm">{t("Ce que vous avez fait", "The work done")}<Textarea rows={3} value={f.work} onChange={set("work")} /></label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-sm">{t("Type de travaux", "Type of work")}<Input placeholder={t("ex. Peinture", "e.g. Painting")} value={f.category} onChange={set("category")} maxLength={40} /></label>
          <label className="grid gap-1 text-sm">{t("Lieu (si vous voulez)", "Location or area (optional)")}<Input placeholder={t("ex. Lyon", "e.g. Leeds")} value={f.location} onChange={set("location")} maxLength={80} /></label>
          <label className="grid gap-1 text-sm">{t("Date (si vous voulez)", "Date (optional)")}<Input placeholder={t("ex. Mars 2026", "e.g. March 2026")} value={f.period} onChange={set("period")} maxLength={40} /></label>
        </div>
        <div className="grid gap-2 text-sm">
          <span>{t("Photos (la première est celle qu'on voit en grand)", "Photos (the first one is shown large)")}</span>
          <ul className="flex flex-wrap gap-2">
            {f.photos.map((p, i) => thumb(p, () => setF({ ...f, photos: f.photos.filter((_, j) => j !== i) }), (alt) => setF({ ...f, photos: f.photos.map((x, j) => (j === i ? { ...x, alt } : x)) }), t(`la photo ${i + 1}`, `photo ${i + 1}`), i ? () => setF({ ...f, photos: f.photos.map((x, j) => (j === i - 1 ? p : j === i ? f.photos[i - 1] : x)) }) : undefined))}
          </ul>
          <span><Button size="sm" variant="secondary" disabled={f.photos.length >= PHOTOS_AU_PLUS} title={f.photos.length >= PHOTOS_AU_PLUS ? t(`${PHOTOS_AU_PLUS} photos au plus par réalisation : retirez-en une pour en ajouter une autre.`, `${PHOTOS_AU_PLUS} photos at most per project: remove one to add another.`) : undefined} onClick={() => setPicker("photos")}>{t("Ajouter des photos", "Add photos")}</Button></span>
        </div>
        <div className="grid gap-2 text-sm">
          <span>{t("Photo d'avant (si vous en avez une : le site montre l'avant et l'après)", "Before photo (if you have one: the site shows before and after)")}</span>
          {f.before ? <ul className="flex">{thumb(f.before, () => setF({ ...f, before: null }), (alt) => setF({ ...f, before: { ...f.before!, alt } }), t("la photo avant", "the before photo"))}</ul>
            : <span><Button size="sm" variant="secondary" onClick={() => setPicker("before")}>{t("Choisir la photo « avant »", "Choose the “before” photo")}</Button></span>}
        </div>
        <p className="text-xs text-muted">{t("Seulement vos propres photos, avec l'accord de votre client. Le lieu et la date ne s'affichent que si vous les écrivez.", "Only your own photos, with your client's consent. Location and date only show if you write them.")}</p>
        {error && <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant={live ? "primary" : "secondary"} icon={<Save className="size-4" />} loading={busy} onClick={() => save(false)} data-realisation-save>{t("Enregistrer", "Save")}</Button>
          {!live && <Button icon={<Send className="size-4" />} disabled={busy} onClick={() => save(true)}>{t("Enregistrer et publier", "Save and publish")}</Button>}
        </div>
      </div>
      <MediaPicker open={!!picker} onClose={() => setPicker(null)} multiple={picker === "photos"} kinds={["image"]} title={picker === "before" ? t("Choisir la photo « avant »", "Choose the “before” photo") : t("Choisir des photos du projet", "Choose project photos")} onPick={(list) => {
        if (picker === "before" && list[0]) setF({ ...f, before: { assetId: list[0].id, alt: "" } });
        if (picker === "photos") {
          const toutes = [...f.photos, ...list.filter((a) => !f.photos.some((p) => p.assetId === a.id)).map((a) => ({ assetId: a.id, alt: "" }))];
          if (toutes.length > PHOTOS_AU_PLUS) toast("info", t(`${PHOTOS_AU_PLUS} photos au plus par réalisation : les dernières choisies n'ont pas été ajoutées.`, `${PHOTOS_AU_PLUS} photos at most per project: the last ones chosen were not added.`));
          setF({ ...f, photos: toutes.slice(0, PHOTOS_AU_PLUS) });
        }
        setPicker(null);
      }} />
    </Modal>
  );
}
