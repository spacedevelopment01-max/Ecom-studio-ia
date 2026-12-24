"use client";
import { useState } from "react";
import { api, Badge, Button, formatDate, useApi, useToast } from "../../ui";
import { useT } from "../../i18n";
import { useRelecture } from "../publications-commun";
import type { DeclarationRecue } from "@/lib/sites/declarations";

const JOUR = 86_400_000;
/** Les acheteurs qui renoncent à leur commande ou mettent fin à leur abonnement : ce qu'il reste à faire, et jusqu'à quand. Rien n'est montré tant que personne ne l'a fait. */
export function Declarations({ projectId }: { projectId: string }) {
  const t = useT(), toast = useToast(), url = `/api/projects/${projectId}/declarations`;
  const { data, reload, error } = useApi<{ declarations: DeclarationRecue[] }>(url, { poll: 60_000 });
  const [busy, setBusy] = useState<string | null>(null), [toutes, setToutes] = useState(false);
  useRelecture(() => void reload(), /declarations/);
  const liste = data?.declarations ?? [], attend = liste.filter((d) => !d.regleeLe), vues = toutes ? liste : attend;
  // Un délai de remboursement court derrière : une liste qui ne se lit pas le dit, au lieu de laisser croire qu'il n'y a rien.
  if (!liste.length) return error && !data ? <p role="alert" className="mb-4 text-sm text-bad">{error}</p> : null;
  const noter = async (d: DeclarationRecue) => {
    setBusy(d.id);
    try { await api(url, { body: { id: d.id, reglee: !d.regleeLe } }); await reload(); toast("ok", d.regleeLe ? t("Remise dans la liste à traiter.", "Back in the list to handle.") : t("C'est noté.", "Noted.")); }
    catch (e) { toast("bad", (e as Error).message); }
    finally { setBusy(null); }
  };
  return (
    <section className="mb-4 grid gap-3 rounded-3xl border border-line bg-card p-4 sm:p-5" data-declarations>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{t("Commandes annulées et résiliations", "Withdrawals and cancellations")}{attend.length > 0 && <Badge tone="warn" className="ml-2 align-middle">{t(`${attend.length} à traiter`, `${attend.length} to handle`)}</Badge>}</h2>
        {liste.length > attend.length && <Button size="sm" variant="ghost" onClick={() => setToutes(!toutes)}>{toutes ? t("Masquer les réglées", "Hide settled") : t("Voir aussi les réglées", "Show settled too")}</Button>}
      </div>
      {!vues.length && <p className="text-sm text-muted">{t("Tout est réglé.", "Everything is settled.")}</p>}
      <ul className="grid gap-2">
        {vues.map((d) => {
          const renonce = d.sorte === "retractation", reste = d.avant ? Math.ceil((d.avant - Date.now()) / JOUR) : null;
          return (
            <li key={d.id} className="grid gap-2 rounded-2xl border border-line p-3 text-sm" data-declaration={d.sorte}>
              <p><b className="font-medium">{d.nom}</b> {renonce ? t(`renonce à la commande « ${d.objet} »`, `withdraws from order “${d.objet}”`) : t(`met fin à « ${d.objet} »`, `ends “${d.objet}”`)} <span className="text-muted">· {formatDate(d.recueLe)}</span></p>
              {d.regleeLe ? <p className="text-muted">{t(`Réglée le ${formatDate(d.regleeLe)}.`, `Settled on ${formatDate(d.regleeLe)}.`)}</p> : (
                <ul className="grid list-disc gap-1 pl-5 text-ink-2">
                  {renonce && d.avant && <li className={reste != null && reste <= 3 ? "text-bad" : undefined}>{reste != null && reste < 0
                    ? t(`Le délai pour rembourser est passé depuis le ${jour(d.avant)} : faites-le aujourd'hui.`, `The refund deadline passed on ${jour(d.avant)}: do it today.`)
                    : t(`À rembourser au plus tard le ${jour(d.avant)}. Vous pouvez attendre d'avoir reçu le colis, ou la preuve de son envoi.`, `Refund by ${jour(d.avant)}. You may wait until you receive the parcel, or proof that it was sent.`)}</li>}
                  {!renonce && <li>{d.finVoulue ? t(`Fin demandée le ${jour(Date.parse(`${d.finVoulue}T12:00:00Z`))}.`, `End requested on ${jour(Date.parse(`${d.finVoulue}T12:00:00Z`))}.`) : t("Fin demandée au plus tôt.", "End requested as soon as possible.")} {t("Écrivez-lui la date à laquelle son abonnement s'arrête.", "Write to them with the date the subscription ends.")}</li>}
                  {!d.ecritEnvoye && <li className="text-bad">{renonce ? t("L'accusé de réception n'est pas parti tout seul : envoyez-le aujourd'hui.", "The acknowledgement wasn't sent automatically: send it today.") : t("La confirmation n'est pas partie toute seule : envoyez-la aujourd'hui.", "The confirmation wasn't sent automatically: send it today.")}</li>}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                <a className="inline-flex h-8 items-center rounded-full border border-line px-3 text-[13px] font-medium hover:border-ink" href={`mailto:${encodeURIComponent(d.email)}?subject=${encodeURIComponent(d.ecrit.sujet)}${d.ecritEnvoye ? "" : `&body=${encodeURIComponent(d.ecrit.texte)}`}`}>{d.ecritEnvoye ? t("Lui écrire", "Write to them") : t("Envoyer l'écrit, déjà rédigé", "Send the letter, already written")}</a>
                <Button size="sm" variant="secondary" loading={busy === d.id} onClick={() => void noter(d)}>{d.regleeLe ? t("Remettre à traiter", "Mark as to handle") : renonce ? t("C'est remboursé", "Refunded") : t("C'est arrêté", "Ended")}</Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
  function jour(x: number) { return new Date(x).toLocaleDateString(t("fr-FR", "en-GB"), { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }); }
}
