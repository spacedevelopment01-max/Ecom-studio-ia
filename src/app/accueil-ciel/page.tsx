import type { Metadata } from "next";
import { pick } from "@/lib/i18n";
import { serverLang } from "@/lib/i18n-server";
import { AccueilCiel } from "@/components/home/accueil-ciel";

/**
 * L'accueil avec le ciel (14 décembre 2026) : l'ébauche que le propriétaire a aimée, construite avec le moteur du ciel du
 * Studio, sur une page à part. L'accueil actuel (« / ») reste tel quel : le propriétaire choisira après l'avoir essayé.
 */
export async function generateMetadata(): Promise<Metadata> {
  const lang = await serverLang();
  return { title: pick(lang, "Raconte ton projet. SINA l'allume. · E-COM STUDIO IA", "Tell your project. SINA lights it up. · E-COM STUDIO IA") };
}

export default async function Page() {
  const lang = await serverLang();
  return <AccueilCiel lang={lang} />;
}
