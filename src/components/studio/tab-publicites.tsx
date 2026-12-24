"use client";
/**
 * Onglet Publicités : un sous-menu en tête (il reste lisible quand la conversation de SINA est ouverte à côté).
 * Les visuels PUBLICITAIRES (créations « ad », publicités vidéo, UGC) vivent ici et seulement ici : ils ne sont jamais
 * repris pour une publication organique, et la banque d'images reste neutre. Aucune dépense publicitaire n'est
 * engagée depuis le studio : budget et lancement se règlent dans le gestionnaire de chaque réseau.
 */
import { useEffect, useState } from "react";
import { BarChart3, Clapperboard, Download, FolderOpen, Gauge, ImageIcon, Megaphone, Target } from "lucide-react";
import { Badge, Button, Card, cx, Empty, useApi } from "../ui";
import { useAdresse } from "./adresse";
import { useProject } from "./project-context";
import { useRelecture } from "./publications-commun";
import { StatusBadge, type AssetView } from "./common";
import { AssetViewer } from "./asset-viewer";
import { useT } from "../i18n";
import { AdCreatives } from "./ad-editor/ad-creatives";
import { AiAdCreator } from "./ad-editor/ai-ad-creator";
import { VideoV2Panel } from "./video-v2-panel";
import { GuidedVideo } from "./guided-video";
import { CampaignsPanel, StrategyPanel, type Campaign } from "./ad-campaigns";
import { isAdVisual } from "@/lib/media/bank";
import {planAllowsAds} from '@/lib/plan-entitlements';
import type {PlanId} from '@/lib/plans';

const SECTIONS = [
  ["vue", "Vue d'ensemble", "Overview", Gauge],
  ["image", "Publicité image", "Image ad", ImageIcon],
  ["video", "Publicité vidéo", "Video ad", Clapperboard],
  ["campagnes", "Campagnes", "Campaigns", Megaphone],
  ["strategie", "Plan de test", "Test plan", Target],
  ["bibliotheque", "Tous vos visuels", "All your visuals", FolderOpen],
] as const;
type Section = (typeof SECTIONS)[number][0];
type Genre = "" | "image" | "video";
export default function TabPublicites() {
  const { id,data } = useProject();
  const creationAllowed=planAllowsAds((data?.plan??null) as PlanId|null);
  const t = useT();
  const [section, setSection] = useState<Section>("vue");
  const [newCampaign, setNewCampaign] = useState(false);
  const [genre, setGenre] = useState<Genre>("");
  // Lien direct vers une rubrique (#image, #campagnes…), y compris quand seul le lien change.
  const lire = (h: string) => { if (SECTIONS.some((x) => x[0] === h)) setSection(h as Section); };
  useEffect(() => {
    const read = () => lire(window.location.hash.slice(1));
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  // Un lien suivi depuis cet onglet même (« Ouvrir la campagne » dans la conversation de SINA) change l'adresse sans prévenir la page.
  useAdresse((_reglages, rubrique) => lire(rubrique));
  const go = (x: Section, o: { newCampaign?: boolean; genre?: Genre } = {}) => {
    setNewCampaign(!!o.newCampaign);
    setGenre(o.genre ?? "");
    setSection(x);
    try {
      history.replaceState(null, "", `#${x}`);
    } catch {}
  };
  const { data: files, reload } = useApi<{ assets: AssetView[] }>(`/api/projects/${id}/files?role=ad,video&latest=1`);
  const { data: camps,reload:reloadCampaigns } = useApi<{ campaigns: Campaign[] }>(`/api/projects/${id}/campaigns`);
  useRelecture(() => { void reload(); void reloadCampaigns(); }, /tache-finie/);
  const adVisuals = (files?.assets ?? []).filter((a) => isAdVisual(a) && !(a.fileName ?? a.name).includes("refusee"));
  const counts = { images: adVisuals.filter((a) => a.kind === "image").length, videos: adVisuals.filter((a) => a.kind === "video").length, campaigns: camps?.campaigns.length ?? 0 };
  return (
    <div className="@container mx-auto grid w-full min-w-0 max-w-7xl grid-cols-1 gap-6" data-ads-studio>
      <nav className="flex flex-wrap gap-2" aria-label={t("Rubriques des publicités", "Ad sections")} data-ads-subnav>
        {SECTIONS.map(([key, frl, enl, Icon]) => (
          <button key={key} type="button" data-ads-section={key} aria-current={section === key ? "page" : undefined} onClick={() => go(key)} className={cx("inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm transition", section === key ? "border-ink bg-ink text-paper" : "border-line bg-card text-ink-2 hover:border-ink hover:text-ink")}>
            <Icon className="size-4 shrink-0" aria-hidden />{t(frl, enl)}
          </button>
        ))}
      </nav>
      <div className="grid min-w-0 grid-cols-1 content-start gap-5">
        {!creationAllowed&&<Card className="p-4 text-sm" data-ad-plan-lock>{t('Créer des publicités et préparer des campagnes est compris avec les forfaits Développer et Dominer. Ce que vous avez déjà créé reste à vous, ici.','Creating ads and preparing campaigns is included in the Grow and Dominate plans. What you already made stays yours, here.')} <a href="/studio/compte" className="underline">{t('Voir mon forfait','View my plan')}</a></Card>}
        {section === "vue" && <AdsOverview counts={files && camps ? counts : null} onGo={go} />}
        {section === "strategie" && <AdsStrategy campaigns={camps?.campaigns ?? null} onGo={go} />}
        {section === "image" && (
          <>
            {creationAllowed&&<AiAdCreator />}
            <AdCreatives />
          </>
        )}
        {section === "video" && (
          <>
            <p className="max-w-3xl text-sm text-ink-2">{t("Décrivez votre idée, ou montez gratuitement une vidéo avec vos images dans", "Describe your idea, or make a free video from your images in")} <a className="underline underline-offset-2" href={`/studio/${id}/videos`}>{t("Vidéos", "Videos")}</a>. {t("Si une personne est créée par IA, la vidéo l'écrit dès le début : c'est la loi, la mention ne se retire pas.", "If a person is AI-created, the video says so from the start: it's the law, the notice can't be removed.")}</p>
            {creationAllowed&&<GuidedVideo as="ad" />}
            {creationAllowed&&<details className="mt-5 rounded-xl border border-line p-4"><summary className="cursor-pointer font-medium">{t("Montage avancé de vos médias", "Advanced media editing")}</summary><VideoV2Panel scope="ad" /></details>}
          </>
        )}
        {section === "campagnes" && <CampaignsPanel autoNew={newCampaign} />}
        {section === "bibliotheque" && <AdsLibrary key={genre} genre={genre} assets={files ? adVisuals : null} reload={reload} />}
      </div>
    </div>
  );
}

/** Vue d'ensemble : ce qui existe et les trois gestes, dans l'ordre. */
function AdsOverview({ counts, onGo }: { counts: { images: number; videos: number; campaigns: number } | null; onGo: (s: Section, o?: { newCampaign?: boolean; genre?: Genre }) => void }) {
  const t = useT();
  // Chaque tuile ouvre ce qu'elle compte : « Vidéos » montrait tous les visuels, images d'abord.
  const tiles: [string, number | null, Section, Genre?][] = [
    [t("Images", "Images"), counts?.images ?? null, "bibliotheque", "image"],
    [t("Vidéos", "Videos"), counts?.videos ?? null, "bibliotheque", "video"],
    [t("Campagnes", "Campaigns"), counts?.campaigns ?? null, "campagnes"],
  ];
  const etapes: [string, string, string, () => void][] = [
    [t("Créez vos publicités", "Create your ads"), t("Une image ou une vidéo avec votre vrai produit, votre logo et vos couleurs. Tout se change ensuite, mot par mot.", "An image or video with your real product, logo and colors. Everything can then be changed, word by word."), t("Créer une image", "Create an image"), () => onGo("image")],
    [t("Réunissez-les dans une campagne", "Gather them in a campaign"), t("À qui vous parlez, ce que vous dites, sur quels réseaux.", "Who you're talking to, what you say, on which networks."), t("Préparer une campagne", "Prepare a campaign"), () => onGo("campagnes", { newCampaign: true })],
    [t("Lancez-les vous-même", "Launch them yourself"), t("Un fichier par réseau, avec un mode d'emploi pas à pas. Vous fixez le budget ; le Studio ne dépense jamais rien pour vous.", "One file per network, with a step-by-step guide. You set the budget; the Studio never spends anything for you."), t("Voir mes campagnes", "See my campaigns"), () => onGo("campagnes")],
  ];
  return (
    <div className="grid gap-6" data-ads-overview>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {tiles.map(([label, n, s, genre]) => (
          <button key={label} type="button" onClick={() => onGo(s, { genre })} className="rounded-2xl border border-line bg-card p-3 text-left transition hover:border-ink sm:p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="font-display text-3xl font-semibold">{n ?? "…"}</p>
          </button>
        ))}
      </div>
      <Card className="p-5 sm:p-7">
        <h3 className="font-display text-2xl font-semibold">{t("De l'idée à la publicité diffusée", "From idea to live ad")}</h3>
        <ol className="mt-4 divide-y divide-line">
          {etapes.map(([titre, texte, bouton, go], i) => (
            <li key={titre} className="flex flex-col gap-3 py-4 last:pb-0 @[40rem]:flex-row @[40rem]:items-center">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-paper-2 font-display text-lg font-semibold" aria-hidden>{i + 1}</span>
              <div className="min-w-0 flex-1"><p className="font-medium">{titre}</p><p className="text-sm text-muted">{texte}</p></div>
              <Button variant={i === 0 ? "primary" : "secondary"} size="sm" className="self-start @[40rem]:self-center" onClick={go}>{bouton}</Button>
            </li>
          ))}
        </ol>
      </Card>
      <p className="text-sm text-muted">{t("Vos publicités restent ici : elles ne partent jamais toutes seules dans vos publications de tous les jours.", "Your ads stay here: they never slip into your everyday posts by themselves.")}</p>
    </div>
  );
}

/** Stratégie publicitaire : plans de test des campagnes (audiences, accroches, budget de test, indicateurs). */
function AdsStrategy({ campaigns, onGo }: { campaigns: Campaign[] | null; onGo: (s: Section, o?: { newCampaign?: boolean }) => void }) {
  const t = useT();
  const withPlan = (campaigns ?? []).filter((c) => c.plan.strategy);
  return (
    <div className="grid gap-5" data-ads-strategy>
      <Card className="grid gap-3 p-5 sm:p-7">
        <h3 className="font-display text-xl font-semibold">{t("Savoir ce qui marche, sans gaspiller", "Know what works, without waste")}</h3>
        <p className="text-sm text-muted">{t("Chaque campagne a son plan : à qui parler, quelles phrases essayer, combien de jours attendre et quoi regarder. Rien n'est promis : ce sont vos résultats qui décident.", "Each campaign has its plan: who to talk to, which lines to try, how many days to wait and what to look at. Nothing is promised: your results decide.")}</p>
        <ul className="grid gap-2 text-sm @[40rem]:grid-cols-3">
          <li className="rounded-2xl bg-paper-2 p-3"><span className="font-medium">{t("Tester peu à la fois", "Test one thing at a time")}</span><span className="block text-xs text-muted">{t("changez soit la phrase, soit l'image, soit le public, jamais les trois.", "change either the line, the image or the audience, never all three.")}</span></li>
          <li className="rounded-2xl bg-paper-2 p-3"><span className="font-medium">{t("Budget de test d'abord", "Test budget first")}</span><span className="block text-xs text-muted">{t("un petit budget fixé par vous, puis on garde ce qui marche.", "a small budget you set, then keep what works.")}</span></li>
          <li className="rounded-2xl bg-paper-2 p-3"><span className="font-medium">{t("Mesurer le vrai résultat", "Measure the real result")}</span><span className="block text-xs text-muted">{t("ventes ou demandes reçues, pas seulement les clics.", "sales or enquiries received, not just clicks.")}</span></li>
        </ul>
      </Card>
      {campaigns === null ? null : withPlan.length ? (
        withPlan.map((c) => (
          <div key={c.id} className="grid gap-2">
            <p className="font-display text-lg font-semibold">{c.name}</p>
            <StrategyPanel s={c.plan.strategy!} />
          </div>
        ))
      ) : (
        <Empty title={t("Aucun plan de test pour l'instant", "No test plan yet")} icon={<BarChart3 className="size-5" />} action={<Button onClick={() => onGo("campagnes", { newCampaign: true })}>{t("Préparer une campagne", "Prepare a campaign")}</Button>}>
          {t("Créez une campagne, puis « Proposer les annonces » : son plan de test apparaît ici.", "Create a campaign then \"Draft ads\": the test plan appears here.")}
        </Empty>
      )}
    </div>
  );
}

/** Tous les visuels publicitaires (images et vidéos), séparés de l'organique, prêts à télécharger. */
function AdsLibrary({ assets, reload, genre }: { assets: AssetView[] | null; reload: () => void; genre: Genre }) {
  const t = useT();
  const [viewer, setViewer] = useState<AssetView | null>(null);
  const [kind, setKind] = useState<Genre>(genre);
  // Ce que le client a écarté reste là, mais après le reste.
  const shown = (assets ?? []).filter((a) => !kind || a.kind === kind).sort((a, b) => Number(a.status === "rejected") - Number(b.status === "rejected"));
  return (
    <div className="grid gap-4" data-ads-library>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold">{t("Tous vos visuels", "All your visuals")}</h3>
          <p className="text-sm text-muted">{t("Vos images et vos vidéos de publicité, prêtes à télécharger ou à poser ailleurs.", "Your ad images and videos, ready to download or place elsewhere.")}</p>
        </div>
        <div className="flex gap-1.5" role="group" aria-label={t("Filtrer", "Filter")}>
          {([["", "Tous", "All"], ["image", "Images", "Images"], ["video", "Vidéos", "Videos"]] as const).map(([v, fr, en]) => (
            <button key={v} type="button" aria-pressed={kind === v} onClick={() => setKind(v)} className={cx("rounded-full border px-3 py-1 text-sm", kind === v ? "border-ink bg-ink text-paper" : "border-line bg-card")}>{t(fr, en)}</button>
          ))}
        </div>
      </div>
      {!assets ? <p className="py-8 text-center text-sm text-muted" role="status">{t("Vos visuels arrivent…", "Loading your visuals…")}</p> : shown.length === 0 ? (
        <Empty title={t("Aucun visuel publicitaire", "No ad visuals")} icon={<Megaphone className="size-5" />}>{t("Créez une publicité image ou vidéo : elle arrive ici.", "Create an image or video ad: it lands here.")}</Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 @[26rem]:grid-cols-2 @[54rem]:grid-cols-3">
          {shown.map((a) => (
            <Card key={a.id} className="flex min-w-0 flex-col overflow-hidden">
              <button type="button" onClick={() => setViewer(a)} className="relative block bg-paper-2">
                {a.kind === "video" ? <video src={a.url} poster={a.thumbUrl ?? undefined} preload="none" className="aspect-[4/5] w-full object-contain" /> : <img src={a.thumbUrl ?? a.url} alt={a.name} loading="lazy" className="aspect-[4/5] w-full object-contain" />}
                <span className="absolute left-2 top-2"><StatusBadge status={a.status} /></span>
              </button>
              <div className="flex items-center gap-1.5 p-3">
                {a.meta?.format && <Badge>{a.meta.format}</Badge>}
                <span className="flex-1" />
                <Button size="sm" variant="secondary" onClick={() => setViewer(a)}>{t("Ouvrir", "Open")}</Button>
                <a href={a.downloadUrl} className="grid size-8 shrink-0 place-items-center rounded-full border border-line hover:border-ink" title={t("Télécharger", "Download")} aria-label={t("Télécharger", "Download")}><Download className="size-3.5" /></a>
              </div>
            </Card>
          ))}
        </div>
      )}
      <AssetViewer asset={viewer} onClose={() => setViewer(null)} onChanged={reload} />
    </div>
  );
}
