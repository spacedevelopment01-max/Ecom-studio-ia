import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { ContratForm } from "@/components/contrat-form";
import { currentUser } from "@/lib/auth";
import { contratsDe, MOTS } from "@/lib/contrat-studio";
import { pick } from "@/lib/i18n";
import { serverLang } from "@/lib/i18n-server";

const GENRE = "resiliation" as const;
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(await serverLang(), ...MOTS[GENRE].lien) };
}

/** « Résilier votre contrat » : l'abonnement au Studio s'arrête en ligne, sans avoir à se connecter. */
export default async function Page() {
  const lang = await serverLang(), user = await currentUser().catch(() => null);
  return (
    <LegalPage daterLaPage={false} title={pick(lang, ...MOTS[GENRE].lien)} intro={pick(lang, "Arrêtez votre abonnement au Studio en deux minutes. Il reste ouvert jusqu'à la fin de la période déjà payée, et vos créations téléchargées restent à vous.", "Stop your Studio subscription in two minutes. It stays open until the end of the period already paid, and the creations you downloaded remain yours.")}>
      <ContratForm genre={GENRE} confirmer={pick(lang, ...MOTS[GENRE].confirmer)} contrats={user ? contratsDe(user.id) : []} nom={user?.name} email={user?.email} />
    </LegalPage>
  );
}
