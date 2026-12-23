/**
 * PRÉVENIR LE PROPRIÉTAIRE AVANT QUE LES CRÉATIONS S'ARRÊTENT (23 décembre 2026). Les tarifs d'IA se confirment tous les 90 jours ; passé ce délai,
 * aucune création payante ne part, chez aucun client. Rien ne le disait à l'avance : il l'apprenait par un client. Un mot dans l'Administration
 * et un e-mail (si l'envoi est réglé), quatorze jours avant, trois jours avant, puis le jour où tout s'arrête. Une fois chacun.
 */
import { all, now } from "../db";
import { mailConfigured, sendMailInBackground } from "../mail";
import { notifyAdmins } from "../payments";
import { getSetting, setSetting } from "../settings";
import { PRICE_REVIEW_DAYS, pricesCheckedAt, providerEnabled } from "./config";

const JOUR = 86_400_000, PALIERS = [0, 3, 14] as const;

/** Rend le palier annoncé (jours restants : 14, 3 ou 0), ou null quand il n'y a rien de neuf à dire. */
export function prevenirDesTarifs(maintenant = now()): number | null {
  // Un Studio sans service d'IA réglé n'a pas de tarif à vérifier.
  if (!providerEnabled("anthropic") && !providerEnabled("openai")) return null;
  const vus = pricesCheckedAt(), reste = vus ? Math.max(0, Math.ceil((vus + PRICE_REVIEW_DAYS * JOUR - maintenant) / JOUR)) : 0;
  const palier = PALIERS.find((p) => reste <= p);
  if (palier === undefined) return null;
  const cle = `${vus ?? 0}:${palier}`;
  if (getSetting("ai.prices.prevenu") === cle) return null;
  setSetting("ai.prices.prevenu", cle);
  const geste = "Administration › Modèles et tarifs : comparez les prix à ceux des fournisseurs, puis appuyez sur « J'ai vérifié les tarifs ».";
  const titre = palier === 0 ? "Les créations payantes sont en pause" : `Tarifs d'IA à vérifier avant ${reste} jour${reste > 1 ? "s" : ""}`;
  const corps = palier === 0
    ? `Les tarifs d'IA ${vus ? `n'ont pas été vérifiés depuis plus de ${PRICE_REVIEW_DAYS} jours` : "n'ont jamais été confirmés"} : plus aucune création payante ne part, chez aucun client. ${geste}`
    : `Sans cette vérification, les créations payantes de tous vos clients se mettront en pause dans ${reste} jour${reste > 1 ? "s" : ""}. ${geste}`;
  notifyAdmins(titre, corps);
  if (mailConfigured()) for (const a of all<{ email: string }>("SELECT email FROM users WHERE role='admin'")) sendMailInBackground({ to: a.email, subject: titre, text: corps }, "mail:tarifs");
  return palier;
}
