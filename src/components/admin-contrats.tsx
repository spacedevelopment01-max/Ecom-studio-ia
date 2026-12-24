"use client";
/** Administration › Abonnements : les résiliations et rétractations reçues en ligne, et ce qui reste à faire pour chacune. */
import { api, Attente, Badge, Button, Card, formatDate, useApi, useToast } from "./ui";
import { useT } from "./i18n";
import type { DeclarationLue } from "@/lib/contrat-studio";

export function ContratsAdmin() {
  const t = useT(), toast = useToast();
  const { data, error, reload, setData } = useApi<{ declarations: DeclarationLue[] }>("/api/admin/contrats");
  const jour = (x: number) => formatDate(x, { day: "numeric", month: "long", year: "numeric" });
  const traiter = async (id: string, faite: boolean) => { try { setData(await api("/api/admin/contrats", { body: { id, faite } })); } catch (e) { toast("bad", (e as Error).message); } };
  return (
    <Card className="p-5" data-contrats>
      <h2 className="font-display text-lg font-semibold">{t("Résiliations et rétractations reçues en ligne", "Cancellations and withdrawals received online")}</h2>
      {!data ? <Attente error={error} reload={reload} className="mt-3 h-12 rounded-xl" /> : !data.declarations.length ? <p className="mt-2 text-sm text-muted">{t("Aucune pour l'instant.", "None so far.")}</p> : (
        <ul className="mt-2 divide-y divide-line text-sm">
          {data.declarations.map((d) => {
            const reste = [
              d.genre === "resiliation" && !d.arrete ? t("arrêter le renouvellement dans Stripe", "stop the renewal in Stripe") : "",
              d.genre === "retractation" ? t("arrêter et rembourser dans Stripe, sous quatorze jours", "stop and refund in Stripe, within fourteen days") : "",
              !d.accuse_at ? t("envoyer l'accusé de réception", "send the acknowledgement") : "",
            ].filter(Boolean);
            return (
              <li key={d.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">{d.genre === "resiliation" ? t("Résiliation", "Cancellation") : t("Rétractation", "Withdrawal")}<Badge tone={d.traite_at || !reste.length ? "ok" : "warn"} dot>{d.traite_at ? t("Traitée", "Handled") : reste.length ? t("À faire", "To do") : t("Rien à faire", "Nothing to do")}</Badge></p>
                  <p className="text-ink-2 [overflow-wrap:anywhere]">{d.nom} · {d.email} · {d.contrat}</p>
                  <p className="text-xs text-muted">{t("Reçue le ", "Received on ")}{formatDate(d.created_at)}{d.arrete && d.fin_at ? t(` · s'arrête le ${jour(d.fin_at)}`, ` · ends on ${jour(d.fin_at)}`) : ""}</p>
                  {!d.traite_at && reste.length > 0 && <p className="mt-1 text-xs">{t("Reste à faire : ", "Still to do: ")}{reste.join(" ; ")}.</p>}
                </div>
                {reste.length > 0 && <Button size="sm" variant={d.traite_at ? "ghost" : "secondary"} className="shrink-0 self-start" onClick={() => traiter(d.id, !d.traite_at)}>{d.traite_at ? t("Remettre à traiter", "Mark as to handle") : t("C'est fait", "Done")}</Button>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
