/**
 * LES E-MAILS RÉGULIERS DU STUDIO (24 décembre 2026) : le rappel du matin, quand il a une publication à faire, et le point du mois. Rien ne permettait de les
 * arrêter. Chacun se coupe d'un geste dans « Mon compte » ; la cloche du Studio, elle, prévient toujours. Allumés au départ, comme avant.
 */
import { one, run } from "./db";
import { L } from "./i18n-server";
import { appUrl } from "./settings";

export const EMAILS_REGULIERS = ["matin", "mois"] as const;
export type EmailRegulier = (typeof EMAILS_REGULIERS)[number];
export type EmailsReguliers = Record<EmailRegulier, boolean>;

export function emailsReguliers(userId: string): EmailsReguliers {
  const coupes = (one<{ emails_coupes: string }>("SELECT emails_coupes FROM users WHERE id=?", userId)?.emails_coupes ?? "").split(",");
  return { matin: !coupes.includes("matin"), mois: !coupes.includes("mois") };
}

/** Ne touche que ce qu'il vient de changer : l'autre reste comme il était. */
export function reglerLesEmails(userId: string, choix: Partial<EmailsReguliers>): EmailsReguliers {
  const avant = emailsReguliers(userId);
  run("UPDATE users SET emails_coupes=? WHERE id=?", EMAILS_REGULIERS.filter((k) => !(choix[k] ?? avant[k])).join(","), userId);
  return emailsReguliers(userId);
}

/** La dernière ligne de chacun : où l'arrêter. */
export const reglageDesEmails = () => `${appUrl()}/studio/compte#emails`;
export const arreterCetEmail = () => L(`Pour ne plus recevoir cet e-mail : ${reglageDesEmails()}`, `To stop receiving this email: ${reglageDesEmails()}`);
