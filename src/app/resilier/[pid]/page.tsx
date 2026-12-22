import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { BOUTON_RESILIATION, LIEN_RESILIATION, resiliationValide } from "@/lib/sites/resiliation";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> { return { title: LIEN_RESILIATION, robots: { index: false } }; }

/** Résilier un abonnement : les informations, puis la vérification, puis « Notification de la résiliation ». */
export default async function Page({ params, searchParams }: { params: Promise<{ pid: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { pid } = await params, q = await searchParams;
  const p = one<{ name: string }>("SELECT name FROM projects WHERE id=?", pid);
  if (!p) notFound();
  const box = { maxWidth: 560, margin: "48px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif", lineHeight: 1.5 } as const;
  const field = { display: "block", width: "100%", padding: "10px 12px", marginTop: 6, fontSize: 16, border: "1px solid #888", borderRadius: 8, background: "#fff", color: "#111" } as const;
  const bouton = { marginTop: 24, padding: "12px 20px", fontSize: 16, borderRadius: 999, border: 0, background: "#111", color: "#fff", cursor: "pointer" } as const;
  if (q.recu) return (
    <main style={box}><h1>Résiliation demandée</h1>
      <p>{p.name} a bien reçu votre demande{Number(q.recu) ? ` le ${new Date(Number(q.recu)).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" })} (heure de Paris)` : ""}.</p>
      <p>{q.confirme === "1" ? "Une confirmation datée vient de vous être envoyée par e-mail." : `${p.name} a été prévenu et vous enverra la confirmation par e-mail.`}</p></main>
  );
  const d = { nom: q.nom ?? "", contrat: q.contrat ?? "", email: q.email ?? "", date: q.date ?? "" };
  const erreur = q.erreur ?? (q.verifier ? resiliationValide(d) : null);
  if (q.verifier && !erreur) return (
    <main style={box}><h1>Vérifiez votre demande</h1>
      <p>Vous demandez à {p.name} de mettre fin à votre abonnement.</p>
      <ul><li>Nom : {d.nom}</li><li>Abonnement ou commande : {d.contrat}</li><li>Adresse e-mail : {d.email}</li><li>Fin demandée : {d.date ? new Date(`${d.date}T12:00:00Z`).toLocaleDateString("fr-FR", { dateStyle: "long" }) : "au plus tôt"}</li></ul>
      <form method="post" action={`/api/resilier/${encodeURIComponent(pid)}`}>
        {Object.entries(d).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <button type="submit" style={bouton}>{BOUTON_RESILIATION}</button>
      </form>
      <p><a href={`/resilier/${encodeURIComponent(pid)}?${new URLSearchParams(d)}`}>Corriger</a></p></main>
  );
  return (
    <main style={box}><h1>{LIEN_RESILIATION}</h1>
      <p>Pour mettre fin à votre abonnement chez {p.name}, remplissez ces informations. Vous les vérifiez avant l&apos;envoi.</p>
      {erreur && <p role="alert" style={{ color: "#a00" }}>{erreur}</p>}
      <form method="get">
        <input type="hidden" name="verifier" value="1" />
        <label style={{ display: "block", marginTop: 16 }}>Votre nom<input name="nom" required maxLength={200} defaultValue={d.nom} autoComplete="name" style={field} /></label>
        <label style={{ display: "block", marginTop: 16 }}>Votre numéro de commande, ou le nom de l&apos;abonnement<input name="contrat" required maxLength={200} defaultValue={d.contrat} style={field} /></label>
        <label style={{ display: "block", marginTop: 16 }}>Votre adresse e-mail (pour la confirmation)<input name="email" type="email" required maxLength={200} defaultValue={d.email} autoComplete="email" style={field} /></label>
        <label style={{ display: "block", marginTop: 16 }}>Fin souhaitée (vide : au plus tôt)<input name="date" type="date" defaultValue={d.date} style={field} /></label>
        <button type="submit" style={bouton}>Vérifier ma demande</button>
      </form></main>
  );
}
