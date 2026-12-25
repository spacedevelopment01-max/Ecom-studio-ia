import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { company } from "@/lib/legal-studio";
import { PLAN_IDS, PLANS, REFUND_DAYS, TOPUP_PRICE_EUR } from "@/lib/plans";
import { intlLocale, pick } from "@/lib/i18n";
import { serverLang } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await serverLang();
  return { title: pick(lang, "Conditions générales de vente et d'utilisation", "Terms of sale and use") };
}

export default async function Page() {
  const lang = await serverLang();
  const COMPANY = company(lang);
  const eur = (v: number) => v.toLocaleString(intlLocale(lang), { style: "currency", currency: "EUR" });
  if (lang === "en")
    return (
      <LegalPage title="Terms of sale and use" intro={`These terms govern the use of the ${COMPANY.brand} studio and the subscription to its plans. By creating an account, you accept them.`}>
        <section>
          <h2>1. The service</h2>
          <p>{COMPANY.brand} is an online studio that helps create a brand, an online store (Shopify, WooCommerce or PrestaShop theme, migration kit for Wix and Squarespace), images, videos and social media posts, based on the information and photos provided by the customer. Some features use artificial intelligence services.</p>
        </section>
        <section>
          <h2>2. Account</h2>
          <p>The customer provides accurate information and keeps their login credentials confidential. They are responsible for the use of their account. The service is intended for adults and professionals.</p>
        </section>
        <section>
          <h2>3. Plans, prices and payment</h2>
          <p>Each subscription covers <strong>one store or one website</strong>, whatever the plan. A second store requires a second subscription.</p>
          <ul>
            {PLAN_IDS.map((id) => (
              <li key={id}>
                {PLANS[id].name.en} plan: {eur(PLANS[id].price.month)} incl. VAT per month, or {eur(PLANS[id].price.year)} incl. VAT per year (2 months free). Each month: an AI budget for texts, images and videos, {PLANS[id].postsPerDay} image post(s) a day{PLANS[id].videosParMois ? `, ${PLANS[id].videosParMois} videos` : ""}{PLANS[id].campaigns ? `, ${PLANS[id].campaigns} prepared campaign(s)` : ""}.
              </li>
            ))}
          </ul>
          <p>The AI budget is shown as a percentage in the studio. It is renewed at the start of each monthly period, including on the yearly plan; what is not used is not carried over. When it runs out, the customer can wait for the next period or buy an AI top-up: {eur(TOPUP_PRICE_EUR)} incl. VAT, for one project only, with no expiry date. [To complete: what happens to an unused top-up when the subscription ends.]</p>
          <p>Payment is made by card through a secure payment provider; the subscription renews automatically at the end of each period (month or year).</p>
        </section>
        <section>
          <h2>4. Free Discovery account</h2>
          <p>Without a subscription or a credit card, every account registered by email can visit the demo studio: theme previews and sample brands, stores, ads, videos and calendars, used in the browser. A Discovery account cannot create or change anything: no project, no artificial intelligence calls, no images, videos or posts, no store export. To create a project, a paid subscription is required (one subscription per project).</p>
        </section>
        <section>
          <h2>5. Changing plan and cancellation</h2>
          <p>The plan can be changed at any time from the "My account" area. The monthly subscription has no commitment: it can be canceled at any time from the "My account" area, from the <a href="/resilier">Cancel your contract</a> page (no sign-in needed) or by writing to us, effective at the end of the current period. Creations already downloaded or exported remain the customer's. An upgrade is charged right away, prorated; a downgrade is prorated on the next invoices.</p>
        </section>
        <section>
          <h2>6. Money-back guarantee and right of withdrawal</h2>
          <p>Money-back guarantee: the customer may request a full refund of their subscription within {REFUND_DAYS} days of subscribing, by writing to us. [To complete: precise terms (first subscription only, treatment of AI top-ups already used).]</p>
          <p>Consumer customers also have fourteen days to withdraw. When they request immediate performance of the service (a creation started before the end of this period) and acknowledge losing this right once the service has been fully performed, withdrawal no longer applies to services already provided. To withdraw, use the <a href="/renoncer">Withdraw from the contract here</a> page.</p>
          <p>Consumer customers benefit from the legal guarantee of conformity for the whole duration of the subscription, and from the guarantee against hidden defects. [To complete: official guarantee notice, to be reviewed by a lawyer.]</p>
        </section>
        <section>
          <h2>7. Customer content and creations</h2>
          <p>The customer warrants that they hold the rights to the photos, texts, logos and trademarks they upload. They remain solely responsible for the products sold and the information published (claims, prices, delivery times, reviews). The studio never invents reviews, figures or promises: information to be confirmed remains flagged "to complete", and the customer checks it before publishing.</p>
          <p>The creations obtained (brand, theme, images, videos, texts) belong to the customer, who may use them freely, including commercially. The studio may not be able to guarantee the uniqueness of a suggested name or logo: it is up to the customer to check their availability (registered trademarks, domain names) before any filing or use.</p>
        </section>
        <section>
          <h2>8. Posts and connections</h2>
          <p>Social media posts and uploads to a store only go out with the customer's approval, through each platform's official authorizations. The customer complies with the rules of these platforms.</p>
        </section>
        <section>
          <h2>9. Availability and liability</h2>
          <p>The service is provided with care, with no guarantee of commercial results. Occasional interruptions may occur for maintenance. The publisher's liability is limited to direct damages and, at most, to the amounts paid over the last twelve months, except in the event of gross negligence or contrary legal provisions.</p>
        </section>
        <section>
          <h2>10. Personal data</h2>
          <p>See the <a href="/confidentialite">privacy policy</a>.</p>
        </section>
        <section>
          <h2>11. Disputes</h2>
          <p>These terms are governed by French law. In the event of a dispute, consumer customers may use the consumer mediator free of charge: {COMPANY.mediator}.</p>
        </section>
        <section>
          <h2>12. Contact</h2>
          <p>{COMPANY.legalName}, {COMPANY.address}. {COMPANY.email}. {COMPANY.phone}.</p>
        </section>
      </LegalPage>
    );
  return (
    <LegalPage title="Conditions générales de vente et d'utilisation" intro={`Ces conditions encadrent l'utilisation du studio ${COMPANY.brand} et la souscription à ses forfaits. En créant un compte, vous les acceptez.`}>
      <section>
        <h2>1. Le service</h2>
        <p>{COMPANY.brand} est un studio en ligne qui aide à créer une marque, une boutique en ligne (thème Shopify, WooCommerce ou PrestaShop, kit de reprise pour Wix et Squarespace), des images, des vidéos et des publications pour les réseaux sociaux, à partir des informations et des photos fournies par le client. Certaines fonctions utilisent des services d'intelligence artificielle.</p>
      </section>
      <section>
        <h2>2. Compte</h2>
        <p>Le client fournit des informations exactes et garde ses identifiants confidentiels. Il est responsable de l'utilisation de son compte. Le service est destiné aux personnes majeures et aux professionnels.</p>
      </section>
      <section>
        <h2>3. Forfaits, prix et paiement</h2>
        <p>Chaque abonnement couvre <strong>une seule boutique ou un seul site</strong>, quel que soit le forfait. Une deuxième boutique nécessite un deuxième abonnement.</p>
        <ul>
          {PLAN_IDS.map((id) => (
            <li key={id}>
              Forfait {PLANS[id].name.fr}&nbsp;: {eur(PLANS[id].price.month)} TTC par mois, ou {eur(PLANS[id].price.year)} TTC par an (2 mois offerts). Chaque mois&nbsp;: un budget d'IA pour les textes, les images et les vidéos, {PLANS[id].postsPerDay} publication{PLANS[id].postsPerDay > 1 ? "s" : ""} en images par jour{PLANS[id].videosParMois ? `, ${PLANS[id].videosParMois} vidéos` : ""}{PLANS[id].campaigns ? `, ${PLANS[id].campaigns} campagne${PLANS[id].campaigns > 1 ? "s" : ""} préparée${PLANS[id].campaigns > 1 ? "s" : ""}` : ""}.
            </li>
          ))}
        </ul>
        <p>Le budget d'IA s'affiche en pourcentage dans le studio. Il est renouvelé au début de chaque période mensuelle, y compris avec la formule à l'année&nbsp;; ce qui n'est pas utilisé n'est pas reporté. Quand il est épuisé, le client peut attendre la période suivante ou acheter une recharge d'IA&nbsp;: {eur(TOPUP_PRICE_EUR)} TTC, pour un seul projet, sans date d'expiration. [À compléter&nbsp;: sort d'une recharge non utilisée à la fin de l'abonnement.]</p>
        <p>Le paiement est effectué par carte via un prestataire de paiement sécurisé&nbsp;; l'abonnement est renouvelé automatiquement à la fin de chaque période (mois ou année).</p>
      </section>
      <section>
        <h2>4. Compte Découverte gratuit</h2>
        <p>Sans abonnement ni carte bancaire, chaque compte inscrit par e-mail peut visiter le studio de démonstration&nbsp;: les thèmes en aperçu et des marques, boutiques, publicités, vidéos et calendriers d'exemple, manipulés dans le navigateur. Le compte Découverte ne permet de rien créer ni modifier&nbsp;: aucun projet, aucun appel à l'intelligence artificielle, aucune image, vidéo ou publication, aucun export de boutique. Pour créer un projet, il faut souscrire un abonnement payant (un abonnement par projet).</p>
      </section>
      <section>
        <h2>5. Changement de forfait et résiliation</h2>
        <p>Le forfait peut être changé à tout moment depuis l'espace «&nbsp;Mon compte&nbsp;». L'abonnement mensuel est sans engagement&nbsp;: il peut être résilié à tout moment depuis l'espace «&nbsp;Mon compte&nbsp;», depuis la page <a href="/resilier">Résilier votre contrat</a> (sans se connecter) ou en nous écrivant, avec effet à la fin de la période en cours. Les créations déjà téléchargées ou exportées restent au client. Une hausse de forfait est facturée tout de suite, au prorata&nbsp;; une baisse s'ajuste au prorata sur les prochaines factures.</p>
      </section>
      <section>
        <h2>6. Satisfait ou remboursé et droit de rétractation</h2>
        <p>Satisfait ou remboursé&nbsp;: le client peut demander le remboursement intégral de son abonnement dans les {REFUND_DAYS} jours suivant la souscription, en nous écrivant. [À compléter&nbsp;: conditions précises (premier abonnement uniquement, traitement des recharges déjà utilisées).]</p>
        <p>Le client consommateur dispose en outre d'un délai de quatorze jours pour se rétracter. Lorsqu'il demande l'exécution immédiate du service (création lancée avant la fin de ce délai) et reconnaît perdre ce droit une fois le service pleinement exécuté, la rétractation ne s'applique plus aux prestations déjà fournies. Pour se rétracter&nbsp;: la page <a href="/renoncer">Renoncer au contrat ici</a>.</p>
        <p>Le client consommateur bénéficie de la garantie légale de conformité pendant toute la durée de l'abonnement, et de la garantie contre les vices cachés. [À compléter&nbsp;: encadré officiel sur les garanties, à faire relire par un juriste.]</p>
      </section>
      <section>
        <h2>7. Contenus du client et créations</h2>
        <p>Le client garantit disposer des droits sur les photos, textes, logos et marques qu'il importe. Il reste seul responsable des produits vendus et des informations publiées (allégations, prix, délais, avis). Le studio n'invente ni avis, ni chiffres, ni promesses&nbsp;: les informations à confirmer restent signalées «&nbsp;à compléter&nbsp;» et le client les vérifie avant publication.</p>
        <p>Les créations obtenues (marque, thème, images, vidéos, textes) appartiennent au client, qui peut les utiliser librement, y compris commercialement. Le studio peut ne pas garantir l'unicité d'un nom ou d'un logo proposé&nbsp;: il appartient au client d'en vérifier la disponibilité (marques déposées, noms de domaine) avant tout dépôt ou usage.</p>
      </section>
      <section>
        <h2>8. Publications et connexions</h2>
        <p>Les publications sur les réseaux sociaux et l'envoi vers une boutique ne partent qu'avec l'accord du client, via les autorisations officielles de chaque plateforme. Le client respecte les règles de ces plateformes.</p>
      </section>
      <section>
        <h2>9. Disponibilité et responsabilité</h2>
        <p>Le service est fourni avec soin, sans garantie de résultat commercial. Des interruptions ponctuelles peuvent survenir pour maintenance. La responsabilité de l'éditeur est limitée aux dommages directs et, au plus, aux sommes versées au cours des douze derniers mois, sauf faute lourde ou disposition légale contraire.</p>
      </section>
      <section>
        <h2>10. Données personnelles</h2>
        <p>Voir la <a href="/confidentialite">politique de confidentialité</a>.</p>
      </section>
      <section>
        <h2>11. Litiges</h2>
        <p>Ces conditions sont soumises au droit français. En cas de litige, le client consommateur peut recourir gratuitement au médiateur de la consommation&nbsp;: {COMPANY.mediator}.</p>
      </section>
      <section>
        <h2>12. Contact</h2>
        <p>{COMPANY.legalName}, {COMPANY.address}. {COMPANY.email}. {COMPANY.phone}.</p>
      </section>
    </LegalPage>
  );
}
