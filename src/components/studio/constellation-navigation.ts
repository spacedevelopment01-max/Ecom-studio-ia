import type { MouseEvent } from "react";

/** Ouvre ce qui est replié autour d'un endroit : « Ce qui a été construit » se replie quand tout est validé, et le lien n'y montrait rien. */
export function deplier(endroit: Element | null) {
  for (let e = endroit; e; e = e.parentElement) if (e instanceof HTMLDetailsElement) e.open = true;
}

// Un saut dans le tableau de bord ne doit pas créer une entrée d’historique sans état du routeur.
export function voirEtape(event: MouseEvent<HTMLAnchorElement>, fermer?: () => void) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const cible = document.getElementById(event.currentTarget.hash.slice(1));
  if (!cible) return;
  event.preventDefault();
  fermer?.();
  deplier(cible);
  requestAnimationFrame(() => {
    cible.focus({ preventScroll: true });
    cible.scrollIntoView({ block: "start" });
  });
}

// Le dialogue plein écran et la carte du tableau de bord ont chacun leurs étoiles.
export function returnToSky(map: Element | null) {
  const star = map?.querySelector<HTMLButtonElement>('.ciel-etoile[aria-pressed="true"]');
  if (!star) return;
  star.focus({ preventScroll: true });
  star.closest(".cs-panorama")?.scrollIntoView({ block: "center" });
}
