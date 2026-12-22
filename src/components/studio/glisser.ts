"use client";
/**
 * Glisser une chose d'un jour à l'autre, à la souris comme au doigt (22 décembre 2026 : le calendrier ne se déplaçait qu'à la
 * souris). À la souris, on prend la carte entière ; au doigt, sa poignée, pour que la page défile normalement ailleurs. La page
 * suit quand on arrive au bord. Un simple clic reste un clic.
 */
import { useCallback, useEffect, useRef, useState } from "react";

type Vol = { id: string; x: number; y: number; cible: string | null; largeur: number };
const cibleSous = (x: number, y: number) => (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-depot]")?.dataset.depot ?? null;
function defile(el: Element | null): Element {
  for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 4) return e; }
  return document.scrollingElement ?? document.documentElement;
}

export function useGlisser(deposer: (id: string, cible: string) => void) {
  const [vol, setVol] = useState<Vol | null>(null);
  const fin = useRef<(() => void) | null>(null), depot = useRef(deposer); depot.current = deposer;
  useEffect(() => () => fin.current?.(), []);
  const saisir = useCallback((e: React.PointerEvent, id: string) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const depart = { x: e.clientX, y: e.clientY }, page = defile(e.currentTarget as Element);
    const largeur = Math.min(260, (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-carte]")?.offsetWidth ?? 200);
    let en = false, y = e.clientY, x = e.clientX, roule = 0;
    const suivre = () => { const h = window.innerHeight; const haut = 110 - y, bas = y - (h - 90); /* plus on est près du bord, plus vite la page suit : on peut encore viser. */ if (haut > 0) page.scrollBy(0, -Math.min(9, 1 + haut / 9)); else if (bas > 0) page.scrollBy(0, Math.min(9, 1 + bas / 9)); if (en) { const cible = cibleSous(x, y); setVol((v) => v && v.cible !== cible ? { ...v, cible } : v); } roule = requestAnimationFrame(suivre); };
    const bouge = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      x = m.clientX; y = m.clientY;
      if (!en) { if (Math.hypot(x - depart.x, y - depart.y) < 7) return; en = true; document.body.style.userSelect = "none"; roule = requestAnimationFrame(suivre); }
      m.preventDefault(); setVol({ id, x, y, cible: cibleSous(x, y), largeur });
    };
    const arrete = () => { cancelAnimationFrame(roule); document.body.style.userSelect = ""; setVol(null); fin.current = null; window.removeEventListener("pointermove", bouge); window.removeEventListener("pointerup", lache); window.removeEventListener("pointercancel", arrete); window.removeEventListener("keydown", echap); };
    const lache = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      const cible = en ? cibleSous(m.clientX, m.clientY) : null;
      // Le lâcher ne doit pas ouvrir la carte : le clic qui suit est retenu une fois.
      if (en) { const retiens = (c: MouseEvent) => { c.stopPropagation(); c.preventDefault(); }; window.addEventListener("click", retiens, { capture: true, once: true }); setTimeout(() => window.removeEventListener("click", retiens, true), 60); }
      arrete(); if (cible) depot.current(id, cible);
    };
    const echap = (k: KeyboardEvent) => { if (k.key === "Escape") arrete(); };
    fin.current = arrete;
    window.addEventListener("pointermove", bouge, { passive: false }); window.addEventListener("pointerup", lache); window.addEventListener("pointercancel", arrete); window.addEventListener("keydown", echap);
  }, []);
  /** À poser sur la carte (souris) et sur sa poignée (doigt, avec `touch-none`). */
  const carte = (id: string) => ({ onPointerDown: (e: React.PointerEvent) => { if (e.pointerType === "mouse") saisir(e, id); }, onDragStart: (e: React.DragEvent) => e.preventDefault() });
  const poignee = (id: string) => ({ onPointerDown: (e: React.PointerEvent) => { e.stopPropagation(); saisir(e, id); } });
  return { vol, carte, poignee };
}
