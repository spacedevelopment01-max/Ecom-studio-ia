"use client";
/** Administration › Fonctions : ce qui est allumé pour tous les clients, ce que chaque fonction fait et ce qu'elle coûte. */
import { useState } from "react";
import { api, Badge, Button, Card, useApi, useQuestion, useToast } from "./ui";
import { useLang, useT } from "./i18n";
import type { fonctionsDuStudio } from "@/lib/fonctions-studio";

type Fonction = ReturnType<typeof fonctionsDuStudio>[number];
const GROUPES: [Fonction["groupe"], string, string][] = [["suivi", "Le suivi du client", "Customer follow-up"], ["etapes", "Les étapes de SINA", "SINA's steps"], ["methodes", "Les méthodes de création", "Creation methods"]];

export function FonctionsAdmin() {
  const demander = useQuestion();
  const t = useT(), { lang } = useLang(), toast = useToast();
  const { data, error, reload, setData } = useApi<{ fonctions: Fonction[] }>("/api/admin/fonctions");
  const [busy, setBusy] = useState("");
  const regler = async (f: Fonction) => {
    const nom = f.nom[lang === "en" ? 1 : 0];
    const question = f.allumee
      ? { titre: t(`Éteindre « ${nom} » ?`, `Turn off “${nom}”?`), texte: t("Tous les clients la perdent tout de suite. Ce qui a déjà été créé est gardé.", "All customers lose it right away. What was already created is kept."), bouton: t("Éteindre", "Turn off"), danger: true }
      : { titre: t(`Allumer « ${nom} » ?`, `Turn on “${nom}”?`), texte: `${t("Tous les clients l'ont tout de suite.", "All customers get it right away.")}${f.cout === "client" ? t(" Elle utilise l'IA, comptée sur le budget de chaque client.", " It uses AI, counted against each customer's budget.") : ""}`, bouton: t("Allumer", "Turn on") };
    if (!(await demander(question))) return;
    setBusy(f.cle);
    try { setData(await api<{ fonctions: Fonction[] }>("/api/admin/fonctions", { body: { cle: f.cle, allumer: !f.allumee } })); toast("ok", t("Enregistré.", "Saved.")); } catch (e) { toast("bad", (e as Error).message); }
    setBusy("");
  };
  if (error && !data) return <Card className="p-5 text-sm">{t("Les fonctions n'ont pas pu être lues.", "The features could not be read.")} <Button size="sm" variant="ghost" onClick={() => reload()}>{t("Réessayer", "Try again")}</Button></Card>;
  if (!data) return <div className="skeleton h-72 rounded-3xl" />;
  return (
    <>
      <p className="text-sm text-ink-2">{t("Un changement ici vaut pour tous les clients, tout de suite.", "A change here applies to all customers, right away.")}</p>
      {GROUPES.map(([g, fr, en]) => (
        <Card key={g} className="p-5">
          <h2 className="font-display text-lg font-semibold">{t(fr, en)}</h2>
          <ul className="mt-2 divide-y divide-line">
            {data.fonctions.filter((f) => f.groupe === g).map((f) => (
              <li key={f.cle} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between" data-fonction={f.cle}>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">{f.nom[lang === "en" ? 1 : 0]}<Badge tone={f.allumee ? "ok" : "neutral"} dot>{f.allumee ? t("Allumée", "On") : t("Éteinte", "Off")}</Badge></p>
                  <p className="mt-0.5 max-w-2xl text-sm text-ink-2">{f.aide[lang === "en" ? 1 : 0]}</p>
                  <p className="mt-0.5 text-xs text-muted">{f.cout === "libre" ? t("Sans coût d'IA", "No AI cost") : t("Compte sur le budget d'IA du client", "Counts against the customer's AI budget")}</p>
                </div>
                {f.fixe ? <span className="shrink-0 text-xs text-muted">{t("Toujours là, dans Gestion", "Always there, in Management")}</span>
                  : <Button size="sm" variant="secondary" className="shrink-0 self-start sm:self-auto" loading={busy === f.cle} disabled={!!busy} onClick={() => regler(f)}>{f.allumee ? t("Éteindre", "Turn off") : t("Allumer", "Turn on")}</Button>}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}
