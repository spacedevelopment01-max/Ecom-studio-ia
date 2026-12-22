"use client";
import { usePathname } from "next/navigation";
import { useApi } from "../ui";
import { useT } from "../i18n";
import { useProject } from "./project-context";
import type { StrategyState } from "@/lib/marketing-strategy/types";

/**
 * Le changement d'angle, dit seulement quand le client a quelque chose à faire (22 décembre 2026) : des publications
 * programmées suivent encore son ancien angle. La protection reste derrière : elles ne partent pas sans avoir été relues.
 * Partout ailleurs, rien : l'angle se lit et se change dans l'onglet « Angles ».
 */
const ONGLETS = new Set(["publications", "calendrier"]);
export function StrategyStatus() {
  const pathname = usePathname();
  const onglet = pathname.split("/").filter(Boolean).pop() ?? "";
  return ONGLETS.has(onglet) ? <ARelire ici={onglet} /> : null;
}

function ARelire({ ici }: { ici: string }) {
  const { id } = useProject(), t = useT();
  const { data } = useApi<StrategyState>(`/api/projects/${id}/marketing-strategy`, { poll: 20000 });
  const n = data?.active ? data.alignment.filter((x) => x.module === "post" && x.scheduled && !x.published && !x.aligned).length : 0;
  if (!n) return null;
  return (
    <p role="status" data-strategy-status className="mb-4 rounded-2xl border border-line bg-warn-soft px-4 py-3 text-sm text-ink">
      {n > 1
        ? t(`${n} publications programmées suivent votre ancien angle : relisez-les et validez-les pour qu'elles partent.`, `${n} scheduled posts still follow your previous angle: read and approve them so they can go out.`)
        : t("Une publication programmée suit votre ancien angle : relisez-la et validez-la pour qu'elle parte.", "A scheduled post still follows your previous angle: read and approve it so it can go out.")}
      {ici !== "publications" && <> <a className="font-medium underline" href={`/studio/${id}/publications`}>{t("Voir mes publications", "See my posts")}</a></>}
    </p>
  );
}
