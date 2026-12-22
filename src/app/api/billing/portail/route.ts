import { handle, ok } from "@/lib/http";
import { HttpError, requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { stripe, stripeKeys } from "@/lib/payments";
import { appUrl } from "@/lib/settings";
import { L } from "@/lib/i18n-server";

/** Ouvre la page sécurisée du service de paiement où le client change sa carte et règle une facture en attente. */
export const POST = handle(async () => {
  const user = await requireUser();
  if (!stripeKeys().secret) throw new HttpError(503, L("Le paiement en ligne n'est pas encore activé sur cette installation.", "Online payment is not enabled on this installation yet."));
  // L'abonnement en retard d'abord : c'est sa carte qui est à changer.
  const c = all<{ stripe_customer_id: string }>("SELECT stripe_customer_id FROM subscriptions WHERE (owner_user_id=? OR user_id=?) AND stripe_customer_id IS NOT NULL ORDER BY status='past_due' DESC, updated_at DESC LIMIT 1", user.id, user.id)[0];
  if (!c) throw new HttpError(404, L("Aucune carte n'est enregistrée : votre premier paiement la demandera.", "No card is saved: your first payment will ask for it."));
  const s = await stripe("billing_portal/sessions", { customer: c.stripe_customer_id, return_url: `${appUrl().replace(/\/$/, "")}/studio/compte` });
  if (!/^https:\/\/billing\.stripe\.com\//.test(String(s.url))) throw new HttpError(502, L("La page de paiement ne s'est pas ouverte. Réessayez plus tard.", "The payment page didn't open. Try again later."));
  return ok({ url: s.url });
});
