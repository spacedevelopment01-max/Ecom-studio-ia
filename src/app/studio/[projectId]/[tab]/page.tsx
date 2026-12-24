import { notFound } from "next/navigation";
import { TabView } from "@/components/studio/tabs";
import { currentUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { runWithLang, serverLang } from "@/lib/i18n-server";
import { dashboardOf } from "@/lib/syna-agent/dashboard";
import { ProjectDashboard } from "@/components/studio/project-dashboard";
import { RelireAuRetour } from "@/components/studio/relire-au-retour";
import { randomUUID } from "node:crypto";
import { suiviDuProjet } from "@/lib/syna-agent/rendez-vous";
import { saisonDuProjet } from "@/lib/saison/campagnes";
import { loadProject } from "@/lib/projects";
import { nouveautesVues } from "@/lib/ciel/nouveautes-vues";
import { anniversaire, eclatDuSite, vieDuProjet } from "@/lib/ciel/vie";

const VALID = ["pilote", "gestion", "produit", "marque", "imprimes", "strategie", "boutique", "catalogue", "biens", "carte", "realisations", "rendez-vous", "atelier", "images", "videos", "prompts", "publications", "blog", "calendrier", "publicites", "fichiers", "connexions"];

export default async function Page({ params }: { params: Promise<{ tab: string; projectId: string }> }) {
  const { tab, projectId } = await params;
  if (!VALID.includes(tab)) notFound();
  // L'accueil d'un projet est son tableau de bord : ses neuf étapes avec SINA et ce qui existe déjà, relu en direct.
  if (tab === "pilote") {
    const user = await currentUser();
    const data = user && one("SELECT 1 FROM projects WHERE id=? AND user_id=?", projectId, user.id) ? dashboardOf(projectId) : null;
    if (!data) notFound();
    // Ces phrases sont écrites par le serveur : dans la langue de son écran.
    const lang = await serverLang(), dansSaLangue = <T,>(f: () => T) => runWithLang({ ui: lang, content: lang }, f);
    // « Ta journée est prête » et « le point du mois » (engagements 6 et 1), allumés : lus par le code, sans IA.
    const suivi = data.building ? null : await dansSaLangue(() => suiviDuProjet(projectId));
    // Le grand moment de son métier qui approche, et le plan de sa campagne (engagement 3) : fait par le code, sans IA.
    const saison = data.building ? null : dansSaLangue(() => saisonDuProjet(loadProject(projectId)));
    // Le ciel du projet : sa forme, sa naissance, ses produits, ses demandes, son activité, lus dans ce qui existe vraiment.
    const v = vieDuProjet(projectId);
    const a = v ? anniversaire(v.creeLe) : null;
    const vie = v && a ? { ...v, eclat: eclatDuSite(v.activite), annees: a.annees, anniversaireCetteSemaine: a.cetteSemaine, prochainAnniversaire: a.prochain } : null;
    return <><RelireAuRetour lecture={randomUUID()} /><ProjectDashboard data={data} suivi={suivi} saison={saison} vie={vie} nouveautes={nouveautesVues(user!.id)} /></>;
  }
  return <TabView tab={tab} />;
}
