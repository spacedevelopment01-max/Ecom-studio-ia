/**
 * MON NOM ET MON ADRESSE (24 décembre 2026). Rien ne permettait de corriger un nom mal tapé à l'inscription (SINA le dit pourtant), ni de changer l'adresse
 * e-mail qui sert à se connecter. Le nom se corrige tout de suite. L'adresse demande le mot de passe, puis un clic dans le message reçu à la nouvelle : une
 * faute de frappe ne ferme jamais un compte. L'ancienne adresse est prévenue.
 */
import bcrypt from "bcryptjs";
import { HttpError, type User } from "./auth";
import { now, one, run, tx } from "./db";
import { pick } from "./i18n";
import { L, userLang } from "./i18n-server";
import { mailConfigured, sendMail, sendMailInBackground } from "./mail";
import { hmac, randomToken } from "./secrets";
import { appUrl } from "./settings";

export const DUREE_DU_LIEN = 3600_000;
const JETON = /^[\w-]{40,100}$/;
type Demande = { user_id: string; email: string; expires_at: number };
const demande = (jeton: string) => (JETON.test(jeton) ? one<Demande>("SELECT user_id, email, expires_at FROM email_changes WHERE token_hash=? AND expires_at>?", hmac(jeton), now()) ?? null : null);

export function changerDeNom(user: User, nom: string): string {
  const net = nom.replace(/\s+/g, " ").trim();
  if (!net) throw new HttpError(400, L("Écrivez votre nom.", "Enter your name."), "name");
  run("UPDATE users SET name=? WHERE id=?", net, user.id);
  return net;
}

/** L'adresse demandée et pas encore confirmée, pour la montrer à côté de l'actuelle. */
export const adresseEnAttente = (userId: string): string | null => one<{ email: string }>("SELECT email FROM email_changes WHERE user_id=? AND expires_at>?", userId, now())?.email ?? null;

/** Rend la même réponse que l'adresse soit libre ou non : ce n'est pas ici qu'on apprend qui a un compte. */
export async function demanderUneAdresse(user: User, brut: string, motDePasse: string): Promise<void> {
  const email = brut.trim().toLowerCase(), lang = userLang(user.id);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) throw new HttpError(400, L("Cette adresse e-mail n'est pas complète.", "This email address isn't complete."), "email");
  const compte = one<{ password_hash: string }>("SELECT password_hash FROM users WHERE id=?", user.id);
  if (!compte || !(await bcrypt.compare(motDePasse, compte.password_hash))) throw new HttpError(403, L("Mot de passe actuel incorrect.", "Current password is incorrect."), "bad_password");
  if (email === user.email) throw new HttpError(400, L("C'est déjà votre adresse.", "This is already your address."), "email");
  if (!mailConfigured()) throw new HttpError(503, L("L'envoi des e-mails n'est pas encore ouvert sur ce Studio : votre adresse n'a pas changé. Écrivez-nous dans « Assistance et suivi », plus bas.", "Email sending isn't open on this Studio yet: your address hasn't changed. Write to us in “Support and tracking”, below."));
  if (one("SELECT 1 FROM users WHERE email=?", email)) {
    sendMailInBackground({ to: email, subject: pick(lang, "Cette adresse a déjà un compte — E-COM STUDIO IA", "This address already has an account — E-COM STUDIO IA"), text: pick(lang, "Bonjour,\n\nQuelqu'un a demandé à utiliser cette adresse pour un autre compte E-COM STUDIO IA. Elle en a déjà un : rien n'a changé.\n\nSi ce n'est pas vous, ignorez ce message.\n", "Hello,\n\nSomeone asked to use this address for another E-COM STUDIO IA account. It already has one: nothing changed.\n\nIf this wasn't you, ignore this message.\n") });
    return;
  }
  const jeton = randomToken(32), url = `${appUrl()}/confirmer-adresse?jeton=${encodeURIComponent(jeton)}`;
  run("INSERT INTO email_changes(user_id,email,token_hash,expires_at,created_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email, token_hash=excluded.token_hash, expires_at=excluded.expires_at, created_at=excluded.created_at", user.id, email, hmac(jeton), now() + DUREE_DU_LIEN, now());
  try {
    await sendMail({ to: email, subject: pick(lang, "Confirmez votre nouvelle adresse — E-COM STUDIO IA", "Confirm your new address — E-COM STUDIO IA"), text: pick(lang, `Bonjour,\n\nPour vous connecter désormais avec cette adresse, ouvrez ce lien valable une heure, puis appuyez sur « Confirmer » :\n\n${url}\n\nTant que ce n'est pas fait, votre ancienne adresse reste la bonne. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.\n`, `Hello,\n\nTo sign in with this address from now on, open this link, valid for one hour, then press “Confirm”:\n\n${url}\n\nUntil then, your old address stays the right one. If you didn't make this request, ignore this message.\n`) });
  } catch {
    run("DELETE FROM email_changes WHERE user_id=?", user.id);
    throw new HttpError(502, L("Le message n'a pas pu partir vers cette adresse. Vérifiez-la, puis réessayez.", "The message couldn't be sent to this address. Check it, then try again."));
  }
}
export const annulerLaDemande = (userId: string) => void run("DELETE FROM email_changes WHERE user_id=?", userId);
export const lienValable = (jeton: string) => !!demande(jeton);

/** Le lien reçu à la nouvelle adresse, puis « Confirmer » : elle remplace l'ancienne, une seule fois. */
export function confirmerLAdresse(jeton: string): string {
  const fait = tx(() => {
    const d = demande(jeton), u = d && one<{ email: string }>("SELECT email FROM users WHERE id=?", d.user_id);
    if (!d || !u || one("SELECT 1 FROM users WHERE email=?", d.email)) return null;
    run("UPDATE users SET email=? WHERE id=?", d.email, d.user_id);
    run("DELETE FROM email_changes WHERE user_id=?", d.user_id);
    // Un lien de mot de passe parti à l'ancienne adresse ne rouvre plus ce compte.
    run("DELETE FROM password_resets WHERE user_id=?", d.user_id);
    return { avant: u.email, apres: d.email, lang: userLang(d.user_id) };
  });
  if (!fait) throw new HttpError(400, L("Ce lien est expiré ou a déjà servi. Refaites la demande dans « Mon compte ».", "This link has expired or was already used. Ask again in “My account”."), "invalid_token");
  if (mailConfigured()) sendMailInBackground({ to: fait.avant, subject: pick(fait.lang, "L'adresse de votre compte a changé — E-COM STUDIO IA", "Your account address has changed — E-COM STUDIO IA"), text: pick(fait.lang, "Bonjour,\n\nVotre compte E-COM STUDIO IA se connecte désormais avec une autre adresse. Si ce n'est pas vous, répondez à ce message tout de suite.\n", "Hello,\n\nYour E-COM STUDIO IA account now signs in with another address. If this wasn't you, reply to this message right away.\n") });
  return fait.apres;
}
