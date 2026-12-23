"use client";
import dynamic from "next/dynamic";
import { StrategyStatus } from "./strategy-status";
import Link from "next/link";
import { cx, Spinner } from "../ui";
import { useT } from "../i18n";
import { useProject } from "./project-context";

const loading = () => (
  <div className="grid place-items-center py-24 text-muted">
    <Spinner className="size-6" />
  </div>
);

const MAP: Record<string, React.ComponentType> = {
  gestion: dynamic(() => import("./tab-gestion"), { loading }),
  produit: dynamic(() => import("./tab-produit"), { loading }),
  strategie: dynamic(() => import("./tab-strategie"), { loading }),
  marque: dynamic(() => import("./tab-marque"), { loading }),
  imprimes: dynamic(() => import("./tab-imprimes"), { loading }),
  boutique: dynamic(() => import("./tab-boutique"), { loading }),
  catalogue: dynamic(() => import("./tab-catalogue"), { loading }),
  biens: dynamic(() => import("./tab-biens"), { loading }),
  carte: dynamic(() => import("./tab-carte"), { loading }),
  realisations: dynamic(() => import("./tab-realisations"), { loading }),
  "rendez-vous": dynamic(() => import("./tab-rendez-vous"), { loading }),
  atelier: dynamic(() => import("./tab-atelier"), { loading }),
  images: dynamic(() => import("./tab-images"), { loading }),
  videos: dynamic(() => import("./tab-videos"), { loading }),
  prompts: dynamic(() => import("./tab-prompts"), { loading }),
  publications: dynamic(() => import("./tab-publications"), { loading }),
  blog: dynamic(() => import("./tab-blog"), { loading }),
  calendrier: dynamic(() => import("./tab-calendrier"), { loading }),
  publicites: dynamic(() => import("./tab-publicites"), { loading }),
  fichiers: dynamic(() => import("./tab-fichiers"), { loading }),
  connexions: dynamic(() => import("./tab-connexions"), { loading }),
};

/** Marque et Imprimés sont le même endroit pour le client : sa marque, puis tout ce qui la porte sur du papier. */
function MarqueEtImprimes({ tab }: { tab: string }) {
  const t = useT(), { id } = useProject();
  return <nav aria-label={t("Votre marque", "Your brand")} className="mb-6 flex w-fit max-w-full gap-1 rounded-full border border-line bg-card p-1" data-marque-et-imprimes>
    {([["marque", t("Votre marque", "Your brand")], ["imprimes", t("Vos imprimés", "Your prints")]] as const).map(([x, nom]) => <Link key={x} href={`/studio/${id}/${x}`} aria-current={tab === x ? "page" : undefined} className={cx("inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-4 text-sm font-medium transition", tab === x ? "bg-ink text-paper" : "hover:bg-paper-2")}>{nom}</Link>)}
  </nav>;
}

export function TabView({ tab }: { tab: string }) {
  const C = MAP[tab];
  return C ? <>{/* L'écran « Marque » est celui de SINA : l'encadré des angles (lot 3) n'y a pas sa place. */}{tab!=="strategie"&&tab!=="marque"&&tab!=="imprimes"&&tab!=="gestion"&&<StrategyStatus tab={tab}/>}{(tab==="marque"||tab==="imprimes")&&<MarqueEtImprimes tab={tab}/>}<C /></> : null;
}
