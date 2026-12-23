"use client";
/**
 * ENVOYER VERS LE RÉSEAU, D'UN GESTE (engagement 6 : « le partage ouvre le réseau avec l'image, le texte est déjà copié »). Sur un
 * téléphone, la feuille de partage reçoit toutes les images d'un coup. Il exige que les fichiers soient déjà là au moment où le doigt
 * touche le bouton : ils sont préparés avant. Sur un ordinateur, on les enregistre. Servi à la journée et à la fenêtre « Publier ».
 */
import { useEffect, useState } from "react";

export type AEnvoyer = { cle: string; url: string; nom: string; mime?: string };
/** Un téléphone (ou une tablette) qui sait partager des fichiers ; jamais un ordinateur. */
const auDoigt = () => typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function" && window.matchMedia("(pointer: coarse)").matches;

export function useEnvoi(medias: AEnvoyer[]): { /** Les fichiers sont prêts : « Envoyer » peut s'afficher. */ pret: boolean; envoyer: () => Promise<"envoye" | "annule" | "rate"> } {
  const cle = medias.map((m) => m.cle).join(","), [prets, setPrets] = useState<{ cle: string; fichiers: File[] } | null>(null);
  useEffect(() => {
    if (!cle || !auDoigt()) return;
    let fini = false;
    void Promise.all(medias.map(async (m) => { const r = await fetch(m.url); if (!r.ok) throw new Error(); const b = await r.blob(); return new File([b], m.nom, { type: b.type || m.mime || "" }); }))
      .then((fichiers) => { if (!fini && navigator.canShare({ files: fichiers })) setPrets({ cle, fichiers }); }).catch(() => { /* il reste « Enregistrer » */ });
    return () => { fini = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  const fichiers = prets?.cle === cle ? prets.fichiers : null;
  return {
    pret: !!fichiers,
    envoyer: async () => {
      if (!fichiers) return "rate";
      try { await navigator.share({ files: fichiers }); return "envoye"; } catch (e) { return (e as Error).name === "AbortError" ? "annule" : "rate"; }
    },
  };
}

/** Tout enregistrer sur l'appareil, l'un après l'autre (un navigateur bloque deux téléchargements lancés au même instant). */
export async function enregistrerTout(medias: { url: string; nom: string }[]): Promise<void> {
  for (const m of medias) { const a = document.createElement("a"); a.href = m.url; a.download = m.nom; document.body.appendChild(a); a.click(); a.remove(); await new Promise((r) => setTimeout(r, 350)); }
}
