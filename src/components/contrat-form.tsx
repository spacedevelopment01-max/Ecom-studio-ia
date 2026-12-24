"use client";
/** Résilier ou renoncer : remplir, vérifier, confirmer. Rien ne part avant le second bouton. */
import Link from "next/link";
import { useState } from "react";
import { api, Button, Field, Input, Ligne, Select } from "./ui";
import { useLang, useT } from "./i18n";

type Genre = "resiliation" | "retractation";
type Recu = { at: number; fin: number | null; arrete: boolean; accuse: boolean };

export function ContratForm({ genre, confirmer, contrats, nom: nom0, email: email0 }: { genre: Genre; confirmer: string; contrats: { id: string; name: string }[]; nom?: string; email?: string }) {
  const t = useT(), { lang } = useLang(), r = genre === "resiliation";
  const [nom, setNom] = useState(nom0 ?? ""), [email, setEmail] = useState(email0 ?? "");
  const [projet, setProjet] = useState(contrats.length === 1 ? contrats[0].id : ""), [libre, setLibre] = useState("");
  const [etape, setEtape] = useState<"saisie" | "verifier">("saisie"), [envoi, setEnvoi] = useState(false), [erreur, setErreur] = useState(""), [recu, setRecu] = useState<Recu | null>(null);
  const contrat = contrats.find((c) => c.id === projet)?.name ?? libre;
  const heure = (at: number, court = false) => new Date(at).toLocaleString(lang === "en" ? "en-GB" : "fr-FR", { dateStyle: "long", ...(court ? {} : { timeStyle: "short" as const }), timeZone: "Europe/Paris" });
  const envoyer = async () => {
    setEnvoi(true); setErreur("");
    try { setRecu(await api<Recu>("/api/contrat", { body: { genre, nom, email, contrat, projectId: projet || null } })); } catch (e) { setErreur((e as Error).message); }
    setEnvoi(false);
  };
  if (recu) return (
    <section role="status" className="rounded-3xl border border-line bg-card p-6" data-contrat-recu>
      <h2>{r ? t("Votre résiliation est enregistrée", "Your cancellation is recorded") : t("Votre rétractation est enregistrée", "Your withdrawal is recorded")}</h2>
      <p>{t(`Reçue le ${heure(recu.at)} (heure de Paris).`, `Received on ${heure(recu.at)} (Paris time).`)}</p>
      {r ? <p>{recu.arrete && recu.fin ? t(`Votre abonnement ne sera pas renouvelé. Il reste ouvert jusqu'au ${heure(recu.fin, true)}.`, `Your subscription won't renew. It stays open until ${heure(recu.fin, true)}.`) : t("Votre abonnement s'arrête à la fin de la période déjà payée. Nous vous écrivons la date exacte.", "Your subscription ends at the end of the period already paid. We will write to you with the exact date.")}</p>
        : <p>{t("Nous revenons vers vous pour le remboursement, au plus tard dans quatorze jours.", "We will get back to you about the refund within fourteen days at most.")}</p>}
      <p>{recu.accuse ? t("Un accusé de réception vient de vous être envoyé par e-mail.", "An acknowledgement has just been emailed to you.") : t("L'accusé de réception n'a pas pu partir tout de suite : nous vous l'envoyons. En attendant, gardez une copie de cette page.", "The acknowledgement could not be sent right away: we will send it to you. In the meantime, keep a copy of this page.")}</p>
    </section>
  );
  if (etape === "verifier") return (
    <section className="rounded-3xl border border-line bg-card p-6" data-contrat-verifier>
      <h2>{t("Vérifiez, puis confirmez", "Check, then confirm")}</h2>
      <dl className="grid gap-2">
        {[[t("Nom", "Name"), nom], [t("Adresse e-mail", "Email address"), email], [t("Abonnement", "Subscription"), contrat]].map(([k, v]) => <div key={k} className="flex flex-wrap justify-between gap-x-6 border-b border-line py-2"><dt className="text-muted">{k}</dt><dd className="font-medium text-ink [overflow-wrap:anywhere]">{v}</dd></div>)}
      </dl>
      <p>{r ? t("L'abonnement s'arrête à la fin de la période déjà payée.", "The subscription ends at the end of the period already paid.") : t("L'abonnement s'arrête et vous est remboursé.", "The subscription stops and you are refunded.")}</p>
      {erreur && <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">{erreur}</p>}
      <div className="flex flex-wrap gap-3"><Button size="lg" loading={envoi} onClick={envoyer}>{confirmer}</Button><Button size="lg" variant="ghost" disabled={envoi} onClick={() => setEtape("saisie")}>{t("Modifier", "Edit")}</Button></div>
    </section>
  );
  return (
    <form className="grid max-w-lg gap-4" onSubmit={(e) => { e.preventDefault(); setErreur(""); setEtape("verifier"); }}>
      <Field label={t("Votre nom", "Your name")} htmlFor="c-nom"><Input id="c-nom" required maxLength={200} autoComplete="name" value={nom} onChange={(e) => setNom(e.target.value)} /></Field>
      <Field label={t("Votre adresse e-mail", "Your email address")} htmlFor="c-email" hint={t("L'accusé de réception y sera envoyé.", "The acknowledgement will be sent there.")}><Input id="c-email" type="email" required maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      {contrats.length > 0
        ? <Field label={t("Quel abonnement ?", "Which subscription?")} htmlFor="c-projet"><Select id="c-projet" required value={projet} onChange={(e) => setProjet(e.target.value)}><option value="">{t("Choisissez", "Choose")}</option>{contrats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        : <Field label={t("Quel abonnement ?", "Which subscription?")} htmlFor="c-contrat" hint={t("Le nom de votre projet, ou le forfait et la date d'achat.", "Your project's name, or the plan and purchase date.")}><Ligne id="c-contrat" required maxLength={300} value={libre} onChange={(e) => setLibre(e.target.value)} /></Field>}
      <div className="flex flex-wrap items-center gap-4"><Button type="submit" size="lg">{t("Continuer", "Continue")}</Button>{!contrats.length && !email0 && <Link href={`/connexion?suite=${r ? "/resilier" : "/renoncer"}`} className="text-sm">{t("Ou connectez-vous pour choisir votre projet", "Or sign in to choose your project")}</Link>}</div>
    </form>
  );
}
