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
import { formeDe } from "@/lib/ciel/forme";
import { geometrieDe, type Geometrie } from "@/lib/ciel/geometrie";
import { soleilDe, type Couleurs } from "@/lib/ciel/vue";
import { graine } from "@/lib/ciel/forme";
import { CielFond } from "../studio/ciel/ciel-fond";
import { dessinerConstellation } from "../studio/ciel/partage";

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

function Toile({ geometrie, couleurs, nom, duree, t, etiquettes }: { geometrie: Geometrie; couleurs: Couleurs; nom: string; duree: number; t: T; etiquettes: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const x = c.getContext("2d")!;
    let raf = 0, debut = 0, fini = false;
    const dessiner = (ms: number) => {
      if (!debut) debut = ms;
      const b = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
      if (c.width !== Math.round(b.width * d) || c.height !== Math.round(b.height * d)) { c.width = Math.round(b.width * d); c.height = Math.round(b.height * d); }
      const k = calme ? 1 : Math.min(1, (ms - debut) / duree);
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, b.width, b.height);
      const taille = Math.min(b.width * 0.92, b.height * 0.86);
      dessinerConstellation(x, { nom, geometrie, couleurs, faites: Array.from({ length: Math.floor(k * 9 + 0.001) }, (_, i) => i + 1), signature: "" }, b.width / 2, b.height / 2, taille, k);
      if (etiquettes) {
        const etroit = b.width < 560, lit = Math.floor(k * 9 + 0.001);
        x.textBaseline = "middle"; x.shadowColor = "rgba(5,8,24,.95)"; x.shadowBlur = 8;
        if (etroit) {
          // Sur un petit écran, une seule ligne : l'étoile qui vient de s'allumer, et ce que SINA y fait.
          const i = Math.max(0, lit - 1);
          if (lit > 0) {
            x.textAlign = "center";
            x.font = "600 14px system-ui, sans-serif"; x.fillStyle = "rgba(233,237,255,.98)"; x.fillText(t(ETAPES[i][0], ETAPES[i][1]), b.width / 2, b.height - 26);
            x.font = "400 12.5px system-ui, sans-serif"; x.fillStyle = "rgba(169,192,255,.98)"; x.fillText(t(ETAPES[i][2], ETAPES[i][3]), b.width / 2, b.height - 8);
          }
        } else {
          // Le nom de chaque étoile à côté d'elle ; deux noms ne se recouvrent jamais (le second descend).
          const boites: { x0: number; x1: number; y0: number; y1: number }[] = [];
          Object.entries(geometrie.arms).forEach(([n, a]) => {
            const i = Number(n) - 1;
            if (lit < i + 1) return;
            const px = b.width / 2 + ((a.at[0] - 500) / 1000) * taille, py = b.height / 2 + ((a.at[1] - 500) / 1000) * taille, droite = px < b.width / 2;
            x.font = "500 13px system-ui, sans-serif";
            const l1 = t(ETAPES[i][0], ETAPES[i][1]), l2 = t(ETAPES[i][2], ETAPES[i][3]);
            const largeur = Math.max(x.measureText(l1).width, (x.font = "400 11.5px system-ui, sans-serif", x.measureText(l2).width));
            const x0 = droite ? px + 16 : px - 16 - largeur;
            let y = py;
            for (let essai = 0; essai < 12 && boites.some((o) => x0 < o.x1 + 6 && x0 + largeur > o.x0 - 6 && y - 14 < o.y1 && y + 16 > o.y0); essai++) y += 14;
            boites.push({ x0, x1: x0 + largeur, y0: y - 14, y1: y + 16 });
            x.textAlign = droite ? "left" : "right";
            x.font = "500 13px system-ui, sans-serif"; x.fillStyle = "rgba(233,237,255,.95)"; x.fillText(l1, px + (droite ? 16 : -16), y - 7);
            x.font = "400 11.5px system-ui, sans-serif"; x.fillStyle = "rgba(169,192,255,.95)"; x.fillText(l2, px + (droite ? 16 : -16), y + 9);
          });
        }
        x.shadowBlur = 0;
      }
      if (k < 1) raf = requestAnimationFrame(dessiner);
      else if (!fini) { fini = true; }
    };
    raf = requestAnimationFrame(dessiner);
    const surTaille = new ResizeObserver(() => { if (fini) { debut = 0; fini = true; requestAnimationFrame((ms) => { debut = ms - duree; dessiner(ms); }); } });
    surTaille.observe(c);
    return () => { cancelAnimationFrame(raf); surTaille.disconnect(); };
  }, [geometrie, couleurs, nom, duree, t, etiquettes]);
  return (
    <>
      <canvas ref={ref} className="absolute inset-0 size-full" aria-hidden />
      <ol className="sr-only" aria-label={t("Les neuf étoiles d'un projet", "The nine stars of a project")}>
        {ETAPES.map((e) => <li key={e[0]}>{t(e[0], e[1])} : {t(e[2], e[3])}</li>)}
      </ol>
    </>
  );
}

export function CielOuverture({ lang, cta, connecte }: { lang: "fr" | "en"; cta: string; connecte: boolean }) {
  const t: T = (fr, en) => (lang === "en" ? en : fr);
  const [phrase, setPhrase] = useState("");
  const [future, setFuture] = useState<string | null>(null);
  const demo = useMemo(() => geometrieDe(formeDe("un projet naît dans le ciel du Studio"), "ouverture"), []);
  const sienne = useMemo(() => (future ? { g: geometrieDe(formeDe(future.toLowerCase()), future), c: couleursDe(future) } : null), [future]);
  return (
    <section className="relative isolate" aria-label={t("Le ciel du Studio", "The Studio's sky")} data-ciel-ouverture>
      <CielFond className="ciel-ouverture">
        <div className="absolute inset-0 grid grid-rows-[auto_minmax(0,1fr)_auto] px-4 pb-8 pt-10 sm:px-8 sm:pt-14">
          <div className="mx-auto w-full max-w-3xl text-center text-[#E9EDFF]">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#9db4ff44] bg-[#0b1636aa] px-3 py-1 text-xs font-semibold tracking-[.14em] text-[#C9D3FF]"><Sparkles className="size-3.5" aria-hidden /> E-COM STUDIO IA</p>
            <h2 className="mt-4 font-display text-[clamp(2rem,5vw,3.6rem)] leading-[1.02]">{future ? t("Votre future constellation.", "Your future constellation.") : t("Chaque projet devient une constellation.", "Every project becomes a constellation.")}</h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] text-[#AEB8E0]">{future
              ? t("Sa forme est née de vos mots : aucune autre ne lui ressemble. Avec SINA, chaque étoile s'allume pour de vrai.", "Its shape was born from your words: no other looks like it. With SINA, each star lights up for real.")
              : t("Neuf étoiles, une par étape : SINA les allume une à une avec vous, puis reste à vos côtés.", "Nine stars, one per step: SINA lights them up one by one with you, then stays by your side.")}</p>
          </div>
          <div className="relative min-h-[300px]">
            {sienne && future
              ? <Toile key={future} geometrie={sienne.g} couleurs={sienne.c} nom={future} duree={6000} t={t} etiquettes={false} />
              : <Toile geometrie={demo} couleurs={["#FFFFFF", "#7C9CFF", "#2F5BEA"]} nom="" duree={NAISSANCE} t={t} etiquettes />}
            {future && <p className="absolute inset-x-0 bottom-2 text-center font-display text-2xl italic text-[#E9EDFF] [overflow-wrap:anywhere]">{future}</p>}
          </div>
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
      </CielFond>
    </section>
  );
}
