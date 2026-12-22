"use client";
/**
 * L'APERÇU DIT QU'IL ARRIVE (22 décembre 2026). Un site met parfois quelques secondes à s'afficher : le client voyait un grand carré blanc, sans
 * un mot. La phrase est posée DERRIÈRE l'aperçu, qui reste transparent jusque-là : elle disparaît dès que la page se peint, sans jamais la couvrir.
 */
import { useState, type ReactNode } from "react";
import { Spinner } from "../ui";
import { useT } from "../i18n";

export function useApercu(cle: string): { onLoad: () => void; /** À poser sur l'aperçu, avec `relative`. */ fond: string; mot: ReactNode } {
  const t = useT(), [charge, setCharge] = useState<string | null>(null), la = charge === cle;
  return {
    onLoad: () => setCharge(cle),
    fond: la ? "bg-white" : "bg-transparent",
    mot: la ? null : <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted" role="status" data-apercu-arrive><span className="flex items-center gap-2"><Spinner />{t("Votre site s'affiche…", "Your site is loading…")}</span></div>,
  };
}
