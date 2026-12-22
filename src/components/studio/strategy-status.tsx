"use client";
import { MessageCircle } from "lucide-react";
import { useApi } from "../ui";
import { useT } from "../i18n";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { useProject } from "./project-context";
import { avisAngle } from "@/lib/avis-angle";
import type { StrategyState } from "@/lib/marketing-strategy/types";

/** Ce qu'il y a vraiment à faire à cause d'un changement d'angle ou d'informations, dans l'onglet où ça compte ; sinon rien. */
export function StrategyStatus({ tab }: { tab: string }) {
  const { id } = useProject(), t = useT(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  const { data } = useApi<StrategyState>(`/api/projects/${id}/marketing-strategy`, { poll: 10000 });
  const avis = avisAngle(data, tab);
  // Les publications à confirmer ont leur bandeau et leur liste dans l'écran des publications (`publications-angle.tsx`).
  if (!avis || avis.genre === "programmees") return null;
  return (
    <aside className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-warn-soft px-4 py-3 text-sm" data-strategy-status>
      <p className="min-w-0 flex-1 basis-64">{t("Vos informations ont changé depuis le choix de votre angle marketing. Revoyez-le avec SINA avant la prochaine création.", "Your information has changed since you chose your marketing angle. Go over it with SINA before the next creation.")}</p>
      {/* La question est écrite dans la conversation, jamais envoyée toute seule. */}
      {agentUi && <button type="button" onClick={() => offer({ projectId: id, text: t("Mes informations ont changé. Mon angle marketing tient-il toujours ?", "My information has changed. Does my marketing angle still hold?") })} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-ink/30 px-3 text-xs font-medium hover:border-ink"><MessageCircle className="size-3.5" aria-hidden />{t("En parler à SINA", "Ask SINA")}</button>}
    </aside>
  );
}
