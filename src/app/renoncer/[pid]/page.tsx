import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { langueDesClients } from "@/lib/projects";
import { BOUTON_CONFIRMER, dateHeure, LIEN_RETRACTATION } from "@/lib/sites/retractation";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ pid: string }> }): Promise<Metadata> {
  return { title: LIEN_RETRACTATION[langueDesClients((await params).pid)], robots: { index: false } };
}

/**
 * « Renoncer au contrat ici » (directive 2023/2673) : la déclaration en ligne de l'acheteur, puis « Confirmer la
 * rétractation » ; l'accusé daté part par e-mail. Page hébergée par le Studio pour toutes les boutiques qu'il monte, dans la
 * langue du site : un acheteur anglais tombait sur une page en français.
 */
export default async function Page({ params, searchParams }: { params: Promise<{ pid: string }>; searchParams: Promise<{ recu?: string; accuse?: string; erreur?: string; nom?: string; commande?: string; email?: string }> }) {
  const { pid } = await params, q = await searchParams;
  const p = one<{ name: string }>("SELECT name FROM projects WHERE id=?", pid);
  if (!p) notFound();
  const lang = langueDesClients(pid), t = (fr: string, en: string) => (lang === "en" ? en : fr);
  const box = { maxWidth: 560, margin: "48px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif", lineHeight: 1.5 } as const;
  const field = { display: "block", width: "100%", padding: "10px 12px", marginTop: 6, fontSize: 16, border: "1px solid #888", borderRadius: 8 } as const;
  if (q.recu) {
    const at = dateHeure(Number(q.recu), lang);
    return (
      <main style={box} lang={lang}>
        <h1>{t("Rétractation enregistrée", "Withdrawal recorded")}</h1>
        <p>{t(`Votre rétractation auprès de ${p.name} a bien été reçue le ${at} (heure de Paris).`, `Your withdrawal from ${p.name} was received on ${at} (Paris time).`)}</p>
        <p>{q.accuse === "1" ? t("Un accusé de réception, avec le contenu de votre déclaration, la date et l'heure, vient de vous être envoyé par e-mail.", "An acknowledgement with the content of your declaration, the date and the time has just been emailed to you.") : t(`${p.name} a été prévenu et vous enverra l'accusé de réception par e-mail.`, `${p.name} has been notified and will send you the acknowledgement by email.`)}</p>
      </main>
    );
  }
  return (
    <main style={box} lang={lang}>
      <h1>{LIEN_RETRACTATION[lang]}</h1>
      <p>{t(`Vous pouvez renoncer à votre achat chez ${p.name} pendant le délai de rétractation de 14 jours. Remplissez ces trois informations, puis confirmez.`, `You can withdraw from your purchase at ${p.name} within the 14-day withdrawal period. Fill in these three details, then confirm.`)}</p>
      {q.erreur && <p role="alert" style={{ color: "#a00" }}>{q.erreur}</p>}
      <form method="post" action={`/api/renoncer/${encodeURIComponent(pid)}`}>
        <label style={{ display: "block", marginTop: 16 }}>{t("Votre nom", "Your name")}<input name="nom" required maxLength={200} defaultValue={q.nom} autoComplete="name" style={field} /></label>
        <label style={{ display: "block", marginTop: 16 }}>{t("Votre numéro de commande", "Your order number")}<input name="commande" required maxLength={200} defaultValue={q.commande} style={field} /></label>
        <label style={{ display: "block", marginTop: 16 }}>{t("Votre adresse e-mail (pour l'accusé de réception)", "Your email address (for the acknowledgement)")}<input name="email" type="email" required maxLength={200} defaultValue={q.email} autoComplete="email" style={field} /></label>
        <input name="site_web" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} />
        <button type="submit" style={{ marginTop: 24, padding: "12px 20px", fontSize: 16, borderRadius: 999, border: 0, background: "#111", color: "#fff" }}>{BOUTON_CONFIRMER[lang]}</button>
      </form>
    </main>
  );
}
