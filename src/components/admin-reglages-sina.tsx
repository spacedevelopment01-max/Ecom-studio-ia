"use client";
/** Administration › Réglages de SINA : quel modèle fait quoi et avec quel niveau de réflexion, et le retour au réglage du Studio. */
import { useState } from "react";
import { api, Badge, Button, Card, Field, ListeGardee, useApi, useQuestion, useToast } from "./ui";
import { useLang, useT } from "./i18n";
import type { reglagesDeSina } from "@/lib/reglages-sina";

type Reglage = ReturnType<typeof reglagesDeSina>[number];
type Champ = Reglage["champs"][number];

export function ReglagesDeSina({ reglages, busy, onChoisir, onRevenir }: { reglages: Reglage[]; busy: string; onChoisir: (r: Reglage, c: Champ, valeur: string) => unknown; onRevenir: (r: Reglage) => void }) {
  const t = useT(), { lang } = useLang(), dit = (x: readonly [string, string]) => x[lang === "en" ? 1 : 0];
  const NOM_DU_CHAMP = { modele: t("Modèle", "Model"), reflexion: t("Niveau de réflexion", "Reasoning level"), methode: t("Méthode", "Method") };
  return (
    <>
      <p className="text-sm text-ink-2">{t("Un changement ici vaut pour tous les clients, tout de suite. Les réglages du Studio ont été validés par de vrais essais ; un niveau de réflexion plus élevé coûte plus cher au budget de chaque client.", "A change here applies to all customers, right away. The Studio's settings were validated by real trials; a higher reasoning level costs each customer's budget more.")}</p>
      <Card className="p-5">
        <ul className="divide-y divide-line">
          {reglages.map((r) => {
            const change = r.champs.some((c) => c.valeur !== c.depart);
            return (
              <li key={r.id} className="grid gap-3 py-4 first:pt-0 last:pb-0" data-reglage-sina={r.id}>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">{dit(r.nom)}<Badge tone={change ? "warn" : "neutral"} dot={change}>{change ? t("Changé", "Changed") : t("Réglage du Studio", "Studio setting")}</Badge></p>
                  <p className="mt-0.5 max-w-3xl text-sm text-ink-2">{dit(r.aide)}</p>
                  {r.souci && <p className="mt-1.5 max-w-3xl rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn" data-reglage-souci>{dit(r.souci)}</p>}
                </div>
                <div className="flex flex-wrap items-start gap-3">
                  {r.champs.map((c) => {
                    // Le nom du modèle se lit en entier dans son champ ; pourquoi il ne servirait pas aujourd'hui se lit dessous.
                    const ferme = c.options.find((o) => o.valeur === c.valeur)?.ferme;
                    const sous = [ferme && `${ferme.charAt(0).toUpperCase()}${ferme.slice(1)}.`, c.valeur !== c.depart && `${t("Réglage du Studio :", "Studio setting:")} ${dit(c.nomDuDepart)}`].filter(Boolean).join(" ");
                    return (
                    <div key={c.champ} className="min-w-0 flex-1 basis-60 sm:max-w-xs">
                      <Field label={NOM_DU_CHAMP[c.champ]} htmlFor={`reglage-${r.id}-${c.champ}`} hint={sous || undefined}>
                        <ListeGardee id={`reglage-${r.id}-${c.champ}`} value={c.valeur} disabled={!!busy} onChoix={async (v) => onChoisir(r, c, v)}>
                          {c.options.map((o) => <option key={o.valeur} value={o.valeur} disabled={!!o.ferme && o.valeur !== c.valeur}>{dit(o.nom)}{o.ferme && o.valeur !== c.valeur ? ` (${o.ferme})` : ""}</option>)}
                        </ListeGardee>
                      </Field>
                    </div>
                    );
                  })}
                  {r.ecrit && <Button size="sm" variant="ghost" className="sm:mt-8" loading={busy === r.id} disabled={!!busy} onClick={() => onRevenir(r)} data-reglage-revenir={r.id}>{t("Revenir au réglage du Studio", "Back to the Studio setting")}</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

export function ReglagesSinaAdmin() {
  const demander = useQuestion();
  const t = useT(), { lang } = useLang(), toast = useToast();
  const { data, error, reload } = useApi<{ reglages: Reglage[] }>("/api/admin/reglages-sina");
  const [busy, setBusy] = useState("");
  const envoyer = async (r: Reglage, corps: object, fait: string) => {
    setBusy(r.id);
    try { await api("/api/admin/reglages-sina", { body: { id: r.id, ...corps } }); toast("ok", fait); await reload(); } catch (e) { toast("bad", (e as Error).message); }
    setBusy("");
  };
  const mots = (x: readonly [string, string]) => x[lang === "en" ? 1 : 0];
  const choisir = async (r: Reglage, c: Champ, valeur: string) => {
    const o = c.options.find((x) => x.valeur === valeur);
    if (!o || valeur === c.valeur || !(await demander({ titre: mots(r.nom), texte: t(`Passer à « ${mots(o.nom)} » pour tous les clients ?`, `Switch to "${mots(o.nom)}" for all customers?`), bouton: t("Changer pour tous", "Change for everyone") }))) return;
    return envoyer(r, { champ: c.champ, valeur }, t("Enregistré.", "Saved."));
  };
  if (error && !data) return <Card className="p-5 text-sm">{t("Les réglages n'ont pas pu être lus.", "The settings could not be read.")} <Button size="sm" variant="ghost" onClick={() => reload()}>{t("Réessayer", "Try again")}</Button></Card>;
  if (!data) return <div className="skeleton h-72 rounded-3xl" />;
  return <ReglagesDeSina reglages={data.reglages} busy={busy} onChoisir={choisir} onRevenir={(r) => void envoyer(r, { revenir: true }, t("Le réglage du Studio est remis.", "The Studio setting is back."))} />;
}
