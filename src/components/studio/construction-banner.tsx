"use client";
/** Pendant que SINA crée le projet : une ligne dans les espaces, pour dire que tout reste ouvert et que ce qu'on y met lui sert. */
import { usePathname } from "next/navigation";
import { useT } from "../i18n";

export function ConstructionBanner() {
  const t = useT();
  // Sur le tableau de bord, la page le dit déjà : la ligne ne s'affiche que dans les espaces.
  if ((usePathname().split("/")[3] ?? "pilote") === "pilote") return null;
  return <p role="status" className="mb-4 rounded-2xl bg-signal-soft px-4 py-2.5 text-sm" data-construction-banner><b className="font-semibold">{t("SINA crée votre projet avec vous.", "SINA is creating your project with you.")}</b> {t("Tout reste ouvert : ce que vous ajoutez ou corrigez ici, elle s'en sert.", "Everything stays open: she uses whatever you add or correct here.")}</p>;
}
