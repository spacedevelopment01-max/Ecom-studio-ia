// Le dialogue plein écran et la carte du tableau de bord ont chacun leurs étoiles.
export function returnToSky(map: Element | null) {
  const star = map?.querySelector<HTMLButtonElement>('.cs-star[aria-pressed="true"]');
  if (!star) return;
  star.focus({ preventScroll: true });
  star.closest(".cs-panorama")?.scrollIntoView({ block: "center" });
}
