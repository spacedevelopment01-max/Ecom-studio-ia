"use client";
/** Pose la phrase de `bulles.ts` sur le champ que le navigateur vient de refuser, et la retire dès qu'on le corrige ou qu'on réessaie. */
import { useEffect } from "react";
import { bulle } from "./bulles";
import { useT } from "./i18n";

type Champ = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const estUnChamp = (x: EventTarget | null): x is Champ => x instanceof HTMLInputElement || x instanceof HTMLSelectElement || x instanceof HTMLTextAreaElement;
const retirer = (c: Champ) => { if (c.dataset.bulle) { delete c.dataset.bulle; c.setCustomValidity(""); } };

export function BullesDuNavigateur() {
  const t = useT();
  useEffect(() => {
    const refus = (e: Event) => {
      const c = e.target;
      if (!estUnChamp(c)) return;
      const n = c instanceof HTMLSelectElement ? null : c, i = c instanceof HTMLInputElement ? c : null;
      const phrase = bulle(c.validity, { liste: c instanceof HTMLSelectElement, type: c.type, min: i?.min, max: i?.max, minLength: n?.minLength, maxLength: n?.maxLength, aide: c.title || undefined });
      if (phrase) { c.setCustomValidity(t(...phrase)); c.dataset.bulle = "1"; }
    };
    const corrige = (e: Event) => { if (estUnChamp(e.target)) retirer(e.target); };
    // Réessayer relit toujours le vrai état du champ : une valeur posée par l'écran lui-même ne laisse jamais un refus périmé.
    const reessaie = (e: Event) => {
      const b = e.target instanceof Element ? e.target.closest<HTMLButtonElement>("button, input[type=submit]") : null;
      b?.form?.querySelectorAll<Champ>("[data-bulle]").forEach(retirer);
    };
    document.addEventListener("invalid", refus, true); document.addEventListener("input", corrige, true); document.addEventListener("change", corrige, true); document.addEventListener("click", reessaie, true);
    return () => { document.removeEventListener("invalid", refus, true); document.removeEventListener("input", corrige, true); document.removeEventListener("change", corrige, true); document.removeEventListener("click", reessaie, true); };
  }, [t]);
  return null;
}
