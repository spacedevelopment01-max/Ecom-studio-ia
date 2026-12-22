/**
 * Cohérence avec le Project Brain (Autopilot V2) : une publication garde la trace des produits dont elle parle et de
 * leur prix au moment de la rédaction (`brief.items`). Produit retiré du catalogue : il n'est plus promu (publication
 * bloquée, à revoir). Prix modifié depuis : la publication est remise en relecture avant tout envoi.
 */
import { json, now, one, run } from "../db";
import { montantsDe } from "../faits-changes";
import type { Project } from "../projects";

export type BrainIssues = { removed: string[]; priceChanged: string[] };

/** Le produit principal du projet, cité par une publication : il vit à part du catalogue, son prix se suit pareil. */
export const PRINCIPAL = "offer";
type AvecSesProduits = Pick<Project, "catalog" | "business"> & Partial<Pick<Project, "product">>;
const actuel = (p: AvecSesProduits, key: string): { price: number | null } | undefined => (key === PRINCIPAL ? (p.product?.price.amount != null ? { price: p.product.price.amount } : undefined) : p.catalog.find((c) => c.key === key));

export function brainIssues(p: AvecSesProduits, brief: string | null | undefined): BrainIssues {
  const items = json<{ items?: { key: string; name: string; price: number | null }[] }>(brief ?? "{}", {}).items ?? [];
  const out: BrainIssues = { removed: [], priceChanged: [] };
  if (p.business === "services" || !items.length) return out;
  for (const it of items) {
    if (it.key.startsWith("svc:") || (it.key === PRINCIPAL && (it.price == null || !actuel(p, PRINCIPAL)))) continue;
    const cur = actuel(p, it.key);
    if (!cur) out.removed.push(it.name);
    else if ((cur.price ?? null) !== (it.price ?? null)) out.priceChanged.push(it.name);
  }
  return out;
}

/** Les prix retenus au moment d'écrire suivent le catalogue, dès que l'ancien n'est plus écrit dans le texte. */
export function suivreLesPrix(p: AvecSesProduits, postId: string): { reste: string[] } {
  const r = one<{ id: string; title: string; caption: string; brief: string | null }>("SELECT id,title,caption,brief FROM posts WHERE id=?", postId), b = json<{ items?: { key: string; name: string; price: number | null }[] }>(r?.brief ?? "{}", {}), reste: string[] = [];
  if (!r || !b.items?.length || p.business === "services") return { reste };
  const ecrits = montantsDe(`${r.title}\n${r.caption}`);
  const autres = new Set([...p.catalog.map((c) => c.price), p.product?.price.amount].map((x) => (x ?? -1) / 100));
  let change = false;
  const items = b.items.map((it) => {
    const c = actuel(p, it.key);
    if (!c || (it.key === PRINCIPAL && it.price == null) || (c.price ?? null) === (it.price ?? null)) return it;
    // L'ancien prix est encore écrit, et ce n'est le prix d'aucun autre produit : le texte n'est pas à jour.
    if (it.price != null && ecrits.includes(it.price / 100) && !autres.has(it.price / 100)) { reste.push(it.name); return it; }
    change = true;
    return { ...it, price: c.price ?? null };
  });
  if (change) run("UPDATE posts SET brief=?, updated_at=? WHERE id=?", JSON.stringify({ ...b, items }), now(), r.id);
  return { reste };
}
