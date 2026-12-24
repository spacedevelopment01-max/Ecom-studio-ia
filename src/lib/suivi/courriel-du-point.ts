/**
 * LE POINT DU MOIS, ENVOYÉ (engagement 1 : « chaque mois, sans qu'il le demande, SINA lui envoie un point avec de vrais chiffres »). Un
 * e-mail par mois et par projet, dans l'ordre du point : le chiffre honnête d'abord, ce qui a marché, ce que ses clients demandent, puis
 * quoi faire, et le lien vers le Studio. Aucune phrase de plus que ce que l'écran montre ; rien quand l'envoi d'e-mails n'est pas réglé.
 */
import { L } from "../i18n-server";
import { arreterCetEmail, emailsReguliers, reglageDesEmails } from "../emails-reguliers";
import { mailConfigured, sendMail, type Mail } from "../mail";
import { appUrl } from "../settings";
import { logError, one } from "../db";
import type { PointDuMois } from "../syna-agent/rendez-vous";
import { moisEnClair } from "./mois";

/** Remplaçable par les essais (aucun e-mail réel). */
export const courrielDuPointDeps: { sendMail?: (m: Mail) => Promise<unknown> } = {};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!)), maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function courrielDuPoint(p: { id: string; name: string }, point: PointDuMois): { subject: string; text: string; html: string } {
  const mois = moisEnClair(point.month), lien = `${appUrl()}/studio/${p.id}/pilote`;
  const bloc = { lignes: [L("Tes chiffres", "Your figures"), (point.lignes ?? []).map(maj)], raison: ["", point.etat?.etat === "faible" ? [maj(point.etat.raison)] : []], bilan: ["", point.ecrit ? [point.ecrit.bilan] : []], mieux: [L("Ce qui a le mieux marché", "What worked best"), [...(point.ecrit?.mieux ? [point.ecrit.mieux] : []), ...(point.reussites ?? []).map((x) => x.phrase)]],
    actions: [L("Ce que je te propose de faire ce mois-ci", "What I suggest you do this month"), point.ecrit?.actions ?? (point.actions ?? point.aFaire ?? []).map((x) => x.texte)], travail: [L("Ce que j'ai fait pour toi", "What I did for you"), point.travail ?? []] } satisfies Record<string, [string, string[]]>;
  const revient: [string, string[]] = [L("Ce que tes clients demandent", "What your customers ask for"), (point.revient?.sujets ?? []).slice(0, 4).map((x) => L(`${maj(x.nom)} : ${x.personnes} personnes`, `${maj(x.nom)}: ${x.personnes} people`))];
  const parties: [string, string[]][] = [["", point.objectif ? [point.objectif.phrase] : []], ...(point.ordre ?? ["lignes", "mieux", "actions"]).map((k) => bloc[k] as [string, string[]]), revient].filter((x) => x[1].length) as [string, string[]][];
  const bonjour = L("Bonjour,", "Hello,"), debut = L(`Voici ton mois de ${mois} pour « ${p.name} ».`, `Here is your ${mois} for “${p.name}”.`), voir = L("Ouvrir le point du mois dans le Studio", "Open the monthly report in the Studio");
  const pied = L("Les chiffres que je ne peux pas lire y sont dits, avec la raison. Cet e-mail part une fois par mois, le premier jour.", "The figures I can't read are listed there, with the reason. This email goes out once a month, on the first day.");
  return {
    subject: L(`Ton point du mois : ${mois} — ${p.name}`, `Your monthly report: ${mois} — ${p.name}`),
    text: [bonjour, debut, ...parties.map(([titre, l]) => [titre && `${titre} :`, ...(l.length > 1 || titre ? l.map((x) => `- ${x}`) : l)].filter(Boolean).join("\n")), `${voir} : ${lien}`, pied, "SINA, E-COM STUDIO IA", arreterCetEmail()].join("\n\n"),
    html: `<!doctype html><html lang="${L("fr", "en")}"><body style="font-family:Arial,Helvetica,sans-serif;color:#12162a;max-width:600px;margin:0 auto;padding:20px;line-height:1.55;font-size:15px"><p>${bonjour}</p><p>${esc(debut)}</p>${parties.map(([titre, l]) => `${titre ? `<h2 style="font-size:16px;margin:22px 0 6px">${esc(titre)}</h2>` : ""}${l.length > 1 ? `<ul style="margin:0;padding-left:20px">${l.map((x) => `<li style="margin:4px 0">${esc(x)}</li>`).join("")}</ul>` : `<p style="margin:0">${esc(l[0])}</p>`}`).join("")}<p style="margin:26px 0"><a href="${esc(lien)}" style="display:inline-block;background:#0a1030;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold">${esc(voir)}</a></p><p style="font-size:12px;color:#5b6573">${esc(pied)}</p><p>SINA, E-COM STUDIO IA</p><p style="font-size:12px"><a href="${esc(reglageDesEmails())}" style="color:#5b6573">${L("Ne plus recevoir cet e-mail", "Stop receiving this email")}</a></p></body></html>`,
  };
}

/** Rend vrai quand il est parti. Un envoi en panne ne se rejoue pas : le point reste dans le Studio, et sa cloche l'a prévenu. */
export async function envoyerLePoint(p: { id: string; userId: string; name: string }, point: PointDuMois): Promise<boolean> {
  const a = one<{ email: string | null }>("SELECT email FROM users WHERE id=?", p.userId)?.email;
  // Coupé dans « Mon compte » : le point reste dans le Studio, et la cloche le dit.
  if (!a || !emailsReguliers(p.userId).mois || !(courrielDuPointDeps.sendMail || mailConfigured())) return false;
  try { await (courrielDuPointDeps.sendMail ?? sendMail)({ to: a, ...courrielDuPoint(p, point) }); return true; } catch (e) { logError("suivi:courriel-du-point", e); return false; }
}
