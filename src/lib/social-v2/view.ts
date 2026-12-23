import type { HorsAngle } from "../marketing-strategy";
import {recordedContentStrategy} from '../strategy-consumption';
/**
 * Vue d'une publication pour l'interface (ancienne ou V2) : statut, réseau, format, médias, pilier, approbation de la
 * version actuelle, défauts bloquants, niveau de prise en charge du réseau.
 */
import { json } from "../db";
import { postView } from "../posts";
import type { Project } from "../projects";
import { approvalValid } from "./approval";
import { checkPost } from "./quality";
import { platformSpec } from "./platforms";
import { chiffresDe } from "./ce-qui-marche";

export function postViewV2(p: Project, r: any, o: { gate?: boolean; horsAngle?: Map<string, HorsAngle> } = {}) {
  const base = postView(r);
  const g = o.gate ? checkPost(p, r.id) : null;
  return {
    ...base,
    marketingStrategy:recordedContentStrategy(p.id,"post",r.id),
    editorial:json<{editorial?:unknown}>(r.brief??"{}",{}).editorial??null,
    engine: r.engine ?? "v1",
    // Semaine éditoriale : le nom du rôle (« Question fréquente »), jamais son code interne (« 5:faq »).
    pillar: (/^\d:/.test(r.pillar ?? "") ? json<{ roleTitle?: string }>(r.brief ?? "{}", {}).roleTitle : null) ?? r.pillar ?? null,
    objective: r.objective ?? null,
    approvedValid: approvalValid(r),
    approvedHash: r.approved_hash ?? null,
    userEdited: !!r.user_edited,
    blocking: g?.blocking ?? [],
    issues: g?.issues ?? [],
    /** Ce qui la retient, en codes : l'écran propose le geste qui convient (relire un prix, remplacer un produit…). */
    codes: g?.codes ?? [],
    /** Combien d'images ou de vidéos n'attendent que son regard : ce n'est pas un défaut à corriger. */
    aRegarder: g?.aRegarder?.length ?? 0,
    /** Les produits dont elle parle, pour remplacer celui qui a été retiré. */
    produits: json<{ items?: { key: string; name: string }[] }>(r.brief ?? "{}", {}).items?.map((x) => ({ key: x.key, name: x.name })) ?? [],
    /** Validée avant l'angle ou les informations d'aujourd'hui : à confirmer (« Elle convient toujours »). */
    horsAngle: o.horsAngle?.get(r.id) ?? null,
    /** Publiée par le client lui-même : le geste se reprend. */
    parLeClient: r.status === "published" && !r.remote_id,
    /** Ce qu'elle a fait sur le réseau, noté par lui (jamais estimé). */
    chiffres: r.status === "published" ? chiffresDe(r.id) : null,
    level: platformSpec(r.network).level,
  };
}
