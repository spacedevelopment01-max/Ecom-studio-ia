/**
 * La couleur d'une forme, telle que le client la voit et la change (24 décembre 2026). Un voile du Studio est un dégradé de trois teintes transparentes : le
 * nuancier le montrait noir, et changer sa couleur ne peignait que son premier bord, opaque, qui cachait la photo.
 */
import type { Fill } from "./types";

/** « #RRGGBB » d'une couleur écrite #RGB, #RRGGBB, #RRGGBBAA ou rgba(…) ; noir quand elle est illisible. */
export function hexDe(c: string): string {
  if (/^#[0-9a-f]{6}/i.test(c)) return c.slice(0, 7);
  if (/^#[0-9a-f]{3}$/i.test(c)) return `#${[...c.slice(1)].map((x) => x + x).join("")}`;
  const m = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  return m ? `#${m.slice(1, 4).map((x) => Math.min(255, Number(x)).toString(16).padStart(2, "0")).join("")}` : "#000000";
}

/** La nouvelle couleur, avec la transparence de l'ancienne. */
function teinte(avant: string, apres: string): string {
  const c = hexDe(apres), voile = avant.match(/^rgba\(.*,\s*([0-9.]+)\s*\)$/i)?.[1];
  if (/^#[0-9a-f]{8}$/i.test(avant)) return c + avant.slice(7);
  if (!voile || Number(voile) >= 1) return apres;
  const n = parseInt(c.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${voile})`;
}

/** Un fond uni ou un dégradé dans une autre couleur : toutes ses teintes de la même couleur suivent, chacune garde sa transparence. */
export function recolorer(f: Fill | null, c: string): Fill {
  if (typeof f !== "object" || !f) return teinte(f ?? "", c);
  const base = hexDe(f.stops[0]?.color ?? "").toLowerCase();
  return { ...f, stops: f.stops.map((s, i) => (i === 0 || hexDe(s.color).toLowerCase() === base ? { ...s, color: teinte(s.color, c) } : s)) };
}
