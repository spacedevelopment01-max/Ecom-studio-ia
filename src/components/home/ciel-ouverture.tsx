"use client";
/**
 * L'ouverture de la page d'accueil publique : le ciel du Studio. Un projet y naît en une vingtaine de secondes, étoile
 * par étoile (les neuf étapes, avec ce que SINA y fait), puis le visiteur écrit son idée en une phrase et SA future
 * constellation naît, sa forme tirée de ses mots.
 *
 * Aucun appel à l'IA, rien n'est envoyé : la forme est calculée par le navigateur. Aucun faux projet : la constellation
 * qui naît n'a pas de nom de marque, ce sont les neuf étapes que tout projet traverse.
 */
import "../studio/ciel/ciel.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { formeDe, type Forme } from "@/lib/ciel/forme";
import { soleilDe, type Couleurs, type EtatEtoile } from "@/lib/ciel/vue";
import { graine } from "@/lib/ciel/forme";
import { monterCiel, type Ciel, type DonneesCiel } from "../studio/ciel/moteur";
import { useAmbiance } from "../studio/ciel/ambiance";

type T = (fr: string, en: string) => string;
const ETAPES: [string, string, string, string][] = [
  ["Faire connaissance", "Getting to know you", "SINA vous écoute et garde vos mots", "SINA listens and keeps your words"],
  ["La marque", "The brand", "votre nom, votre logo, vos couleurs", "your name, logo and colours"],
  ["Les angles", "The angles", "trois clientèles pour la même marque, ou aucune", "three customer groups for the same brand, or none"],
  ["L'activité", "The business", "vos produits ou vos prestations", "your products or services"],
  ["Le site", "The site", "conçu pour votre marque", "designed for your brand"],
  ["La mise en ligne", "Going live", "à votre adresse", "at your address"],
  ["La communication", "Communication", "vos publications prêtes", "your posts, ready"],
  ["La publicité", "Advertising", "vos campagnes préparées", "your campaigns prepared"],
  ["Dans la durée", "Over time", "SINA reste avec vous", "SINA stays with you"],
];
const NAISSANCE = 20_000;

/** Des couleurs tirées d'une phrase : un soleil à elle, sans rien demander à personne. */
function couleursDe(phrase: string): Couleurs {
  const r = graine(`couleurs:${phrase}`), h = Math.floor(r() * 360);
  const hsl = (hh: number, s: number, l: number) => { const a = (s * Math.min(l, 1 - l)) / 100, f = (n: number) => { const k = (n + hh / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return `#${f(0)}${f(8)}${f(4)}`; };
  return soleilDe([hsl(h, 70, 0.6), hsl((h + 40) % 360, 60, 0.85), hsl(h, 60, 0.25)]) ?? ["#FFFFFF", "#7C9CFF", "#2F5BEA"];
}

/**
 * Le ciel de l'ouverture, dessiné par le moteur du ciel du Studio (la même finition que dans le Studio) : une
 * constellation au milieu, ses neuf étoiles nommées qui s'allument une à une pendant `duree`.
 */
function Scene({ forme, couleurs, duree, t, noms, nom }: { forme: Forme; couleurs: Couleurs | null; duree: number; t: T; noms: boolean; nom: string }) {
  const racine = useRef<HTMLDivElement>(null), moteur = useRef<Ciel | null>(null);
  const ambiance = useAmbiance();
  const [allumees, setAllumees] = useState(0);
  useEffect(() => {
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calme) { setAllumees(9); return; }
    setAllumees(0);
    const debut = Date.now(), h = setInterval(() => { const n = Math.min(9, Math.floor(((Date.now() - debut) / duree) * 9 + 0.001) + 1); setAllumees(n); if (n >= 9) clearInterval(h); }, 250);
    return () => clearInterval(h);
  }, [duree, forme]);
  const donnees: DonneesCiel = useMemo(() => ({ astres: [{ id: "ouverture", type: "moi", x: 0, y: 0, couleurs, forme, etats: ETAPES.map((_, i) => (i < allumees ? "fait" : "avenir")) as EtatEtoile[] }], sina: allumees > 0 && allumees < 9 ? allumees - 1 : null }), [forme, couleurs, allumees]);
  const premier = useRef(donnees); premier.current = donnees;
  const amb = useRef(ambiance); amb.current = ambiance;
  useEffect(() => {
    if (!racine.current) return;
    const c = monterCiel(racine.current, premier.current, { fond: true, ambiance: amb.current });
    moteur.current = c;
    return () => { c.detruire(); moteur.current = null; };
  }, [forme]);
  const vus = useRef(0);
  useEffect(() => { moteur.current?.maj(donnees); if (allumees > vus.current && allumees > 0) moteur.current?.eclat("ouverture"); vus.current = allumees; }, [donnees, allumees]);
  useEffect(() => { moteur.current?.ambiance(ambiance); }, [ambiance]);
  return (
    <div ref={racine} className="ciel ciel-fond ciel-ouverture-scene" data-mise="ouverture" data-ciel data-vu="" data-accueil="ouverture">
      <canvas aria-hidden="true" />
      <ol className="ciel-etoiles" aria-label={t("Les neuf étoiles d'un projet", "The nine stars of a project")}>
        {ETAPES.map((e, i) => (
          <li key={e[0]}>
            <span className="ciel-etoile" data-etoile={i + 1} data-etat={i < allumees ? "fait" : "avenir"} data-exemple={i < allumees ? "" : undefined} role="img" aria-label={`${t(e[0], e[1])} : ${t(e[2], e[3])}`} style={noms ? undefined : { visibility: "hidden" }}>
              <span><b>{t(e[0], e[1])}</b><small>{t(e[2], e[3])}</small></span>
            </span>
          </li>
        ))}
      </ol>
      {nom && <div className="ciel-astres"><span className="ciel-astre" data-astre="ouverture" data-type="nom"><span>{nom}</span></span></div>}
    </div>
  );
}

export function CielOuverture({ lang, cta, connecte }: { lang: "fr" | "en"; cta: string; connecte: boolean }) {
  const t: T = (fr, en) => (lang === "en" ? en : fr);
  const [phrase, setPhrase] = useState("");
  const [future, setFuture] = useState<string | null>(null);
  const demo = useMemo(() => formeDe("un projet naît dans le ciel du Studio"), []);
  const sienne = useMemo(() => (future ? { f: formeDe(future.toLowerCase()), c: couleursDe(future) } : null), [future]);
  return (
    <section className="relative isolate" aria-label={t("Le ciel du Studio", "The Studio's sky")} data-ciel-ouverture>
      <div className="ciel-ouverture relative overflow-hidden bg-[#050919]">
        {future && sienne
          ? <Scene key={future} forme={sienne.f} couleurs={sienne.c} duree={5000} t={t} noms={false} nom={future} />
          : <Scene forme={demo} couleurs={null} duree={NAISSANCE} t={t} noms nom="" />}
        <div className="pointer-events-none absolute inset-0 z-[4] grid grid-rows-[auto_minmax(0,1fr)_auto] [&_form]:pointer-events-auto [&_a]:pointer-events-auto px-4 pb-8 pt-10 sm:px-8 sm:pt-14">
          <div className="mx-auto w-full max-w-3xl text-center text-[#E9EDFF]">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#9db4ff44] bg-[#0b1636aa] px-3 py-1 text-xs font-semibold tracking-[.14em] text-[#C9D3FF]"><Sparkles className="size-3.5" aria-hidden /> E-COM STUDIO IA</p>
            <h2 className="mt-4 font-display text-[clamp(2rem,5vw,3.6rem)] leading-[1.02]">{future ? t("Votre future constellation.", "Your future constellation.") : t("Chaque projet devient une constellation.", "Every project becomes a constellation.")}</h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] text-[#AEB8E0]">{future
              ? t("Sa forme est née de vos mots : aucune autre ne lui ressemble. Avec SINA, chaque étoile s'allume pour de vrai.", "Its shape was born from your words: no other looks like it. With SINA, each star lights up for real.")
              : t("Neuf étoiles, une par étape : SINA les allume une à une avec vous, puis reste à vos côtés.", "Nine stars, one per step: SINA lights them up one by one with you, then stays by your side.")}</p>
          </div>
          <div className="min-h-[300px]" aria-hidden />
          <form className="mx-auto flex w-full max-w-xl flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); const p = phrase.trim().slice(0, 80); if (p) setFuture(p); }}>
            <label htmlFor="ta-phrase" className="sr-only">{t("Votre idée en une phrase", "Your idea in one sentence")}</label>
            <input id="ta-phrase" value={phrase} onChange={(e) => setPhrase(e.target.value)} maxLength={80} placeholder={t("Votre idée en une phrase : des bougies parfumées faites main…", "Your idea in one sentence: hand-made scented candles…")} className="min-h-12 min-w-0 flex-1 rounded-full border border-[#9db4ff55] bg-[#0b1636cc] px-5 text-[15px] text-white placeholder:text-[#8f9bc8] focus:border-[#9db4ff] focus:outline-none" />
            <button type="submit" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#2F5BEA] px-5 text-sm font-semibold text-white hover:bg-[#3D6EF0]">{t("Voir ma constellation", "See my constellation")}</button>
          </form>
          {future && (
            <p className="mt-3 text-center">
              <Link href={cta} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#9db4ff66] px-5 text-sm font-medium text-white hover:border-white">{connecte ? t("L'allumer avec SINA", "Light it up with SINA") : t("Commencer mon projet", "Start my project")} <ArrowRight className="size-4" aria-hidden /></Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
