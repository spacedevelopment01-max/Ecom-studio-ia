"use client";
/**
 * DICTER AU LIEU D'ÉCRIRE (23 décembre 2026, engagement 9 : « il décrit le chantier en deux phrases, à l'écrit ou à la voix »). La reconnaissance
 * est celle de son navigateur : gratuite, et c'est dit. Ses mots se posent dans la zone, il les relit, il les envoie : rien ne part tout seul. Un
 * navigateur qui ne sait pas le faire ne montre pas de bouton.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLang, useT } from "../i18n";

type Resultats = ArrayLike<ArrayLike<{ transcript: string }>>;
type Reconnaissance = {
  lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { results: Resultats }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
};
const moteur = (): (new () => Reconnaissance) | undefined => { const w = window as unknown as Record<string, (new () => Reconnaissance) | undefined>; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };

/** Ce qui était déjà écrit, puis ce qu'il vient de dire : une espace entre les deux, une majuscule en début de phrase. */
export function ajouterLaDictee(avant: string, dit: string): string {
  const d = dit.replace(/\s+/g, " ").trim(), a = avant.trimEnd();
  if (!d) return avant;
  const alaligne = /\n[^\S\n]*$/.test(avant), debut = !a || alaligne || /[.!?…]$/.test(a);
  return `${a}${!a ? "" : alaligne ? "\n" : " "}${debut ? d.charAt(0).toUpperCase() + d.slice(1) : d}`;
}

export function useDictee(value: string, onChange: (v: string) => void, max: number) {
  const t = useT(), { lang } = useLang(), [possible, setPossible] = useState(false), [ecoute, setEcoute] = useState(false), [souci, setSouci] = useState("");
  const enCours = useRef<Reconnaissance | null>(null), pose = useRef("");
  const arreter = useCallback(() => { const r = enCours.current; enCours.current = null; setEcoute(false); try { r?.abort(); } catch { /* déjà arrêtée */ } }, []);
  useEffect(() => { setPossible(!!moteur()); return () => { enCours.current?.abort(); enCours.current = null; }; }, []);
  // Il écrit au clavier, ou il envoie, pendant que le micro écoute : ses mots passent d'abord, la dictée s'arrête.
  useEffect(() => { if (enCours.current && value !== pose.current) arreter(); }, [value, arreter]);
  const basculer = () => {
    if (enCours.current) { enCours.current.stop(); return; }
    const Moteur = moteur();
    if (!Moteur) return;
    const r = new Moteur(), avant = value;
    r.lang = lang === "en" ? "en-GB" : "fr-FR";
    r.interimResults = true;
    // Sur Android, l'écoute continue répète chaque phrase : une à la fois, il appuie de nouveau pour la suivante.
    r.continuous = !/Android/i.test(navigator.userAgent);
    r.onresult = (e) => {
      if (enCours.current !== r) return;
      pose.current = ajouterLaDictee(avant, Array.from(e.results, (x) => x[0]?.transcript ?? "").join(" ")).slice(0, max);
      onChange(pose.current);
    };
    r.onerror = (e) => setSouci(/^(no-speech|aborted)$/.test(e.error) ? "" : /not-allowed/.test(e.error)
      ? t("Ton navigateur bloque le micro : autorise-le pour cette page, puis réessaie.", "Your browser is blocking the microphone: allow it for this page, then try again.")
      : e.error === "audio-capture" ? t("Je ne trouve pas de micro sur cet appareil.", "I can't find a microphone on this device.")
        : t("La dictée ne répond pas. Le micro de ton clavier marche aussi.", "Dictation isn't responding. Your keyboard's microphone works too."));
    r.onend = () => { if (enCours.current === r) { enCours.current = null; setEcoute(false); } };
    pose.current = value; enCours.current = r; setSouci("");
    try { r.start(); setEcoute(true); } catch { enCours.current = null; setSouci(t("La dictée ne répond pas. Le micro de ton clavier marche aussi.", "Dictation isn't responding. Your keyboard's microphone works too.")); }
  };
  return { possible, ecoute, basculer, mot: ecoute ? t("Je t'écoute. C'est ton navigateur qui écrit ce que tu dis : relis avant d'envoyer.", "I'm listening. Your browser writes down what you say: read it over before sending.") : souci };
}
