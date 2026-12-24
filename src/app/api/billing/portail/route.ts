import { z } from "zod";
import { handle, ok } from "@/lib/http";
import { HttpError, requireUser, type User } from "@/lib/auth";
import { all } from "@/lib/db";
import { stripe, stripeKeys } from "@/lib/payments";
import { appUrl } from "@/lib/settings";
import { L } from "@/lib/i18n-server";

type Carte = { stripe_customer_id: string; project_id: string | null; nom: string | null; status: string };
/**
 * Chaque projet abonné a sa propre carte chez le service de paiement (24 décembre 2026) : « Changer ma carte » n'en changeait qu'une, et le deuxième projet
 * restait sur l'ancienne sans un mot. L'abonnement en retard d'abord : c'est sa carte qui est à changer.
 */
const cartes = (user: User) => {
  const vues = new Set<string>();
  return all<Carte>("SELECT s.stripe_customer_id, s.project_id, p.name nom, s.status FROM subscriptions s LEFT JOIN projects p ON p.id = s.project_id WHERE (s.owner_user_id = ? OR s.user_id = ?) AND s.stripe_customer_id IS NOT NULL ORDER BY s.status = 'past_due' DESC, s.status = 'active' DESC, s.updated_at DESC", user.id, user.id)
    .filter((c) => !vues.has(c.stripe_customer_id) && vues.add(c.stripe_customer_id));
};

/** Les cartes qui paient quelque chose aujourd'hui, avec le projet qu'elles paient. */
export const GET = handle(async () => ok({ cartes: cartes(await requireUser()).filter((c) => ["active", "past_due", "trial"].includes(c.status)).map((c) => ({ projectId: c.project_id, nom: c.nom, enRetard: c.status === "past_due" })) }));

/** Ouvre la page sécurisée du service de paiement où le client change sa carte et règle une facture en attente. */
export const POST = handle(async (req?: Request) => {
  const user = await requireUser(), { projectId } = z.object({ projectId: z.string().max(100).optional() }).catch({}).parse(await req?.json().catch(() => ({})));
  if (!stripeKeys().secret) throw new HttpError(503, L("Le paiement en ligne n'est pas encore ouvert.", "Online payment isn't open yet."));
  const liste = cartes(user), c = projectId ? liste.find((x) => x.project_id === projectId) : liste[0];
  if (!c) throw new HttpError(404, L("Aucune carte n'est enregistrée : votre premier paiement la demandera.", "No card is saved: your first payment will ask for it."));
  const s = await stripe("billing_portal/sessions", { customer: c.stripe_customer_id, return_url: `${appUrl().replace(/\/$/, "")}/studio/compte` });
  if (!/^https:\/\/billing\.stripe\.com\//.test(String(s.url))) throw new HttpError(502, L("La page de paiement ne s'est pas ouverte. Réessayez plus tard.", "The payment page didn't open. Try again later."));
  return ok({ url: s.url });
});
