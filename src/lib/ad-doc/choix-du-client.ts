/**
 * CE QUE LE CLIENT A CHANGÉ SUIT SA CRÉATION (24 décembre 2026). Adaptée à un autre format, une publicité retouchée était refaite par le moteur : le titre qu'il
 * avait mis en rose redevenait blanc, le logo qu'il avait masqué revenait, le bouton qu'il avait retiré devenait « OK ». Ses choix se lisent en comparant sa
 * création à celle que le moteur referait au même format ; eux seuls se reportent, le reste suit la nouvelle mise en page.
 */
import type { AdDocument, Layer } from "./types";

type Champs = Record<string, unknown>;
/** Reportés partout : ce qui se voit ou non, ses mots, ses images. */
const TOUJOURS = ["visible", "locked", "opacity", "text", "assetId", "crop"];
/** Reportés d'un format à l'autre seulement : un nouveau modèle apporte ses couleurs et ses lettres. */
const STYLE = ["color", "fill", "stroke", "uppercase", "align", "lineHeight", "rotation", "shape", "fit", "filter", "duotone"];
const change = (a: unknown, b: unknown) => JSON.stringify(a ?? null) !== JSON.stringify(b ?? null);

/** `refaite` : la création telle que le moteur la referait au format de `sienne` ; `neuve` : la nouvelle composition, sur laquelle ses choix se posent. */
export function reporterSesChoix(refaite: AdDocument, sienne: AdDocument, neuve: AdDocument, o: { style: boolean }): AdDocument {
  const par = (d: AdDocument) => new Map(d.layers.map((l) => [l.id, l]));
  const avant = par(refaite), siens = par(sienne);
  return {
    ...neuve,
    layers: neuve.layers.flatMap((n): Layer[] => {
      const b = avant.get(n.id), s = siens.get(n.id);
      if (b && !s) return []; // retiré par lui
      if (!b || !s || s.kind !== n.kind || b.kind !== n.kind) return [n];
      const de = b as unknown as Champs, a = s as unknown as Champs, garde: Champs = {};
      for (const k of o.style ? [...TOUJOURS, ...STYLE] : TOUJOURS) if (change(de[k], a[k])) garde[k] = a[k];
      if (o.style && "font" in n && "font" in s && "font" in b) {
        const police: Champs = {};
        for (const k of ["family", "weight", "italic"] as const) if (s.font[k] !== b.font[k]) police[k] = s.font[k];
        if (Object.keys(police).length) garde.font = { ...n.font, ...police };
        if (n.kind === "text" && s.kind === "text" && b.kind === "text" && s.letterSpacing !== b.letterSpacing) garde.letterSpacing = (s.letterSpacing * n.font.size) / s.font.size;
      }
      return [Object.keys(garde).length ? ({ ...n, ...garde, userEdited: true } as Layer) : n];
    }),
  };
}
