"use client";
/**
 * Plusieurs publicités d'un coup (moteur publicitaire V2) : une idée par publicité, son image entière et ses textes à copier, réunies dans
 * une campagne (src/lib/campaigns/reunir.ts). Les visuels à calques déjà enregistrés s'ouvrent toujours dans l'éditeur (« Modifier ») ;
 * modifiés par le client, ils portent un badge et ne sont jamais écrasés.
 */
import { useEffect, useRef, useState } from "react";
import { Download, PenLine, Sparkles } from "lucide-react";
import { planAllowsAds } from "@/lib/plan-entitlements";
import type { PlanId } from "@/lib/plans";
import {
  api,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  useApi,
  useToast,
} from "../../ui";
import { useT } from "../../i18n";
import { useGarde } from "../garde";
import { useNombreLibre } from "../nombre-libre";
import { useProject } from "../project-context";
import { JobProgress, SectionTitle, useActive } from "../common";
import { useBudgetPct } from "../../billing-client";
import { CommunicationAngleSelector, useCommunicationAngle } from "../communication-angle";
import { AnimatePost } from "../animate-post";
import { StyleGallery } from "../style-gallery";
import dynamic from "next/dynamic";
// Éditeur à calques (le plus lourd du studio) : chargé seulement à son ouverture.
const AdEditor = dynamic(() => import("./ad-editor").then((m) => m.AdEditor), {
  ssr: false,
});

type DocItem = {
  docKey: string;
  version: number;
  source: string;
  edited: boolean;
  aspect: string | null;
  platform: string | null;
  width: number | null;
  height: number | null;
  title: string;
  url: string | null;
  at: number;
};

const PLATFORM_LABEL: Record<string, string> = {
  meta_feed: "Facebook / Instagram",
  meta_story: "Stories",
  tiktok: "TikTok",
  google_display: "Google",
  pinterest: "Pinterest",
  linkedin: "LinkedIn",
};

type AdAspect = "4:5" | "1:1" | "9:16" | "16:9" | "1.91:1";
/** Formats proposés au client (et le réseau qui les porte). */
const FORMAT_OPTIONS: {
  aspect: AdAspect;
  platform: string;
  fr: string;
  en: string;
}[] = [
  {
    aspect: "4:5",
    platform: "meta_feed",
    fr: "Publication portrait 4:5",
    en: "Portrait post 4:5",
  },
  {
    aspect: "1:1",
    platform: "meta_feed",
    fr: "Publication carrée 1:1",
    en: "Square post 1:1",
  },
  {
    aspect: "9:16",
    platform: "meta_story",
    fr: "Story 9:16",
    en: "Story 9:16",
  },
  {
    aspect: "16:9",
    platform: "linkedin",
    fr: "Paysage 16:9",
    en: "Landscape 16:9",
  },
  {
    aspect: "1.91:1",
    platform: "google_display",
    fr: "Bannière 1.91:1",
    en: "Banner 1.91:1",
  },
];

/** Une à six images : le nombre se vide et se retape (« 3 » après avoir effacé « 2 » donnait 6). */
function NombreDImages({ valeur, poser, ...champ }: { valeur: number; poser: (n: number) => void; id?: string }) {
  return <Input type="number" min={1} max={6} step={1} {...champ} {...useNombreLibre(valeur, (n) => poser(Math.round(n)), 1, 6)} data-testid="ads-count" />;
}

export function AdCreatives() {
  const { id, data } = useProject();
  const t = useT();
  const toast = useToast();
  const budget = useBudgetPct();
  const { data: list, reload } = useApi<{ docs: DocItem[] }>(
    `/api/projects/${id}/ads/docs`,
  );
  const jobs = useActive("ads.v2");
  const [open, setOpen] = useState<string | null>(null);
  // Le dernier format choisi se retrouve ; le nombre d'images, qui fait le prix, repart toujours de deux.
  const [format, garderFormat] = useGarde<AdAspect>("publicites:plusieurs:format", "4:5", FORMAT_OPTIONS.map((f) => f.aspect));
  const [form, setForm] = useState<{
    count: number;
    aspect: AdAspect;
    offer: string;
    audience: string;
  } | null>(null);
  const [angleId, setAngleId] = useCommunicationAngle();
  const [derive, setDerive] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState<{
    estimateMicro: number;
    ready: boolean;
    reason: string | null;
    concepts: number;
  } | null>(null);
  const [quoteKo, setQuoteKo] = useState(false);
  const operation = useRef<string | null>(null);
  useEffect(() => {
    operation.current = null;
  }, [form?.count, form?.aspect, form?.offer, form?.audience, angleId]);
  useEffect(() => {
    if (!form) {
      setQuote(null);
      return;
    }
    let live = true;
    setQuote(null);
    setQuoteKo(false);
    api<any>(`/api/projects/${id}/campaigns/v2`, {
      body: {
        action: "campaign_quote",
        count: form.count,
        platforms: [
          FORMAT_OPTIONS.find((f) => f.aspect === form.aspect)!.platform,
        ],
        aspects: [form.aspect],
      },
    }).then(
      (r) => {
        if (live) setQuote(r);
      },
      () => {
        if (live) setQuoteKo(true);
      },
    );
    return () => {
      live = false;
    };
  }, [id, form?.count, form?.aspect]);
  // Fin d'une génération : la liste se recharge d'elle-même.
  const running = jobs.length > 0;
  const was = useRef(running);
  useEffect(() => {
    if (was.current && !running) reload();
    was.current = running;
  }, [running, reload]);

  const generate = async () => {
    if (!form || !quote?.ready) return;
    setBusy(true);
    try {
      const r = await api<{ jobId: string }>(
        `/api/projects/${id}/campaigns/v2`,
        {
          body: {
            action: "generate",
            angleId,
            operationId:
              operation.current ?? (operation.current = crypto.randomUUID()),
            approvedEstimateMicro: quote.estimateMicro,
            count: form.count,
            platforms: [
              FORMAT_OPTIONS.find((f) => f.aspect === form.aspect)!.platform,
            ],
            aspects: [form.aspect],
            offer: form.offer.trim() || undefined,
            audience: form.audience.trim() || undefined,
          },
        },
      );
      toast(
        "ok",
        t(
          "Création des publicités lancée : elles apparaissent ici dès qu'elles sont prêtes.",
          "Ads are being created: they appear here as soon as they're ready.",
        ),
      );
      setForm(null);
      operation.current = null;
      setBusy(false);
      // Suivi de la tâche : la liste se met à jour dès qu'elle est finie (même si elle a duré moins d'une actualisation).
      for (let i = 0; i < 400; i++) {
        await new Promise((res) => setTimeout(res, 2000));
        const jobs = await api<{
          jobs: { id: string; status: string; error: string | null; message: string | null }[];
        }>(`/api/projects/${id}/jobs?type=ads.v2`);
        const j = jobs.jobs.find((x) => x.id === r.jobId);
        if (
          j &&
          (j.status === "queued" ||
            j.status === "running" ||
            j.status === "paused")
        )
          continue;
        await reload();
        // Annulée, bloquée ou disparue du suivi : elle n'est pas « prête ».
        if (j?.status !== "done")
          toast(
            "bad",
            j?.error ||
              j?.message ||
              t(
                "La création des publicités s'est arrêtée avant la fin.",
                "Creating the ads stopped before the end.",
              ),
          );
        else {
          window.dispatchEvent(new Event("ecs:ad-creations-ready"));
          toast(
            "ok",
            t(
              "Vos publicités sont prêtes : leurs images sont ici, leurs textes à copier dans « Campagnes ».",
              "Your ads are ready: their images are here, their copy to paste is in “Campaigns”.",
            ),
          );
        }
        return;
      }
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Autre format : d'abord un APERÇU (rien n'est créé) ; la copie n'est créée que si le client valide ce format.
  // Même photo et mêmes textes, mise en page recomposée (aucune IA, gratuit) ; modifiable ensuite dans l'éditeur.
  const [preview, setPreview] = useState<{
    docKey: string;
    f: (typeof FORMAT_OPTIONS)[number];
    image: string;
    version:number;operationId:string;
  } | null>(null);
  const reformat = async (
    docKey: string,
    f: (typeof FORMAT_OPTIONS)[number],
  ) => {
    setDerive(docKey);
    try {
      const r = await api<{version:number; preview: { image: string } }>(
        `/api/projects/${id}/ads/docs/${encodeURIComponent(docKey)}`,
        {
          body: {
            action: "preview_reflow",
            platform: f.platform,
            aspect: f.aspect,
          },
        },
      );
      setPreview({ docKey, f, image: r.preview.image,version:r.version,operationId:crypto.randomUUID() });
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setDerive(null);
    }
  };
  const validateFormat = async (edit: boolean) => {
    if (!preview) return;
    setDerive(preview.docKey);
    try {
      const v = await api<{ docKey: string }>(
        `/api/projects/${id}/ads/docs/${encodeURIComponent(preview.docKey)}`,
        {
          body: {
            action: "reflow",expectedVersion:preview.version,operationId:preview.operationId,
            platform: preview.f.platform,
            aspect: preview.f.aspect,
          },
        },
      );
      await reload();
      toast(
        "ok",
        t(
          `Format ${preview.f.aspect} ajouté à vos créations (même photo, sans frais).`,
          `${preview.f.aspect} format added to your creatives (same photo, free).`,
        ),
      );
      setPreview(null);
      if (edit) setOpen(v.docKey);
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setDerive(null);
    }
  };

  const docs = list?.docs ?? [];
  return (
    <section data-testid="ad-creatives" className="@container">
      <SectionTitle
        title={t("Plusieurs publicités d'un coup", "Several ads at once")}
        action={
          <Button
            variant="signal"
            icon={<Sparkles className="size-4" />}
            title={!data?.brand ? t("Créez d'abord votre marque : les publicités reprennent son logo et ses couleurs.", "Create your brand first: ads use its logo and colors.") : !planAllowsAds((data.plan ?? null) as PlanId | null) ? t("Créer des publicités est compris avec les forfaits Développer et Dominer.", "Creating ads is included in the Grow and Dominate plans.") : running ? t("Des publicités sont déjà en préparation : leur avancée s'affiche ci-dessous.", "Ads are already being prepared: their progress shows below.") : undefined}
            disabled={running || !data?.brand || !planAllowsAds((data.plan ?? null) as PlanId | null)}
            onClick={() =>
              setForm({
                count: 2,
                aspect: format,
                offer: "",
                audience: (data?.brand?.audience ?? "").slice(0, 600),
              })
            }
            data-testid="create-ads"
          >
            {t("Créer des publicités", "Create ads")}
          </Button>
        }
      >
        {t(
          "Une idée différente par publicité : son image, et ses textes à copier, réunies dans une campagne prête à lancer. Leur prix vous est dit avant.",
          "A different idea for each ad: its image, and its copy to paste, gathered in a campaign ready to launch. The price is shown first.",
        )}
      </SectionTitle>
      {jobs[0] && <JobProgress job={jobs[0]} className="mb-4" />}
      {docs.length > 0 && (
        <>
        <SectionTitle title={t("Vos publicités à modifier", "Your editable ads")}>
          {t(
            "Changez un mot, une couleur, une photo ou le format : c'est gratuit et vous pouvez toujours revenir en arrière.",
            "Change a word, a color, a photo or the format: it's free and you can always go back.",
          )}
        </SectionTitle>
        <div
          className="grid gap-4 @[26rem]:grid-cols-2 @[54rem]:grid-cols-3"
          data-testid="creatives-list"
        >
          {docs.map((d) => (
            <Card
              key={d.docKey}
              className="flex flex-col overflow-hidden p-0"
              data-testid="creative"
            >
              <button
                type="button"
                onClick={() => setOpen(d.docKey)}
                className="group relative block bg-paper-2"
                style={{
                  aspectRatio:
                    d.width && d.height ? `${d.width} / ${d.height}` : "1 / 1",
                }}
                aria-label={t("Modifier", "Edit")}
              >
                {d.url ? (
                  <img
                    src={`${d.url}?v=${d.version}`}
                    alt={d.title}
                    className="absolute inset-0 size-full object-contain"
                    loading="lazy"
                  />
                ) : (
                  <span className="absolute inset-0 grid place-items-center text-xs text-muted">
                    {t("Aperçu à venir", "Preview pending")}
                  </span>
                )}
                {d.edited && (
                  <span className="absolute left-2 top-2">
                    <Badge tone="ok">{t("Modifiée", "Edited")}</Badge>
                  </span>
                )}
              </button>
              <div className="grid gap-2 p-3">
                <p className="line-clamp-2 text-sm font-medium" title={d.title}>
                  {d.title || "—"}
                </p>
                <p className="text-xs text-muted">
                  {d.platform ? (PLATFORM_LABEL[d.platform] ?? d.platform) : ""}{" "}
                  · {d.aspect}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    icon={<PenLine className="size-3.5" />}
                    onClick={() => setOpen(d.docKey)}
                    data-testid="edit-creative"
                  >
                    {t("Modifier", "Edit")}
                  </Button>
                  <a
                    href={`/api/projects/${id}/ads/docs/${encodeURIComponent(d.docKey)}?export=png`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-2 hover:bg-paper-2"
                    download
                  >
                    <Download className="size-3.5" /> {t("Télécharger", "Download")}
                  </a>
                </div>
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  aria-label={t("Autres formats", "Other formats")}
                >
                  <span className="text-xs text-muted">
                    {t("Autres formats :", "Other formats:")}
                  </span>
                  {FORMAT_OPTIONS.filter((f) => f.aspect !== d.aspect).map(
                    (f) => (
                      <button
                        key={f.aspect}
                        type="button"
                        disabled={derive === d.docKey}
                        onClick={() => reformat(d.docKey, f)}
                        className="rounded-full border border-line px-2 py-0.5 text-xs hover:bg-paper-2 disabled:opacity-50"
                        title={t(
                          `Voir l'aperçu en ${f.fr} (même photo, gratuit)`,
                          `Preview in ${f.en} (same photo, free)`,
                        )}
                        data-testid={`derive-${f.aspect}`}
                      >
                        {f.aspect}
                      </button>
                    ),
                  )}
                </div>
                <StyleGallery
                  projectId={id}
                  docKey={d.docKey}
                  compact
                  onApplied={reload}
                />
                <AnimatePost projectId={id} docKey={d.docKey} compact />
              </div>
            </Card>
          ))}
        </div>
        </>
      )}
      <Modal
        open={!!preview}
        onClose={() => setPreview(null)}
        title={
          preview
            ? t(
                `Aperçu au format ${preview.f.fr}`,
                `Preview in ${preview.f.en}`,
              )
            : ""
        }
      >
        {preview && (
          <div className="grid gap-3" data-testid="format-preview">
            <img
              src={preview.image}
              alt={t("Aperçu du format", "Format preview")}
              className="mx-auto max-h-[60vh] w-auto rounded-lg border border-line object-contain"
            />
            <p className="text-xs text-muted">
              {t(
                "Simple aperçu : rien n'est créé tant que vous ne validez pas. Après validation, vous pourrez la modifier dans l'éditeur autant de fois que vous voulez.",
                "Preview only: nothing is created until you confirm. Once confirmed, you can edit it in the editor as many times as you like.",
              )}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setPreview(null)}
                data-testid="format-cancel"
              >
                {t("Annuler", "Cancel")}
              </Button>
              <Button
                variant="secondary"
                disabled={!!derive}
                onClick={() => validateFormat(true)}
                data-testid="format-validate-edit"
              >
                {t("Valider et modifier", "Confirm and edit")}
              </Button>
              <Button
                disabled={!!derive}
                onClick={() => validateFormat(false)}
                data-testid="format-validate"
              >
                {t("Valider ce format", "Confirm this format")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={t("Créer des publicités", "Create ads")}
      >
        {form && (
          <div className="grid gap-4">
            <CommunicationAngleSelector value={angleId} onChange={setAngleId} />
            <Field
              htmlFor="ads-count"
              label={t(
                "Nombre d'images différentes",
                "Number of different images",
              )}
              hint={t(
                "Une publicité par image, chacune avec sa propre photo et son propre texte.",
                "One ad per image, each with its own photo and copy.",
              )}
            >
              <NombreDImages id="ads-count" valeur={form.count} poser={(count) => setForm((f) => f && { ...f, count })} />
            </Field>
            <Field
              label={t("Format", "Format")}
              hint={t(
                "Chaque image est dessinée pour ce format. Un autre se demande ensuite sur l'image, à un prix dit avant.",
                "Each image is designed for this format. Another one can be requested on the image afterwards, at a price shown first.",
              )}
            >
              <div className="flex flex-wrap gap-2" role="radiogroup">
                {FORMAT_OPTIONS.map((f) => {
                  const on = form.aspect === f.aspect;
                  return (
                    <button
                      key={f.aspect}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => { garderFormat(f.aspect); setForm({ ...form, aspect: f.aspect }); }}
                      className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-ink bg-ink text-paper" : "border-line"}`}
                      data-testid={`ads-format-${f.aspect}`}
                    >
                      {t(f.fr, f.en)}
                    </button>
                  );
                })}
              </div>
            </Field>
            <Field
              label={t("Offre réelle (facultatif)", "Real offer (optional)")}
              hint={t(
                "Sans offre, aucune promotion n'est écrite.",
                "Without an offer, no promotion is written.",
              )}
            >
              <Input
                maxLength={200}
                value={form.offer}
                onChange={(e) => setForm({ ...form, offer: e.target.value })}
                placeholder={t(
                  "ex. Livraison offerte dès 50 €",
                  "e.g. Free shipping over €50",
                )}
              />
            </Field>
            <Field
              label={t(
                "Public visé (facultatif)",
                "Target audience (optional)",
              )}
            >
              <Input
                maxLength={600}
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value })}
              />
            </Field>
            <p className="text-sm">
              {quote?.ready
                ? t(
                    `Coût probable : ${budget.label(quote.estimateMicro)} pour ${quote.concepts} ${quote.concepts > 1 ? "publicités" : "publicité"}.`,
                    `Likely cost: ${budget.label(quote.estimateMicro)} for ${quote.concepts} ad${quote.concepts === 1 ? "" : "s"}.`,
                  )
                : (quote?.reason ??
                  (quoteKo ? t("Le prix n'a pas pu être calculé. Fermez cette fenêtre et réessayez dans un instant.", "The price couldn't be worked out. Close this window and try again shortly.") : t("Calcul du prix…", "Working out the price…")))}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setForm(null)}>
                {t("Annuler", "Cancel")}
              </Button>
              <Button
                onClick={generate}
                disabled={!quote?.ready}
                loading={busy}
                data-testid="confirm-create-ads"
              >
                {t("Créer", "Create")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
      {open && (
        <AdEditor
          projectId={id}
          docKey={open}
          onClose={() => {
            setOpen(null);
            reload();
          }}
        />
      )}
    </section>
  );
}
