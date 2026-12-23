/** Les jeux de couleurs d'un thème, faits avec les couleurs exactes de la marque (ou du site repris). Aucune dépendance au serveur. */
import { contrast, ensureContrast, isDark, mix, onColor } from "../color";

export type JeuDeCouleurs = { background: string; surface: string; text: string; muted: string; accent: string; accent_text: string; border: string };
type Palette = { dark: string; primary: string; secondary: string; accent: string; light: string };

export function jeu(bg: string, text: string, accent: string): JeuDeCouleurs {
  // Le texte est gardé tel quel s'il reste lisible (contraste 4,5:1) ; sinon il est foncé ou éclairci juste assez.
  const t = contrast(text, bg) >= 4.5 ? text : ensureContrast(text, bg, 4.5);
  return {
    background: bg,
    surface: mix(bg, t, 0.045),
    text: t,
    muted: ensureContrast(mix(t, bg, 0.35), bg, 4.5),
    accent,
    accent_text: onColor(accent),
    border: mix(bg, t, 0.14),
  };
}

export function siteSchemes(pal: Palette): Record<string, { settings: JeuDeCouleurs }> {
  const bg = pal.light;
  const alt = pal.secondary !== pal.light && contrast(pal.dark, pal.secondary) >= 4.5 && !isDark(pal.secondary) === !isDark(bg) ? pal.secondary : mix(bg, pal.dark, 0.05);
  return {
    "scheme-1": { settings: jeu(bg, pal.dark, pal.primary) },
    "scheme-2": { settings: jeu(alt, pal.dark, pal.primary) },
    // Fond sombre (héros sur photo, pied de page sombre) : boutons à la couleur de marque si elle reste visible.
    "scheme-3": { settings: jeu(pal.dark, pal.light, [pal.primary, pal.accent].find((c) => contrast(c, pal.dark) >= 3) ?? pal.light) },
    "scheme-4": { settings: jeu(pal.primary, onColor(pal.primary), onColor(pal.primary)) },
  };
}

const HEX = /^#[0-9a-f]{6}$/i;
/** Les jeux d'une charte, si ses cinq couleurs sont là ; `null` sinon (le thème garde alors les siennes). */
export function jeuxDeLaCharte(pal: Partial<Palette> | null | undefined): Record<string, { settings: JeuDeCouleurs }> | null {
  const p = pal ?? {};
  return [p.dark, p.primary, p.secondary, p.accent, p.light].every((c) => typeof c === "string" && HEX.test(c)) ? siteSchemes(p as Palette) : null;
}
