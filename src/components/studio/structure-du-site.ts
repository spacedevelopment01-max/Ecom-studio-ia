/**
 * Un geste sur les parties d'une page se voit tout de suite (24 décembre 2026) : une section glissée revenait à son ancienne place jusqu'à la relecture, et
 * un second geste repartait de l'ordre d'avant. Mêmes règles que le serveur (theme/ops.ts) ; sa réponse reste celle qui fait foi.
 */
type Partie = { id: string; disabled: boolean; locked: boolean; layout?: { key: string; value: string | boolean }[] };
type Vue = { structure: { template: string; sections: Partie[] }[]; motion?: { enabled: boolean; intensity: string; parallax: boolean } };
export type GesteDuSite = { op: string; template?: string; section?: string; key?: string; value?: unknown; position?: { index: number }; disabled?: boolean; locked?: boolean };
const MOUVEMENT: Record<string, "enabled" | "intensity" | "parallax"> = { motion_enabled: "enabled", motion_intensity: "intensity", motion_parallax: "parallax" };

export function apresLesGestes<V extends Vue>(vue: V, gestes: GesteDuSite[]): V {
  return gestes.reduce<V>((v, g) => {
    if (g.op === "set_global") return v.motion && MOUVEMENT[g.key ?? ""] ? { ...v, motion: { ...v.motion, [MOUVEMENT[g.key!]]: g.value } } : v;
    const page = (f: (l: Partie[]) => Partie[]): V => ({ ...v, structure: v.structure.map((t) => (t.template === g.template ? { ...t, sections: f(t.sections) } : t)) });
    const elle = (f: (s: Partie) => Partie) => page((l) => l.map((s) => (s.id === g.section ? f(s) : s)));
    switch (g.op) {
      case "move_section": return page((l) => { const s = l.find((x) => x.id === g.section), reste = l.filter((x) => x !== s); if (s) reste.splice(g.position!.index, 0, s); return reste; });
      case "remove_section": return page((l) => l.filter((x) => x.id !== g.section));
      case "toggle_section": return elle((s) => ({ ...s, disabled: !!g.disabled }));
      case "lock": return elle((s) => ({ ...s, locked: !!g.locked }));
      case "set_setting": return elle((s) => ({ ...s, layout: s.layout?.map((x) => (x.key === g.key ? { ...x, value: g.value as string | boolean } : x)) }));
      default: return v;
    }
  }, vue);
}

/** Une page de l'aperçu sans ce qui suit « ? » : « /search?q= » et « /search » sont la même. */
export const cheminSeul = (x: string) => x.split(/[?#]/)[0];
/** La page gardée de la visite d'avant s'ouvre encore si elle existe toujours : une page ou un produit retiré laisse la place à l'accueil. */
export function pageToujoursLa(chemin: string, site: { pages: { handle: string }[]; products?: { handle: string }[] }): boolean {
  const c = cheminSeul(chemin), page = /^\/pages\/([^/]+)$/.exec(c)?.[1], produit = /^\/products\/([^/]+)$/.exec(c)?.[1];
  if (page) return site.pages.some((x) => x.handle === page);
  if (produit) return !!site.products?.some((x) => x.handle === produit);
  return /^\/(collections(\/[\w-]+)?|cart|search|404)$/.test(c);
}
