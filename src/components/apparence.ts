"use client";
/**
 * CLAIR OU SOMBRE, UNE SEULE RÈGLE (24 décembre 2026, le propriétaire devant des réglages qui se défaisaient). Clair demandé dans la liste des projets, puis un
 * projet ouvert : il repassait en sombre. Sombre « pour ce projet seulement » : tout le Studio passait en sombre. Le dernier choix du client vaut maintenant
 * partout, et une exception reste dans son projet. L'appareil retient :
 *  - `ecs-theme` : ce qui s'affiche hors d'un projet, lu avant le premier dessin (src/app/layout.tsx) ;
 *  - `ecs-theme:<projet>` : l'exception de ce projet, lue au même endroit ;
 *  - `ecs-theme-compte` : la dernière apparence du compte posée ici. Si `ecs-theme` dit autre chose, le client a changé sur cet appareil depuis (accueil public,
 *    Mon compte…) : ce choix-là est le plus récent, et le compte le reprend.
 */
import { useEffect, useSyncExternalStore } from "react";
import { useParams } from "next/navigation";
import { studioFetch } from "@/lib/studio-fetch";
import { useAppareilSombre } from "./appareil";
import type { SynaAppearance, SynaTextSize, SynaUiPrefs } from "@/lib/syna-ui/preferences";
import type { SynaAccent } from "@/lib/syna-ui/tokens";

const ICI = "ecs-theme", COMPTE = "ecs-theme-compte", duProjet = (id: string) => `ecs-theme:${id}`;
const lire = (cle: string): SynaAppearance | null => { try { const v = localStorage.getItem(cle); return v === "light" || v === "dark" || v === "auto" ? v : null; } catch { return null; } };
const retenir = (cle: string, v: SynaAppearance | null) => { try { if (v === null) localStorage.removeItem(cle); else localStorage.setItem(cle, v); } catch { /* stockage indisponible : le choix tient le temps de la visite */ } };
const poser = (v: SynaAppearance | null) => { const r = document.documentElement; if (v === "light" || v === "dark") r.dataset.theme = v; else delete r.dataset.theme; };

/**
 * Les derniers réglages connus dans cette visite (`syna-prefs.tsx`). Revenir en arrière remonte le cadre avec la page gardée par le navigateur, écrite avant
 * les changements du client : ses réglages s'affichaient un instant comme avant. Rempli par le navigateur seulement, jamais par le serveur.
 */
export const vus: { account: Partial<SynaUiPrefs> | null; projets: Map<string, Partial<SynaUiPrefs> | null> } = { account: null, projets: new Map() };

/** Ce que le client a choisi sur cet appareil depuis la dernière apparence du compte posée ici ; `null` : rien. */
export function choixFaitIci(): SynaAppearance | null {
  const compte = lire(COMPTE), ici = lire(ICI) ?? "auto";
  return compte && ici !== compte ? ici : null;
}

/** Pose ce que le compte a choisi, puis l'exception du projet ouvert. Rien de choisi nulle part : le choix fait sur l'appareil est respecté. */
export function poserApparence(compte: SynaAppearance | null | undefined, projet?: { id: string; choix: SynaAppearance | null | undefined }) {
  if (compte) { retenir(ICI, compte === "auto" ? null : compte); retenir(COMPTE, compte); }
  // Le compte n'en a plus (« Réglages par défaut », peut-être sur un autre appareil) : ce que l'appareil tenait de lui s'oublie aussi.
  else if (lire(COMPTE) && !choixFaitIci()) remettreIci(null);
  if (projet) retenir(duProjet(projet.id), projet.choix ?? null);
  poser(projet?.choix ?? compte ?? lire(ICI));
}

/** Le bouton clair / sombre hors d'un projet : appliqué et retenu ici ; dans le Studio, gardé aussi sur le compte (sans réponse, il part au prochain projet ouvert). */
export function choisirIci(v: "light" | "dark") {
  poser(v); retenir(ICI, v);
  if (!/^\/studio(\/|$)/.test(window.location.pathname)) return;
  if (vus.account) vus.account = { ...vus.account, appearance: v };
  studioFetch("/api/studio/ui-prefs", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope: "account", prefs: { appearance: v }, fusion: true }) })
    .then((r) => { if (r.ok && lire(ICI) === v) retenir(COMPTE, v); }).catch(() => {});
}

/**
 * Un réglage qui vaut pour tout le Studio, fenêtres comprises : posé sur la page entière (globals.css) et retenu sur l'appareil pour le premier dessin
 * (src/app/layout.tsx), l'exception d'un projet restant chez lui, comme le clair ou le sombre. `pose` : ce qui change la page ; le reste est ce qu'elle est d'elle-même.
 */
const surLaPage = <T extends string>(nom: "texte" | "bleu", pose: readonly T[]) => (compte: T | null | undefined, projet?: { id: string; choix: T | null | undefined }) => {
  const garder = (cle: string, v: T | null | undefined) => { try { if (v) localStorage.setItem(cle, v); else localStorage.removeItem(cle); } catch { /* stockage indisponible : le réglage se pose après le premier dessin */ } };
  garder(`ecs-${nom}`, compte);
  if (projet) garder(`ecs-${nom}:${projet.id}`, projet.choix);
  const r = document.documentElement, v = projet?.choix ?? compte;
  if (v && pose.includes(v)) r.dataset[nom] = v; else delete r.dataset[nom];
};
/** « TAILLE DU TEXTE : GRANDE » : le menu et la conversation étaient seuls à grandir. */
export const poserLeTexte = surLaPage<SynaTextSize>("texte", ["large"]);
/** « BLEU D'ACCENT » : seul le cadre changeait de bleu ; au téléphone, on ne voyait presque rien. Le bleu d'encre, ou rien de choisi : les bleus du Studio, inchangés. */
export const poserLeBleu = surLaPage<SynaAccent>("bleu", ["cobalt", "prusse"]);

/** Posés dans le cadre du Studio : hors d'un projet aussi, l'apparence, la taille du texte et le bleu du compte s'affichent (la liste des projets d'un autre appareil les ignorait). Dans un projet, `syna-prefs.tsx` s'en charge. */
export function ApparenceDuCompte({ choix, texte, bleu }: { choix: SynaAppearance | null; texte?: SynaTextSize; bleu?: SynaAccent | null }) {
  const dansUnProjet = !!useParams<{ projectId?: string }>().projectId;
  useEffect(() => { if (!dansUnProjet && !choixFaitIci()) poserApparence(choix); }, [choix]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dansUnProjet) poserLeTexte(texte); }, [texte]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dansUnProjet) poserLeBleu(bleu); }, [bleu]); // eslint-disable-line react-hooks/exhaustive-deps
  // L'accueil public et les pages sans compte gardent leur taille et leur bleu.
  useEffect(() => () => { const r = document.documentElement; delete r.dataset.texte; delete r.dataset.bleu; }, []);
  return null;
}

const suivreLaPage = (f: () => void) => { const o = new MutationObserver(f); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => o.disconnect(); };
/** Ce qui s'affiche vraiment est sombre : le choix posé sur la page, sinon l'appareil. */
export function useSombre(): boolean {
  const pose = useSyncExternalStore(suivreLaPage, () => document.documentElement.dataset.theme ?? "", () => ""), appareil = useAppareilSombre();
  return pose === "dark" || (pose !== "light" && appareil);
}

export const apparenceIci = () => lire(ICI);
/** L'appareil oublie le choix fait ici, ou le retrouve (« Annuler »). */
export function remettreIci(v: SynaAppearance | null) { retenir(ICI, v); retenir(COMPTE, null); }
