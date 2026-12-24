"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useApi } from "../ui";
import type { Brand, BusinessType, ProductProfile, ProjectSettings, ServiceProfile, Strategy } from "@/lib/project-types";

export type JobView = { id: string; mediaTarget?: import("@/lib/jobs").MediaTarget; type: string; label: string; status: string; progress: number; message: string; error: string | null; failureCode?:string; result: any; createdAt: number; updatedAt: number; finishedAt: number | null; alive?: boolean; idleMs?: number; estimate?: { ms: number; source: "history" | "default" } | null; startedAt?: number };
export type Overview = {
  preparation?: {revision:number}|null;
  /** Forfait du projet (null : découverte, sans abonnement). */
  plan?: string | null;
  project: { id: string; name: string; status: string; platform: string; storeUrl: string | null; createdAt: number; updatedAt: number; sectorLabel: string; business: BusinessType };
  /** Pour un projet de services, `product` décrit l'activité et `services` l'offre. */
  product: ProductProfile;
  business: BusinessType;
  previewSandbox?: string;
  services: ServiceProfile;
  servicesVersion?:number;
  brand: Brand | null;
  strategy: Strategy | null;
  settings: ProjectSettings;
  active: JobView[];
  /** L'heure de la dernière tâche finie. */
  derniereFin?: number;
  counts: Record<string, number>;
  posts: Record<string, number>;
  /** Publications qui attendent le client : le même compte que l'onglet. */
  publicationsAFaire: number;
  theme: { versionId: string; number: number; direction: string; summary: string; updatedAt: number } | null;
  /** Le site fait par SINA ; `valide` : le client l'a gardé. */
  siteDeSina?: { valide: boolean } | null;
  /** SINA crée encore le projet : l'étape où en est le client. */
  creation?: { n: number; sur: number; nom: [fr: string, en: string] } | null;
  /** Les onglets propres au métier : Biens, Carte, Réalisations. */
  contenus?: import("@/lib/metier-contenus").ContenusDuMetier;
  /** Produits en vente au Catalogue (boutique). */
  enVente?: number;
  logoUrl: string | null;
  coverUrl: string | null;
  cutoutUrl: string | null;
  ai: { llm: boolean; image: boolean; video: boolean; ugc?: boolean; ugcVoice?: boolean; credits?: boolean; mode?: "ai" | "local" };
  credits: { usedPct: number; alert: boolean; paused: boolean; empty?: boolean };
  /** Budget IA de ce projet en % (null : découverte, l'IA n'est pas incluse). */
  aiBudget?: { usage: AiBudgetUsage; renewsAt: number } | null;
};

export type AiBudgetUsage = { plan: { used: number }; credits: { used: number } | null; paused: boolean; pending?: boolean; /** Base des % de coût (jamais affichée). */ baseMicro?: number };

const Ctx = createContext<{ id: string; data: Overview | null; reload: () => Promise<void>; error: string | null } | null>(null);

/** Un enregistrement qui peut changer ce que dit le menu (ses pastilles, le nom, le statut). La fin d'une tâche est annoncée d'ici même. */
export const toucheLeProjet = (url: string) => /^\/api\/(syna|jobs|files|projects)\//.test(url) && !/\/(tache-finie|syna\/open)$/.test(url);

export function ProjectProvider({ id, children }: { id: string; children: ReactNode }) {
  // Rafraîchi toutes les 3,5 s seulement pendant une tâche ; au repos toutes les 15 s (un lancement depuis l'écran
  // recharge aussitôt et repasse en rythme rapide).
  const [busy, setBusy] = useState(true);
  const first = useApi<Overview>(`/api/projects/${id}`, { poll: busy ? 3500 : 15000 });
  useEffect(() => {
    if (first.data) setBusy(first.data.active.length > 0);
  }, [first.data]);
  // Une tâche vient de finir (image, publication, article, travail de SINA) : les écrans ouverts relisent ce qu'ils montrent, sans recharger la page.
  const fin = useRef<number | null>(null), lue = first.data?.derniereFin;
  useEffect(() => {
    if (lue === undefined) return;
    if (fin.current !== null && lue > fin.current) window.dispatchEvent(new CustomEvent("studio:ecrit", { detail: `/api/projects/${id}/tache-finie` }));
    fin.current = lue;
  }, [id, lue]);
  // Un enregistrement se voit au menu aussitôt, où qu'il soit fait, sans attendre le prochain tour (jusqu'à quinze secondes).
  const relire = first.reload;
  useEffect(() => {
    let h: ReturnType<typeof setTimeout> | undefined;
    const ecrit = (e: Event) => { if (!toucheLeProjet(String((e as CustomEvent).detail ?? ""))) return; clearTimeout(h); h = setTimeout(() => void relire(), 400); };
    window.addEventListener("studio:ecrit", ecrit);
    return () => { clearTimeout(h); window.removeEventListener("studio:ecrit", ecrit); };
  }, [relire]);
  return <Ctx.Provider value={{ id, data: first.data, reload: first.reload, error: first.error }}>{children}</Ctx.Provider>;
}

/** Projet ouvert, ou null hors d'un projet (pages du compte). */
export const useOptionalProject = () => useContext(Ctx);

export function useProject() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useProject hors du projet");
  return v;
}

/** Suivi d'une tâche lancée depuis un espace (rafraîchit le projet à la fin). */
export function useJobWatch() {
  const { data } = useProject();
  return (jobId: string | null | undefined) => (jobId ? data?.active.find((j) => j.id === jobId) ?? null : null);
}
