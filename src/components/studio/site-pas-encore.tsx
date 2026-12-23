"use client";
/**
 * L'onglet Boutique (ou Site) avant que le site existe. SINA le crée : l'écran dit où elle en est et ouvre la conversation. Avant (23 décembre
 * 2026), un client en pleine création de marque lisait « Voir les thèmes et choisir », comme si le site ne venait pas d'elle. Les thèmes du
 * Studio et l'import d'un thème restent à côté.
 */
import type { ReactNode } from "react";
import { MessageCircle, Store, Upload } from "lucide-react";
import { Button, Empty, LinkButton } from "../ui";
import { useT } from "../i18n";
import { useAgentPanel } from "./agent-ui-context";
import { useDireASina } from "./contenus-commun";
import { useProject } from "./project-context";

/** Rang de l'étape « Le site » dans le parcours que le client voit. */
const ETAPE_DU_SITE = 5;

export function SitePasEncore({ themes, importer, langue }: { themes: () => void; importer: () => void; langue: ReactNode }) {
  const { id, data } = useProject(), t = useT();
  const { setOpen } = useAgentPanel();
  const { dire, busy, error } = useDireASina();
  const services = data?.business === "services", c = data?.creation ?? null, marque = !!data?.brand;
  const avant = !!c && c.n < ETAPE_DU_SITE, moment = !!c && c.n >= ETAPE_DU_SITE;
  const titre = avant ? (services ? t(`SINA crée votre site à l'étape ${ETAPE_DU_SITE}`, `SINA builds your site at step ${ETAPE_DU_SITE}`) : t(`SINA crée votre boutique à l'étape ${ETAPE_DU_SITE}`, `SINA builds your store at step ${ETAPE_DU_SITE}`))
    : moment ? (services ? t("C'est le moment de votre site", "It's time for your site") : t("C'est le moment de votre boutique", "It's time for your store"))
    : services ? t("Le site n'est pas encore créé", "The website hasn't been built yet") : t("La boutique n'est pas encore créée", "The store hasn't been built yet");
  const texte = avant ? t(`Vous en êtes à l'étape ${c!.n} sur ${c!.sur} : « ${c!.nom[0]} ». Ensuite, SINA dessine chaque page pour votre marque, vous la montre, puis la construit. Le prix s'affiche avant chaque création.`, `You are at step ${c!.n} of ${c!.sur}: “${c!.nom[1]}”. Then SINA designs each page for your brand, shows it to you, and builds it. The price is shown before each creation.`)
    : moment ? t("SINA dessine chaque page pour votre marque, vous la montre, puis la construit. Le prix s'affiche avant chaque création.", "SINA designs each page for your brand, shows it to you, then builds it. The price is shown before each creation.")
    : marque ? t("SINA dessine votre site page par page, pour votre marque, puis le construit. Vous pouvez aussi partir d'un thème du Studio : il prend vos couleurs, votre logo et ce que vous vendez.", "SINA designs your site page by page, for your brand, then builds it. You can also start from a Studio theme: it takes your colours, logo and what you sell.")
    : t("Commencez par votre marque : le site prendra son nom, ses couleurs et son logo.", "Start with your brand: the site will use its name, colours and logo.");
  const demander = () => dire(t("On passe à mon site. Dis-moi d'abord comment tu t'y prends et ce que ça coûte.", "Let's do my site. First tell me how you work and what it costs."));
  return (
    <Empty
      title={titre}
      icon={<Store className="size-5" />}
      action={
        <div className="grid justify-items-center gap-3" data-site-pas-encore={avant ? "avant" : moment ? "moment" : marque ? "marque" : "rien"}>
          {avant ? <Button icon={<MessageCircle className="size-4" />} onClick={() => setOpen(true)}>{t("Continuer avec SINA", "Continue with SINA")}</Button>
            : marque ? <Button icon={<MessageCircle className="size-4" />} loading={busy} onClick={demander}>{services ? t("Créer mon site avec SINA", "Build my site with SINA") : t("Créer ma boutique avec SINA", "Build my store with SINA")}</Button>
            : <LinkButton href={`/studio/${id}/marque`}>{t("Créer ma marque", "Create my brand")}</LinkButton>}
          {!!error && <p role="alert" className="text-sm text-bad">{error}</p>}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="ghost" size="sm" onClick={themes} data-open-initial-gallery>{t("Voir les thèmes du Studio", "See the Studio themes")}</Button>
            <Button variant="ghost" size="sm" icon={<Upload className="size-4" />} onClick={importer}>{t("Importer mon thème Shopify", "Import my Shopify theme")}</Button>
          </div>
          {marque && !c && langue}
        </div>
      }
    >
      {texte}
    </Empty>
  );
}
