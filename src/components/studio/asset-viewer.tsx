"use client";
/** Visionneuse d'un média : aperçu, informations, versions, usages, actions. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  PenLine,
  Send,
  Store,
  X,
  Package,
  FolderInput,
  Pencil,
  Trash2,
} from "lucide-react";
import { AdEditor } from "./ad-editor/ad-editor";
import { AnimatePost } from "./animate-post";
import { StyleGallery } from "./style-gallery";
import { AiImageActions } from "./ai-image-actions";
import {
  api,
  Badge,
  Button,
  Input,
  cx,
  formatBytes,
  formatDate,
  Modal,
  Select,
  useApi,
  useToast,
} from "../ui";
import { useProject } from "./project-context";
import { AssetThumb, ROLE_LABEL, StatusBadge, type AssetView } from "./common";
import { ChoixDossier, type FolderView } from "./tab-fichiers";
import { FichierUtilise, genreDuFichier, mettreALaCorbeille, OuIlSertListe, type Sert } from "./fichier-utilise";
import { useT } from "../i18n";

type Info = {
  asset: AssetView;
  sert?: Sert[];
  versions: AssetView[];
  derived: AssetView[];
  source: AssetView | null;
};

export function AssetViewer({
  asset,
  onClose,
  onChanged,
  onRetire,
  dossiers,
}: {
  asset: AssetView | null;
  onClose: () => void;
  onChanged?: () => void;
  /** Mis à la corbeille : l'écran propose de le remettre. Sans lui, pas de bouton « Supprimer ». */
  onRetire?: (id: string) => void;
  /** Dossiers du projet : avec eux, le fichier se range d'ici. */
  dossiers?: FolderView[];
}) {
  const router = useRouter();
  const { id: projectId, reload } = useProject();
  const toast = useToast();
  const t = useT();
  // Après un changement de modèle ou une modification dans l'éditeur, le studio rend une NOUVELLE image : la fiche
  // passe alors sur cette dernière version (l'ancienne reste dans les versions et restaurable dans l'éditeur).
  const [swap, setSwap] = useState<string | null>(null);
  useEffect(() => setSwap(null), [asset?.id]);
  const viewId = swap ?? asset?.id ?? null;
  const { data, reload: reloadInfo } = useApi<Info>(
    viewId ? `/api/files/${viewId}?info=1` : null,
  );
  const { data: theme } = useApi<any>(
    asset ? `/api/projects/${projectId}/theme` : null,
  );
  // Canva ne se montre que s'il est vraiment relié.
  const { data: comptes } = useApi<{ connections: { provider: string; status: string }[] }>(asset ? `/api/connections?project=${projectId}` : null);
  const canvaRelie = !!comptes?.connections.some((c) => c.provider === "canva" && c.status === "active");
  const [nom, setNom] = useState<string | null>(null);
  const [ranger, setRanger] = useState(false);
  const [prevenir, setPrevenir] = useState<Sert[] | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);
  useEffect(() => { setNom(null); setRanger(false); setPrevenir(null); }, [asset?.id]);
  const [target, setTarget] = useState("");
  const [editDoc, setEditDoc] = useState<string | null>(null);
  const followDoc = async (docKey: string) => {
    try {
      const r = await api<{ version?: { renderedAssetId?: string | null } }>(
        `/api/projects/${projectId}/ads/docs/${encodeURIComponent(docKey)}`,
      );
      const next = r.version?.renderedAssetId;
      if (next && next !== viewId) setSwap(next);
      else reloadInfo();
    } catch {
      reloadInfo();
    }
    onChanged?.();
  };
  if (!asset) return null;
  const a = data?.asset ?? asset;
  const faire = async (cle: string, fn: () => Promise<void>) => {
    if (occupe) return;
    setOccupe(cle);
    try {
      await fn();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setOccupe(null);
    }
  };
  const changer = (cle: string, body: Record<string, unknown>, fait?: string) =>
    faire(cle, async () => {
      await api(`/api/files/${a.id}`, { method: "PATCH", body });
      if (fait) toast("ok", fait);
      setNom(null);
      setRanger(false);
      await reloadInfo();
      onChanged?.();
    });
  const status = (s: string) => changer("status", { status: s });
  const supprimer = (confirme = false) =>
    faire("supprimer", async () => {
      const r = await mettreALaCorbeille([a.id], confirme);
      if (r.fautes.length) throw new Error(r.fautes[0]);
      if (r.aConfirmer.length) return setPrevenir(r.sert);
      setPrevenir(null);
      onRetire?.(a.id);
    });
  const useInShop = async () => {
    if (!target) return;
    const [template, section] = target.split("|");
    try {
      await api(`/api/projects/${projectId}/theme/ops`, {
        body: {
          ops: [
            {
              op: "use_media",
              template,
              section,
              key: a.kind === "video" ? "video" : "image",
              assetId: a.id,
            },
          ],
          summary: t(
            `Média « ${a.name} » placé dans la boutique`,
            `Media "${a.name}" placed in the store`,
          ),
        },
      });
      toast(
        "ok",
        t(
          "Média placé dans la boutique (nouvelle version créée).",
          "Media placed in the store (new version created).",
        ),
      );
      reload();
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  // La publication s'écrit dans son écran, la photo déjà posée.
  const toPost = () => router.push(`/studio/${projectId}/publications?photo=${a.id}#soi`);
  const canva = async (action: "send" | "import") => {
    try {
      await api(`/api/files/${a.id}/canva`, {
        body: { action, format: a.kind === "video" ? "mp4" : "png" },
      });
      toast(
        "ok",
        action === "send"
          ? t(
              "Envoi vers Canva en cours : le lien d'édition apparaîtra ici.",
              "Sending to Canva: the edit link will appear here.",
            )
          : t(
              "Récupération de l'export Canva en cours.",
              "Fetching the Canva export.",
            ),
      );
      setTimeout(reloadInfo, 4000);
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  const sections = (theme?.current?.structure ?? [])
    .filter((tp: any) =>
      ["index", "product", "page.about"].includes(tp.template),
    )
    .flatMap((tp: any) =>
      tp.sections.map((s: any) => ({ ...s, template: tp.template })),
    );
  return (
    <Modal open onClose={() => { if (!prevenir) onClose(); }} title={a.name} wide>
      <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
        <div className="overflow-hidden rounded-2xl bg-paper-2">
          {a.kind === "video" ? (
            <video
              src={a.url}
              controls
              playsInline
              className="max-h-[70dvh] w-full bg-black"
              poster={a.thumbUrl ?? undefined}
            />
          ) : a.kind === "image" || a.kind === "logo" ? (
            <img
              src={a.url}
              alt={a.name}
              className="max-h-[70dvh] w-full object-contain"
            />
          ) : (
            <AssetThumb a={a} className="aspect-square w-full" />
          )}
        </div>
        <div className="grid content-start gap-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{ROLE_LABEL[a.role ?? ""] ?? t(...genreDuFichier(a.kind))}</Badge>
            <StatusBadge status={a.status} />
            {a.version > 1 && (
              <Badge tone="info">
                {t("version", "version")} {a.version}
              </Badge>
            )}
          </div>
          {nom !== null ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (nom.trim()) void changer("nom", { name: nom.trim() }, t("Renommé.", "Renamed."));
              }}
            >
              <Input value={nom} maxLength={200} autoFocus onChange={(e) => setNom(e.target.value)} aria-label={t("Nom du fichier", "File name")} className="min-w-0 flex-1" />
              <Button type="submit" loading={occupe === "nom"} disabled={!nom.trim()}>{t("Garder", "Save")}</Button>
            </form>
          ) : ranger && dossiers ? (
            <div className="rounded-2xl border border-line p-3">
              <p className="mb-2 font-medium">{t("Ranger dans", "Move to")}</p>
              <div className="max-h-64 overflow-y-auto"><ChoixDossier folders={dossiers} actuel={a.folderId ?? null} busy={!!occupe} onChoix={(vers) => void changer("ranger", { folderId: vers }, t("Rangé.", "Moved."))} /></div>
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => setRanger(false)}>{t("Annuler", "Cancel")}</Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2" data-fichier-gestes>
              <Button size="sm" className="min-h-11" variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setNom(a.name)}>{t("Renommer", "Rename")}</Button>
              {dossiers && <Button size="sm" className="min-h-11" variant="secondary" icon={<FolderInput className="size-4" />} onClick={() => setRanger(true)}>{t("Ranger", "Move")}</Button>}
              {onRetire && <Button size="sm" className="min-h-11" variant="ghost" loading={occupe === "supprimer"} icon={<Trash2 className="size-4" />} onClick={() => void supprimer()} data-supprimer-fichier>{t("Supprimer", "Delete")}</Button>}
            </div>
          )}
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <dt className="text-muted">{t("Dimensions", "Dimensions")}</dt>
              <dd>
                {a.width && a.height
                  ? `${a.width} × ${a.height}`
                  : t("Inconnues", "Unknown")}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("Poids", "Size")}</dt>
              <dd>{formatBytes(a.size)}</dd>
            </div>
            {a.duration && (
              <div>
                <dt className="text-muted">{t("Durée", "Duration")}</dt>
                <dd>{a.duration.toFixed(1)} s</dd>
              </div>
            )}
            <div>
              <dt className="text-muted">{t("Origine", "Source")}</dt>
              <dd>
                {a.origin === "upload"
                  ? t("Importé", "Uploaded")
                  : a.origin === "generated"
                    ? t("Créé par le studio", "Created by the studio")
                    : a.origin === "site"
                      ? t("Repris de votre site", "Taken from your website")
                      : a.origin}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted">{t("Créé le", "Created on")}</dt>
              <dd>{formatDate(a.createdAt)}</dd>
            </div>
            {a.meta?.qcWarning && (
              <div className="col-span-2 rounded-xl bg-warn-soft px-3 py-2 text-warn">
                <dt className="font-medium">
                  {a.status === "rejected"
                    ? t(
                        "Écartée par le contrôle qualité",
                        "Rejected by the quality check",
                      )
                    : t(
                        "À vérifier (contrôle qualité)",
                        "To check (quality control)",
                      )}
                </dt>
                <dd>
                  {a.meta.qcWarning}
                  {a.status === "rejected"
                    ? t(
                        " — non utilisée et non décomptée ; vous pouvez la valider si elle vous convient.",
                        " — not used and not counted; you can approve it if you like it.",
                      )
                    : ""}
                </dd>
              </div>
            )}
            {a.meta?.recipe && (
              <div className="col-span-2">
                <dt className="text-muted">{t("Style", "Style")}</dt>
                <dd>
                  {/* Le nom du fournisseur d'IA reste au Studio : le client ne lit que la recette. */}
                  {a.meta.recipe}
                </dd>
              </div>
            )}
            {a.meta?.delivered && (
              <div className="col-span-2">
                <dt className="text-muted">
                  {t("Fichier livré", "Delivered file")}
                </dt>
                <dd>{a.meta.delivered}</dd>
              </div>
            )}
            {a.meta?.fidelity && (
              <div className="col-span-2">
                <dt className="text-muted">{t("Fidélité", "Fidelity")}</dt>
                <dd>{a.meta.fidelity}</dd>
              </div>
            )}
            {a.meta?.qc?.score !== undefined && (
              <div className="col-span-2">
                <dt className="text-muted">
                  {t("Contrôle visuel", "Visual check")}
                </dt>
                <dd>
                  {a.meta.qc.sameProduct
                    ? t("Produit identique", "Product matches")
                    : t("Écart détecté", "Discrepancy detected")}{" "}
                  · {a.meta.qc.score}/10
                </dd>
              </div>
            )}
            {a.meta?.qc?.fallback && (
              <div className="col-span-2">
                <dt className="text-muted">{t("Contrôle", "Check")}</dt>
                <dd>
                  {t(
                    `Décor IA écarté (${a.meta.qc.fallback}) ; version studio utilisée.`,
                    `AI backdrop discarded (${a.meta.qc.fallback}); studio version used.`,
                  )}
                </dd>
              </div>
            )}
            {a.meta?.issues?.length > 0 && (
              <div className="col-span-2">
                <dt className="text-muted">
                  {t("Points à vérifier", "Points to check")}
                </dt>
                <dd>{a.meta.issues.join(t(" ; ", "; "))}</dd>
              </div>
            )}
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              loading={occupe === "status"}
              variant={a.status === "approved" ? "primary" : "secondary"}
              icon={<Check className="size-4" />}
              onClick={() =>
                status(a.status === "approved" ? "ready" : "approved")
              }
            >
              {a.status === "approved"
                ? t("Validé", "Approved")
                : t("Valider", "Approve")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<X className="size-4" />}
              onClick={() => status("rejected")}
            >
              {t("Écarter", "Reject")}
            </Button>
            <a
              href={a.downloadUrl}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-4 text-sm hover:border-ink"
            >
              <Download className="size-3.5" /> {t("Télécharger", "Download")}
            </a>
            {a.kind === "video" && (
              <a
                href={`/api/files/${a.id}/capcut`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-4 text-sm hover:border-ink"
              >
                <Package className="size-3.5" />{" "}
                {t("Pour CapCut", "For CapCut")}
              </a>
            )}
          </div>
          {(a.kind === "image" || a.kind === "video") && (
            <div className="rounded-2xl border border-line p-3">
              <p className="text-xs font-medium">
                {t("S'en servir", "Use it")}
              </p>
              {sections.length > 0 && <div className="mt-2 flex gap-2">
                <Select
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  className="h-9 flex-1 text-xs"
                  aria-label={t("Section de la boutique", "Store section")}
                >
                  <option value="">
                    {t("Un endroit de votre site…", "A place on your website…")}
                  </option>
                  {sections.map((s: any) => (
                    <option
                      key={`${s.template}|${s.id}`}
                      value={`${s.template}|${s.id}`}
                    >
                      {s.template === "index" ? t("Accueil", "Home") : s.template === "product" ? t("Fiche produit", "Product page") : t("À propos", "About")} : {s.name}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Store className="size-3.5" />}
                  onClick={useInShop}
                  disabled={!target}
                >
                  {t("Placer", "Place")}
                </Button>
              </div>}
              <Button
                size="sm"
                variant="ghost"
                className="mt-2"
                icon={<Send className="size-3.5" />}
                onClick={toPost}
              >
                {t(
                  "Créer une publication avec ce média",
                  "Create a post with this media",
                )}
              </Button>
            </div>
          )}
          {a.kind === "image" && a.meta?.aiPost && !a.meta.aiPost.issues && (
            <div
              className="rounded-2xl border border-line p-3"
              data-ai-image-edit
            >
              <p className="mb-2 text-xs font-medium">
                {t(
                  "Visuel fait par l'IA : modifier ou décliner",
                  "AI-made visual: edit or adapt",
                )}
              </p>
              {a.meta?.reformat?.method === "studio" && (
                <p className="mb-2 text-xs text-muted">
                  {t(
                    "Aperçu local avec marges : cette copie n’est pas une campagne recomposée ou validée.",
                    "Local letterboxed preview: this copy is not a recomposed or validated campaign.",
                  )}
                </p>
              )}
              <AiImageActions
                projectId={projectId}
                assetId={a.id}
                aspect={a.meta.aspect ?? null}
                onChanged={() => onChanged?.()}
              />
            </div>
          )}
          {a.meta?.poster?.docKey && (
            <div
              className="rounded-2xl border border-line p-3"
              data-poster-edit
            >
              <p className="text-xs font-medium">
                {t("Mise en page", "Layout")}
              </p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-2"
                icon={<PenLine className="size-3.5" />}
                onClick={() => setEditDoc(a.meta.poster.docKey)}
              >
                {t(
                  "Modifier le texte, les couleurs et la mise en page",
                  "Edit text, colors and layout",
                )}
              </Button>
              <p className="mt-1.5 text-[11px] text-muted">
                {t(
                  "Titre, ligne, bouton, couleurs, placement : sans refaire la photo.",
                  "Headline, line, button, colors, placement: without redoing the photo.",
                )}
              </p>
              <div className="mt-2">
                <StyleGallery
                  projectId={projectId}
                  docKey={a.meta.poster.docKey}
                  onApplied={() => followDoc(a.meta.poster.docKey)}
                />
              </div>
              <div className="mt-3 border-t border-line pt-3">
                <AnimatePost
                  projectId={projectId}
                  docKey={a.meta.poster.docKey}
                  onDone={() => onChanged?.()}
                />
              </div>
            </div>
          )}
          {(a.kind === "image" || a.kind === "video") && (canvaRelie || a.meta?.canva?.editUrl) && (
            <div className="rounded-2xl border border-line p-3">
              <p className="text-xs font-medium">Canva</p>
              {a.meta?.canva?.editUrl ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  <a
                    href={a.meta.canva.editUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-ink px-3 text-[13px] text-paper"
                  >
                    <ExternalLink className="size-3.5" />{" "}
                    {t("Ouvrir dans Canva", "Open in Canva")}
                  </a>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => canva("import")}
                  >
                    {t("Récupérer la version Canva", "Fetch the Canva version")}
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2"
                  onClick={() => canva("send")}
                >
                  {t("Envoyer vers Canva", "Send to Canva")}
                </Button>
              )}
              <p className="mt-1.5 text-[11px] text-muted">
                {t(
                  "La version retouchée revient ici, à côté de l'originale.",
                  "The edited version comes back here, next to the original.",
                )}
              </p>
            </div>
          )}
          {(data?.sert?.length ?? 0) > 0 && (
            <div>
              <p className="mb-1.5 text-sm font-medium">{t("Il sert ici", "It is used here")}</p>
              <OuIlSertListe sert={data!.sert!} />
            </div>
          )}
          {data &&
            (data.versions.length > 1 ||
              data.derived.length > 0 ||
              data.source) && (
              <div>
                <p className="text-xs font-medium text-muted">
                  {t("Autres versions", "Other versions")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    ...(data.source ? [data.source] : []),
                    ...data.versions.filter((v) => v.id !== a.id),
                    ...data.derived,
                  ]
                    .slice(0, 10)
                    .map((v) => (
                      <Link
                        key={v.id}
                        href={v.url}
                        target="_blank"
                        className={cx(
                          "block size-14 overflow-hidden rounded-xl border border-line",
                        )}
                        title={v.name}
                      >
                        <AssetThumb a={v} className="size-full" />
                      </Link>
                    ))}
                </div>
              </div>
            )}
        </div>
      </div>
      {prevenir && <FichierUtilise sert={prevenir} nombre={1} busy={occupe === "supprimer"} onClose={() => setPrevenir(null)} onConfirme={() => void supprimer(true)} />}
      {editDoc && (
        <AdEditor
          projectId={projectId}
          docKey={editDoc}
          onClose={() => {
            const k = editDoc;
            setEditDoc(null);
            void followDoc(k);
          }}
        />
      )}
    </Modal>
  );
}
