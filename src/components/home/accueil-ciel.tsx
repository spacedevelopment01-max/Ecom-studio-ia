"use client";
/**
 * L'ACCUEIL AVEC LE CIEL (14 décembre 2026). L'ébauche que le propriétaire a aimée (« Accueil E-COM STUDIO IA »), avec le
 * moteur du ciel du Studio : la scène reste fixe, et le défilement guide la caméra d'étoile en étoile, en sept étapes, avec
 * l'emplacement d'une vidéo par étape, les repères sur le côté et « Passer la visite » ; puis « Chacune est unique. La
 * vôtre aussi. », où la constellation du visiteur naît de son idée ; « Voir sans animation » ; puis les forfaits, les avis
 * (jamais inventés), les questions, la lettre et le pied de page.
 *
 * IDENTIQUE à l'ébauche (demande du propriétaire, 14 décembre 2026 : « Je veux le même accueil que tu l'as fait envoyer à
 * codex, plus jamais tu prend se genre de décision sans mon accord ») : mêmes textes, mêmes liens, même mise en page, mêmes
 * animations. Seul le dessin du ciel est celui du moteur du Studio, avec le même comportement. Rien ne change sans son accord.
 * Vouvoiement partout (15 décembre 2026, « oui vouvoiement partout ») : seul le tutoiement de l'ébauche est passé au vous,
 * sans changer le sens.
 */
import "../studio/ciel/ciel.css";
import "./accueil-ciel.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../ui";
import { formeDe, graine, type Forme } from "@/lib/ciel/forme";
import type { Couleurs, EtatEtoile } from "@/lib/ciel/vue";
import { PLANS } from "@/lib/plans";
import { monterCiel, type Astre, type Camera, type Ciel, type DonneesCiel } from "../studio/ciel/moteur";

type Lang = "fr" | "en";
type T = (fr: string, en: string) => string;

/** Les neuf étoiles d'un projet, dans l'ordre du Studio. */
const ETOILES: [string, string][] = [
  ["Faire connaissance", "Getting to know you"], ["La marque", "The brand"], ["Les angles", "The angles"],
  ["L'activité", "The business"], ["Le site", "The site"], ["La mise en ligne", "Going live"],
  ["La communication", "Communication"], ["La publicité", "Advertising"], ["Dans la durée", "Over time"],
];
const NB = 8;
/** Chapitre → étoile visitée, et nombre d'étoiles allumées à la fin du chapitre (ébauche). */
export const VISITE: (number | null)[] = [null, 0, 1, 2, 4, 6, 7, 8, null];
export const ALLUME = [0, 1, 2, 3, 6, 7, 8, 9, 9];

/** Les sept étapes du voyage (textes de l'ébauche, mot pour mot). */
export const ETAPES_DU_VOYAGE: { titre: [string, string]; texte: [string, string]; video: [string, string] }[] = [
  { titre: ["Elle fait connaissance", "She gets to know you"], texte: ["Vous lui racontez votre métier avec vos mots. Elle pose toutes les questions utiles, une à la fois, et retient tout.", "You tell her about your trade in your own words. She asks every useful question, one at a time, and remembers everything."], video: ["SINA fait connaissance", "SINA gets to know you"] },
  { titre: ["Elle crée votre marque", "She creates your brand"], texte: ["Votre nom, votre logo, vos couleurs, sur une planche de marque complète. Vous choisissez parmi plusieurs propositions.", "Your name, your logo, your colours, on a complete brand board. You choose among several proposals."], video: ["SINA crée une marque", "SINA creates a brand"] },
  { titre: ["Elle trouve vos trois angles", "She finds your three angles"], texte: ["Trois types de clients à séduire, trois façons de leur parler. Elle vous dit lequel elle recommande, et pourquoi.", "Three types of customers to win over, three ways to speak to them. She tells you which one she recommends, and why."], video: ["SINA trouve trois angles", "SINA finds three angles"] },
  { titre: ["Elle monte votre site", "She builds your site"], texte: ["Un site conçu pour votre marque, jamais un modèle : vous cliquez sur n'importe quel détail pour le faire changer. Vous vendez des produits ? Il part sur Shopify, WooCommerce ou PrestaShop. Vous proposez un service ? Votre site reste ici, à votre propre nom de domaine, avec vos rendez-vous et vos devis : tout est déjà relié dans les étoiles.", "A site designed for your brand, never a template: click any detail to have it changed. Selling products? It goes to Shopify, WooCommerce or PrestaShop. Offering a service? Your site stays here, on your own domain name, with your appointments and your quotes: everything is already linked in the stars."], video: ["SINA monte un site", "SINA builds a site"] },
  { titre: ["Elle prépare vos publications", "She prepares your posts"], texte: ["Chaque jour, des publications prêtes, avec de vraies images et votre logo. Vous les publiez d'un geste.", "Every day, posts ready to go, with real images and your logo. You publish them in one tap."], video: ["SINA prépare des publications", "SINA prepares posts"] },
  { titre: ["Elle prépare vos publicités", "She prepares your ads"], texte: ["Des campagnes prêtes à lancer, avec un guide pas à pas. Vous gardez la main sur votre budget.", "Campaigns ready to launch, with a step-by-step guide. You stay in control of your budget."], video: ["SINA prépare une campagne", "SINA prepares a campaign"] },
  { titre: ["Et elle continue", "And she keeps going"], texte: ["Chaque matin, votre journée est prête : les demandes de vos clients, votre publication, votre objectif du mois. SINA reste avec vous.", "Every morning, your day is ready: your customers' requests, your post, your goal for the month. SINA stays with you."], video: ["La journée prête, chaque matin", "Your day, ready every morning"] },
];
const REPERES: [string, string][] = [["L'ouverture", "The opening"], ["Faire connaissance", "Getting to know you"], ["La marque", "The brand"], ["Les angles", "The angles"], ["Le site", "The site"], ["Les publications", "Posts"], ["Les publicités", "Ads"], ["Et après", "What comes next"], ["La vôtre", "Yours"]];

/** Les forfaits de l'ébauche, mot pour mot ; les prix viennent de plans.ts, la seule source des prix. */
export const FORFAITS_DE_L_ACCUEIL = [
  { prix: PLANS.creer.price.month, plan: "creer", lignes: [["2 identités", "2 identities", " de marque proposées", " proposed for your brand"], ["1 publication", "1 post", " en image par jour", " with an image per day"], ["Votre site sur mesure, et SINA chaque jour", "Your made-to-measure site, and SINA every day", "", ""]] },
  { prix: PLANS.vendre.price.month, plan: "vendre", lignes: [["3 identités", "3 identities", " de marque proposées", " proposed for your brand"], ["2 publications", "2 posts", " en image par jour", " with an image per day"], ["3 vidéos", "3 videos", " par mois", " per month"], ["1 campagne", "1 campaign", " de publicité préparée", " prepared for ads"]] },
  { prix: PLANS.dominer.price.month, plan: "dominer", lignes: [["4 identités", "4 identities", " de marque proposées", " proposed for your brand"], ["3 publications", "3 posts", " en image par jour", " with an image per day"], ["6 vidéos", "6 videos", " par mois", " per month"], ["2 campagnes", "2 campaigns", " de publicité préparées", " prepared for ads"]] },
] as const;

/** Les constellations d'exemple autour (inventées pour la démonstration, et dit sur la page). Coordonnées de l'ébauche. */
const EXEMPLES: { nom: [string, string]; x: number; y: number; c: Couleurs }[] = [
  { nom: ["Cosmétiques naturels", "Natural cosmetics"], x: -1450, y: -700, c: ["#FFE9EF", "#EE9DB4", "#B23A62"] }, { nom: ["Mode et accessoires", "Fashion and accessories"], x: 1500, y: 620, c: ["#EDE7FF", "#A48BE8", "#4B2F9E"] },
  { nom: ["Salon de coiffure", "Hair salon"], x: -980, y: 1250, c: ["#FFF1D6", "#E8B65A", "#8A5A12"] }, { nom: ["Agence immobilière", "Estate agency"], x: 1200, y: -1300, c: ["#E3ECFF", "#7CA2E0", "#1F3D7A"] },
  { nom: ["Artisan du bâtiment", "Building craftsman"], x: -2300, y: 420, c: ["#F3E3D3", "#C4834E", "#6B3A17"] }, { nom: ["Restaurant", "Restaurant"], x: 2350, y: -380, c: ["#FBE0D8", "#E0745A", "#7A2516"] },
  { nom: ["Épicerie fine", "Delicatessen"], x: 300, y: 1900, c: ["#FFF4E0", "#E9C27A", "#7A5420"] }, { nom: ["Photographe", "Photographer"], x: -300, y: -1900, c: ["#EEF0F2", "#A9B2BC", "#3B4450"] },
];
const MOI_COULEURS: Couleurs = ["#E8EFD9", "#9DB08A", "#4E5B3C"], BLEU: Couleurs = ["#FFFFFF", "#7C9CFF", "#2F5BEA"], TOI_COULEURS: Couleurs = ["#FFFFFF", "#9DB4FF", "#2F5BEA"];
const TOI = { x: 640, y: -520 };
const NOM_DEMO = "Les Séchées de Margaux";
/** Le projet qu'on voit naître : les neuf branches de l'ébauche (angle en degrés, longueur, taille, petites étoiles). */
const BRANCHES_DE_L_EBAUCHE: [number, number, number, number][] = [[-100, 0.7, 1, 0], [-50, 1, 1.4, 3], [-10, 0.56, 0.9, 1], [26, 0.86, 1, 1], [72, 1.08, 1.5, 2], [114, 0.6, 0.85, 0], [150, 0.95, 1.2, 3], [196, 0.68, 1, 1], [240, 1, 1.25, 2]];
export const FORME_DE_L_EBAUCHE: Forme = BRANCHES_DE_L_EBAUCHE.map(([a, l, s, tw]) => ({ parent: -1, dx: Math.cos((a * Math.PI) / 180) * l, dy: Math.sin((a * Math.PI) / 180) * l, s, tw }));

const lisse = (k: number) => k * k * (3 - 2 * k);
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Les étoiles allumées à un moment du voyage (chapitre et fraction). */
export function allumeesA(chapF: number): number {
  const c = Math.floor(chapF + 0.0001), f = chapF - c;
  return ALLUME[Math.min(NB, c)] + (c < NB && ALLUME[c + 1] > ALLUME[c] && f > 0.55 ? ALLUME[c + 1] - ALLUME[c] : 0);
}

export function AccueilCiel({ lang, essai = false }: { lang: Lang; essai?: boolean }) {
  const t: T = (fr, en) => (lang === "en" ? en : fr);
  const racine = useRef<HTMLDivElement>(null), voyage = useRef<HTMLElement>(null), moteur = useRef<Ciel | null>(null);
  const chapitres = useRef<(HTMLDivElement | null)[]>([]), video = useRef<HTMLDivElement>(null), fil = useRef<SVGLineElement>(null), points = useRef<(HTMLButtonElement | null)[]>([]);
  const [videoN, setVideoN] = useState(1);
  const [idee, setIdee] = useState("");
  const [fixe, setFixe] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const forme = FORME_DE_L_EBAUCHE, nomMoi = useRef<HTMLSpanElement>(null);
  const exemples = useMemo(() => {
    // Chaque exemple a sa forme à lui, jamais trop proche d'une autre.
    return EXEMPLES.map((e) => ({ ...e, forme: formeDe(e.nom[0].toLowerCase()) as Forme }));
  }, []);
  const toi = useMemo(() => { const v = idee.trim(); return v.length > 2 ? { texte: v, forme: formeDe(v.toLowerCase()), t0: performance.now() / 1000 } : null; }, [idee]);
  const etat = useRef({ chapF: 0, allumees: -1, vise: -1, loin: -1, s: 1, toi: null as typeof toi });
  etat.current.toi = toi;

  /** Ce que le ciel montre quand n étoiles sont allumées. */
  const donnees = (n: number, s: number, v: typeof toi): DonneesCiel => {
    // Comme dans l'ébauche : les exemples sont pâles pendant le voyage, puis s'allument à la fin ; la constellation du
    // visiteur n'apparaît qu'à la fin, et naît en 1,6 seconde.
    const chapF = etat.current.chapF, loin = borne((chapF - 7.2) / 0.8, 0, 1), age = v ? borne((performance.now() / 1000 - v.t0) / 1.6, 0, 1) : 1, al = loin > 0.5 ? (loin - 0.5) * 2 : 0;
    const astres: Astre[] = [
      ...exemples.map((e, i): Astre => ({ id: `ex${i}`, type: "ouvert", x: e.x * s, y: e.y * s, couleurs: e.c, forme: e.forme, etats: ETOILES.map(() => "fait") as EtatEtoile[], opacite: 0.25 + 0.75 * loin })),
      v ? { id: "toi", type: "ouvert", x: TOI.x * s, y: TOI.y * s, couleurs: TOI_COULEURS, forme: v.forme, etats: ETOILES.map(() => "fait") as EtatEtoile[], opacite: al * age }
        : { id: "toi", type: "nouveau", x: TOI.x * s, y: TOI.y * s, couleurs: null, forme: formeDe("ta constellation"), etats: ETOILES.map(() => "avenir") as EtatEtoile[], opacite: al },
      { id: "voyage", type: "moi", x: 0, y: 0, couleurs: n >= 2 ? MOI_COULEURS : BLEU, forme, etats: ETOILES.map((_, i) => (i < n ? "fait" : "avenir")) as EtatEtoile[] },
    ];
    return { astres, sina: VISITE[Math.min(NB, Math.round(chapF))] ?? null };
  };

  /** La caméra de chaque chapitre (proportions de l'ébauche, mises à l'échelle de la constellation du moteur). */
  const camChap = (c: number): Camera | null => {
    const m = moteur.current; if (!m) return null;
    const { W, H } = m.mesures(), s = etat.current.s, etroit = W < 860;
    if (c <= 0) return m.viser(0, 0, 0.5 / s, W / 2, H * (etroit ? 0.8 : 0.84));
    if (c >= NB) { const k = (etroit ? 0.075 : 0.13) / s; return m.viser(0, 0, k, W / 2 - 150 * k * s, H * (etroit ? 0.3 : 0.33)); }
    const P = m.point("voyage", VISITE[c]); if (!P) return null;
    return m.viser(P.x, P.y, (etroit ? 1.35 : 1.55) / s, W / 2, H * (etroit ? 0.52 : 0.5));
  };

  useEffect(() => {
    const el = racine.current; if (!el) return;
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const m = monterCiel(el, donnees(0, 1, null), { fond: true, pilote: true, calme });
    moteur.current = m;
    const echelle = () => { const r = m.mesures(); etat.current.s = r.R / (r.etroit ? 120 : 210); };
    echelle(); m.maj(donnees(0, etat.current.s, etat.current.toi));
    const surTaille = () => { echelle(); etat.current.allumees = -1; };
    window.addEventListener("resize", surTaille);
    let boucle = 0, avant = 0;
    const image = (ms: number) => {
      boucle = requestAnimationFrame(image);
      const v = voyage.current; if (!v || v.hidden) return;
      const t = ms / 1000, dt = Math.min(0.1, t - avant); avant = t;
      const haut = v.offsetHeight - innerHeight, p = borne((scrollY - v.offsetTop) / Math.max(1, haut), 0, 1);
      const e = etat.current, cibleC = p * NB;
      e.chapF += (cibleC - e.chapF) * (calme ? 1 : 1 - Math.exp(-dt * 6));
      const chapF = e.chapF, c0 = Math.floor(chapF), f0 = chapF - c0, k = lisse(borne((f0 - 0.1) / 0.8, 0, 1));
      const A = camChap(c0), B = camChap(Math.min(NB, c0 + 1));
      const cam = A && B ? { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k, k: Math.exp(Math.log(A.k) + (Math.log(B.k) - Math.log(A.k)) * k), r: 0 } : null;
      if (cam) m.poser(cam);
      const n = allumeesA(chapF), vise = VISITE[Math.round(chapF)] ?? -1, loin = Math.round(borne((chapF - 7.2) / 0.8, 0, 1) * 50), nait = !!e.toi && performance.now() / 1000 - e.toi.t0 < 1.7;
      if (n !== e.allumees || vise !== e.vise || loin !== e.loin || nait) { e.vise = vise; e.loin = loin; const plus = n > e.allumees && e.allumees >= 0; e.allumees = n; m.maj(donnees(n, e.s, e.toi)); if (plus) m.eclat("voyage"); }
      // Le nom du projet, seulement vu de loin (comme dans l'ébauche).
      if (nomMoi.current && cam) { const kE = cam.k * e.s; nomMoi.current.style.opacity = kE < 0.7 && kE > 0.14 && chapF > 0.6 ? "1" : "0"; }
      // Les textes de chaque chapitre, la vidéo, le fil de lumière de l'étoile à la vidéo, les repères.
      chapitres.current.forEach((ch, c) => { if (!ch) return; const op = Math.max(0, 1 - Math.abs(chapF - c) * 2.4); ch.style.opacity = String(op); ch.classList.toggle("vis", op > 0.5); ch.style.translate = `0 ${(chapF - c) * -40}px`; });
      const cc = Math.round(chapF), ov = cc >= 1 && cc <= 7 ? Math.max(0, 1 - Math.abs(chapF - cc) * 2.6) : 0;
      if (video.current) video.current.style.opacity = String(ov);
      if (ov > 0) setVideoN((o) => (o === cc ? o : cc));
      const ligne = fil.current, vis = VISITE[cc];
      if (ligne) {
        const S = vis != null && ov > 0.05 ? m.ecran(m.point("voyage", vis)) : null, r = video.current?.getBoundingClientRect(), cr = el.getBoundingClientRect();
        if (S && r) { const etroit = m.mesures().W < 860; ligne.setAttribute("x1", String(S.x)); ligne.setAttribute("y1", String(S.y)); ligne.setAttribute("x2", String((etroit ? r.left + r.width / 2 : r.left) - cr.left)); ligne.setAttribute("y2", String((etroit ? r.bottom : r.top + r.height / 2) - cr.top)); ligne.style.opacity = String(ov); }
        else ligne.style.opacity = "0";
      }
      points.current.forEach((b, i) => { if (!b) return; b.classList.toggle("ici", cc === i); b.classList.toggle("fait", i < cc); });
    };
    boucle = requestAnimationFrame(image);
    if (calme) setTimeout(() => setFixe(true), 0);
    return () => { cancelAnimationFrame(boucle); window.removeEventListener("resize", surTaille); m.detruire(); moteur.current = null; };
    // Le ciel est monté une fois ; ses données changent par maj.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // La constellation du visiteur naît de son idée.
  useEffect(() => { const m = moteur.current; if (!m) return; const e = etat.current; m.maj(donnees(Math.max(0, e.allumees), e.s, toi)); if (toi) m.eclat("toi"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [toi]);

  /** La version sans animation : les mêmes étapes, en images fixes du même ciel. */
  useEffect(() => {
    const m = moteur.current; if (!fixe || !m || photos.length) return;
    const e = etat.current, gardee = e.chapF, imgs: string[] = [];
    for (let c = 0; c <= NB; c++) { e.chapF = c; m.maj(donnees(ALLUME[c], e.s, e.toi)); const cam = camChap(c); imgs.push(cam ? m.photo(cam) : ""); }
    e.chapF = gardee; e.allumees = -1; setPhotos(imgs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixe]);

  const aller = (i: number) => { const v = voyage.current; if (!v) return; const haut = v.offsetHeight - innerHeight; scrollTo({ top: v.offsetTop + (haut * i) / NB, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const basculer = () => { setFixe((f) => !f); scrollTo(0, 0); };
  const [transfert, setTransfert] = useState(false);
  const [erreurIdee, setErreurIdee] = useState("");
  const [lettre, setLettre] = useState(false);
  async function commencer(plan?: string) {
    if (transfert) return;
    setTransfert(true);
    setErreurIdee("");
    try {
      const phrase = idee.trim();
      const next = phrase
        ? (await api<{ next: string }>("/api/syna/idee", { body: { text: phrase } })).next
        : "/inscription";
      const url = new URL(next, window.location.origin);
      if (plan) {
        if (url.pathname === "/studio") {
          url.pathname = "/studio/compte";
          url.search = "";
        }
        url.searchParams.set("plan", plan);
        url.searchParams.set("billing", "month");
      }
      window.location.assign(url.pathname + url.search);
    } catch (e) {
      setErreurIdee((e as Error).message);
      setTransfert(false);
    }
  }
  const champ = (id: string, exemple: boolean) => (
    <form onSubmit={(e) => { e.preventDefault(); void commencer(); }}>
      <label className="sr" htmlFor={id}>{t("Votre idée en une phrase", "Your idea in one sentence")}</label>
      <input id={id} maxLength={80} value={idee} onChange={(e) => setIdee(e.target.value)} placeholder={exemple ? t("Votre idée en une phrase, par exemple : je fais des bougies", "Your idea in one sentence, for example: I make candles") : t("Votre idée en une phrase", "Your idea in one sentence")} autoComplete="off" />
      <button className="b-plein b-bleu" type="submit" disabled={transfert}>{t("Allumer mon projet", "Light up my project")}</button>
      {erreurIdee && <p role="alert">{erreurIdee}</p>}
    </form>
  );
  const titreOuv = <>{t("Racontez votre projet. ", "Tell your project. ")}<i>Sina</i>{t(" l'allume.", " lights it up.")}</>;
  const texteOuv = t("Votre marque, votre site, vos publications et vos publicités, créés pour vous, puis suivis chaque jour avec vous.", "Your brand, your site, your posts and your ads, created for you, then looked after with you every day.");

  return (
    <div className="ac" lang={lang}>
      <header className="entete">
        <a className="logo" href="#haut"><i>E</i>E-COM STUDIO IA</a>
        <nav><a href="#voyage">{t("Comment ça marche", "How it works")}</a><a href="#forfaits">{t("Forfaits", "Plans")}</a><a href="#questions">{t("Questions", "Questions")}</a></nav>
        <div className="actions"><a className="b-clair cache-tel" href={essai ? "/connexion" : "#forfaits"}>{t("Se connecter", "Log in")}</a><a className="b-plein" href={essai ? "/studio" : "#forfaits"}>{essai ? t("Ouvrir le Studio", "Open Studio") : t("Commencer", "Get started")}</a></div>
      </header>

      <section className="voyage" id="voyage" ref={voyage} hidden={fixe} style={{ ["--chap" as string]: NB }}>
        <div className="scene" id="haut">
          <div ref={racine} className="ciel ac-ciel" data-ciel data-vu="">
            <canvas aria-hidden="true" />
            <ol className="ciel-etoiles" aria-hidden="true">
              {ETOILES.map((e, i) => <li key={e[0]}><span className="ciel-etoile" data-etoile={i + 1}><span><b>{t(e[0], e[1])}</b></span></span></li>)}
            </ol>
            <div className="ciel-astres" aria-hidden="true">
              <span className="ciel-astre" data-astre="voyage" data-type="moi"><span ref={nomMoi} style={{ opacity: 0 }}>{NOM_DEMO}</span></span>
              {EXEMPLES.map((e, i) => <span key={i} className="ciel-astre" data-astre={`ex${i}`} data-type="ouvert"><span>{t(e.nom[0], e.nom[1])}</span></span>)}
              <span className="ciel-astre" data-astre="toi" data-type="nouveau"><span>{t("Votre constellation", "Your constellation")}</span></span>
            </div>
          </div>
          <svg className="fil" aria-hidden="true"><defs><linearGradient id="ac-fil" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="rgb(200,215,255)" stopOpacity=".75" /><stop offset="1" stopColor="rgb(124,156,255)" stopOpacity=".2" /></linearGradient></defs><line ref={fil} stroke="url(#ac-fil)" strokeWidth="1.2" style={{ opacity: 0 }} /></svg>

          <div className="chapitre ouverture" ref={(r) => { chapitres.current[0] = r; }}>
            <h1>{titreOuv}</h1>
            <p>{texteOuv}</p>
            <div className="act"><a className="b-plein" href="#forfaits">{t("Allumer mon projet", "Light up my project")}</a><a className="b-clair" href="#etape-1" onClick={(e) => { e.preventDefault(); aller(1); }}>{t("Regarder SINA travailler", "Watch SINA at work")}</a></div>
            <div className="defile"><b />{t("Faites défiler pour voir naître un projet", "Scroll to watch a project being born")}</div>
          </div>

          {ETAPES_DU_VOYAGE.map((e, i) => (
            <div key={i} className="chapitre etape" id={i === 0 ? "etape-1" : undefined} ref={(r) => { chapitres.current[i + 1] = r; }}>
              <span className="num">{t(`Étape ${i + 1} sur 7`, `Step ${i + 1} of 7`)}</span><h2>{t(e.titre[0], e.titre[1])}</h2><p>{t(e.texte[0], e.texte[1])}</p>
            </div>
          ))}

          <div className="video" ref={video}><div><span className="jouer" /><b>{t(ETAPES_DU_VOYAGE[videoN - 1].video[0], ETAPES_DU_VOYAGE[videoN - 1].video[1])}</b><small>{t(`Emplacement de votre vidéo n° ${videoN} (15 à 30 secondes)`, `Place for your video no. ${videoN} (15 to 30 seconds)`)}</small></div></div>

          <div className="chapitre final" ref={(r) => { chapitres.current[NB] = r; }}>
            <h2>{t("Chacune est unique. La vôtre aussi.", "Each one is unique. Yours too.")}</h2>
            <p style={{ margin: "0 auto", maxWidth: "44ch" }}>{t("Chaque projet devient une constellation qui n'appartient qu'à lui. Écrivez votre idée : la vôtre naît sous vos yeux.", "Every project becomes a constellation of its own. Write your idea: yours is born before your eyes.")}</p>
            {champ("champ", true)}
            <small>{t("Les constellations autour sont des exemples du Studio, inventés pour la démonstration.", "The constellations around are Studio examples, invented for the demonstration.")}</small>
          </div>

          <div className="points" aria-label={t("Étapes de la visite", "Tour steps")}>
            {REPERES.map((n, i) => <button key={i} type="button" ref={(r) => { points.current[i] = r; }} aria-label={t(n[0], n[1])} onClick={() => aller(i)}><span>{t(n[0], n[1])}</span></button>)}
          </div>
          <a className="passer b-clair" href="#forfaits">{t("Passer la visite", "Skip the tour")}</a>
        </div>
      </section>

      <section className="fixe" hidden={!fixe} aria-label={t("Comment ça marche, sans animation", "How it works, without animation")}>
        <article className="fx ouv"><div className="fx-img">{photos[0] && <img alt="" src={photos[0]} />}</div><div className="fx-txt"><h1>{titreOuv}</h1><p>{texteOuv}</p><div className="act" style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}><a className="b-plein" href="#forfaits">{t("Allumer mon projet", "Light up my project")}</a><a className="b-clair" href="#forfaits">{t("Voir les forfaits", "See the plans")}</a></div></div></article>
        {ETAPES_DU_VOYAGE.map((e, i) => (
          <article key={i} className="fx"><div className="fx-img">{photos[i + 1] && <img alt="" src={photos[i + 1]} />}</div><div className="fx-txt"><span className="num">{t(`Étape ${i + 1} sur 7`, `Step ${i + 1} of 7`)}</span><h2>{t(e.titre[0], e.titre[1])}</h2><p>{t(e.texte[0], e.texte[1])}</p><div className="fx-video"><i /><span><b>{t(e.video[0], e.video[1])}</b>{t(`Emplacement de votre vidéo n° ${i + 1}, qui ne se lance qu'au clic`, `Place for your video no. ${i + 1}, which only plays on click`)}</span></div></div></article>
        ))}
        <article className="fx"><div className="fx-img">{photos[NB] && <img alt="" src={photos[NB]} />}</div><div className="fx-txt"><h2>{t("Chacune est unique. La vôtre aussi.", "Each one is unique. Yours too.")}</h2><p>{t("Chaque projet devient une constellation qui n'appartient qu'à lui. Écrivez votre idée pour allumer la vôtre.", "Every project becomes a constellation of its own. Write your idea to light up yours.")}</p>{champ("champ2", false)}</div></article>
      </section>
      <button type="button" className="bascule" onClick={basculer}>{fixe ? t("Voir avec animation", "See with animation") : t("Voir sans animation", "See without animation")}</button>

      <div className="page">
        <section className="bloc" id="forfaits">
          {erreurIdee && <p role="alert">{erreurIdee}</p>}
          <h2>{t("Trois forfaits, sans engagement", "Three plans, no commitment")}</h2>
          <p className="chapeau">{t("Aucun prix de création : votre marque, votre site et SINA sont compris dès le premier mois. Vous arrêtez quand vous voulez.", "No set-up fee: your brand, your site and SINA are included from the first month. Stop whenever you like.")}</p>
          <div className="forfaits">
            {FORFAITS_DE_L_ACCUEIL.map((f, n) => (
              <article key={f.prix} className={`forfait${n === 1 ? " conseil" : ""}`}>
                <CielDuForfait taille={n + 1} />
                <div className="corps">
                  {n === 1 && <span className="tag">{t("Le plus choisi", "Most chosen")}</span>}
                  <div className="prix">{f.prix} € <small>{t("par mois", "per month")}</small></div>
                  <ul>{f.lignes.map((l) => <li key={l[0]}>{l[2] ? <><b>{t(l[0], l[1])}</b>{t(l[2], l[3])}</> : t(l[0], l[1])}</li>)}</ul>
                  <a className={n === 1 ? "b-plein" : "b-clair"} href={essai ? `/inscription?plan=${f.plan}&billing=month` : "#haut"}
                    onClick={(event) => {
                      if (!essai || !idee.trim() || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      void commencer(f.plan);
                    }}>{t("Allumer mon projet", "Light up my project")}</a>
                </div>
              </article>
            ))}
          </div>
          <p className="mention">{t("L'étiquette « Le plus choisi » est un exemple : elle ne s'affichera qu'avec de vrais chiffres.", "The “Most chosen” label is an example: it will only be shown with real figures.")}</p>
        </section>

        <section className="bloc" id="avis">
          <h2>{t("Ce qu'en disent nos clients", "What our customers say")}</h2>
          <div className="avis"><b>{t("Les avis de nos premiers clients arriveront ici.", "Our first customers' reviews will appear here.")}</b>{t("Nous n'en inventerons jamais : cette partie attend les vrais.", "We will never make any up: this part is waiting for the real ones.")}</div>
        </section>

        <section className="bloc" id="questions">
          <h2>{t("Vos questions", "Your questions")}</h2>
          <div className="questions">
            <details><summary>{t("Je ne sais pas faire de site : est-ce pour moi ?", "I can't build a website: is this for me?")}</summary><p>{t("Oui. Vous racontez votre projet à SINA, elle fait tout, et vous changez ce que vous voulez en cliquant sur votre site.", "Yes. You tell SINA about your project, she does everything, and you change whatever you like by clicking on your site.")}</p></details>
            <details><summary>{t("Est-ce que je peux arrêter quand je veux ?", "Can I stop whenever I want?")}</summary><p>{t("Oui. Les forfaits sont sans engagement et sans prix de création.", "Yes. The plans have no commitment and no set-up fee.")}</p></details>
            <details><summary>{t("Sur quelles plateformes part mon site ?", "Which platforms does my site go to?")}</summary><p>{t("Shopify, WooCommerce ou PrestaShop.", "Shopify, WooCommerce or PrestaShop.")}</p></details>
            <details><summary>{t("Les images sont-elles vraiment faites pour moi ?", "Are the images really made for me?")}</summary><p>{t("Oui : elles sont créées pour votre marque, avec votre vrai produit, et chacune est vérifiée avant de vous être montrée.", "Yes: they are created for your brand, with your real product, and each one is checked before it is shown to you.")}</p></details>
          </div>
        </section>

        <section className="bloc">
          <div className="lettre">
            <div><h3>{t("Les nouveautés de SINA", "What's new with SINA")}</h3><p>{t("Une lettre par mois : ce qu'elle a appris à faire, et des idées pour votre commerce.", "One letter a month: what she has learned to do, and ideas for your business.")}</p>
              {/* Aucune lettre ne s'envoie encore : le bouton le dit, au lieu de se taire. */}
              {lettre && <p role="status" style={{ marginTop: 10, color: "var(--texte)" }}>{t("Cette lettre n'est pas encore ouverte : votre adresse n'a pas été gardée.", "This letter isn't open yet: your address was not saved.")}</p>}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); setLettre(true); }}><label className="sr" htmlFor="mail">{t("Votre adresse e-mail", "Your e-mail address")}</label><input id="mail" type="email" placeholder={t("Votre adresse e-mail", "Your e-mail address")} /><button className="b-plein" type="submit">{t("Je m'inscris", "Sign me up")}</button></form>
          </div>
        </section>

        <footer className="pied"><div className="bloc">
          <div><a className="logo" href="#haut" style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 700, color: "var(--texte)", textDecoration: "none" }}><i style={{ width: 26, height: 26, borderRadius: 7, background: "#fff", color: "#04060F", display: "grid", placeItems: "center", fontStyle: "normal", fontWeight: 800 }}>E</i>E-COM STUDIO IA</a><p>{t("Votre marque, votre site et vos publications, avec SINA.", "Your brand, your site and your posts, with SINA.")}</p></div>
          <div><h4>{t("Le Studio", "The Studio")}</h4><a href="#voyage">{t("Comment ça marche", "How it works")}</a><a href="#forfaits">{t("Forfaits", "Plans")}</a><a href="#questions">{t("Questions", "Questions")}</a></div>
          <div><h4>{t("Compte", "Account")}</h4><a href={essai ? "/connexion" : "#forfaits"}>{t("Se connecter", "Log in")}</a><a href="#forfaits">{t("Commencer", "Get started")}</a></div>
          <div><h4>{t("Informations", "Information")}</h4><a href={essai ? "/mentions-legales" : "#"}>{t("Mentions légales", "Legal notice")}</a><a href={essai ? "/conditions" : "#"}>{t("Conditions générales", "Terms and conditions")}</a><a href={essai ? "/confidentialite" : "#"}>{t("Confidentialité", "Privacy")}</a><a href={essai ? "/contact" : "#"}>{t("Contact", "Contact")}</a></div>
          <div className="bas">{essai ? t("La fleuriste et les constellations de la visite sont des exemples. Vos projets restent privés dans votre Studio.", "The florist and the constellations in this tour are examples. Your projects stay private in your Studio.") : t("Ébauche : rien n'est en ligne. La fleuriste et les constellations d'exemple sont inventées pour la démonstration.", "Draft: nothing is online. The florist and the example constellations are invented for the demonstration.")}</div>
        </div></footer>
      </div>
    </div>
  );
}

/** Les étoiles et le soleil des petits ciels des forfaits, repris tels quels de l'ébauche. */
const toile = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
function sprite(col: string, n = 64, pointes = 1) {
  const c = toile(n, n), x = c.getContext("2d")!, m = n / 2;
  const g = x.createRadialGradient(m, m, 0, m, m, m); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.05, `rgba(${col},1)`); g.addColorStop(0.14, `rgba(${col},.42)`); g.addColorStop(0.35, `rgba(${col},.1)`); g.addColorStop(1, `rgba(${col},0)`);
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  if (pointes) { x.globalCompositeOperation = "lighter"; [[1, 0], [0, 1]].forEach(([dx, dy]) => { const lg = x.createLinearGradient(m - dx * m, m - dy * m, m + dx * m, m + dy * m); lg.addColorStop(0, `rgba(${col},0)`); lg.addColorStop(0.5, `rgba(255,255,255,${0.85 * pointes})`); lg.addColorStop(1, `rgba(${col},0)`); x.strokeStyle = lg; x.lineWidth = Math.max(1, n / 70); x.beginPath(); x.moveTo(m - dx * m, m - dy * m); x.lineTo(m + dx * m, m + dy * m); x.stroke(); }); }
  return c;
}
function soleilDuForfait(c: [string, string, string]) {
  const n = 160, cv = toile(n, n), x = cv.getContext("2d")!, m = n / 2, hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(",");
  const g = x.createRadialGradient(m, m, 0, m, m, m); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.05, "rgba(255,255,255,1)"); g.addColorStop(0.1, `rgba(${hex(c[0])},1)`); g.addColorStop(0.2, `rgba(${hex(c[1])},.75)`); g.addColorStop(0.42, `rgba(${hex(c[1])},.22)`); g.addColorStop(1, `rgba(${hex(c[2])},0)`);
  x.fillStyle = g; x.fillRect(0, 0, n, n); x.globalCompositeOperation = "lighter";
  [[1, 0, 1], [0, 1, 1], [0.707, 0.707, 0.4], [0.707, -0.707, 0.4]].forEach(([dx, dy, f]) => { const lg = x.createLinearGradient(m - dx * m, m - dy * m, m + dx * m, m + dy * m); lg.addColorStop(0, "rgba(255,255,255,0)"); lg.addColorStop(0.5, `rgba(255,255,255,${0.5 * f})`); lg.addColorStop(1, "rgba(255,255,255,0)"); x.strokeStyle = lg; x.lineWidth = 1.6; x.beginPath(); x.moveTo(m - dx * m, m - dy * m); x.lineTo(m + dx * m, m + dy * m); x.stroke(); });
  return cv;
}
const frE = (k: number) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
/** La forme de l'ébauche pour un nom (son propre tirage : les petits ciels des forfaits restent ceux de l'ébauche). */
function formeEbauche(nom: string) {
  let h = 2166136261 >>> 0; for (const c of nom) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const r = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const pi = Math.PI, ouverture = ((150 + r() * 210) * pi) / 180, depart = r() * 2 * pi, chaine = [0, 0.25, 0.45, 0.7][Math.floor(r() * 4)], torsion = (r() - 0.5) * 0.5, allonge = 0.65 + r() * 0.7, grappes = r() < 0.3;
  const out: { parent: number; dir: number; dx: number; dy: number; s: number }[] = [];
  for (let i = 0; i < 9; i++) {
    let parent = -1, a: number, l: number;
    if (i > 0 && r() < chaine) { parent = r() < 0.7 ? i - 1 : Math.floor(r() * i); a = out[parent].dir + (r() - 0.5) * 2.4; l = 0.26 + r() * 0.36; }
    else { const u = grappes ? (i < 5 ? (i / 4) * 0.35 : 0.65 + ((i - 5) / 3) * 0.35) : i / 8; a = depart + ouverture * u + torsion * i + (r() - 0.5) * 0.35; l = 0.42 + r() * 0.7; }
    out.push({ parent, dir: a, dx: Math.cos(a) * l * allonge, dy: (Math.sin(a) * l) / allonge, s: 0.65 + r() * 0.95 }); void r();
  }
  return out;
}

/** Le ciel d'un forfait : une constellation qui grandit avec lui (4, 6 puis 9 étoiles), dessinée une fois, comme dans l'ébauche. */
function CielDuForfait({ taille }: { taille: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const n = taille, r = c.getBoundingClientRect(), dd = Math.min(2, devicePixelRatio || 1); c.width = r.width * dd; c.height = r.height * dd;
    const g = c.getContext("2d")!; g.scale(dd, dd);
    const w = r.width, h = r.height, bg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7); bg.addColorStop(0, "#111a44"); bg.addColorStop(1, "#05081a"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter"; for (let k = 0; k < 80; k++) { g.globalAlpha = 0.2 + frE(k + n * 50) * 0.5; g.fillStyle = "#C9D6FF"; g.fillRect(frE(k + n) * w, frE(k + n + 300) * h, 1, 1); }
    const f = formeEbauche(`forfait${n}#0`), nb = [0, 4, 6, 9][n], remplit = [0, 0.38, 0.58, 0.86][n], soleil = [0, 46, 66, 118][n];
    const brut: { x: number; y: number }[] = []; f.slice(0, nb).forEach((e) => { const b = e.parent < 0 || e.parent >= nb ? { x: 0, y: 0 } : brut[e.parent]; brut.push({ x: b.x + e.dx, y: b.y + e.dy }); });
    const xs = brut.map((q) => q.x).concat(0), ys = brut.map((q) => q.y).concat(0), bw = Math.max(...xs) - Math.min(...xs) || 1, bh = Math.max(...ys) - Math.min(...ys) || 1;
    const ech = Math.min((w * remplit) / bw, (h * remplit) / bh), cx0 = w / 2 - ((Math.max(...xs) + Math.min(...xs)) / 2) * ech, cy0 = h / 2 - ((Math.max(...ys) + Math.min(...ys)) / 2) * ech;
    const p = brut.map((q) => ({ x: cx0 + q.x * ech, y: cy0 + q.y * ech })), C = { x: cx0, y: cy0 };
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.strokeStyle = "rgba(190,205,255,.5)"; g.lineWidth = 1;
    p.forEach((q, i) => { const e = f[i], b = e.parent < 0 || e.parent >= nb ? C : p[e.parent]; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(q.x, q.y); g.stroke(); });
    g.globalCompositeOperation = "lighter";
    const doux = sprite("202,215,255", 32, 0), vive = sprite("236,240,255", 64, 1);
    if (n === 3) p.forEach((q, i) => { [0, 1].forEach((j) => { const a = i * 1.7 + j * 2.4, L = 16 + frE(i + j * 9) * 18, tx = q.x + Math.cos(a) * L, ty = q.y + Math.sin(a) * L; g.globalCompositeOperation = "source-over"; g.strokeStyle = "rgba(190,205,255,.3)"; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(tx, ty); g.stroke(); g.globalCompositeOperation = "lighter"; g.drawImage(doux, tx - 7, ty - 7, 14, 14); }); });
    p.forEach((q, i) => { const s2 = (n === 3 ? 30 : 22) * f[i].s; g.drawImage(vive, q.x - s2 / 2, q.y - s2 / 2, s2, s2); });
    g.drawImage(soleilDuForfait(["#FFFFFF", "#9DB4FF", "#2F5BEA"]), C.x - soleil / 2, C.y - soleil / 2, soleil, soleil);
  }, [taille]);
  return <canvas ref={ref} aria-hidden="true" />;
}
