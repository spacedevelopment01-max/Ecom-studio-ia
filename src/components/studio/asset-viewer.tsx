"use client";
/** Visionneuse d'un média : aperçu, informations, versions, usages, actions. */
import { useALEcran } from "./a-l-ecran";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArchiveRestore,
  Check,
  Crop,
  Download,
  Eraser,
  Megaphone,
  RotateCcw,
  ExternalLink,
  PenLine,
  Send,
  Star,
  Store,
  X,
  Package,
  FolderInput,
  Pencil,
  Trash2,
} from "lucide-react";
import { AdEditor } from "./ad-editor/ad-editor";
import { Recadrer } from "./recadrer";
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
import { useRelecture } from "./publications-commun";
import { useLang, useT } from "../i18n";

/** `corbeille` : il attend à la corbeille ; il s'y remet, il ne s'y supprime plus. */
type Vu = AssetView & { corbeille?: boolean };
type Info = {
  asset: Vu;
  sert?: Sert[];
  /** Les parties du site qui savent montrer ce fichier. */
  places?: { template: string; section: string; name: string }[];
  versions: AssetView[];
  derived: AssetView[];
  source: AssetView | null;
};

type Lie = { id: string; name: string; kind: string } & Parameters<typeof AssetThumb>[0]["a"];
/** L'image d'un plan vidéo n'est pas « une autre version » de lui : c'est son départ. Et une image dit les vidéos nées d'elle. */
export function familles<V extends Lie>(a: { id: string; kind: string }, d: { source?: V | null; versions: V[]; derived: V[] }): { titre: [string, string]; liste: V[] }[] {
  const memes = [...(d.source ? [d.source] : []), ...d.versions.filter((v) => v.id !== a.id), ...d.derived].filter((v) => v.kind === a.kind);
  return ([
    { titre: ["Image de départ", "Starting image"], liste: d.source && d.source.kind !== a.kind ? [d.source] : [] },
    { titre: ["Autres versions", "Other versions"], liste: memes },
    { titre: a.kind === "image" ? ["Vidéos créées avec elle", "Videos made from it"] : ["Créé à partir de lui", "Made from it"], liste: d.derived.filter((v) => v.kind !== a.kind) },
  ] as { titre: [string, string]; liste: V[] }[]).filter((f) => f.liste.length > 0);
}

type Props = {
  onClose: () => void;
  onChanged?: () => void;
  /** Mis à la corbeille : l'écran propose de le remettre. Sans lui, la fenêtre le dit et se ferme. */
  onRetire?: (id: string) => void;
  /** Dossiers du projet : avec eux, le fichier se range d'ici. */
  dossiers?: FolderView[];
};

/** Une fiche par fichier : ouverte après une autre, elle montrait l'ancien, et un geste rapide partait sur lui. */
export function AssetViewer({ asset, ...p }: Props & { asset: AssetView | null }) {
  return asset ? <Fiche key={asset.id} asset={asset} {...p} /> : null;
}

function Fiche({ asset, onClose, onChanged, onRetire, dossiers }: Props & { asset: Vu }) {
  const router = useRouter();
  const { id: projectId, reload } = useProject();
  const toast = useToast();
  const t = useT(), { lang } = useLang();
  // Après un changement de modèle ou une modification dans l'éditeur, le studio rend une NOUVELLE image : la fiche
  // passe alors sur cette dernière version (l'ancienne reste dans les versions et restaurable dans l'éditeur).
  const [swap, setSwap] = useState<string | null>(null);
  const viewId = swap ?? asset.id;
  useALEcran("fichier", viewId);
  const { data, reload: reloadInfo } = useApi<Info>(`/api/files/${viewId}?info=1`);
  // L'envoi vers Canva dure plus que quelques secondes : la fiche se relit quand il a fini, et montre son lien.
  useRelecture(() => void reloadInfo(), /\/canva|tache-finie/);
  // Canva ne se montre que s'il est vraiment relié.
  const { data: comptes } = useApi<{ connections: { provider: string; status: string }[] }>(`/api/connections?project=${projectId}`);
  const canvaRelie = !!comptes?.connections.some((c) => c.provider === "canva" && c.status === "active");
  const [nom, setNom] = useState<string | null>(null);
  const [ranger, setRanger] = useState(false);
  const [prevenir, setPrevenir] = useState<Sert[] | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);
  const busy = occupe ?? "";
  const [target, setTarget] = useState("");
  const [recadrer, setRecadrer] = useState(false);
  // Où mène ce qui vient d'être préparé (publication, publicité) : un lien, jamais une phrase sans suite.
  const [suite, setSuite] = useState<{ href: string; label: string } | null>(null);
  const vivant = useRef(true);
  useEffect(() => { vivant.current = true; return () => { vivant.current = false; }; }, []);
  useEffect(() => { setNom(null); setRanger(false); setPrevenir(null); setSuite(null); setTarget(""); }, [swap]);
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
  const a = data?.asset ?? asset;
  // Un seul geste à la fois : un double clic ne fait jamais deux fois la même chose.
  const faire = async (cle: string, fn: () => Promise<void>) => {
    if (occupe) return;
    setOccupe(cle);
    try {
      await fn();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      if (vivant.current) setOccupe(null);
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
  // Fichiers n'a pas de rubrique « Écartées » : là, on dit ce que le geste change.
  const status = (s: string) => changer("status", { status: s }, s === "rejected" ? (dossiers ? t("Mis de côté : le Studio ne s'en sert plus.", "Set aside: the Studio no longer uses it.") : t("Mis de côté : à retrouver dans « Écartées ».", "Set aside: find it under “Rejected”.")) : undefined);
  const supprimer = (confirme = false) =>
    faire("supprimer", async () => {
      const r = await mettreALaCorbeille([a.id], confirme);
      if (r.fautes.length) throw new Error(r.fautes[0]);
      if (r.aConfirmer.length) return setPrevenir(r.sert);
      setPrevenir(null);
      if (onRetire) return onRetire(a.id);
      toast("ok", t("Supprimé. Vous pouvez encore le restaurer dans « Supprimées » ou dans Fichiers.", "Deleted. You can still restore it under “Deleted” or in Files."));
      onChanged?.();
      onClose();
    });
  const retirerLeFond = () =>
    faire("fond", async () => {
      const { jobId } = await api<{ jobId: string }>(`/api/projects/${projectId}/images/gratuit`, { body: { action: "detourer", assetId: a.id } });
      const depart = Date.now();
      // La fiche refermée, il suit quand même le retrait jusqu'au bout : réussi ou raté, il le dit.
      while (Date.now() - depart < 5 * 60_000) {
        await new Promise((ok) => setTimeout(ok, 1500));
        const { job } = await api<{ job: { status: string; error: string | null; message?: string | null; result?: { assetId?: string } | null } }>(`/api/jobs/${jobId}`);
        if (job.status === "done" && job.result?.assetId) {
          toast("ok", t("Le fond est retiré. L'image de départ est toujours là.", "Background removed. The original image is still there."));
          if (vivant.current) setSwap(job.result.assetId);
          onChanged?.();
          return;
        }
        if (["failed", "cancelled", "blocked"].includes(job.status)) throw new Error(job.error || job.message || t("Le fond n'a pas pu être retiré. Votre image est intacte.", "The background couldn't be removed. Your image is untouched."));
      }
      toast("info", t("Le retrait du fond continue : l'image arrivera dans votre banque.", "Background removal is still running: the image will land in your bank."));
    });
  const toAd = () =>
    faire("publicite", async () => {
      const r = await api<{ lien: string; deja: boolean }>(`/api/projects/${projectId}/images/gratuit`, { body: { action: "publicite", assetId: a.id } });
      toast("ok", r.deja ? t("Une publicité utilise déjà cette image.", "An ad already uses this image.") : t("Publicité préparée en brouillon. Rien n'est diffusé.", "Ad prepared as a draft. Nothing is running."));
      setSuite({ href: r.lien, label: t("Ouvrir la publicité", "Open the ad") });
      reloadInfo();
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
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  const PAGES: Record<string, string> = { index: t("Accueil", "Home"), product: t("Page produit", "Product page"), "page.about": t("Page À propos", "About page") };
  const sections = data?.places ?? [];
  return (
    <Modal open onClose={() => { if (!prevenir) onClose(); }} title={a.name} wide>
      {recadrer ? (
        <Recadrer projectId={projectId} a={a} onCancel={() => setRecadrer(false)} onDone={(n) => { setRecadrer(false); setSwap(n.id); onChanged?.(); }} />
      ) : (
      <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
        <div className="self-start overflow-hidden rounded-2xl bg-paper-2">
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
              <div className="max-h-64 overflow-y-auto"><ChoixDossier folders={dossiers} actuel={a.folderId ?? null} busy={!!occupe} onChoix={(vers) => void changer("ranger", { folderId: vers, ...(a.corbeille ? { restore: true } : {}) }, t("Rangé.", "Moved."))} /></div>
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => setRanger(false)}>{t("Annuler", "Cancel")}</Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2" data-fichier-gestes>
              <Button size="sm" className="min-h-11" variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setNom(a.name)}>{t("Renommer", "Rename")}</Button>
              {dossiers && <Button size="sm" className="min-h-11" variant="secondary" icon={<FolderInput className="size-4" />} onClick={() => setRanger(true)}>{t("Ranger", "Move")}</Button>}
              {/* L'étoile se voyait dans Fichiers sans que rien ne la pose : le Studio prend pourtant ces images-là en premier (imprimés, articles, fiche Google). */}
              {a.kind === "image" && !a.corbeille && <Button size="sm" className="min-h-11" variant="secondary" loading={occupe === "prefere"} icon={<Star className={cx("size-4", a.starred && "fill-signal text-signal")} />} onClick={() => void changer("prefere", { starred: !a.starred }, a.starred ? t("Retirée de vos préférées.", "Removed from your favourites.") : t("Dans vos préférées : le Studio la prendra en premier.", "In your favourites: the Studio will use it first."))} data-prefere={a.starred}>{a.starred ? t("Retirer des préférées", "Remove from favourites") : t("Préférée", "Favourite")}</Button>}
              {a.corbeille
                ? <Button size="sm" className="min-h-11" variant="secondary" loading={occupe === "corbeille"} icon={<ArchiveRestore className="size-4" />} onClick={() => void changer("corbeille", { restore: true }, t("Fichier remis à sa place.", "File put back."))} data-sortir-de-la-corbeille>{t("Remettre", "Put back")}</Button>
                : <Button size="sm" className="min-h-11" variant="ghost" loading={occupe === "supprimer"} icon={<Trash2 className="size-4" />} onClick={() => void supprimer()} data-supprimer-fichier>{t("Supprimer", "Delete")}</Button>}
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
                <dd>{a.duration.toLocaleString(lang === "en" ? "en" : "fr", { maximumFractionDigits: 1 })} s</dd>
              </div>
            )}
            <div>
              <dt className="text-muted">{t("Origine", "Source")}</dt>
              <dd>
                {a.origin === "upload"
                  ? t("Importé", "Uploaded")
                  : a.origin === "generated"
                    ? t("Créé par le Studio", "Created by the Studio")
                    : a.origin === "site"
                      ? t("Repris de votre site", "Taken from your website")
                      : a.origin === "import" || a.meta?.stock
                        ? a.kind === "video" ? t("Plan libre de droits", "Royalty-free clip") : t("Photo libre de droits", "Royalty-free photo")
                        : t("Ajouté au projet", "Added to the project")}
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
              className="min-h-11"
              loading={occupe === "status"}
              disabled={!!busy}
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
            {a.status === "rejected" ? (
              <Button size="sm" className="min-h-11" variant="secondary" disabled={!!busy} icon={<RotateCcw className="size-4" />} onClick={() => status("ready")} data-remettre>
                {t("Remettre", "Put back")}
              </Button>
            ) : (
              <Button size="sm" className="min-h-11" variant="ghost" disabled={!!busy} icon={<X className="size-4" />} onClick={() => status("rejected")} data-ecarter>
                {t("Écarter", "Reject")}
              </Button>
            )}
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
          {["a_verifier", "refusee"].includes((a.meta?.verification as { etat?: string } | undefined)?.etat ?? "") && (
            <p className="rounded-2xl bg-paper-2 p-3 text-xs text-ink-2" data-photo-de-cote>{(a.meta!.verification as { etat: string }).etat === "refusee" ? t("Cette photo a été refusée à la vérification : elle ne peut servir à aucune création. Choisissez-en une autre.", "This photo was refused at the check: it can't be used for any creation. Choose another one.") : t("Cette photo attend sa vérification, gratuite. Le Studio la refait dès que vous vous en servez.", "This photo is waiting for its free check. The Studio redoes it as soon as you use the photo.")}</p>
          )}
          {a.kind === "image" && (
            <div className="rounded-2xl border border-line p-3" data-retouche-gratuite>
              <p className="flex items-center justify-between gap-2 text-xs font-medium">{t("Retoucher", "Retouch")}<span className="rounded-full bg-ok-soft px-2 py-0.5 text-[11px] text-ok">{t("Gratuit", "Free")}</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={!!busy} icon={<Crop className="size-3.5" />} onClick={() => setRecadrer(true)} data-recadrer-ouvrir>{t("Recadrer", "Crop")}</Button>
                {a.role !== "cutout" && <Button size="sm" variant="secondary" loading={busy === "fond"} disabled={!!busy} icon={<Eraser className="size-3.5" />} onClick={retirerLeFond} data-retirer-fond>{busy === "fond" ? t("Retrait en cours…", "Removing…") : t("Retirer le fond", "Remove the background")}</Button>}
              </div>
              <p className="mt-1.5 text-[11px] text-muted">{t("L'image de départ n'est jamais modifiée : la retouche arrive à côté.", "The original image is never changed: the retouched one is added next to it.")}</p>
            </div>
          )}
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
                    {t("Où sur votre site ?", "Where on your site?")}
                  </option>
                  {sections.map((s) => (
                    <option
                      key={`${s.template}|${s.section}`}
                      value={`${s.template}|${s.section}`}
                    >
                      {PAGES[s.template]} · {s.name}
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
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" loading={busy === "publication"} disabled={!!busy} icon={<Send className="size-3.5" />} onClick={toPost}>
                  {t("Dans une publication", "In a post")}
                </Button>
                {a.kind === "image" && <Button size="sm" variant="ghost" loading={busy === "publicite"} disabled={!!busy} icon={<Megaphone className="size-3.5" />} onClick={toAd} data-vers-publicite>
                  {t("Dans une publicité", "In an ad")}
                </Button>}
              </div>
              {suite && <Link href={suite.href} className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium underline underline-offset-4" data-suite><ExternalLink className="size-3.5" />{suite.label}</Link>}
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
            familles(a, data).map((f) => (
              <div key={f.titre[0]} data-famille={f.titre[0]}>
                <p className="text-xs font-medium text-muted">
                  {t(...f.titre)}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {f.liste
                    .slice(0, 10)
                    .map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSwap(v.id)}
                        aria-label={t(`Voir « ${v.name} »`, `View “${v.name}”`)}
                        title={v.name}
                        className="block size-14 overflow-hidden rounded-xl border border-line hover:border-ink"
                      >
                        <AssetThumb a={v} className="size-full" />
                      </button>
                    ))}
                </div>
              </div>
            ))}
        </div>
      </div>
      )}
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
