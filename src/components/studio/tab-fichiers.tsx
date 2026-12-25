"use client";
/**
 * FICHIERS (refait le 22 décembre 2026) : importer, ranger, chercher, voir, télécharger, supprimer et retrouver. Chaque fichier
 * importé a sa réponse, un fichier qui sert ailleurs prévient avant de partir, et tout se fait aussi au doigt.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArchiveRestore, Check, ChevronRight, Folder, FolderOpen, FolderPlus, Grid2x2, List, MoveRight, Pencil, Search, Star, Trash2, Upload, Wand2, X } from "lucide-react";
import { api, Button, Card, cx, Empty, Field, formatBytes, formatDate, Input, Modal, Portail, Spinner, useApi, useToast } from "../ui";
import { useProject } from "./project-context";
import { AssetThumb, JobProgress, ROLE_LABEL, useActive, type AssetView } from "./common";
import { AssetViewer } from "./asset-viewer";
import { FichierUtilise, genreDuFichier, mettreALaCorbeille, type Sert } from "./fichier-utilise";
import { envoyerFichiers, useRelecture, type Envoi } from "./publications-commun";
import { useGarde } from "./garde";
import { useT } from "../i18n";

export type FolderView = { id: string; name: string; parentId: string | null; system: boolean; key: string | null; count: number; total?: number };
/** Le numéro d'ordre des dossiers du Studio sert au classement, pas à la lecture. */
export const nomDuDossier = (f: Pick<FolderView, "name" | "system">) => (f.system ? f.name.replace(/^\d+\s*[·.\-]\s*/, "") : f.name);

export default function TabFichiers() {
  const { id } = useProject();
  const toast = useToast();
  const t = useT();
  const [folder, setFolder] = useState<string | null>(null);
  const [q, setQ] = useState(""), [mots, setMots] = useState("");
  const [trash, setTrash] = useState(false);
  const [layout, setLayout] = useGarde("fichiers:disposition", "grid", ["grid", "list"]);
  const [viewer, setViewer] = useState<AssetView | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [moveOpen, setMoveOpen] = useState(false);
  const [nommer, setNommer] = useState<{ dossier: FolderView | null; nom: string } | null>(null);
  const [faute, setFaute] = useState<string | null>(null);
  const [drag, setDrag] = useState(false), profondeur = useRef(0);
  const [survol, setSurvol] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState<{ fait: number; total: number } | null>(null);
  const [rates, setRates] = useState<Envoi[]>([]);
  const [prevenir, setPrevenir] = useState<{ ids: string[]; sert: Sert[] } | null>(null);
  const [retour, setRetour] = useState<{ ids: string[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const active = useActive(["files.classify", "canva."]);
  useEffect(() => { const h = setTimeout(() => setMots(q.trim()), 250); return () => clearTimeout(h); }, [q]);
  const params = trash ? "trash=1" : mots ? `q=${encodeURIComponent(mots)}` : folder ? `folder=${folder}` : "folder=root";
  const adresse = `/api/projects/${id}/files?${params}`;
  const { data: recu, error, reload } = useApi<{ folders: FolderView[]; assets: AssetView[]; rootCount: number }>(adresse);
  // Les dossiers restent à l'écran pendant qu'on en ouvre un autre ; les fichiers, eux, attendent les bons.
  const garde = useRef<{ adresse: string; data: typeof recu }>({ adresse, data: null as never });
  if (recu && garde.current.data !== recu) garde.current = { adresse, data: recu };
  const data = garde.current.data, charge = garde.current.adresse !== adresse;
  useEffect(() => { if (!active.length) void reload(); }, [active.length, reload]);
  useRelecture(() => void reload(), /files|folders|classify|tache-finie/);
  useEffect(() => { if (!retour) return; const h = setTimeout(() => setRetour(null), 9000); return () => clearTimeout(h); }, [retour]);
  const folders = data?.folders ?? [], assets = charge ? [] : data?.assets ?? [];
  // Choisis et toujours là : un fichier parti par sa fiche ou par SINA quitte la sélection.
  const choisis = assets.filter((a) => sel.has(a.id)).map((a) => a.id);
  const children = (pid: string | null) => folders.filter((f) => f.parentId === pid);
  const path = useMemo(() => {
    const out: FolderView[] = [];
    let cur = folders.find((f) => f.id === folder);
    while (cur && !out.includes(cur)) { out.unshift(cur); cur = folders.find((f) => f.id === cur!.parentId); }
    return out;
  }, [folders, folder]);
  const current = folders.find((f) => f.id === folder);
  const aller = (f: string | null) => { setFolder(f); setQ(""); setMots(""); setTrash(false); setSel(new Set()); };
  const faire = async (cle: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(cle);
    try { await fn(); } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(null); void reload(); }
  };

  const importer = async (files: File[]) => {
    if (!files.length) return;
    if (envoi) return toast("info", t("Un import est déjà en cours. Attendez qu'il finisse, puis ajoutez ces fichiers.", "An upload is already running. Wait for it to finish, then add these files."));
    setRates([]);
    const r = await envoyerFichiers(id, files, { folderId: trash || mots ? null : folder, t, avance: (fait, total) => setEnvoi({ fait, total }) });
    setEnvoi(null);
    const bons = r.filter((x) => x.ok).length;
    if (bons) toast("ok", t(`${bons} fichier${bons > 1 ? "s" : ""} importé${bons > 1 ? "s" : ""}.`, `${bons} file${bons > 1 ? "s" : ""} uploaded.`));
    setRates(r.filter((x) => !x.ok));
    if (trash || mots) aller(null);
    void reload();
  };
  const deplacer = (ids: string[], vers: string | null) => faire("deplacer", async () => {
    let fait = 0; let raison = "";
    for (const aid of ids) { try { await api(`/api/files/${aid}`, { method: "PATCH", body: { folderId: vers, ...(trash ? { restore: true } : {}) } }); fait++; } catch (e) { raison = (e as Error).message; } }
    const nom = vers && nomDuDossier(folders.find((f) => f.id === vers)!);
    if (fait) toast("ok", nom ? t(`Rangé dans « ${nom} ».`, `Moved to “${nom}”.`) : t("Sorti de son dossier.", "Taken out of its folder."));
    if (raison) toast("bad", raison);
    setSel(new Set()); setMoveOpen(false);
  });
  const supprimer = (ids: string[], confirme = false) => faire("supprimer", async () => {
    const r = await mettreALaCorbeille(ids, confirme);
    if (r.partis.length) setRetour({ ids: r.partis });
    if (r.fautes.length) toast("bad", r.fautes[0]);
    setPrevenir(r.aConfirmer.length ? { ids: r.aConfirmer, sert: r.sert } : null);
    setSel(new Set());
  });
  const remettre = (ids: string[]) => faire("remettre", async () => {
    for (const aid of ids) await api(`/api/files/${aid}`, { method: "PATCH", body: { restore: true } });
    setRetour(null); setSel(new Set());
    toast("ok", ids.length > 1 ? t(`${ids.length} fichiers remis à leur place.`, `${ids.length} files put back.`) : t("Fichier remis à sa place.", "File put back."));
  });
  const enregistrerNom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nommer?.nom.trim() || busy) return;
    setBusy("nommer"); setFaute(null);
    try {
      if (nommer.dossier) await api(`/api/folders/${nommer.dossier.id}`, { method: "PATCH", body: { name: nommer.nom.trim() } });
      else { const r = await api<{ folder: FolderView }>(`/api/projects/${id}/folders`, { body: { name: nommer.nom.trim(), parentId: folder } }); toast("ok", t(`Dossier « ${r.folder.name} » créé.`, `Folder “${r.folder.name}” created.`)); }
      setNommer(null); void reload();
    } catch (x) { setFaute((x as Error).message); } finally { setBusy(null); }
  };
  const cocher = (a: AssetView, oui: boolean) => setSel((s) => { const n = new Set(s); if (oui) n.add(a.id); else n.delete(a.id); return n; });
  const accueille = (cle: string, vers: string | null) => ({
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes("text/assets")) { e.preventDefault(); setSurvol(cle); } },
    onDragLeave: () => setSurvol((x) => (x === cle ? null : x)),
    onDrop: (e: React.DragEvent) => { const ids = e.dataTransfer.getData("text/assets").split(",").filter(Boolean); setSurvol(null); if (ids.length) { e.preventDefault(); e.stopPropagation(); void deplacer(ids, vers); } },
  });
  const ligneMenu = (actif: boolean, cle?: string) => cx("flex min-h-10 w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-sm", actif ? "bg-ink text-paper" : "hover:bg-paper-2", cle && survol === cle && "ring-2 ring-signal");
  const Tree = (pid: string | null, depth: number): React.ReactNode => (
    <ul className={cx("grid gap-0.5", depth > 0 && "ml-4 border-l border-line pl-1.5")}>
      {children(pid).map((f) => { const ouvert = path.some((x) => x.id === f.id); return (
        <li key={f.id}>
          <button type="button" onClick={() => aller(f.id)} {...accueille(f.id, f.id)} className={ligneMenu(folder === f.id && !mots && !trash, f.id)} aria-current={folder === f.id && !mots && !trash ? "page" : undefined}>
            {ouvert ? <FolderOpen className="size-4 shrink-0" aria-hidden /> : <Folder className="size-4 shrink-0" aria-hidden />}
            <span className="min-w-0 flex-1 break-words leading-snug">{nomDuDossier(f)}</span>
            {(f.total ?? f.count) > 0 && <span className="text-xs tabular-nums opacity-60">{f.total ?? f.count}</span>}
          </button>
          {ouvert && children(f.id).length > 0 && Tree(f.id, depth + 1)}
        </li>
      ); })}
    </ul>
  );
  const sousDossiers = !mots && !trash ? children(folder) : [];
  const ici = trash ? t("Corbeille", "Trash") : mots ? t("Recherche", "Search") : current ? nomDuDossier(current) : t("Tous mes fichiers", "All my files");

  if (error && !data) return <div className="mx-auto max-w-4xl"><Empty title={t("Vos fichiers ne se sont pas chargés", "Your files didn't load")} action={<Button onClick={() => void reload()}>{t("Réessayer", "Try again")}</Button>}>{error}</Empty></div>;
  return (
    <div className="@container mx-auto w-full max-w-7xl" data-fichiers
      onDragEnter={(e) => { if (e.dataTransfer.types.includes("Files")) { profondeur.current++; setDrag(true); } }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
      onDragLeave={(e) => { if (e.dataTransfer.types.includes("Files") && --profondeur.current <= 0) { profondeur.current = 0; setDrag(false); } }}
      onDrop={(e) => { profondeur.current = 0; setDrag(false); if (e.dataTransfer.files.length) { e.preventDefault(); void importer(Array.from(e.dataTransfer.files)); } }}>
      <div className="grid min-w-0 gap-6 @4xl:grid-cols-[15rem_minmax(0,1fr)]">
        <Card className="hidden h-max p-2.5 @4xl:block">
          <nav aria-label={t("Dossiers", "Folders")} data-arbre>
            <button type="button" onClick={() => aller(null)} {...accueille("racine", null)} className={ligneMenu(!folder && !mots && !trash, "racine")}><Folder className="size-4 shrink-0" aria-hidden /><span className="flex-1">{t("Tous mes fichiers", "All my files")}</span></button>
            {Tree(null, 0)}
            <div className="mt-2 border-t border-line pt-2"><button type="button" onClick={() => (aller(null), setTrash(true))} className={ligneMenu(trash)}><Trash2 className="size-4 shrink-0" aria-hidden />{t("Corbeille", "Trash")}</button></div>
          </nav>
        </Card>
        <div className="grid min-w-0 content-start gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 basis-56"><Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden /><Input type="search" value={q} onChange={(e) => (setQ(e.target.value), setTrash(false), setSel(new Set()))} placeholder={t("Chercher un fichier", "Search for a file")} aria-label={t("Chercher un fichier", "Search for a file")} className="pl-11" /></div>
            <Button icon={<Upload className="size-4" />} loading={!!envoi} onClick={() => input.current?.click()} data-importer>{t("Importer", "Upload")}</Button>
            <input ref={input} type="file" multiple className="hidden" onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; void importer(l); }} />
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-2">
            <nav className="flex min-w-0 flex-1 basis-52 flex-wrap items-center gap-x-1 text-sm" aria-label={t("Où vous êtes", "Where you are")}>
              {(folder || trash || mots) && <button type="button" onClick={() => aller(null)} className="min-h-10 text-muted hover:text-ink">{t("Tous mes fichiers", "All my files")}</button>}
              {!mots && !trash && path.slice(0, -1).map((f) => <span key={f.id} className="flex min-w-0 items-center gap-1"><ChevronRight className="size-3.5 shrink-0 text-muted" aria-hidden /><button type="button" onClick={() => aller(f.id)} className="min-h-10 break-words text-left text-muted hover:text-ink">{nomDuDossier(f)}</button></span>)}
              {(folder || trash || mots) && <ChevronRight className="size-3.5 shrink-0 text-muted" aria-hidden />}
              <h2 className="min-w-0 font-display text-lg font-semibold [overflow-wrap:anywhere]" data-dossier-ouvert>{ici}</h2>
            </nav>
            {current && !current.system && !mots && !trash && <>
              <button type="button" onClick={() => (setFaute(null), setNommer({ dossier: current, nom: current.name }))} className="grid size-11 place-items-center rounded-full hover:bg-paper-2" aria-label={t("Renommer ce dossier", "Rename this folder")}><Pencil className="size-4" /></button>
              <button type="button" disabled={!!busy} onClick={() => faire("dossier", async () => { const parent = current.parentId; await api(`/api/folders/${current.id}`, { method: "DELETE" }); toast("ok", t("Dossier supprimé.", "Folder deleted.")); aller(parent); })} className="grid size-11 place-items-center rounded-full hover:bg-paper-2" aria-label={t("Supprimer ce dossier (il doit être vide)", "Delete this folder (it must be empty)")}><Trash2 className="size-4" /></button>
            </>}
            {!trash && !mots && <Button size="sm" className="min-h-11" variant="ghost" icon={<FolderPlus className="size-4" />} onClick={() => (setFaute(null), setNommer({ dossier: null, nom: "" }))} data-nouveau-dossier>{t("Nouveau dossier", "New folder")}</Button>}
            <div className="flex rounded-full border border-line bg-card p-0.5" role="group" aria-label={t("Affichage", "View")}>
              <button type="button" onClick={() => setLayout("grid")} aria-pressed={layout === "grid"} className={cx("grid size-10 place-items-center rounded-full", layout === "grid" && "bg-ink text-paper")} aria-label={t("En images", "As images")}><Grid2x2 className="size-4" /></button>
              <button type="button" onClick={() => setLayout("list")} aria-pressed={layout === "list"} className={cx("grid size-10 place-items-center rounded-full", layout === "list" && "bg-ink text-paper")} aria-label={t("En liste", "As a list")}><List className="size-4" /></button>
            </div>
          </div>
          {active.map((j) => <JobProgress key={j.id} job={j} />)}
          {envoi && <div role="status" className="grid gap-2 rounded-2xl bg-paper-2 p-4 text-sm" data-envoi><p>{t(`Import en cours : ${Math.min(envoi.fait + 1, envoi.total)} sur ${envoi.total}`, `Uploading: ${Math.min(envoi.fait + 1, envoi.total)} of ${envoi.total}`)}</p><div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-signal transition-[width]" style={{ width: `${(envoi.fait / envoi.total) * 100}%` }} /></div></div>}
          {rates.length > 0 && <div role="alert" className="flex items-start gap-3 rounded-2xl bg-bad-soft p-4 text-sm text-bad" data-import-rate><div className="min-w-0 flex-1"><p className="font-semibold">{rates.length > 1 ? t(`${rates.length} fichiers n'ont pas été importés`, `${rates.length} files were not uploaded`) : t("Un fichier n'a pas été importé", "One file was not uploaded")}</p><ul className="mt-1 grid gap-0.5">{rates.map((r, i) => <li key={i} className="[overflow-wrap:anywhere]">{r.nom}&nbsp;: {r.raison}</li>)}</ul></div><button type="button" onClick={() => setRates([])} className="grid size-9 shrink-0 place-items-center" aria-label={t("Fermer", "Close")}><X className="size-4" /></button></div>}
          {drag && <div className="rounded-3xl border-2 border-dashed border-signal bg-signal-soft p-8 text-center text-sm font-medium text-signal">{t(`Lâchez pour importer dans « ${trash || mots ? "Tous mes fichiers" : ici} »`, `Drop to upload to “${trash || mots ? "All my files" : ici}”`)}</div>}

          {sousDossiers.length > 0 && <div className="grid grid-cols-2 gap-2 @xl:grid-cols-3 @3xl:grid-cols-4" data-dossiers>{sousDossiers.map((f) => <button key={f.id} type="button" onClick={() => aller(f.id)} {...accueille(`c${f.id}`, f.id)} className={cx("flex min-h-14 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm hover:border-ink", survol === `c${f.id}` && "border-signal ring-2 ring-signal")}><Folder className="size-4 shrink-0 text-signal" aria-hidden /><span className="line-clamp-2 min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]" title={nomDuDossier(f)}>{nomDuDossier(f)}</span><span className="text-xs tabular-nums text-muted">{f.total ?? f.count}</span></button>)}</div>}

          {!folder && !trash && !mots && assets.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4"><div><h3 className="font-medium">{t("À ranger", "To sort")}</h3><p className="text-sm text-muted">{t("Classement local et gratuit : les fichiers vont dans leur dossier, noms conservés.", "Free, local sorting: files go to their folder, names kept.")}</p></div><Button size="sm" className="min-h-11" variant="secondary" icon={<Wand2 className="size-4" />} loading={busy === "ranger" || active.some((j) => j.type === "files.classify")} onClick={() => faire("ranger", async () => { await api(`/api/projects/${id}/classify`, { method: "POST" }); })}>{t("Tout ranger", "Sort everything")}</Button></div>}

          {!data || charge ? <div className="grid min-h-48 place-items-center text-muted"><Spinner /></div>
            : assets.length === 0 ? (
              mots ? <Empty icon={<Search className="size-5" />} title={t(`Rien ne s'appelle « ${mots} »`, `Nothing is called “${mots}”`)} action={<Button variant="secondary" onClick={() => setQ("")}>{t("Effacer la recherche", "Clear the search")}</Button>}>{t("Essayez un mot plus court.", "Try a shorter word.")}</Empty>
                : trash ? <Empty icon={<Trash2 className="size-5" />} title={t("La corbeille est vide", "The trash is empty")}>{t("Un fichier supprimé attend ici, et se remet à sa place d'un geste.", "A deleted file waits here, and goes back in one tap.")}</Empty>
                  : sousDossiers.length === 0 || (!folder && !folders.some((f) => (f.total ?? f.count) > 0)) ? <Empty icon={<Upload className="size-5" />} title={folder ? t("Ce dossier est vide", "This folder is empty") : t("Importez vos premières photos", "Upload your first photos")} action={<Button onClick={() => input.current?.click()}>{t("Choisir des fichiers", "Choose files")}</Button>}>{t("Ou glissez-les ici. Photos, vidéos et documents, jusqu'à 200 Mo chacun.", "Or drag them here. Photos, videos and documents, up to 200 MB each.")}</Empty> : null
            ) : layout === "grid" ? (
              <div className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5" data-grille-fichiers>
                {assets.map((a) => (
                  <div key={a.id} data-fichier={a.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/assets", [...new Set([...choisis, a.id])].join(","))} className={cx("relative min-w-0 overflow-hidden rounded-2xl border bg-card", sel.has(a.id) ? "border-signal ring-2 ring-signal" : "border-line")}>
                    <button type="button" onClick={() => setViewer(a)} className="block w-full text-left"><AssetThumb a={a} className="aspect-square w-full" />
                      <span className="block p-2.5"><span className="line-clamp-2 text-sm font-medium leading-snug [overflow-wrap:anywhere]">{a.name}</span><span className="mt-0.5 block text-xs text-muted">{ROLE_LABEL[a.role ?? ""] ?? t(...genreDuFichier(a.kind))}</span></span></button>
                    <label className="absolute left-0 top-0 grid size-11 cursor-pointer place-items-center"><input type="checkbox" checked={sel.has(a.id)} onChange={(e) => cocher(a, e.target.checked)} className="size-5 accent-[var(--signal)]" aria-label={t(`Choisir ${a.name}`, `Select ${a.name}`)} /></label>
                    {a.starred && <Star className="absolute right-3 top-3 size-4 fill-signal text-signal" aria-label={t("Préféré", "Favourite")} />}
                  </div>
                ))}
              </div>
            ) : (
              <Card className="divide-y divide-line overflow-hidden" data-liste-fichiers>
                {assets.map((a) => <div key={a.id} data-fichier={a.id} className="flex min-w-0 items-center"><label className="grid size-12 shrink-0 cursor-pointer place-items-center"><input type="checkbox" checked={sel.has(a.id)} onChange={(e) => cocher(a, e.target.checked)} className="size-5 accent-[var(--signal)]" aria-label={t(`Choisir ${a.name}`, `Select ${a.name}`)} /></label><button type="button" onClick={() => setViewer(a)} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-4 text-left"><AssetThumb a={a} className="size-12 shrink-0 rounded-xl" /><span className="grid min-w-0 flex-1 gap-0.5"><span className="line-clamp-2 text-sm font-medium [overflow-wrap:anywhere]">{a.name}</span><span className="text-xs text-muted">{ROLE_LABEL[a.role ?? ""] ?? t(...genreDuFichier(a.kind))}, {formatBytes(a.size)}, {formatDate(a.createdAt, { day: "numeric", month: "short" })}</span></span></button></div>)}
              </Card>
            )}
          {assets.length >= 400 && <p className="text-center text-sm text-muted">{t("Les 400 plus récents. Cherchez un nom pour retrouver un fichier plus ancien.", "The 400 most recent. Search a name to find an older file.")}</p>}
          <button type="button" onClick={() => (aller(null), setTrash(!trash))} className="flex min-h-11 items-center gap-2 justify-self-start text-sm text-muted underline-offset-4 hover:underline @4xl:hidden" data-corbeille><Trash2 className="size-4" aria-hidden />{trash ? t("Revenir à mes fichiers", "Back to my files") : t("Voir la corbeille", "See the trash")}</button>

          {choisis.length > 0 && <div className="sticky bottom-[var(--ss-bas,12px)] z-30 flex flex-wrap items-center gap-2 rounded-2xl bg-ink py-2 pl-4 pr-2 text-sm text-paper shadow-soft" data-choisis>
            <span className="mr-auto">{t(`${choisis.length} choisi${choisis.length > 1 ? "s" : ""}`, `${choisis.length} selected`)}</span>
            {!trash && <Button size="sm" className="min-h-11" variant="secondary" icon={<MoveRight className="size-4" />} onClick={() => setMoveOpen(true)}>{t("Ranger", "Move")}</Button>}
            {trash ? <Button size="sm" className="min-h-11" variant="secondary" loading={busy === "remettre"} icon={<ArchiveRestore className="size-4" />} onClick={() => remettre(choisis)}>{t("Remettre", "Put back")}</Button> : <Button size="sm" className="min-h-11" variant="secondary" loading={busy === "supprimer"} icon={<Trash2 className="size-4" />} onClick={() => supprimer(choisis)} data-supprimer-choisis>{t("Supprimer", "Delete")}</Button>}
            <button type="button" onClick={() => setSel(new Set())} className="grid size-11 place-items-center" aria-label={t("Ne plus rien choisir", "Clear selection")}><X className="size-4" /></button>
          </div>}
        </div>
      </div>

      {retour && <Portail><div role="status" className="fixed inset-x-4 bottom-24 z-[85] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink py-2 pl-4 pr-2 text-sm text-paper shadow-soft lg:bottom-8" data-retour><span className="flex-1">{retour.ids.length > 1 ? t(`${retour.ids.length} fichiers à la corbeille.`, `${retour.ids.length} files in the trash.`) : t("Fichier à la corbeille.", "File in the trash.")}</span><button type="button" className="min-h-11 rounded-xl px-3 font-semibold underline underline-offset-4" onClick={() => remettre(retour.ids)}>{t("Annuler", "Undo")}</button></div></Portail>}
      <AssetViewer asset={viewer} onClose={() => setViewer(null)} onChanged={() => void reload()} onRetire={(x) => { setViewer(null); setRetour({ ids: [x] }); void reload(); }} dossiers={folders} />
      {prevenir && <FichierUtilise sert={prevenir.sert} nombre={prevenir.ids.length} busy={busy === "supprimer"} onClose={() => setPrevenir(null)} onConfirme={() => supprimer(prevenir.ids, true)} />}
      <Modal open={!!nommer} onClose={() => setNommer(null)} title={nommer?.dossier ? t("Renommer le dossier", "Rename the folder") : t("Nouveau dossier", "New folder")}>
        {nommer && <form onSubmit={enregistrerNom} className="grid gap-5"><Field label={t("Nom du dossier", "Folder name")} htmlFor="nom-dossier" error={faute}><Input id="nom-dossier" value={nommer.nom} maxLength={120} onChange={(e) => setNommer({ ...nommer, nom: e.target.value })} autoFocus /></Field><div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setNommer(null)}>{t("Annuler", "Cancel")}</Button><Button type="submit" disabled={!nommer.nom.trim()} loading={busy === "nommer"}>{nommer.dossier ? t("Renommer", "Rename") : t("Créer", "Create")}</Button></div></form>}
      </Modal>
      <Modal open={moveOpen} onClose={() => setMoveOpen(false)} title={t("Ranger dans quel dossier ?", "Move to which folder?")}>
        <ChoixDossier folders={folders} actuel={mots || trash ? undefined : folder} busy={!!busy} onChoix={(vers) => deplacer(choisis, vers)} />
      </Modal>
    </div>
  );
}

/** Les dossiers, à toucher : le même choix pour un fichier ou pour plusieurs. `actuel` : là où il est ; `null`, dans aucun dossier ; absent, à plusieurs endroits. */
export function ChoixDossier({ folders, actuel, busy, onChoix }: { folders: FolderView[]; actuel?: string | null; busy?: boolean; onChoix: (id: string | null) => void }) {
  const t = useT();
  const lignes: { f: FolderView; niveau: number }[] = [];
  const suivre = (pid: string | null, niveau: number) => { for (const f of folders.filter((x) => x.parentId === pid)) { lignes.push({ f, niveau }); if (niveau < 8) suivre(f.id, niveau + 1); } };
  suivre(null, 0);
  // « Aucun dossier » d'abord : sur un téléphone, où rien ne se glisse, un fichier rangé ne pouvait plus en sortir.
  const ligne = (cle: string, vers: string | null, nom: string, niveau: number) => <button key={cle} type="button" disabled={busy || vers === actuel} onClick={() => onChoix(vers)} style={{ paddingLeft: `${0.75 + niveau * 1.25}rem` }} className="flex min-h-11 items-center gap-2.5 rounded-xl py-2 pr-3 text-left text-sm hover:bg-paper-2 disabled:opacity-50"><Folder className={cx("size-4 shrink-0", vers ? "text-signal" : "text-muted")} aria-hidden /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{nom}</span>{vers === actuel && <Check className="size-4" aria-label={t("Il y est déjà", "Already here")} />}</button>;
  return <div className="grid gap-1" data-choix-dossier>{ligne("aucun", null, t("Aucun dossier", "No folder"), 0)}{lignes.map(({ f, niveau }) => ligne(f.id, f.id, nomDuDossier(f), niveau))}</div>;
}
