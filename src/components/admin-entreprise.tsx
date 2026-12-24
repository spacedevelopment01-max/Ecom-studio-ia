"use client";
/** Administration › Votre entreprise : ce que les pages légales du Studio écrivent, et l'hébergeur des sites de ses clients. */
import { useEffect, useState } from "react";
import { api, Badge, Button, Card, Field, Input, Ligne, Textarea, useApi, useToast } from "./ui";
import { useT } from "./i18n";

type Etat = { valeurs: Record<string, string>; manques: string[] };
const CHEMIN = "/api/admin/entreprise";

export function EntrepriseAdmin() {
  const t = useT(), toast = useToast();
  const { data, error, reload } = useApi<Etat>(CHEMIN);
  const [v, setV] = useState<Record<string, string> | null>(null), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => { if (data && !v) setV(data.valeurs); }, [data, v]);
  if (error && !data) return <Card className="p-5 text-sm">{t("La fiche n'a pas pu être lue.", "The details could not be read.")} <Button size="sm" variant="ghost" onClick={() => reload()}>{t("Réessayer", "Try again")}</Button></Card>;
  if (!data || !v) return <div className="skeleton h-72 rounded-3xl" />;
  const champs: { k: string; nom: string; aide?: string; ex?: string; long?: boolean; type?: string }[] = [
    { k: "legalName", nom: t("Nom officiel de votre entreprise", "Official business name"), aide: t("La raison sociale, ou votre prénom et votre nom si vous êtes entrepreneur individuel.", "The company name, or your own name if you are a sole trader.") },
    { k: "legalForm", nom: t("Forme et capital", "Business type and share capital"), ex: t("SASU au capital de 1 000 €", "Single-shareholder company, €1,000 capital") },
    { k: "address", nom: t("Adresse du siège", "Registered office address"), long: true },
    { k: "registration", nom: t("Immatriculation", "Registration"), ex: "RCS Lyon 123 456 789" },
    { k: "vat", nom: t("Numéro de TVA (si vous en avez un)", "VAT number (if any)") },
    { k: "director", nom: t("Responsable de ce qui est publié", "Person responsible for what is published"), aide: t("Prénom et nom.", "First and last name.") },
    { k: "phone", nom: t("Téléphone", "Phone"), type: "tel" },
    { k: "email", nom: t("Adresse e-mail de contact", "Contact email"), type: "email" },
    { k: "host", nom: t("Hébergeur du Studio", "Studio hosting provider"), aide: t("Son nom, son adresse et son téléphone. Cette ligne s'écrit aussi dans les mentions légales des sites que le Studio héberge pour vos clients : ils n'ont pas à la chercher.", "Name, address and phone. This line also goes into the legal notice of the sites the Studio hosts for your customers, so they don't have to look for it."), long: true },
    { k: "mediator", nom: t("Médiateur de la consommation", "Consumer mediator"), aide: t("Son nom, son adresse et son site. Obligatoire dès que vous vendez à des particuliers ; la liste officielle est sur economie.gouv.fr/mediation-conso.", "Name, address and website. Required as soon as you sell to consumers; the official list is on economie.gouv.fr/mediation-conso."), long: true },
  ];
  const modifies = Object.fromEntries(champs.filter(({ k }) => (v[k] ?? "") !== (data.valeurs[k] ?? "")).map(({ k }) => [k, v[k] ?? ""])), change = Object.keys(modifies).length > 0;
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    setOccupe(true); setErreur(null);
    try { const r = await api<Etat>(CHEMIN, { body: { valeurs: modifies } }); setV(r.valeurs); toast("ok", t("Enregistré. Les pages légales sont à jour.", "Saved. The legal pages are up to date.")); await reload(); } catch (x) { setErreur((x as Error).message); }
    setOccupe(false);
  };
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold">{t("Votre entreprise", "Your business")}</h2>
      <p className="mt-1 max-w-2xl text-sm text-ink-2">{t("Ces réponses s'écrivent dans les mentions légales, les conditions, la page Contact et la page Confidentialité du Studio. Tant qu'une case est vide, vos visiteurs y lisent « À compléter ».", "These answers go into the Studio's legal notice, terms, Contact page and Privacy page. While a field is empty, your visitors read “To complete” there.")}</p>
      {data.manques.length > 0 && <p className="mt-3 rounded-xl bg-paper-2 px-3 py-2 text-sm" data-entreprise-manques>{data.manques.length > 1 ? t(`Il manque ${data.manques.length} réponses.`, `${data.manques.length} answers are missing.`) : t("Il manque une réponse.", "One answer is missing.")}</p>}
      <form onSubmit={enregistrer} className="mt-5 grid gap-4 sm:grid-cols-2">
        {champs.map(({ k, nom, aide, ex, long, type }) => (
          <div key={k} className={long || k === "legalName" ? "sm:col-span-2" : ""}>
            <Field label={nom} htmlFor={`es-${k}`} hint={<>{data.manques.includes(k) && !(v[k] ?? "").trim() && <Badge tone="warn" className="mr-2">{t("à remplir", "to fill in")}</Badge>}{aide}</>}>
              {long ? <Textarea id={`es-${k}`} rows={2} maxLength={600} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
                : type ? <Input id={`es-${k}`} type={type} placeholder={ex} maxLength={600} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
                : <Ligne id={`es-${k}`} placeholder={ex} maxLength={600} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
            </Field>
          </div>
        ))}
        {erreur && <p role="alert" className="text-sm text-bad sm:col-span-2">{erreur}</p>}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" loading={occupe} disabled={!change}>{t("Enregistrer", "Save")}</Button>
          <a className="text-sm underline underline-offset-4" href="/mentions-legales" target="_blank" rel="noreferrer">{t("Voir la page des mentions légales", "See the legal notice page")}</a>
        </div>
      </form>
    </Card>
  );
}

/** Sur le tableau de bord de l'Administration : une ligne, tant qu'il manque quelque chose. */
export function EntrepriseRappel({ ouvrir }: { ouvrir: () => void }) {
  const t = useT(), { data } = useApi<Etat>(CHEMIN), n = data?.manques.length ?? 0;
  if (!n) return null;
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5" data-entreprise-rappel>
      <p className="min-w-0 text-sm"><b className="font-medium">{t("Vos pages légales ne sont pas finies.", "Your legal pages aren't finished.")}</b> <span className="text-ink-2">{n > 1 ? t(`Il manque ${n} réponses sur votre entreprise.`, `${n} answers about your business are missing.`) : t("Il manque une réponse sur votre entreprise.", "One answer about your business is missing.")}{data?.manques.includes("host") && <> {t("Sans votre hébergeur, aucun site de client ne peut partir en ligne.", "Without your hosting provider, no customer site can go online.")}</>}</span></p>
      <Button size="sm" variant="secondary" onClick={ouvrir}>{t("Remplir", "Fill in")}</Button>
    </Card>
  );
}
