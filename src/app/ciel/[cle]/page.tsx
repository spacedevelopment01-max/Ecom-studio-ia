import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { visiteDepuisLeBadge } from "@/lib/ciel/ciel-commun";
import { CielVisite } from "@/components/studio/ciel/ciel-visite";

export const dynamic = "force-dynamic";
type Adresse = { params: Promise<{ cle: string }> };
/** Le nom du projet dans l'onglet du navigateur. Atteinte depuis le site d'un client, elle ne se montre pas dans Google à sa place. */
export const generateMetadata = async ({ params }: Adresse): Promise<Metadata> => ({ title: visiteDepuisLeBadge((await params).cle)?.nom, robots: { index: false, follow: false } });

/**
 * Là où mène le badge « Fait avec E-COM STUDIO IA » : la constellation du projet si son propriétaire l'a ouverte aux visites et a
 * allumé le badge, sinon l'accueil du Studio. Décidé à chaque clic : un badge posé il y a longtemps dans une boutique reste juste.
 */
export default async function Page({ params }: Adresse) {
  const v = visiteDepuisLeBadge((await params).cle);
  if (!v) redirect("/");
  return <main><CielVisite visite={v} dehors /></main>;
}
