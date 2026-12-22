import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { ContratForm } from "@/components/contrat-form";
import { currentUser } from "@/lib/auth";
import { contratsDe, MOTS } from "@/lib/contrat-studio";
import { pick } from "@/lib/i18n";
import { serverLang } from "@/lib/i18n-server";

const GENRE = "retractation" as const;
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(await serverLang(), ...MOTS[GENRE].lien) };
}

/** « Renoncer au contrat ici » : dans les quatorze jours qui suivent l'achat d'un abonnement au Studio. */
export default async function Page() {
  const lang = await serverLang(), user = await currentUser().catch(() => null);
  return (
    <LegalPage daterLaPage={false} title={pick(lang, ...MOTS[GENRE].lien)} intro={pick(lang, "Vous avez pris votre abonnement au Studio il y a moins de quatorze jours et vous changez d'avis : dites-le ici, sans avoir à vous justifier.", "You took out your Studio subscription less than fourteen days ago and changed your mind: say so here, no reason needed.")}>
      <ContratForm genre={GENRE} confirmer={pick(lang, ...MOTS[GENRE].confirmer)} contrats={user ? contratsDe(user.id) : []} nom={user?.name} email={user?.email} />
    </LegalPage>
  );
}
