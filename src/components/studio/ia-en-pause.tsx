"use client";
/**
 * POURQUOI L'IA NE CRÉE RIEN EN CE MOMENT (23 décembre 2026). Cinq écrans disaient « compte sans abonnement, budget du mois utilisé ou IA
 * momentanément indisponible » : au client de deviner. Le Studio sait laquelle des trois : il la dit, avec ce qu'il peut faire.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "../ui";
import { useLang, useT } from "../i18n";
import { useProject, type Overview } from "./project-context";

export type CauseIa = "forfait" | "budget" | "panne";
/** Le budget lu avec le projet dit la cause ; ni forfait ni budget en défaut : c'est le service d'IA qui ne répond pas. */
export const causeIa = (d: Pick<Overview, "aiBudget"> | null): CauseIa => (d?.aiBudget === null ? "forfait" : d?.aiBudget?.usage.paused ? "budget" : "panne");

export function IaEnPause({ children, className }: { /** Ce que le client peut faire en attendant, sur cet écran. */ children?: ReactNode; className?: string }) {
  const t = useT(), { lang } = useLang(), { data } = useProject(), cause = causeIa(data), fin = data?.aiBudget?.renewsAt;
  const jour = fin ? new Date(fin).toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long" }).replace(/^1 (?=\p{L})/u, lang === "en" ? "1 " : "1er ") : null;
  const lien = "font-medium text-ink underline underline-offset-2";
  return (
    <p className={cx("text-sm text-muted", className)} data-ia-en-pause={cause}>
      {cause === "forfait" ? <>{t("L'IA fait partie des forfaits, et ce projet n'en a pas encore.", "AI comes with the plans, and this project doesn't have one yet.")} <Link href="/studio/compte#forfaits" className={lien}>{t("Voir les forfaits", "See the plans")}</Link></>
        : cause === "budget" ? <>{jour ? t(`Le budget d'IA de ce mois est utilisé. Il repart le ${jour}, ou tout de suite avec une recharge.`, `This month's AI budget is used up. It starts again on ${jour}, or right away with a top-up.`) : t("Le budget d'IA de ce mois est utilisé.", "This month's AI budget is used up.")} <Link href="/studio/compte#ia" className={lien}>{t("Voir mon budget d'IA", "See my AI budget")}</Link></>
        : t("Le service d'IA ne répond pas pour le moment. Rien n'est perdu et rien n'est décompté : réessayez un peu plus tard.", "The AI service isn't responding right now. Nothing is lost and nothing is charged: try again a little later.")}
      {children ? <> {children}</> : null}
    </p>
  );
}
