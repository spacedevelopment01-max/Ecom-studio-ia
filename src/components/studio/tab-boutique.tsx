"use client";
import { useALEcran } from "./a-l-ecran";
import { useApercu } from "./apercu-qui-arrive";
import { useRouter, useSearchParams } from "next/navigation";
import { TimeInfo } from "../wait-time";
import type { ThemeRecommendationContract } from "@/lib/theme/theme-recommendation";
import type { StoreKindVerdict } from "@/lib/theme/store-kind";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Globe, SlidersHorizontal, FileStack, Crosshair, Replace, Maximize2, Minimize2, PanelTop, Palette, Download, Eye, EyeOff, ExternalLink, History, Image as ImageIcon, Laptop, Layers, Lock, MessageSquare, Monitor, Paperclip, RotateCcw, Send, Smartphone, Sparkles, Tablet, Unlock, Upload, X, Store, Loader2, Plus, Trash2, MoreHorizontal } from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, formatDate, LinkButton, Modal, Select, Spinner, useApi, useQuestion, useToast } from "../ui";
import { useProject } from "./project-context";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { useAdresse } from "./adresse";
import { garder, lireGarde, useGarde } from "./garde";
import { useGestes } from "./gestes";
import { apresLesGestes, cheminSeul, pageToujoursLa, type GesteDuSite } from "./structure-du-site";
import { useCostConfirm } from "./cost-confirm";
import dynamic from "next/dynamic";
// Fenêtres ouvertes à la demande (import, bibliothèque de sections, galerie) : chargées à leur première ouverture.
const ThemeImportModal = dynamic(() => import("./theme-import").then((m) => m.ThemeImportModal), { ssr: false });
const SectionLibrary = dynamic(() => import("./section-library").then((m) => m.SectionLibrary), { ssr: false });
const PagesManager = dynamic(() => import("./pages-manager").then((m) => m.PagesManager), { ssr: false });
const ThemeGallery = dynamic(() => import("./theme-gallery").then((m) => m.ThemeGallery), { ssr: false });
const SitePublication = dynamic(() => import("./site-publication").then((m) => m.SitePublication), { ssr: false });
import { AssetThumb, JobProgress, MediaPicker, useActive, type AssetView } from "./common";
import type { LibraryItem } from "./section-library";
import { SortableList } from "./sortable";
import type { DirectionCard } from "@/lib/theme/directions";
import type { ImportReport } from "@/lib/theme/import";
import { useT } from "../i18n";
import { LayoutPanel, type LayoutChoice, type LayoutSection } from "./layout-panel";
import { SectionSettingsPanel } from "./section-settings";
import { ElementDesigne } from "./element-designe";
import { ContentLangPicker, useContentLang } from "./content-lang";
import { useDansLEcran } from "./dans-l-ecran";
import { deliveryLabel, deliveryTone, isPlatform, platformInfo, PlatformPill, PLATFORM_IDS, type PlatformId } from "./platform-picker";
import type { BusinessType } from "@/lib/project-types";
import { KeptSiteCard, ReproductionBanner, SiteReading } from "./existing-site";
import { useBilling } from "../billing-client";
import { CustomThemeButton, useCustomThemeStatus } from "./custom-theme";
import { useRelecture } from "./publications-commun";
import { FenetreEntreprise } from "./fenetre-entreprise";
import { CustomThemeBoutique, type CustomThemeInfo } from "./custom-theme-boutique";
import { ExportModal } from "./export-modal";
import { SitePasEncore } from "./site-pas-encore";
import { Rate } from "./contenus-commun";
import { SiteEnDessins, type EtatDesDessins } from "./dessins-du-site";

import { ThemeAdaptationPanel } from "./theme-adaptation";

const PREVIEW_SANDBOX = "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals";

type TFn = <T>(fr: T, en: T) => T;

type ThemeData = {
  adaptation?:import("@/lib/theme/client-adaptation").ClientContentPlan|null;
  quality?: { verdict: string; reason: string; checked: boolean } | null;
  /** Attribut « sandbox » des aperçus, fourni par le serveur (Codespaces : avec l'origine). */
  sandbox?: string;
  current: null | {
    versionId: string;
    number: number;
    direction: string;
    language?: "fr" | "en";
    name: string;
    summary: string;
    fingerprint: string;
    structure: { template: string; sections: { id: string; type: string; name: string; disabled: boolean; locked: boolean; heading: string; layout?: LayoutChoice[] }[] }[];
    pages: { handle: string; title: string; template_suffix: string; status?: "draft" | "published" }[];
    products?: { handle: string; title: string; template_suffix: string | null }[];
    product: { handle: string; title: string; price: number | null };
    motion?: { enabled: boolean; intensity: string; parallax: boolean };
    imported?: { name: string; report: ImportReport };
  };
  versions: { id: string; number: number; summary: string; author: string; created_at: number }[];
  messages: { id: string; role: string; content: string; attachments: string[]; selection: any; theme_version_id: string | null; job_id: string | null; created_at: number }[];
  directions: DirectionCard[];
  library: LibraryItem[];
  /** Catégorie du projet et contrat de recommandation (catégorie / thèmes éligibles / justification). */
  storeKind?: StoreKindVerdict;
  recommendation?: ThemeRecommendationContract;
  /** Sections du thème devenues incompatibles avec le thème installé ou la catégorie : signalées, jamais supprimées. */
  incompatible?: { template: string; id: string; type: string; name: string; reason: string }[];
  /** Theme Engine V2 : langage visuel, plan des pages et informations à compléter (absent pour l'ancien moteur). */
  /** Photos libres de droits placées sur le site : signalées au client, remplaçables (aiBlocked : réglage « Pixabay seulement »). */
  stock?: { photos: { file: string; assetId: string; source: string; author: string | null; page: string | null; where: string; thumbUrl: string }[]; aiBlocked: boolean };
  v2?: null | { language: string; site: string; plan: { key: string; title: string; handle: string; url: string; inNav: boolean; complete: boolean; missing: string[] }[]; todo: string[]; languages: { id: string; label: string }[] };
};
type Selection = { template: string; section: string; block?: string; text?: string; tag?: string; type?: string; kind?: string; path?: string; role?: string; src?: string } | null;

/** Noms lisibles des sections, pour la désignation d'un élément dans l'aperçu. */
const SECTION_NAMES: Record<string, string> = {
  "announcement-bar": "Bandeau d'annonce", header: "En-tête", footer: "Pied de page", "hero-split": "Ouverture", "hero-fullbleed": "Ouverture", "hero-editorial": "Ouverture",
  "main-product": "Fiche produit", "featured-product": "Produit en avant", "featured-collection": "Collection", "collection-list": "Collections", "features-grid": "Points forts",
  "image-with-text": "Image et texte", "rich-text": "Texte", faq: "FAQ", newsletter: "Newsletter", marquee: "Texte défilant", "curved-marquee": "Texte défilant", stats: "Chiffres",
  "scroll-story": "Présentation animée", "video-showcase": "Vidéo", "video-reels": "Vidéos", "cta-banner": "Appel à l'action", "before-after": "Avant / après", "gallery-mosaic": "Galerie",
  "horizontal-gallery": "Galerie", "specs-list": "Caractéristiques", "stack-cards": "Cartes", "story-circles": "Stories", timeline: "Étapes", situations: "Situations",
  "product-reviews": "Avis", "product-recommendations": "Recommandations", "main-collection": "Page collection", "main-cart": "Panier", "contact-form": "Contact",
  "immersive-reviews": "Avis", "video-carousel": "Vidéos", "featured-blog": "Blog", countdown: "Compte à rebours", "alternating-content": "Contenus alternés",
};
const SECTION_NAMES_EN: Record<string, string> = {
  "announcement-bar": "Announcement bar", header: "Header", footer: "Footer", "hero-split": "Hero", "hero-fullbleed": "Hero", "hero-editorial": "Hero",
  "main-product": "Product page", "featured-product": "Featured product", "featured-collection": "Collection", "collection-list": "Collections", "features-grid": "Highlights",
  "image-with-text": "Image with text", "rich-text": "Text", faq: "FAQ", newsletter: "Newsletter", marquee: "Scrolling text", "curved-marquee": "Scrolling text", stats: "Key figures",
  "scroll-story": "Animated showcase", "video-showcase": "Video", "video-reels": "Videos", "cta-banner": "Call to action", "before-after": "Before / after", "gallery-mosaic": "Gallery",
  "horizontal-gallery": "Gallery", "specs-list": "Specifications", "stack-cards": "Cards", "story-circles": "Stories", timeline: "Steps", situations: "Use cases",
  "product-reviews": "Reviews", "product-recommendations": "Recommendations", "main-collection": "Collection page", "main-cart": "Cart", "contact-form": "Contact",
  "immersive-reviews": "Reviews", "video-carousel": "Videos", "featured-blog": "Blog", countdown: "Countdown", "alternating-content": "Alternating content",
};
const describeSelection = (s: NonNullable<Selection>, t: TFn, theme?: ThemeData | null) => {
  // Le nom que porte la section dans « Parties de la page » ; un nom technique (« cv-banner ») ne se montre jamais.
  const deLaPage = theme?.library.find((l) => l.type === s.type)?.name ?? theme?.current?.structure.flatMap((x) => x.sections).find((x) => x.id === s.section)?.name;
  const where = t(SECTION_NAMES[s.type ?? ""], SECTION_NAMES_EN[s.type ?? ""]) ?? deLaPage ?? t("Section", "Section");
  const what = s.kind && s.kind !== "Section" ? `${s.kind} · ` : "";
  const quoted = s.text ? `${s.text.replace(/\s+/g, " ").slice(0, 34)}${s.text.length > 34 ? "…" : ""}` : "";
  const text = s.text ? t(` « ${quoted} »`, ` “${quoted}”`) : "";
  return `${what}${where}${text}`;
};

const DESKTOP_W = 1280;
const DEVICES = { desktop: { w: "100%", icon: Monitor, label: "Ordinateur", en: "Desktop" }, tablet: { w: "820px", icon: Tablet, label: "Tablette", en: "Tablet" }, mobile: { w: "390px", icon: Smartphone, label: "Téléphone", en: "Phone" } } as const;
const APPAREILS = Object.keys(DEVICES) as (keyof typeof DEVICES)[];

const SUGGESTIONS: [string, string][] = [
  ["Crée une ambiance plus haut de gamme pour cette boutique.", "Give this store a more premium feel."],
  ["Change le header : logo centré et menu en dessous.", "Change the header: centered logo with the menu below."],
  ["Mets la photo de détail dans la première section.", "Put the detail photo in the first section."],
  ["Ajoute une présentation animée du produit au défilement.", "Add an animated product showcase on scroll."],
  ["Ajoute des lots sur la fiche produit.", "Add bundles to the product page."],
  ["Ajoute la livraison estimée 2 à 4 jours.", "Add estimated delivery in 2 to 4 days."],
  ["Mets le prix dans le bouton d'ajout au panier.", "Show the price in the add-to-cart button."],
  ["Refais cette section dans un style plus élégant.", "Redo this section in a more elegant style."],
  ["Reviens à la version précédente.", "Go back to the previous version."],
];

/** Suggestions pour le site d'une entreprise de services (aucune notion de panier, de fiche produit ou de livraison). */
const SUGGESTIONS_SERVICES: [string, string][] = [
  ["Ajoute une section Tarifs avec mes prestations.", "Add a Pricing section with my services."],
  ["Mets le bouton de rendez-vous plus en avant.", "Make the booking button more prominent."],
  ["Ajoute mes horaires et une carte.", "Add my opening hours and a map."],
  ["Présente l'équipe avec des portraits ronds.", "Show the team with round portraits."],
  ["Ajoute une galerie avant / après de mes réalisations.", "Add a before / after gallery of my work."],
  ["Change le header : logo centré et menu en dessous.", "Change the header: centered logo with the menu below."],
  ["Refais cette section dans un style plus élégant.", "Redo this section in a more elegant style."],
  ["Reviens à la version précédente.", "Go back to the previous version."],
];

// Le courrier appartient au projet. Il doit rester accessible aussi pendant la création
// du thème, pour les sites sur mesure et pour les sites que le client a conservés.
export default function TabBoutique() {
  const { id } = useProject();
  const router = useRouter();
  const query = useSearchParams();
  const demande = query.get("demande");
  const focus = demande && /^[\w-]{1,40}$/.test(demande) ? demande : null;
  const fermer = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("demande");
    url.searchParams.delete("demandes");
    router.replace(url.pathname + url.search + url.hash, { scroll: false });
    router.refresh();
  };
  return (
    <>
      <Boutique />
      <FenetreEntreprise projectId={id} />
      {(focus || query.has("demandes")) && (
        <SitePublication key={id + ":" + (focus ?? "")} open requestsOnly projectId={id} onClose={fermer} focusRequest={focus} />
      )}
    </>
  );
}

function Boutique() {
  const { id, data, reload: reloadProject } = useProject();
  const isServices = data?.business === "services";
  const toast = useToast();
  const demander = useQuestion();
  const t = useT();
  const { data: theme, reload, setData: setTheme, error: erreurTheme } = useApi<ThemeData>(`/api/projects/${id}/theme`);
  // Les textes écrits dans la boutique suivent la langue du thème (sinon celle du projet), sauf choix contraire.
  const cl = useContentLang(undefined, theme?.current?.language);
  const cost = useCostConfirm();
  // Sans forfait (découverte gratuite) : aperçu filigrané « Aperçu », pas d'export ni de publication (bloqués aussi côté serveur).
  const { billing } = useBilling();
  // Forfait du projet (abonnement par projet) ; l'ancien abonnement du compte seulement s'il n'est pas connu.
  const discovery = data && "plan" in data ? !data.plan : !!billing && !billing.plan;
  const chatJobs = useActive(["shop.chat", "shop.build", "shop.direction", "shopify.push", "theme.custom"]);
  // Thème entièrement sur mesure (Dominer) et sections sur mesure (Développer, Dominer) : accès selon le forfait.
  const custom = useCustomThemeStatus(id);
  const agentUi=useAgentUi();
  const [view, setVue] = useState<"chat" | "preview" | "structure">(agentUi?'preview':'chat');
  // « Parties de la page » se garde dans l'adresse, comme les rubriques des autres onglets : recharger la page y ramène.
  const setView = useCallback((v: "chat" | "preview" | "structure") => {
    setVue(v);
    try { if (v === "structure") history.replaceState(null, "", "#parties"); else if (window.location.hash === "#parties") history.replaceState(null, "", window.location.pathname + window.location.search); } catch { /* adresse inchangée */ }
  }, []);
  // Sur téléphone, l'aperçu s'ouvre au format téléphone (lisible et désignable au doigt) ; ailleurs, il garde la taille choisie à la visite d'avant.
  const [petit, setPetit] = useState(false), [appareil, setDevice] = useGarde("boutique:appareil", "desktop", APPAREILS), device = petit ? "mobile" : appareil;
  // Plein écran : l'aperçu couvre tout l'écran (même aperçu, sans rechargement), pour juger la mise en page.
  const [full, setFull] = useState(false);
  // Panneau « Disposition » (en-tête et pied de page), flottant au-dessus de l'aperçu.
  const [layoutOpen, setLayoutOpen] = useState(false);
  // Panneau « Réglages » d'une section (édition manuelle, mêmes opérations que l'IA).
  const [settingsFor, setSettingsFor] = useState<{ template: string; section: string; block?: string; text?: string } | null>(null);
  const [initialDirection,setInitialDirection]=useState<string|null>(null);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);
  useEffect(() => { const mesurer = () => setPetit(window.innerWidth < 640); mesurer(); window.addEventListener("resize", mesurer); return () => window.removeEventListener("resize", mesurer); }, []);
  const [maj, setMaj] = useState(0);
  useEffect(() => { const on = () => { setMaj((n) => n + 1); reload(); }; addEventListener("studio:entreprise-a-jour", on); return () => removeEventListener("studio:entreprise-a-jour", on); }, []);
  const [page, setPage] = useState("/");
  useALEcran("page", page);
  // La page regardée se retrouve à la visite d'après, si elle existe toujours.
  const clePage = `boutique:page:${id}`, pageRetrouvee = useRef(false);
  useEffect(() => {
    if (!theme?.current) return;
    if (!pageRetrouvee.current) {
      pageRetrouvee.current = true;
      const g = lireGarde(clePage);
      if (g && page === "/" && pageToujoursLa(g, theme.current)) return setPage(g);
    }
    garder(clePage, page === "/" ? null : page);
  }, [theme, page, clePage]);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const pickingRef = useRef(false);
  const [selection, setSelection] = useState<Selection>(null);
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState<AssetView[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [stockH, setStockH] = useState(0);
  const [sending, setSending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const sinaPresente = agentUi, { setOpen: ouvrirSina } = useAgentPanel();
  const [exportOpen, setExportOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  // Thème choisi dans la galerie (après la démo) : une fois appliqué, on guide le client vers ce qui manque à SON projet.
  const [chosenTheme, setChosenTheme] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState<null | "upload" | "report">(null);
  const [libTarget, setLibTarget] = useState<{ template: string; index?: number; label: string; replace?: string } | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  // Lien direct « …/boutique?themes » : ouvre la galerie. Seulement pour un site déjà monté avec un thème du Studio, qui continue ainsi ; un nouveau
  // site se dessine puis se construit pour lui (23 décembre 2026 : « tous les nouveaux thèmes des clients seront montés grâce aux images et au codage »).
  useAdresse((q, rubrique) => {
    if (rubrique === "parties") setVue("structure");
    if (!q.has("themes")) return;
    setGalleryOpen(true);
    return ["themes"];
  });
  const [viewVersion, setViewVersion] = useState<string | null>(null);
  // L'aperçu s'arrête au bas de l'écran, quoi qu'il y ait au-dessus (guide, bandeaux) : la carte de l'élément choisi se voit toujours.
  const grille = useRef<HTMLDivElement>(null);
  const [dessus, setDessus] = useState(0);
  // SINA à côté sur un petit ordinateur : l'aperçu et les parties de la page n'ont plus la place d'être côte à côte (le dernier bouton était caché). L'un ou l'autre, comme sur téléphone.
  const [etroit, setEtroit] = useState(false);
  const monte = !!theme?.current;
  useEffect(() => {
    if (!agentUi || !monte) return;
    const mesurer = () => { const g = grille.current; if (g) { setDessus(Math.round(g.getBoundingClientRect().top + window.scrollY)); setEtroit(g.clientWidth < 700); } };
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(document.body);
    window.addEventListener("resize", mesurer);
    return () => { ro.disconnect(); window.removeEventListener("resize", mesurer); };
  }, [agentUi, monte]);
  const iframe = useRef<HTMLIFrameElement>(null), outils = useRef<HTMLDetailsElement>(null);
  // Mode « Ordinateur » : la page est rendue à 1280 px puis réduite, pour voir la vraie mise en page bureau.
  const frameBox = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(0);
  useEffect(() => {
    const el = frameBox.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth - (window.innerWidth >= 640 ? 32 : 0)));
    ro.observe(el);
    return () => ro.disconnect();
  });
  const desktopScale = device === "desktop" && boxW > 0 && boxW < DESKTOP_W ? boxW / DESKTOP_W : 1;
  const scrollY = useRef(0);
  // Dernier chemin chargé dans l'aperçu (pour ne restaurer le défilement que sur la même page).
  const loadedPath = useRef<string | null>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const versionId = viewVersion ?? theme?.current?.versionId ?? null;
  const cleApercu = `${versionId ?? ""}:${device}:${maj}`, apercu = useApercu(cleApercu);
  const src = versionId ? `/preview/${id}/v/${versionId}${page === "/" ? "" : page}` : null;

  // Messages de l'aperçu (désignation, défilement, chargement).
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data;
      // Seulement l'aperçu affiché (cloisonné : origine opaque, on vérifie donc la fenêtre émettrice).
      if (!d || d.source !== "es-preview" || e.source !== iframe.current?.contentWindow) return;
      if (d.type === "selected") {
        setSelection(d.selection);
        setPicking(false);
        // Élément désigné : la carte s'ouvre sur l'aperçu ; la demande part à SINA (il n'y a pas d'autre conversation).
        setFull(false);
        setView(agentUi ? "preview" : "chat");
      }
      if (d.type === "pick-cancel") setPicking(false);
      // Échap tapé dans le site : c'est là qu'est le clavier dès qu'on y a cliqué, et le plein écran ne se quittait plus.
      if (d.type === "echap") setFull(false);
      if (d.type === "ready" && pickingRef.current) iframe.current?.contentWindow?.postMessage({ source: "es-studio", type: "pick", on: true }, "*");
      if (d.type === "scroll") scrollY.current = d.y;
      if (d.type === "loaded") {
        const path = String(d.path).replace(/^\/preview\/[^/]+\/v\/[^/]+/, "") || "/";
        // Position de défilement conservée SEULEMENT quand la même page est rendue à nouveau (réglage, version, panier) ;
        // une autre page (lien du pied de page, menu) s'ouvre en haut, et une ancre va à sa cible.
        const samePage = path === loadedPath.current, hash = Boolean(d.hash);
        loadedPath.current = path;
        if (samePage && !hash) iframe.current?.contentWindow?.postMessage({ source: "es-studio", type: "scroll", y: scrollY.current }, "*");
        else scrollY.current = 0;
        if (pickingRef.current) iframe.current?.contentWindow?.postMessage({ source: "es-studio", type: "pick", on: true }, "*");
        if (path !== cheminSeul(page)) setPage(path);
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [page, agentUi]);
  useEffect(() => {
    pickingRef.current = picking;
    iframe.current?.contentWindow?.postMessage({ source: "es-studio", type: "pick", on: picking }, "*");
  }, [picking]);
  // Nouvelle version → rechargement de l'aperçu en conservant la position.
  const lastVersion = useRef<string | null>(null);
  useEffect(() => {
    if (data?.theme?.versionId && data.theme.versionId !== lastVersion.current) {
      if (lastVersion.current) reload();
      lastVersion.current = data.theme.versionId;
    }
  }, [data?.theme?.versionId, reload]);
  const chatActive = chatJobs.find((j) => j.type === "shop.chat");
  // Une section créée depuis la bibliothèque répond par un message : sans l'ancienne discussion, il se dit ici.
  const dernierLu = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const dernier = theme?.messages.at(-1) ?? null;
    if (!theme) return;
    if (dernierLu.current !== undefined && sinaPresente && dernier && dernier.id !== dernierLu.current && dernier.role !== "user") toast("info", dernier.content.slice(0, 320));
    dernierLu.current = dernier?.id ?? null;
  }, [theme, sinaPresente, toast]);
  const prevActive = useRef(0);
  useEffect(() => {
    if (prevActive.current && !chatJobs.length) reload();
    prevActive.current = chatJobs.length;
  }, [chatJobs.length, reload]);
  useEffect(() => {
    const box = chatEnd.current?.parentElement;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [theme?.messages.length, chatActive?.id]);

  // Image désignée + nouvelle image jointe : la demande « Remplace cette image par celle-ci » est préremplie.
  const addAttachments = (list: AssetView[]) => {
    setAttachments((cur) => [...cur, ...list]);
    if (selection?.kind === "Image" && list.length && !message.trim()) setMessage(t("Remplace cette image par celle-ci", "Replace this image with this one"));
  };

  const send = useCallback(
    async (text?: string) => {
      const msg = (text ?? message).trim();
      if (!msg || sending) return;
      setSending(true);
      try {
        // Une seule porte : la demande part à SINA, avec l'élément désigné et les images jointes ; son fil s'ouvre.
        if (sinaPresente) {
          const ou = selection ? `[Élément désigné dans l'aperçu : ${describeSelection(selection, (fr) => fr, theme)} ; modèle ${selection.template}, section ${selection.section}${selection.block ? `, bloc ${selection.block}` : ""}]` : `[Page affichée : ${pageTemplate(page, theme)}]`;
          const images = attachments.length ? `\n[Images du projet à utiliser : ${attachments.map((a) => `« ${a.name} » (${a.id})`).join(", ")}]` : "";
          const view = await api<{ conversationId: string }>("/api/syna/open", { body: { projectId: id } });
          await api(`/api/syna/${view.conversationId}`, { body: { requestId: crypto.randomUUID(), text: `${ou}${images}\n${msg}`, attachmentIds: [] } });
          setMessage(""); setAttachments([]); setSelection(null);
          ouvrirSina(true); window.dispatchEvent(new CustomEvent("syna:refresh"));
          toast("ok", t("Demande envoyée à SINA. L'aperçu se met à jour dès qu'elle a fini.", "Sent to SINA. The preview updates as soon as she's done."));
          return;
        }
        await api(`/api/projects/${id}/theme/chat`, { body: { message: msg, selection, attachments: attachments.map((a) => a.id), page: pageTemplate(page, theme) }, lang: cl.lang });
        setMessage("");
        setAttachments([]);
        setSelection(null);
        reload();
        reloadProject();
      } catch (e) {
        toast("bad", (e as Error).message);
      } finally {
        setSending(false);
      }
    },
    [message, sending, selection, attachments, id, page, theme, reload, reloadProject, toast, cl.lang, sinaPresente, ouvrirSina, t],
  );

  /** Revenir à une version d'avant : une nouvelle version est créée, rien n'est effacé ; un raté se dit. */
  const [restaure, setRestaure] = useState(false);
  async function restaurer(versionId: string, numero?: number) {
    if (restaure) return;
    setRestaure(true);
    try {
      await api(`/api/projects/${id}/theme/restore`, { body: { versionId } });
      await reload(); // d'abord la version rendue, puis on quitte celle qu'il consultait : l'aperçu ne repasse pas par l'état d'avant
      setViewVersion(null); setHistoryOpen(false); reloadProject();
      toast("ok", numero ? t(`Version ${numero} restaurée.`, `Version ${numero} restored.`) : t("Version restaurée. Celle d'avant reste dans l'historique.", "Version restored. The previous one stays in the history."));
    } catch (e) { toast("bad", (e as Error).message); } finally { setRestaure(false); }
  }

  /** Un geste sur le site : il se voit tout de suite, part à son tour, et le site se relit après le dernier. */
  const { faire } = useGestes(async () => { await reload(); reloadProject(); });
  function ops(list: GesteDuSite[], summary: string) {
    setTheme((v) => (v?.current ? { ...v, current: apresLesGestes(v.current, list) } : v));
    // Il consultait une version d'avant : son changement se fait sur celle d'aujourd'hui, et c'est elle qu'il doit voir.
    setViewVersion(null);
    faire("site", () => api(`/api/projects/${id}/theme/ops`, { body: { ops: list, summary } })).catch((e) => toast("bad", (e as Error).message));
  }

  // Sections de l'en-tête et du pied de page avec leurs choix de disposition (panneau « Disposition »).
  const layoutSections: LayoutSection[] = (theme?.current?.structure ?? [])
    .filter((tp) => tp.template === "group:header" || tp.template === "group:footer" || (!!theme?.v2 && tp.template === pageTemplate(page, theme)))
    .flatMap((tp) => tp.sections.filter((x) => x.layout?.length).map((x) => ({ template: tp.template, id: x.id, type: x.type, name: x.name, locked: x.locked, layout: x.layout })));
  const applyLayout = (sec: LayoutSection, key: string, value: string | boolean, label: string) => ops([{ op: "set_setting", template: sec.template, section: sec.id, key, value }], label);

  /** « Générer » : l'IA crée une section sur mesure à l'endroit choisi ; le résultat arrive dans l'aperçu. */
  async function generateSection(description: string) {
    if (!libTarget) return;
    if (!(await cost.confirm("theme", { localOk: false }))) return;
    try {
      await api(`/api/projects/${id}/theme/chat`, { body: { message: description, page: libTarget.template, generate: { template: libTarget.template, index: libTarget.index } }, lang: cl.lang });
      toast("ok", t("Création de la section en cours : elle apparaîtra dans l'aperçu dans un instant.", "Creating the section: it will appear in the preview shortly."));
      setLibTarget(null);
      reload();
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  }

  /** L'élément désigné n'est plus surligné dans l'aperçu. */
  function deselectionner() {
    setSelection(null);
    iframe.current?.contentWindow?.postMessage({ source: "es-studio", type: "unpick" }, "*");
  }
  /** « Modifier moi-même » : les réglages de l'élément désigné, sans IA et sans dépense. */
  function modifierMoiMeme() {
    if (!selection) return;
    setLayoutOpen(false);
    setSettingsFor({ template: selection.template, section: selection.section, block: selection.block, text: selection.kind === "Section" ? undefined : selection.text });
    setView("structure");
    if (agentUi) deselectionner();
  }

  /** Clic sur une section de la structure : l'aperçu défile jusqu'à elle et la surligne. */
  const [focused, setFocused] = useState<string | null>(null);
  // Menu « … » d'une section ouvert (une seule à la fois).
  const [menuFor, setMenuFor] = useState<string | null>(null);
  // Le menu s'ouvre vers le haut quand la place manque en dessous (bas de la liste, barre d'onglets du téléphone) ;
  // sinon il défile jusqu'à être entièrement visible : aucune entrée ne reste cachée sous un autre élément.
  const menuBox = useRef<HTMLDivElement>(null);
  const [menuUp, setMenuUp] = useState(false);
  useLayoutEffect(() => {
    const box = menuBox.current;
    if (!menuFor || !box) return setMenuUp(false);
    const nav = document.querySelector<HTMLElement>("[data-mobile-nav]");
    const navTop = nav && nav.getClientRects().length ? nav.getBoundingClientRect().top : window.innerHeight;
    // Zone réellement visible : la liste défilante qui contient la ligne (elle rogne le menu), l'écran, la barre d'onglets.
    let scroller = box.parentElement;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const area = scroller?.getBoundingClientRect();
    const top = Math.max(area?.top ?? 0, 0) + 8, bottom = Math.min(area?.bottom ?? window.innerHeight, window.innerHeight, navTop) - 8;
    const row = box.parentElement!.getBoundingClientRect(), h = box.offsetHeight;
    const fitsBelow = row.bottom + 4 + h <= bottom;
    const up = !fitsBelow && row.top - 4 - h >= top;
    setMenuUp(up);
    if (!fitsBelow && !up) requestAnimationFrame(() => menuBox.current?.scrollIntoView({ block: "nearest" }));
  }, [menuFor]);
  function focusSection(sectionId: string, hidden?: boolean) {
    setFocused(sectionId);
    if (hidden) return toast("info", t("Cette section est masquée : réaffichez-la (icône œil) pour la voir dans l'aperçu.", "This section is hidden: show it again (eye icon) to see it in the preview."));
    setView("preview");
    // Sur téléphone l'aperçu vient de s'afficher : on laisse le temps au cadre d'être visible.
    setTimeout(() => iframe.current?.contentWindow?.postMessage({ source: "es-studio", type: "focus", section: sectionId }, "*"), 60);
  }

  async function addSection(type: string) {
    if (!libTarget || adding) return;
    setAdding(type);
    try {
      await api(`/api/projects/${id}/theme/sections`, { body: { type, template: libTarget.template, index: libTarget.index, replace: libTarget.replace }, lang: cl.lang });
      toast("ok", libTarget.replace ? t("Section remplacée : ses titres, textes et images ont été repris.", "Section replaced: its headings, text and images were kept.") : t("Section ajoutée : cliquez dessus dans l'aperçu pour la modifier.", "Section added: click it in the preview to edit it."));
      setLibTarget(null);
      setViewVersion(null);
      reload();
      reloadProject();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setAdding(null);
    }
  }

  // Thème sur mesure monté par SINA (étape 6) : montré ici en grand, avec la désignation d'un élément (consigne du
  // propriétaire du 9 novembre 2026) ; la boutique actuelle reste à un clic.
  const { data: ctInfo, reload: relireSite, loading: chargeSite } = useApi<CustomThemeInfo>(`/api/projects/${id}/custom-theme/info`);
  const [storeView, setStoreView] = useState(false);
  // Son site se dessine d'abord, page par page, puis se construit (23 décembre 2026) : tant qu'il n'est pas construit, l'onglet montre ses dessins.
  const [attendu, setAttendu] = useState<string | null>(null), [pageVoulue, setPageVoulue] = useState<string | null>(null), [auxDessins, setAuxDessins] = useState(false);
  const { data: dessins, reload: relireDessins, loading: chargeDessins } = useApi<EtatDesDessins | null>(`/api/projects/${id}/dessins`, { poll: attendu ? 6000 : undefined });
  const [dessinEnCours] = useActive("syna.dessin"), dessinait = useRef(false);
  useEffect(() => { if (dessinait.current && !dessinEnCours) { relireDessins(); relireSite(); reload(); } dessinait.current = !!dessinEnCours; }, [dessinEnCours, relireDessins, relireSite, reload]);
  // SINA vient de finir quelque chose, même très vite : un dessin prêt s'annonce ici, un site construit s'ouvre.
  useRelecture(() => { relireDessins(); relireSite(); }, /tache-finie/);
  // La page ou la partie qu'il regardait en dessin est construite, ou laissée de côté : il retrouve son site, ouvert à cet endroit.
  useEffect(() => {
    if (dessins?.ajout) return setAttendu(dessins.ajout.cle);
    if (!dessins || !attendu) return;
    if (auxDessins) { setPageVoulue(attendu); setAuxDessins(false); }
    setAttendu(null);
  }, [dessins, attendu, auxDessins]);
  if (ctInfo && !storeView && !auxDessins) return <CustomThemeBoutique projectId={id} pageVoulue={pageVoulue} onShowStore={theme?.current ? () => setStoreView(true) : undefined} dessins={dessins || dessinEnCours ? { ouvrir: () => setAuxDessins(true), neufs: !!dessins && dessins.temps !== "fini" } : null} />;
  if ((ctInfo && auxDessins) || (!ctInfo && !theme?.current && (dessins || dessinEnCours))) return <SiteEnDessins onFermer={ctInfo ? () => setAuxDessins(false) : undefined} />;
  if (!theme && erreurTheme) return <Rate message={erreurTheme} reessayer={reload} />;
  // Tant qu'on ne sait pas si SINA a monté son site, rien ne se montre : l'ancien aperçu s'affichait un instant avant le sien.
  if (!theme || chargeSite || (!theme.current && chargeDessins)) return <div className="grid place-items-center py-24"><Spinner /></div>;
  // « J'ai déjà mon site et mon logo » : site en cours de lecture, conservé tel quel, ou reproduit.
  const site = data?.settings.existingSite;
  if (site && site.status !== "read" && !theme.current) return <div className="mx-auto max-w-3xl"><SiteReading site={site} /></div>;
  if (site?.status === "read" && site.decision === "keep" && !site.newSiteRequested && !theme.current) return <KeptSiteCard site={site} onChanged={reload} />;
  if (!theme.current)
    return (
      <div className="mx-auto max-w-3xl">
        {cost.dialog}
        {site?.status === "read" && site.decision === "reproduce" && <div className="mb-6"><ReproductionBanner site={site} /></div>}
        <ThemeImportModal open={!!importOpen} onClose={() => setImportOpen(null)} projectId={id} onImported={() => { reload(); reloadProject(); }} />
        {chatJobs[0] && <JobProgress job={chatJobs[0]} className="mb-6" />}
        {!!theme.versions.length && <Card className="mb-6 p-5"><p className="font-semibold">{t("Tentatives conservées, à corriger avant utilisation", "Saved attempts, correction needed before use")}</p><p className="mt-2 text-sm text-muted">{t("Aucun thème n'est encore utilisé. Vos brouillons restent visibles ; complétez vos informations, puis relancez la mise en page.", "No theme is in use yet. Your drafts stay visible; complete your information, then restart the layout.")}</p><ul className="mt-3 grid gap-2">{theme.versions.map((v) => <li key={v.id}><a className="underline" href={`/preview/${id}/v/${v.id}`} target="_blank" rel="noreferrer">{t(`Consulter la tentative ${v.number}`, `View attempt ${v.number}`)}</a><p className="text-xs text-muted">{v.summary}</p></li>)}</ul></Card>}
        <SitePasEncore importer={() => setImportOpen("upload")} langue={<ContentLangPicker {...cl} compact />} />
      </div>
    );

  const cur = theme.current;
  const v2Shop = !!theme.v2 && /^shop/.test(theme.v2.site);
  // Site V2 : les pages réellement prévues par le plan (un site de services ou un SaaS n'a ni fiche produit ni panier).
  // Pages ajoutées depuis « Pages » (modèles) et produits ayant leur propre mise en page : aussi dans la liste.
  const draft = (h: string) => cur.pages.find((p) => p.handle === h)?.status === "draft";
  const extraPages = (known: Set<string>) => cur.pages.filter((p) => !known.has(`/pages/${p.handle}`)).map((p) => ({ path: `/pages/${p.handle}`, label: draft(p.handle) ? t(`${p.title} (brouillon)`, `${p.title} (draft)`) : p.title }));
  const ownLayouts = (cur.products ?? []).filter((p) => p.template_suffix && p.handle !== cur.product.handle).map((p) => ({ path: `/products/${p.handle}`, label: t(`Fiche — ${p.title}`, `Product — ${p.title}`) }));
  const pages = theme.v2 ? [
    { path: "/", label: t("Accueil", "Home") },
    ...(v2Shop ? [{ path: `/products/${cur.product.handle}`, label: t("Fiche produit", "Product page") }, ...ownLayouts, { path: "/cart", label: t("Panier", "Cart") }] : []),
    ...theme.v2.plan.filter((p) => !p.handle || cur.pages.some((x) => x.handle === p.handle) || !p.url.startsWith("/pages/")).map((p) => ({ path: p.url, label: p.complete ? (draft(p.handle) ? t(`${p.title} (brouillon)`, `${p.title} (draft)`) : p.title) : t(`${p.title} (à compléter)`, `${p.title} (to complete)`) })),
    ...extraPages(new Set(theme.v2.plan.map((p) => p.url))),
    { path: "/404", label: t("Page 404", "404 page") },
  ] : [
    { path: "/", label: t("Accueil", "Home") },
    // Un site de services ne vend rien en ligne : ni fiche produit, ni collection, ni panier.
    ...(isServices ? [] : [
      { path: `/products/${cur.product.handle}`, label: t("Fiche produit", "Product page") },
      ...ownLayouts,
      { path: "/collections/all", label: t("Collection", "Collection") },
      { path: "/collections", label: t("Catalogue", "Catalog") },
      { path: "/cart", label: t("Panier", "Cart") },
      { path: "/search?q=", label: t("Recherche", "Search") },
    ]),
    ...cur.pages.map((p) => ({ path: `/pages/${p.handle}`, label: p.title })),
    { path: "/404", label: t("Page 404", "404 page") },
  ];

  // Un lien suivi dans l'aperçu mène parfois à une page hors de cette liste (la fiche d'un autre produit) : la liste le dit. Elle montrait « Accueil », et
  // choisir « Accueil » n'y ramenait pas.
  const produitVu = cur.products?.find((p) => `/products/${p.handle}` === cheminSeul(page));
  const affichee = pages.find((p) => cheminSeul(p.path) === cheminSeul(page)) ?? { path: page, label: produitVu ? t(`Fiche — ${produitVu.title}`, `Product — ${produitVu.title}`) : t("Une autre page de votre site", "Another page of your site") };

  const Chat = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {site?.status === "read" && site.decision === "reproduce" && <ReproductionBanner site={site} />}
        {site?.status === "read" && site.decision === "keep" && (
          <div className="rounded-2xl border border-line bg-paper-2 p-3.5 text-[13px] text-ink-2">
            <p>{t(`Votre site actuel (${site.platformLabel}) reste tel quel : ce que vous modifiez ici est une version à part, publiée seulement si vous le décidez.`, `Your current website (${site.platformLabel}) stays as it is: what you edit here is a separate version, published only if you decide so.`)}</p>
            <a href={site.finalUrl ?? site.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-medium text-signal underline underline-offset-2"><ExternalLink className="size-3.5" aria-hidden /> {t("Ouvrir mon site", "Open my website")}</a>
          </div>
        )}
        {theme.messages.length === 0 && (
          <div className="rounded-2xl bg-paper-2 p-4 text-sm text-ink-2">
            <p className="font-medium text-ink">{t("Décrivez ce que vous voulez changer.", "Describe what you want to change.")}</p>
            <p className="mt-1">{t("Désignez un élément dans l'aperçu avec", "Select an element in the preview with")} <Crosshair className="inline size-3.5" /> {t("pour une retouche ciblée, joignez une image ou une capture. Pour changer une image : désignez-la, joignez la nouvelle et envoyez « Remplace cette image par celle-ci ». Chaque modification crée une version restaurable.", "for a targeted edit, or attach an image or screenshot. To change an image: select it, attach the new one and send “Replace this image with this one”. Every change creates a version you can restore.")}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(isServices ? SUGGESTIONS_SERVICES : SUGGESTIONS).map(([fr, en]) => { const s = t(fr, en); return <button key={fr} onClick={() => setMessage(s)} className="rounded-full border border-line bg-card px-3 py-1 text-left text-xs hover:border-ink">{s}</button>; })}
            </div>
          </div>
        )}
        {theme.messages.map((m) => (
          <div key={m.id} className={cx("max-w-[92%] rounded-2xl px-4 py-3 text-sm", m.role === "user" ? "ml-auto bg-ink text-paper" : "bg-card border border-line")}>
            {m.selection && <p className={cx("mb-1.5 text-[11px]", m.role === "user" ? "text-paper/70" : "text-muted")}>↳ {describeSelection(m.selection, t, theme)}</p>}
            <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
            {m.attachments.length > 0 && <p className="mt-1.5 text-[11px] opacity-70">{t(`${m.attachments.length} pièce(s) jointe(s)`, `${m.attachments.length} attachment(s)`)}</p>}
            {m.theme_version_id && <button onClick={() => setViewVersion(m.theme_version_id)} className="mt-2 inline-flex items-center gap-1 text-[11px] text-signal underline underline-offset-2">{t("Voir cette version", "View this version")}</button>}
          </div>
        ))}
        {chatActive && (
          <div className="grid max-w-[92%] gap-1.5 rounded-2xl border border-line bg-card px-4 py-3 text-sm text-muted">
            <span className="flex items-center gap-2"><Loader2 className="size-4 animate-spin text-signal" /> {chatActive.message || t("Le studio travaille…", "The studio is working…")}</span>
            <TimeInfo startedAt={chatActive.startedAt ?? chatActive.createdAt} progress={chatActive.progress} estimate={chatActive.estimate} paused={chatActive.status === "paused"} />
          </div>
        )}
        <div ref={chatEnd} />
      </div>
      <div className="border-t border-line p-3">
        {(selection || attachments.length > 0) && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {selection && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-2xl bg-signal-soft px-3 py-1 text-xs text-signal">
                <Crosshair className="size-3.5 shrink-0" /> <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{describeSelection(selection, t, theme)}</span>
                <button onClick={deselectionner} aria-label={t("Retirer la désignation", "Clear selection")}><X className="size-3.5" /></button>
              </span>
            )}
            {selection?.kind === "Image" && (
              <>
                <button onClick={() => setPickerOpen(true)} className="inline-flex items-center gap-1.5 rounded-full border border-signal px-3 py-1 text-xs text-signal hover:bg-signal-soft">
                  <Paperclip className="size-3.5" /> {t("Remplacer par une image du projet", "Replace with a project image")}
                </button>
                <button onClick={() => fileInput.current?.click()} className="inline-flex items-center gap-1.5 rounded-full border border-signal px-3 py-1 text-xs text-signal hover:bg-signal-soft">
                  <Upload className="size-3.5" /> {t("Importer la nouvelle image", "Upload the new image")}
                </button>
              </>
            )}
            {selection && (
              <button onClick={modifierMoiMeme} className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-ink px-3 py-1 text-xs text-paper" data-theme-modifier>
                <SlidersHorizontal className="size-3.5" /> {t("Modifier moi-même", "Edit it myself")}
              </button>
            )}
            {selection && selection.kind !== "Section" && (
              <button onClick={() => setSelection({ template: selection.template, section: selection.section, type: selection.type, kind: "Section" })} className="rounded-full border border-line px-3 py-1 text-xs hover:border-ink">
                {t("Toute la section", "Whole section")}
              </button>
            )}
            {attachments.map((a) => (
              <span key={a.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card py-0.5 pl-0.5 pr-2 text-xs">
                <AssetThumb a={a} className="size-6 rounded-full" /> {a.name.slice(0, 18)}
                <button onClick={() => setAttachments(attachments.filter((x) => x.id !== a.id))} aria-label={t("Retirer", "Remove")}><X className="size-3" /></button>
              </span>
            ))}
          </div>
        )}
        <form onSubmit={(e) => (e.preventDefault(), send())} className="flex items-end gap-2">
          <div className="flex gap-1">
            <button type="button" onClick={() => { setPicking(!picking); setView("preview"); }} className={cx("grid size-10 place-items-center rounded-full border", picking ? "border-signal bg-signal text-signal-ink" : "border-line bg-card hover:border-ink")} aria-pressed={picking} title={t("Désigner un élément dans l'aperçu", "Select an element in the preview")}><Crosshair className="size-4" /></button>
            <button type="button" onClick={() => setPickerOpen(true)} className="grid size-10 place-items-center rounded-full border border-line bg-card hover:border-ink" title={t("Joindre une image de la bibliothèque", "Attach an image from the library")}><Paperclip className="size-4" /></button>
            <button type="button" onClick={() => fileInput.current?.click()} className="grid size-10 place-items-center rounded-full border border-line bg-card hover:border-ink" title={t("Importer une image ou une capture", "Upload an image or screenshot")}><Upload className="size-4" /></button>
          </div>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            placeholder={selection ? t("Que faut-il changer sur l'élément désigné ?", "What should change on the selected element?") : t("Ex. « Modifie uniquement ce bouton » …", "E.g. “Only change this button”…")}
            className="min-h-11 min-w-0 flex-1 resize-none rounded-2xl border border-line bg-card px-3 py-2.5 text-sm outline-none focus:border-ink"
            aria-label={t("Votre demande", "Your request")}
          />
          <Button type="submit" variant="signal" size="md" loading={sending} className="size-11 shrink-0 !px-0" aria-label={t("Envoyer", "Send")}><Send className="size-4" /></Button>
        </form>
        <ContentLangPicker {...cl} compact className="mt-2 text-xs" />
        {!data?.ai.llm && <p className="mt-2 text-[11px] text-muted">{t("IA non connectée : commandes simples uniquement (couleur des boutons, texte entre guillemets sur l'élément désigné, remplacer une image désignée par une image jointe, ajouter une FAQ, monter, supprimer, revenir en arrière, changer de direction).", "AI not connected: simple commands only (button color, quoted text on the selected element, replace a selected image with an attached one, add an FAQ, move up, delete, undo, change direction).")}</p>}
      </div>
    </div>
  );

  const Structure = settingsFor ? (
    <SectionSettingsPanel key={`${settingsFor.template}:${settingsFor.section}:${settingsFor.block ?? ""}:${settingsFor.text ?? ""}`} version={theme.current?.versionId ?? ""} projectId={id} target={settingsFor} onClose={() => setSettingsFor(null)} onChanged={() => { setViewVersion(null); reload(); reloadProject(); }} />
  ) : layoutOpen && layoutSections.length > 0 ? (
    <div className="h-full overflow-y-auto p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="font-display text-lg font-semibold">{t("Disposition", "Layout")}</p>
        <button onClick={() => setLayoutOpen(false)} className="inline-flex h-8 items-center gap-1 rounded-full border border-line px-3 text-xs hover:border-ink">{t("← Parties de la page", "← Parts of the page")}</button>
      </div>
      <LayoutPanel sections={layoutSections} onApply={applyLayout} />
    </div>
  ) : (
    <div className="h-full overflow-y-auto p-4">
      {theme.v2 && <V2Panel key={theme.v2.language} v2={theme.v2} busy={!!chatJobs.some((j) => j.type === "shop.build")} onPage={(url) => { setPage(url); setView("preview"); }} onRebuild={async (language) => { if (!(await demander({ titre: t("Refaire la mise en page du site ?", "Redo the site's layout?"), texte: t("Une nouvelle version est créée, gratuitement et sans IA. Vous pourrez revenir à celle d'aujourd'hui.", "A new version is created, free and without AI. You can go back to today's."), bouton: t("Refaire la mise en page", "Redo the layout") }))) return; try { await api(`/api/projects/${id}/theme/build`, { body: { engine: "v2", language }, lang: cl.lang }); toast("ok", t("La nouvelle mise en page est lancée.", "The new layout has started.")); reloadProject(); } catch (e) { toast("bad", (e as Error).message); } }} />}
      {theme.adaptation && <ThemeAdaptationPanel plan={theme.adaptation} projectId={id} versionId={cur.versionId} busy={!!chatJobs.length} onSection={(template,section)=>{setSettingsFor({template,section});}} onRefresh={async()=>{try{await api(`/api/projects/${id}/theme/build`,{body:{direction:cur.direction,useAi:false}});reloadProject();toast("info",t("Reprise locale demandée ; aucune génération payante automatique.","Local resume requested; no automatic paid generation."));}catch(e){toast("bad",(e as Error).message);}}} />}
      {!theme.adaptation && chosenTheme && cur.direction === chosenTheme && !chatJobs.some((j) => j.type === "shop.direction") && <ThemeChosenGuide hidden={cur.structure.filter((tp) => !tp.template.startsWith("group:")).flatMap((tp) => tp.sections.filter((s) => s.disabled).map((s) => ({ page: pages.find((p) => pageTemplate(p.path, theme) === tp.template)?.label ?? tp.template, name: theme.library.find((l) => l.type === s.type)?.name ?? s.name })))} onClose={() => setChosenTheme(null)} />}
      <p className="mb-4 text-xs leading-relaxed text-muted">{t("Glissez les sections par la poignée pour les réordonner. Le « + » entre deux sections en ajoute une à cet endroit.", "Drag sections by their handle to reorder them. The “+” between two sections adds one at that spot.")}</p>
      {cur.structure.filter((tp) => ["group:header", pageTemplate(page, theme), "group:footer"].includes(tp.template)).map((tp) => {
        const isPage = !tp.template.startsWith("group:");
        const insert = (index: number) => setLibTarget({ template: tp.template, index, label: index === 0 ? t("En haut de la page", "At the top of the page") : t(`Après « ${tp.sections[index - 1]?.name ?? ""} »`, `After “${tp.sections[index - 1]?.name ?? ""}”`) });
        const pageLabel = pages.find((p) => pageTemplate(p.path, theme) === tp.template)?.label ?? tp.template;
        return (
          <div key={tp.template} className="mb-5">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-[.16em] text-muted">{tp.template === "group:header" ? t("En-tête", "Header") : tp.template === "group:footer" ? t("Pied de page", "Footer") : t(`Page « ${pageLabel} »`, `“${pageLabel}” page`)}</p>
            <SortableList
              items={tp.sections}
              onMove={(from, to) => ops([{ op: "move_section", template: tp.template, section: tp.sections[from].id, position: { index: to } }], t(`${tp.sections[from].name} déplacée`, `${tp.sections[from].name} moved`))}
              render={(s, i, handle, dragging) => (
                <div>
                  {/* Section masquée : seul le libellé est atténué. Une opacité sur toute la ligne en ferait un
                      contexte d'empilement : son menu passerait alors sous les lignes suivantes et sous le bouton d'ajout. */}
                  <div className={cx("relative flex items-center gap-1.5 rounded-xl border bg-card p-1.5 text-sm", dragging ? "border-signal shadow-soft" : "border-line", menuFor === s.id && "z-40")} data-section-row={s.id} data-hidden={s.disabled || undefined}>
                    {handle}
                    <button type="button" onClick={() => focusSection(s.id, s.disabled)} className={cx("min-w-0 flex-1 rounded-lg px-1.5 py-1 text-left hover:bg-paper-2", focused === s.id && "bg-signal-soft/60", s.disabled && "opacity-60")} title={t("Voir cette section dans l'aperçu", "Show this section in the preview")}>
                      <p className="flex items-center gap-1.5 font-medium leading-snug">
                        <span className="line-clamp-2">{theme.library.find((l) => l.type === s.type)?.name ?? s.name}</span>
                        {s.locked && <Lock className="size-3 shrink-0 text-ok" aria-label={t("Validée", "Approved")} />}
                      </p>
                      {s.disabled ? <p className="text-xs text-muted">{t("Masquée", "Hidden")}</p> : s.heading ? <p className="line-clamp-1 text-xs text-muted">{s.heading.replace(/\[\/?[a-z]\]/g, " ")}</p> : null}
                    </button>
                    {/* Une seule action visible (afficher / masquer) ; les autres sont rangées dans le menu « … », loin d'un clic involontaire. */}
                    <button onClick={() => ops([{ op: "toggle_section", template: tp.template, section: s.id, disabled: !s.disabled }], `${s.name} ${s.disabled ? t("affichée", "shown") : t("masquée", "hidden")}`)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-paper-2" aria-label={s.disabled ? t(`Afficher « ${s.name} »`, `Show “${s.name}”`) : t(`Masquer « ${s.name} »`, `Hide “${s.name}”`)} title={s.disabled ? t("Afficher", "Show") : t("Masquer", "Hide")}>{s.disabled ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
                    <button onClick={() => setMenuFor(menuFor === s.id ? null : s.id)} className={cx("grid size-9 shrink-0 place-items-center rounded-full hover:bg-paper-2", menuFor === s.id && "bg-paper-2")} aria-haspopup="menu" aria-expanded={menuFor === s.id} aria-label={t(`Actions pour « ${s.name} »`, `Actions for “${s.name}”`)}><MoreHorizontal className="size-4" /></button>
                    {menuFor === s.id && (
                      <>
                        <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label={t("Fermer le menu", "Close the menu")} onClick={() => setMenuFor(null)} />
                        <div ref={menuBox} role="menu" className={cx("absolute right-1 z-40 w-60 scroll-my-24 overflow-hidden rounded-xl border border-line bg-card py-1 text-sm shadow-soft lg:scroll-my-2", menuUp ? "bottom-full mb-1" : "top-full mt-1")} onClick={() => setMenuFor(null)}>
                          {(() => {
                            const item = (icon: React.ReactNode, label: string, run: () => void, opts: { disabled?: boolean; danger?: boolean } = {}) => (
                              <button role="menuitem" disabled={opts.disabled} onClick={run} className={cx("flex w-full items-center gap-2.5 px-3 py-2.5 text-left hover:bg-paper-2 disabled:opacity-40", opts.danger && "text-bad")}>{icon}{label}</button>
                            );
                            return (
                              <>
                                {item(<ArrowUp className="size-4" />, t("Monter", "Move up"), () => ops([{ op: "move_section", template: tp.template, section: s.id, position: { index: Math.max(0, i - 1) } }], t(`${s.name} remontée`, `${s.name} moved up`)), { disabled: i === 0 })}
                                {item(<ArrowDown className="size-4" />, t("Descendre", "Move down"), () => ops([{ op: "move_section", template: tp.template, section: s.id, position: { index: i + 1 } }], t(`${s.name} descendue`, `${s.name} moved down`)), { disabled: i === tp.sections.length - 1 })}
                                {item(<SlidersHorizontal className="size-4" />, t("Modifier les réglages", "Edit settings"), () => { setLayoutOpen(false); setSettingsFor({ template: tp.template, section: s.id }); if (window.innerWidth < 1024) setView("structure"); })}
                                {(!isPage || theme.v2) && s.layout?.length ? item(<PanelTop className="size-4" />, t("Choisir la disposition", "Choose the layout"), () => setLayoutOpen(true)) : null}
                                {item(s.locked ? <Unlock className="size-4" /> : <Lock className="size-4" />, s.locked ? t("Déverrouiller", "Unlock") : t("Valider et verrouiller", "Approve and lock"), () => ops([{ op: "lock", template: tp.template, section: s.id, locked: !s.locked }], `${s.name} ${s.locked ? t("déverrouillée", "unlocked") : t("validée", "approved")}`))}
                                {isPage && !s.type.startsWith("main-") && item(<Copy className="size-4" />, t("Dupliquer", "Duplicate"), () => ops([{ op: "duplicate_section", template: tp.template, section: s.id }], t(`${s.name} dupliquée`, `${s.name} duplicated`)))}
                                {isPage && !s.type.startsWith("main-") && item(<Replace className="size-4" />, t("Remplacer par une autre section", "Replace with another section"), () => setLibTarget({ template: tp.template, label: t(`Remplacer « ${s.name} » (titres, textes et images repris)`, `Replace “${s.name}” (headings, text and images kept)`), replace: s.id }))}
                                {isPage && <div className="my-1 border-t border-line" />}
                                {isPage && item(<Trash2 className="size-4" />, t("Supprimer la section", "Delete section"), async () => { if (await demander({ titre: t(`Supprimer la section « ${s.name} » ?`, `Delete the “${s.name}” section?`), texte: t("Vous pourrez revenir à la version précédente.", "You can go back to the previous version."), bouton: t("Supprimer", "Delete"), danger: true })) ops([{ op: "remove_section", template: tp.template, section: s.id }], t(`${s.name} supprimée`, `${s.name} deleted`)); }, { danger: true })}
                              </>
                            );
                          })()}
                        </div>
                      </>
                    )}
                  </div>
                  {isPage && !dragging && (
                    <button onClick={() => insert(i + 1)} className="group -my-1 flex h-4 w-full items-center gap-2 px-3 text-signal opacity-60 hover:opacity-100 focus-visible:opacity-100" aria-label={t(`Ajouter une section après « ${s.name} »`, `Add a section after “${s.name}”`)}>
                      <span className="h-px flex-1 bg-current opacity-30" /><Plus className="size-3.5" /><span className="h-px flex-1 bg-current opacity-30" />
                    </button>
                  )}
                </div>
              )}
            />
            {isPage && (
              <button onClick={() => setLibTarget({ template: tp.template, label: t("En bas de la page", "At the bottom of the page") })} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-signal/50 bg-signal-soft/40 py-3 text-sm font-medium text-signal hover:border-signal">
                <Plus className="size-4" /> {t("Ajouter une section", "Add a section")}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  const Designer = (
    <button onClick={() => { if (!picking) setView("preview"); setPicking(!picking); }} className={cx("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs", picking ? "border-signal bg-signal text-signal-ink" : agentUi ? "border-ink bg-ink text-paper" : "border-line bg-card")} aria-pressed={picking} data-designer><Crosshair className="size-3.5" aria-hidden /> {picking ? t("Cliquez sur un élément du site", "Click an element of the site") : agentUi ? t("Modifier", "Edit") : t("Désigner", "Select")}</button>
  );
  const SecondaryTools = (<>
        {!agentUi && Designer}
        {cur.motion && <AnimationsMenu motion={cur.motion} dansLesOutils={agentUi} onReplay={() => { outils.current?.removeAttribute("open"); iframe.current?.contentWindow?.postMessage({ source: "es-studio", type: "replay" }, "*"); }} onSet={(key, value, label) => ops([{ op: "set_global", key, value }], label)} />}
{!full && (
          <>
{layoutSections.length > 0 && (
            <button onClick={() => { const open = !layoutOpen; setLayoutOpen(open); if (open && window.innerWidth < 1024) setView("structure"); }} className={cx("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs", layoutOpen ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")} aria-pressed={layoutOpen} aria-controls="layout-panel" data-layout-open>
              <PanelTop className="size-3.5" /> {theme.v2 ? t("Disposition", "Layout") : t("En-tête et pied de page", "Header & footer")}
            </button>
          )}
<button onClick={() => setLibTarget({ template: pageTemplate(page, theme), label: t("En bas de la page", "At the bottom of the page") })} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs hover:border-ink"><Plus className="size-3.5" /> {t("Section", "Section")}</button>
                <button onClick={() => setGalleryOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-signal px-3.5 text-xs font-semibold text-signal-ink"><Palette className="size-3.5" /> {t("Thèmes", "Themes")}</button>
                <CustomThemeButton projectId={id} status={custom.data} reload={custom.reload} onDone={() => (reload(), reloadProject())} />
                <button onClick={() => setImportOpen("upload")} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs hover:border-ink" title={t("Importer le thème de votre boutique Shopify", "Import your Shopify store theme")}><Upload className="size-3.5" /> {t("Importer mon thème", "Import my theme")}</button>
                {cur.imported && <button onClick={() => setImportOpen("report")} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-signal/40 bg-signal-soft px-3 text-xs text-signal" title={t("Analyse de votre thème importé", "Analysis of your imported theme")}><Layers className="size-3.5" /> {cur.imported.name} · {t("analyse", "analysis")}</button>}
          </>
        )}
  </>);

  const Preview = (
    <div className="relative flex h-full min-h-0 flex-col">
      {layoutOpen && !full && layoutSections.length > 0 && (
        <div id="layout-panel" className="absolute right-3 top-[3.75rem] z-30 hidden max-h-[calc(100%-4.5rem)] w-[min(400px,calc(100%-1.5rem))] overflow-y-auto rounded-2xl border border-line bg-card p-4 shadow-soft lg:block xl:hidden" role="dialog" aria-label={t("Disposition de l'en-tête et du pied de page", "Header and footer layout")}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="font-display text-lg font-semibold">{t("Disposition", "Layout")}</p>
            <button onClick={() => setLayoutOpen(false)} className="grid size-8 place-items-center rounded-full border border-line hover:border-ink" aria-label={t("Fermer", "Close")}><X className="size-4" /></button>
          </div>
          <LayoutPanel sections={layoutSections} onApply={applyLayout} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line px-2.5 py-1 sm:gap-y-2 sm:p-2.5" data-preview-toolbar>
        <div className="w-36 shrink-0 sm:w-44">
          <Select value={affichee.path} onChange={(e) => setPage(e.target.value)} className="h-9 text-sm" aria-label={t("Page affichée", "Page shown")}>
            {(pages.includes(affichee) ? pages : [...pages, affichee]).map((p) => <option key={p.path} value={p.path}>{p.label}</option>)}
          </Select>
        </div>
        {ctInfo && <button onClick={() => setStoreView(false)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink bg-ink px-3 text-xs text-paper" data-show-custom-theme><Sparkles className="size-3.5" /> {t("Thème sur mesure", "Custom theme")}</button>}
        <button onClick={() => dispatchEvent(new CustomEvent("studio:entreprise"))} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs hover:border-ink" data-entreprise>{t("Votre entreprise", "Your business")}</button>
        {!cur.imported && <button onClick={() => setPagesOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs hover:border-ink" data-pages-manager><FileStack className="size-3.5" /> {t("Pages", "Pages")}</button>}
        <div className="flex rounded-full border border-line bg-card p-0.5 max-sm:hidden" role="group" aria-label={t("Appareil", "Device")}>
          {(Object.keys(DEVICES) as (keyof typeof DEVICES)[]).map((d) => {
            const I = DEVICES[d].icon;
            return <button key={d} onClick={() => setDevice(d)} className={cx("grid h-8 w-9 place-items-center rounded-full", device === d && "bg-ink text-paper")} aria-pressed={device === d} title={t(DEVICES[d].label, DEVICES[d].en)}><I className="size-4" /></button>;
          })}
        </div>
        <button onClick={() => setFull(!full)} className={cx("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs", full ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")} aria-pressed={full} title={full ? t("Quitter le plein écran (Échap)", "Exit full screen (Esc)") : t("Voir le thème en plein écran", "View the theme full screen")} data-preview-full>
          {full ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />} <span className={cx(!full && "max-sm:sr-only")}>{full ? t("Quitter", "Exit") : t("Plein écran", "Full screen")}</span>
        </button>
        {agentUi && !full && Designer}
        {agentUi?<details ref={outils} className="relative" data-site-tools><summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs"><SlidersHorizontal className="size-3.5"/>{t("Outils du site", "Website tools")}</summary><div className="fixed inset-x-3 top-24 z-[45] flex max-h-[calc(100dvh-8rem)] flex-wrap gap-2 overflow-y-auto rounded-2xl border border-line bg-card p-3 shadow-soft xl:absolute xl:inset-x-auto xl:left-0 xl:top-full xl:mt-2 xl:w-[440px]" onClick={(event) => { const x = event.target as HTMLElement; if (x.closest("button") && !x.closest("[data-animations]")) event.currentTarget.closest("details")?.removeAttribute("open"); }}>{SecondaryTools}<button type="button" className="min-h-9 rounded-full border border-line px-3 text-xs" onClick={event=>event.currentTarget.closest("details")?.removeAttribute("open")}>{t("Fermer les outils", "Close tools")}</button></div></details>:SecondaryTools}
        <div className={cx("ml-auto flex items-center gap-1.5", full && "hidden")}>
          <Badge tone={viewVersion ? "warn" : "neutral"}>v{theme.versions.find((v) => v.id === versionId)?.number ?? cur.number}{viewVersion ? t(" (consultation)", " (viewing)") : ""}</Badge>
          <button onClick={() => setHistoryOpen(true)} className="grid size-9 place-items-center rounded-full border border-line bg-card" title={t("Versions", "Versions")}><History className="size-4" /></button>
          {data && <PlatformPill projectId={id} platform={data.project.platform} business={data.business} onChanged={reloadProject} />}
          {discovery ? (
            <a href="/studio/compte#forfaits" className="plan-sparkle inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-signal px-3 text-xs font-semibold text-signal-ink"><Lock className="size-3.5" aria-hidden /> {t("Choisir un forfait pour publier", "Choose a plan to publish")}</a>
          ) : (
            <>
            {isServices && <button onClick={() => setPublishOpen(true)} className="grid size-9 place-items-center rounded-full border border-line bg-card" title={t("Publier votre site", "Publish your site")} data-open-site-publication><Globe className="size-4" aria-hidden /><span className="sr-only">{t("Publier votre site", "Publish your site")}</span></button>}
            <button onClick={() => setExportOpen(true)} className="grid size-9 place-items-center rounded-full border border-line bg-card" title={data && isPlatform(data.project.platform) ? t(`Installer sur ${platformInfo(data.project.platform, data.business, t).short}`, `Install on ${platformInfo(data.project.platform, data.business, t).short}`) : t("Installer votre site", "Install your site")}><Download className="size-4" aria-hidden /><span className="sr-only">{t("Installer votre site", "Install your site")}</span></button>
            </>
          )}
          {src && !discovery && <a href={src} target="_blank" rel="noreferrer" className="grid size-9 place-items-center rounded-full border border-line bg-card" title={t("Ouvrir dans un onglet", "Open in a new tab")}><ExternalLink className="size-4" /></a>}
        </div>
      </div>
      {viewVersion && (
        <div className="flex items-center justify-between gap-3 bg-warn-soft px-4 py-2 text-xs text-warn">
          <span>{t("Vous consultez une version précédente.", "You are viewing a previous version.")}</span>
          <span className="flex gap-2">
            <button className="underline" onClick={() => setViewVersion(null)}>{t("Revenir à la version actuelle", "Back to the current version")}</button>
            <button className="font-semibold underline disabled:opacity-50" disabled={restaure} onClick={() => void restaurer(viewVersion)}>{t("Restaurer celle-ci", "Restore this one")}</button>
          </span>
        </div>
      )}
      <div ref={frameBox} className="relative flex-1 overflow-hidden bg-paper-2 p-0 sm:p-4">
        {/* L'aperçu n'est créé qu'une fois la largeur mesurée : sinon l'iframe est recréée (double chargement). */}
        {/* Une seule enveloppe, quel que soit l'agrandissement : franchir le seuil (ouvrir ou replier SINA en Plein cadre)
            ne recrée jamais l'iframe — pas de rechargement, de page blanche ni de défilement perdu (#301). Changer de format
            (ordinateur / tablette / téléphone) la recrée volontairement : la page est rechargée à la bonne largeur, avec ses
            outils (désignation) initialisés pour ce format. */}
        {src && (device !== "desktop" || boxW !== 0) && (
          <div data-preview-frame className={desktopScale < 1 ? "relative mx-auto overflow-hidden rounded-none bg-paper shadow-soft sm:rounded-2xl" : "contents"} style={desktopScale < 1 ? { width: DESKTOP_W * desktopScale, height: "100%" } : undefined}>
            {apercu.mot}
            <iframe ref={iframe} key={cleApercu} src={src} onLoad={apercu.onLoad} sandbox={theme.sandbox ?? PREVIEW_SANDBOX} title={isServices ? t("Aperçu du site", "Website preview") : t("Aperçu de la boutique", "Store preview")}
              className={desktopScale < 1 ? cx("relative block border-0", apercu.fond) : cx("relative mx-auto block h-full w-full rounded-none border-0 shadow-soft transition-[max-width] duration-500 sm:rounded-2xl", apercu.fond, !agentUi && "min-h-[70dvh]")}
              style={desktopScale < 1 ? { width: DESKTOP_W, height: `${100 / desktopScale}%`, transform: `scale(${desktopScale})`, transformOrigin: "0 0" } : { maxWidth: DEVICES[device].w }} />
          </div>
        )}
        {agentUi && !full && (selection || attachments.length > 0) && (
          <ElementDesigne libelle={selection ? describeSelection(selection, t, theme) : null} image={selection?.kind === "Image"} section={selection?.kind === "Section"} pieces={attachments} message={message} envoi={sending}
            ecrire={setMessage} envoyer={() => void send()} choisirImage={() => setPickerOpen(true)} importerImage={() => fileInput.current?.click()} retirerPiece={(a) => setAttachments(attachments.filter((x) => x.id !== a))}
            modifier={modifierMoiMeme} touteLaSection={() => selection && setSelection({ template: selection.template, section: selection.section, type: selection.type, kind: "Section" })}
            fermer={() => { setAttachments([]); setMessage(""); deselectionner(); }} />
        )}
        {src && discovery && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden" aria-hidden>
            <span className="-rotate-[30deg] select-none whitespace-nowrap font-display text-[clamp(3rem,12vw,9rem)] font-semibold uppercase tracking-[.2em] text-black/[.07] [text-shadow:0_0_1px_rgba(255,255,255,.4)]">{t("Aperçu", "Preview")}</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className={cx("-mx-4 sm:-mx-6 lg:-mx-8",agentUi?"lg:-mb-8":"-my-6")}>
      {theme.quality && theme.quality.verdict !== "FINAL" && <div className="m-3 rounded-xl border border-line bg-paper-2 p-3 text-sm"><p className="font-medium">{t("Votre site est prêt à être relu", "Your site is ready to review")}</p><p className="mt-1 text-muted">{theme.quality.reason}</p></div>}
      {chatJobs.filter((j) => agentUi || j.type !== "shop.chat").map((j) => <JobProgress key={j.id} job={j} className="m-4" />)}
      {/* Photos libres de droits sur le site : toujours visibles (ordinateur et téléphone), jamais en silence. */}
      {!!theme.stock?.photos.length && <StockStrip stock={theme.stock} projectId={id} onReplaced={() => (setViewVersion(null), reload(), reloadProject())} onHeight={setStockH} />}
      {/* L'aperçu ou les parties de la page. La conversation est celle de SINA : l'ancienne discussion n'existe que sans elle. */}
      <div className={cx('flex gap-1 border-b border-line bg-paper p-2',!agentUi&&'lg:hidden')} role="tablist" aria-label={t('Outils et aperçu du site','Website tools and preview')}>
        {[...(agentUi ? [] : [["chat", MessageSquare, t("Discussion", "Chat")]]), ["preview", Laptop, t("Aperçu", "Preview")], ["structure", Layers, t("Parties de la page", "Page parts")]].map(([k, I, l]: any) => (
          <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={cx("flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm", agentUi && "lg:flex-none lg:px-5", view === k ? "bg-ink text-paper" : "text-ink-2")}><I className="size-4" /> {l}</button>
        ))}
      </div>
      {/* Hauteur du bandeau des photos libres déduite : la zone de saisie reste visible (téléphone compris). */}
      <div ref={grille} className={cx('grid grid-cols-1',agentUi&&dessus?'h-[max(26rem,calc(100dvh-var(--dessus)-4.75rem))] lg:h-[max(30rem,calc(100dvh-var(--dessus)))]':'h-[calc(100dvh-9.5rem-var(--stock-h,0px))] lg:h-[calc(100dvh-4rem-var(--stock-h,0px))]',agentUi?(view==='structure'&&!etroit?'lg:grid-cols-[minmax(0,1fr)_320px]':'lg:grid-cols-1'):'lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)_320px]')} style={{ "--stock-h": `${theme.stock?.photos.length ? stockH : 0}px`, "--dessus": `${dessus}px` } as React.CSSProperties}>
        {!agentUi && <section className={cx("min-h-0 border-r border-line bg-paper", view !== "chat" && "hidden lg:block")} aria-label={t("Discussion", "Chat")}>{Chat}</section>}
        <section className={cx("min-h-0", full ? "fixed inset-0 z-[80] bg-paper" : view !== "preview" && (etroit ? "hidden" : "hidden lg:block"))} aria-label={t("Aperçu", "Preview")} aria-modal={full || undefined} role={full ? "dialog" : undefined}>{Preview}</section>
        <section className={cx("min-h-0 border-l border-line bg-paper", view !== "structure" ? agentUi?'hidden':"hidden xl:block" : "")} aria-label={t("Structure", "Structure")}>{Structure}</section>
      </div>
      <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" aria-label={t("Importer une image", "Upload an image")}
        onChange={async (e) => {
          const fd = new FormData();
          Array.from(e.target.files ?? []).forEach((f) => fd.append("files", f));
          fd.append("role", "reference");
          try {
            const r = await api<{ assets: AssetView[] }>(`/api/projects/${id}/files`, { form: fd });
            addAttachments(r.assets);
          } catch (err) {
            toast("bad", (err as Error).message);
          }
          e.target.value = "";
        }} />
      <MediaPicker open={pickerOpen} onClose={() => setPickerOpen(false)} multiple kinds={["image", "video", "logo"]} onPick={(a) => addAttachments(a)} />
      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title={isServices ? t("Versions du site", "Website versions") : t("Versions de la boutique", "Store versions")}>
        <ul className="grid max-h-[60dvh] gap-2 overflow-y-auto">
          {theme.versions.map((v) => (
            <li key={v.id} className={cx("flex items-start gap-3 rounded-2xl border p-3 text-sm", v.id === cur.versionId ? "border-ink" : "border-line")}>
              <Badge tone={v.author === "ai" ? "info" : v.author === "user" ? "neutral" : "ink"}>v{v.number}</Badge>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2">{v.summary}</p>
                <p className="mt-0.5 text-xs text-muted">{formatDate(v.created_at)} · {v.author === "ai" ? t("IA", "AI") : v.author === "user" ? t("vous", "you") : t("studio", "studio")}</p>
              </div>
              {v.id !== cur.versionId && (
                <div className="flex shrink-0 flex-col gap-1">
                  <Button size="sm" variant="secondary" onClick={() => (setViewVersion(v.id), setHistoryOpen(false), setView("preview"))}>{t("Voir", "View")}</Button>
                  <Button size="sm" variant="ghost" icon={<RotateCcw className="size-3.5" />} loading={restaure} onClick={() => void restaurer(v.id, v.number)}>{t("Restaurer", "Restore")}</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {agentUi && theme.messages.length > 0 && (
          <details className="mt-3 rounded-2xl border border-line p-3 text-sm" data-anciennes-demandes>
            <summary className="cursor-pointer font-medium">{t("Vos anciennes demandes sur ce site", "Your earlier requests on this site")}</summary>
            <ul className="mt-2 grid max-h-[40dvh] gap-2 overflow-y-auto">
              {theme.messages.map((m) => (
                <li key={m.id} className={cx("rounded-xl px-3 py-2", m.role === "user" ? "bg-paper-2" : "border border-line")}>
                  <p className="text-xs text-muted">{m.role === "user" ? t("Vous", "You") : t("Le Studio", "The Studio")} · {formatDate(m.created_at)}</p>
                  <p className="mt-0.5 whitespace-pre-wrap">{m.content}</p>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Modal>
      <ThemeImportModal open={!!importOpen} onClose={() => setImportOpen(null)} projectId={id} onImported={() => { reload(); reloadProject(); }} report={importOpen === "report" ? cur.imported?.report : null} />
      <SectionLibrary open={!!libTarget} onClose={() => setLibTarget(null)} items={theme.library} onPick={addSection} where={libTarget?.label ?? ""} busy={adding} projectId={id} versionId={theme.current.versionId} template={libTarget?.template} aiAvailable={!!data?.ai.llm} onGenerate={generateSection} generateLocked={!!custom.data && !custom.data.sectionsAllowed} sameOrigin={!!theme.sandbox?.includes("allow-same-origin")} onOpenExisting={(type) => { const hit = cur.structure.flatMap((tp) => tp.sections.map((x) => ({ template: tp.template, section: x }))).find((x) => x.section.type === type); setLibTarget(null); if (!hit) return toast("info", t("Ce composant n'est pas présent dans ce thème.", "This component is not present in this theme.")); const target = pages.find((pg) => pageTemplate(pg.path, theme) === hit.template); if (target && !hit.template.startsWith("group:")) setPage(target.path); setLayoutOpen(false); setSettingsFor({ template: hit.template, section: hit.section.id }); setView("structure"); }} />
      <ThemeGallery recommendation={theme.recommendation} onKindChanged={() => reload()} services={isServices} sandbox={theme.sandbox} open={galleryOpen} onClose={() => setGalleryOpen(false)} projectId={id} directions={theme.directions} current={cur.direction} canApply onApplied={(direction) => { setChosenTheme(direction); setView("preview"); reload(); reloadProject(); }} />
      {pagesOpen && <PagesManager open onClose={() => setPagesOpen(false)} projectId={id} sandbox={theme.sandbox} onOpenPage={(path) => (setPage(path), setView("preview"))} onChanged={() => reload()} />}
      {publishOpen && <SitePublication open onClose={() => setPublishOpen(false)} projectId={id} onPage={(path) => { setPublishOpen(false); setPage(path); setView("preview"); }} />}
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} projectId={id} versionId={versionId} fingerprint={cur.fingerprint} platform={data && isPlatform(data.project.platform) ? data.project.platform : "shopify"} business={data?.business ?? "products"} hasProductTemplates={!!cur.products?.some((p) => p.template_suffix)} />
    </div>
  );
}

/**
 * Photos libres de droits (Pixabay…) placées sur le site : le client est toujours prévenu (jamais de bascule
 * silencieuse) et peut remplacer chacune par sa propre photo ou une image IA de sa bibliothèque.
 */
function StockStrip({ stock, projectId, onReplaced, onHeight }: { stock: NonNullable<ThemeData["stock"]>; projectId: string; onReplaced: () => void; onHeight?: (h: number) => void }) {
  const t = useT();
  const toast = useToast();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || !onHeight) return;
    const ro = new ResizeObserver(() => onHeight(el.offsetHeight));
    ro.observe(el);
    return () => (ro.disconnect(), onHeight(0));
  }, [onHeight]);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const n = stock.photos.length;
  const src = [...new Set(stock.photos.map((p) => p.source))].join(", ");
  const replace = async (a: AssetView[]) => {
    const file = target;
    setTarget(null);
    if (!file || !a[0]) return;
    try {
      await api(`/api/projects/${projectId}/theme/replace-photo`, { body: { file, assetId: a[0].id } });
      toast("ok", t("Photo remplacée partout sur le site (nouvelle version, l'ancienne reste restaurable).", "Photo replaced everywhere on the website (new version, the previous one stays restorable)."));
      onReplaced();
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  return (
    <>
    <div ref={box} className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-warn-soft px-4 py-2 text-xs text-warn" data-stock-strip>
      <span className="min-w-0 flex-1">
        {n > 1
          ? t(`${n} photos libres de droits (${src}) sur votre site : ce ne sont pas des images de votre activité.`, `${n} royalty-free photos (${src}) on your website: they are not images of your business.`)
          : t(`1 photo libre de droits (${src}) sur votre site : ce n'est pas une image de votre activité.`, `1 royalty-free photo (${src}) on your website: it is not an image of your business.`)}
      </span>
      <button type="button" className="font-semibold underline" onClick={() => setOpen(true)} data-stock-open>{t("Voir et remplacer", "View and replace")}</button>
    </div>
      <Modal open={open && !target} onClose={() => setOpen(false)} title={t("Photos libres de droits sur votre site", "Royalty-free photos on your website")} wide>
        <p className="text-sm text-ink-2">{t("Ces photos viennent d'une banque d'images libres de droits : elles illustrent votre métier mais ne montrent ni vos réalisations, ni votre équipe, ni vos locaux. Remplacez-les par vos propres photos ou par une image créée par l'IA (onglet Images), puis choisissez-la ici. Ce libellé n'apparaît que dans le studio, jamais sur votre site publié.", "These photos come from a royalty-free image bank: they illustrate your trade but show neither your work, your team nor your premises. Replace them with your own photos or with an AI image (Images tab), then pick it here. This label only appears in the studio, never on your published website.")}</p>
        {stock.aiBlocked && <p className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn" data-stock-ai-blocked>{t("À la création, le studio utilise uniquement des photos Pixabay pour ces emplacements (réglage « Pixabay seulement » actif) : aucune image IA n'a été créée à leur place.", "At creation, the studio only uses Pixabay photos for these spots (\"Pixabay only\" setting on): no AI image was created in their place.")}</p>}
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stock.photos.map((p) => (
            <li key={p.file} className="overflow-hidden rounded-2xl border border-line bg-card" data-stock-photo>
              <div className="relative aspect-[4/3] bg-paper-2">
                <img src={p.thumbUrl} alt={p.where} loading="lazy" className="size-full object-cover" />
                <span className="absolute left-2 top-2 max-w-[calc(100%-1rem)] rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white">{t(`Photo libre de droits (${p.source})`, `Royalty-free photo (${p.source})`)}</span>
              </div>
              <div className="p-3">
                <p className="text-sm font-medium">{p.where}</p>
                <p className="mt-0.5 text-xs text-muted">{t("Pas une image de votre activité", "Not an image of your business")}{p.author ? ` · ${t("auteur", "by")} ${p.author}` : ""}</p>
                <Button size="sm" variant="secondary" className="mt-2" icon={<Replace className="size-3.5" />} onClick={() => setTarget(p.file)} data-stock-replace>{t("Remplacer", "Replace")}</Button>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted"><a className="underline" href={`/studio/${projectId}/images`}>{t("Créer ou importer une image dans l'onglet Images", "Create or upload an image in the Images tab")}</a></p>
      </Modal>
      <MediaPicker open={!!target} onClose={() => setTarget(null)} kinds={["image"]} title={t("Choisir l'image qui la remplace", "Choose the replacement image")} onPick={replace} />
    </>
  );
}

/**
 * Après « Choisir ce thème » : le thème est composé avec les contenus du projet, jamais ceux de la démonstration. Une
 * section sans information du client reste masquée ; on la liste ici pour qu'il la complète puis la réaffiche.
 */
function ThemeChosenGuide({ hidden, onClose }: { hidden: { page: string; name: string }[]; onClose: () => void }) {
  const t = useT();
  return (
    <div className="mb-5 rounded-2xl border border-signal/40 bg-signal/5 p-3.5 text-sm" role="status" data-theme-guide>
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 font-semibold">{t("Thème appliqué avec vos contenus", "Theme applied with your content")}</p>
        <button type="button" onClick={onClose} className="text-xs text-muted underline">{t("Fermer", "Close")}</button>
      </div>
      {hidden.length ? (
        <>
          <p className="mt-1 text-ink-2">{t(`${hidden.length} section${hidden.length > 1 ? "s attendent" : " attend"} vos informations : rien n'est repris de la démonstration, elle${hidden.length > 1 ? "s restent masquées" : " reste masquée"} en attendant. ${hidden.length > 1 ? "Ouvrez leurs réglages, complétez-les" : "Ouvrez ses réglages, complétez-la"} (textes, photos, chiffres réels), puis ${hidden.length > 1 ? "réaffichez-les" : "réaffichez-la"} avec l'œil.`, `${hidden.length} section${hidden.length > 1 ? "s are" : " is"} waiting for your information: nothing is taken from the demo, so ${hidden.length > 1 ? "they stay" : "it stays"} hidden for now. ${hidden.length > 1 ? "Open their settings, fill them in (copy, photos, real figures), then show them again" : "Open its settings, fill it in (copy, photos, real figures), then show it again"} with the eye icon.`)}</p>
          <ul className="mt-2 grid gap-1 text-xs">
            {hidden.slice(0, 8).map((h, i) => <li key={i} className="flex gap-1.5"><span className="text-muted">{h.page} ·</span> <span className="font-medium">{h.name}</span></li>)}
            {hidden.length > 8 && <li className="text-muted">{t(`… et ${hidden.length - 8} autre(s)`, `… and ${hidden.length - 8} more`)}</li>}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-ink-2">{t("Toutes les sections du thème sont remplies avec les contenus de votre projet.", "Every section of the theme is filled with your project's content.")}</p>
      )}
    </div>
  );
}

/** Theme Engine V2 : langage visuel (recomposition gratuite), pages prévues et informations à compléter. */
function V2Panel({ v2, onRebuild, onPage, busy }: { v2: NonNullable<ThemeData["v2"]>; onRebuild: (language: string) => void; onPage: (url: string) => void; busy: boolean }) {
  const t = useT();
  const [lang, setLang] = useState(v2.language);
  return (
    <div className="mb-5 min-w-0 overflow-hidden rounded-2xl border border-line bg-card p-3.5" data-v2-panel>
      <p className="text-[11px] font-medium uppercase tracking-[.16em] text-muted">{t("Pages et style du site", "Website pages and style")}</p>
      <div className="mt-2 flex items-center gap-2">
        <Select value={lang} onChange={(e) => setLang(e.target.value)} className="h-9 min-w-0 flex-1 text-sm" aria-label={t("Langage visuel", "Visual language")} data-v2-language>
          {v2.languages.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </Select>
        <Button size="sm" variant="secondary" loading={busy} disabled={busy} onClick={() => onRebuild(lang)} data-v2-rebuild>{lang === v2.language ? t("Recomposer", "Recompose") : t("Appliquer", "Apply")}</Button>
      </div>
      <p className="mt-1.5 text-[11px] text-muted">{t("Gratuit, sans IA. Vos textes et images sont repris ; une nouvelle version est créée.", "Free, no AI. Your copy and images are kept; a new version is created.")}</p>
      <ul className="mt-3 grid gap-1">
        {v2.plan.map((p) => (
          <li key={p.key} className="min-w-0">
            <button type="button" onClick={() => onPage(p.url)} className="flex w-full min-w-0 items-start gap-2 rounded-lg px-1.5 py-1 text-left text-sm hover:bg-paper-2">
              <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", p.complete ? "bg-ok" : "bg-warn")} aria-hidden />
              <span className="min-w-0 flex-1"><span className="font-medium">{p.title}</span>{!p.inNav && <span className="text-xs text-muted"> · {t("hors menu", "not in menu")}</span>}{!p.complete && <span className="block break-words text-xs text-warn">{t("À compléter : ", "To complete: ")}{p.missing.join(", ")}</span>}</span>
            </button>
          </li>
        ))}
      </ul>
      {v2.todo.length > 0 && <p className="mt-2 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">{t("Informations à fournir : ", "Information to provide: ")}{v2.todo.join(", ")}.</p>}
    </div>
  );
}

function pageTemplate(path: string, theme: ThemeData | null): string {
  if (path === "/" || path === "") return "index";
  if (path.startsWith("/products/")) {
    // Produit avec sa propre mise en page : on modifie celle-ci, pas la fiche commune.
    const h = path.slice(10).split(/[/?#]/)[0];
    const own = theme?.current?.products?.find((p) => p.handle === h)?.template_suffix;
    return own ? `product.${own}` : "product";
  }
  if (path === "/collections") return "list-collections";
  if (path.startsWith("/collections/")) return "collection";
  if (path.startsWith("/cart")) return "cart";
  if (path.startsWith("/search")) return "search";
  const m = path.match(/^\/pages\/([^/?]+)/);
  if (m) {
    const pg = theme?.current?.pages.find((p) => p.handle === m[1]);
    return pg?.template_suffix ? `page.${pg.template_suffix}` : "page";
  }
  return "404";
}


/** Menu « Animations » : rejouer l'aperçu, activer ou non, intensité, parallaxe (réglages du thème, nouvelle version). */
function AnimationsMenu({ motion, dansLesOutils, onReplay, onSet }: { motion?: { enabled: boolean; intensity: string; parallax: boolean }; /** Dans « Outils du site » : il se déplie sur place, le volet couperait un menu flottant. */ dansLesOutils?: boolean; onReplay: () => void; onSet: (key: string, value: unknown, label: string) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), volet = useDansLEcran<HTMLDivElement>(open && !dansLesOutils);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const m = motion ?? { enabled: true, intensity: "normal", parallax: true };
  const chip = (on: boolean) => cx("rounded-full border px-2.5 py-1 text-xs", on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink");
  return (
    <div ref={box} className={cx("relative", dansLesOutils && open && "w-full")} data-animations>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className={cx("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs", open ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}><Sparkles className="size-3.5" /> {t("Animations", "Animations")}</button>
      {open && (
        <div ref={volet} className={cx("grid gap-3 rounded-2xl border border-line bg-card p-4 text-sm", dansLesOutils ? "mt-2 w-full" : "absolute left-0 top-11 z-30 w-72 shadow-soft")}>
          <Button size="sm" onClick={() => { onReplay(); setOpen(false); }} icon={<Sparkles className="size-3.5" />}>{t("Rejouer les animations", "Replay animations")}</Button>
          <p className="-mt-1 text-[11px] text-muted">{t("L'aperçu remonte et défile seul pour montrer chaque apparition.", "The preview scrolls back up and plays through on its own to show each reveal.")}</p>
          <div className="grid gap-1.5">
            <p className="text-xs font-semibold">{t("Animations au défilement", "Scroll animations")}</p>
            <div className="flex gap-1.5">
              <button className={chip(m.enabled)} onClick={() => !m.enabled && onSet("motion_enabled", true, t("Animations au défilement activées", "Scroll animations enabled"))}>{t("Activées", "On")}</button>
              <button className={chip(!m.enabled)} onClick={() => m.enabled && onSet("motion_enabled", false, t("Animations au défilement désactivées", "Scroll animations disabled"))}>{t("Désactivées", "Off")}</button>
            </div>
          </div>
          <div className={cx("grid gap-1.5", !m.enabled && "pointer-events-none opacity-50")}>
            <p className="text-xs font-semibold">{t("Intensité", "Intensity")}</p>
            <div className="flex flex-wrap gap-1.5">
              {([["subtle", t("Discrète", "Subtle")], ["normal", t("Normale", "Normal")], ["expressive", t("Expressive", "Expressive")]] as const).map(([v, l]) => (
                <button key={v} className={chip(m.intensity === v)} onClick={() => m.intensity !== v && onSet("motion_intensity", v, t(`Intensité des animations : ${l.toLowerCase()}`, `Animation intensity: ${l.toLowerCase()}`))}>{l}</button>
              ))}
            </div>
          </div>
          <div className={cx("grid gap-1.5", !m.enabled && "pointer-events-none opacity-50")}>
            <p className="text-xs font-semibold">{t("Effet de profondeur (parallaxe)", "Depth effect (parallax)")}</p>
            <div className="flex gap-1.5">
              <button className={chip(m.parallax)} onClick={() => !m.parallax && onSet("motion_parallax", true, t("Parallaxe activée", "Parallax enabled"))}>{t("Activé", "On")}</button>
              <button className={chip(!m.parallax)} onClick={() => m.parallax && onSet("motion_parallax", false, t("Parallaxe désactivée", "Parallax disabled"))}>{t("Désactivé", "Off")}</button>
            </div>
          </div>
          <p className="text-[11px] text-muted">{t("Chaque réglage crée une version restaurable. Les visiteurs qui ont demandé moins d'animations n'en voient jamais.", "Each setting creates a version you can restore. Visitors who asked for reduced motion never see animations.")}</p>
        </div>
      )}
    </div>
  );
}
