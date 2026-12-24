import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { langueDesClients } from "@/lib/projects";
import { BOUTON_RESILIATION, finVoulue, LIEN_RESILIATION, resiliationValide } from "@/lib/sites/resiliation";
import { dateHeure } from "@/lib/sites/retractation";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ pid: string }> }): Promise<Metadata> { return { title: LIEN_RESILIATION[langueDesClients((await params).pid)], robots: { index: false } }; }

/** Résilier un abonnement : les informations, puis la vérification, puis « Notification de la résiliation ». Dans la langue du site. */
export default async function Page({ params, searchParams }: { params: Promise<{ pid: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { pid } = await params, q = await searchParams;
  const p = one<{ name: string }>("SELECT name FROM projects WHERE id=?", pid);
  if (!p) notFound();
  const lang = langueDesClients(pid), t = (fr: string, en: string) => (lang === "en" ? en : fr);
  const box = { maxWidth: 560, margin: "48px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif", lineHeight: 1.5 } as const;
  const field = { display: "block", width: "100%", padding: "10px 12px", marginTop: 6, fontSize: 16, border: "1px solid #888", borderRadius: 8, background: "#fff", color: "#111" } as const;
  const bouton = { marginTop: 24, padding: "12px 20px", fontSize: 16, borderRadius: 999, border: 0, background: "#111", color: "#fff", cursor: "pointer" } as const;
  if (q.recu) return (
    <main style={box} lang={lang}><h1>{t("Résiliation demandée", "Cancellation requested")}</h1>
      <p>{t(`${p.name} a bien reçu votre demande`, `${p.name} has received your request`)}{Number(q.recu) ? t(` le ${dateHeure(Number(q.recu))} (heure de Paris)`, ` on ${dateHeure(Number(q.recu), "en")} (Paris time)`) : ""}.</p>
      <p>{q.confirme === "1" ? t("Une confirmation datée vient de vous être envoyée par e-mail.", "A dated confirmation has just been emailed to you.") : t(`${p.name} a été prévenu et vous enverra la confirmation par e-mail.`, `${p.name} has been notified and will send you the confirmation by email.`)}</p></main>
  );
  const d = { nom: q.nom ?? "", contrat: q.contrat ?? "", email: q.email ?? "", date: q.date ?? "" };
  const erreur = q.erreur ?? (q.verifier ? resiliationValide(d, lang) : null);
  if (q.verifier && !erreur) return (
    <main style={box} lang={lang}><h1>{t("Vérifiez votre demande", "Check your request")}</h1>
      <p>{t(`Vous demandez à ${p.name} de mettre fin à votre abonnement.`, `You are asking ${p.name} to end your subscription.`)}</p>
      <ul><li>{t("Nom :", "Name:")} {d.nom}</li><li>{t("Abonnement ou commande :", "Subscription or order:")} {d.contrat}</li><li>{t("Adresse e-mail :", "Email:")} {d.email}</li><li>{t("Fin demandée :", "Requested end:")} {finVoulue(d.date, lang)}</li></ul>
      <form method="post" action={`/api/resilier/${encodeURIComponent(pid)}`}>
        {Object.entries(d).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <button type="submit" style={bouton}>{BOUTON_RESILIATION[lang]}</button>
      </form>
      <p><a href={`/resilier/${encodeURIComponent(pid)}?${new URLSearchParams(d)}`}>{t("Corriger", "Correct it")}</a></p></main>
  );
  return (
    <main style={box} lang={lang}><h1>{LIEN_RESILIATION[lang]}</h1>
      <p>{t(`Pour mettre fin à votre abonnement chez ${p.name}, remplissez ces informations. Vous les vérifiez avant l'envoi.`, `To end your subscription with ${p.name}, fill in these details. You check them before sending.`)}</p>
      {erreur && <p role="alert" style={{ color: "#a00" }}>{erreur}</p>}
      <form method="get">
        <input type="hidden" name="verifier" value="1" />
        <label style={{ display: "block", marginTop: 16 }}>{t("Votre nom", "Your name")}<input name="nom" required maxLength={200} defaultValue={d.nom} autoComplete="name" style={field} /></label>
        <label style={{ display: "block", marginTop: 16 }}>{t("Votre numéro de commande, ou le nom de l'abonnement", "Your order number, or the name of the subscription")}<input name="contrat" required maxLength={200} defaultValue={d.contrat} style={field} /></label>
        <label style={{ display: "block", marginTop: 16 }}>{t("Votre adresse e-mail (pour la confirmation)", "Your email address (for the confirmation)")}<input name="email" type="email" required maxLength={200} defaultValue={d.email} autoComplete="email" style={field} /></label>
        <label style={{ display: "block", marginTop: 16 }}>{t("Fin souhaitée (vide : au plus tôt)", "Requested end date (empty: as soon as possible)")}<input name="date" type="date" defaultValue={d.date} style={field} /></label>
        <button type="submit" style={bouton}>{t("Vérifier ma demande", "Check my request")}</button>
      </form></main>
  );
}
