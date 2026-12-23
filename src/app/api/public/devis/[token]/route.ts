/**
 * La page de signature d'un devis (recherche 08, point 8) : le client de l'artisan lit le devis, recopie « bon pour
 * accord », tape son nom et valide ; le Studio garde la preuve (`suivi/devis.ts`). Ouverte depuis le 22 décembre 2026 ;
 * « 0 » dans le réglage `suivi.devis` la ferme (404). Débit limité par adresse IP ; aucun cookie.
 */
import { one } from "@/lib/db";
import { notify } from "@/lib/projects";
import { clientIp, rateTake } from "@/lib/rate-limit";
import { mailConfigured, sendMailInBackground } from "@/lib/mail";
import { nomDuFichier, pdfDuDocument } from "@/lib/gestion/fichier";
import { devisSigneEnLigne } from "@/lib/gestion/store";
import { suiviAllume } from "@/lib/suivi/reglages";
import { empreinteDevis, MENTION_ACCORD, signer, totaux, type Devis } from "@/lib/suivi/devis";

export const runtime = "nodejs";

/** La copie du devis signé, due au client : le document accepté, avec son nom et la date. */
async function copieSignee(token: string) {
  const r = one<{ project_id: string; id: string }>("SELECT project_id, id FROM gestion_fiches WHERE groupe='document' AND json_extract(valeur,'$.signature')=?", token);
  if (!r) return null;
  const { octets, d } = await pdfDuDocument(r.project_id, r.id);
  return { octets, nom: `${nomDuFichier(d)}-signe.pdf`, d };
}
async function envoyerLaCopie(token: string) {
  if (!mailConfigured()) return false;
  const c = await copieSignee(token);
  if (!c?.d.client.email) return false;
  sendMailInBackground({ to: c.d.client.email, fromName: c.d.entreprise.nom, ...(c.d.entreprise.email ? { replyTo: c.d.entreprise.email } : {}), subject: `Votre devis signé, ${c.d.numero}`, text: `Bonjour,\n\nVous trouverez ci-joint votre copie du devis ${c.d.numero}, signé en ligne.${c.d.mentions?.formulaire ? " Le formulaire pour y renoncer est à la dernière page." : ""}\n\n${c.d.entreprise.nom}`, attachments: [{ filename: c.nom, content: c.octets, contentType: "application/pdf" }] }, "mail.devis-signe");
  return true;
}

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const euros = (c: number) => `${(c / 100).toFixed(2).replace(".", ",")} €`;
const page = (body: string, status = 200) => new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Devis</title><body style="font-family:system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;line-height:1.5">${body}</body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" } });

function lire(token: string): { d: Devis; signe: boolean } | null {
  try {
    const r = one<{ document: string; signe_at: number | null }>("SELECT document, signe_at FROM devis_signatures WHERE token=?", token);
    if (!r) return null;
    const d = JSON.parse(r.document) as Devis;
    if (d.expiration && !one("SELECT 1 FROM projects p JOIN devis_signatures s ON s.project_id=p.id WHERE s.token=? AND p.archived=0 AND p.hidden=0", token)) return null;
    return { d, signe: !!r.signe_at };
  } catch { return null; }
}

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!suiviAllume("devis")) return page("<h1>Page introuvable.</h1>", 404);
  const x = lire(token);
  if (!x) return page("<h1>Page introuvable.</h1>", 404);
  if (!x.signe && x.d.expiration && x.d.expiration < new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format())
    return page("<h1>Ce devis a expiré.</h1>", 410);
  if (x.signe && new URL(req.url).searchParams.get("copie") === "pdf") {
    const c = await copieSignee(token);
    if (!c) return page("<h1>Copie introuvable.</h1>", 404);
    return new Response(new Uint8Array(c.octets), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${c.nom}"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" } });
  }
  const t = totaux(x.d.lignes);
  const lignes = x.d.lignes.map((l) => `<tr><td>${esc(l.libelle)}</td><td>${esc(l.quantite)} ${esc(l.unite)}</td><td>${euros(l.prixHT)}</td><td>${euros(l.totalHT)}</td></tr>`).join("");
  const form = x.signe ? `<p><b>Ce devis est signé.</b></p><p><a href="?copie=pdf">Télécharger votre copie signée</a></p>` : `<form method="post"><input type="hidden" name="empreinte" value="${empreinteDevis(x.d)}"><p><label>Recopiez « ${MENTION_ACCORD} »<br><input name="mention" required style="width:100%;padding:.6rem"></label></p><p><label>Votre nom et prénom<br><input name="nom" required autocomplete="name" style="width:100%;padding:.6rem"></label></p><p><button type="submit" style="padding:.8rem 1.2rem">Je signe le devis</button></p><p style="font-size:.85em">Signature électronique simple : la date, l'heure et l'empreinte du devis signé sont gardées comme preuve.</p></form>`;
  return page(`<h1>Devis de ${esc(x.d.entreprise.nom)}</h1><p>${esc(x.d.date)} · ${esc(x.d.client.nom)} · ${esc(x.d.lieu)}</p><p>${esc(x.d.nature)}</p><table style="width:100%;border-collapse:collapse"><tr><th align="left">Prestation</th><th align="left">Quantité</th><th align="left">Prix${x.d.sansTva ? "" : " HT"}</th><th align="left">Total${x.d.sansTva ? "" : " HT"}</th></tr>${lignes}</table><p>${x.d.sansTva ? `<b>Total à payer : ${euros(t.ttc)}</b>` : `Total HT : ${euros(t.ht)}${t.tva.map((v) => ` · TVA ${v.taux} % : ${euros(v.montant)}`).join("")} · <b>Total TTC : ${euros(t.ttc)}</b>`}</p><p>Devis valable ${esc(x.d.validiteJours)} jours.</p>${x.d.annexe ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(x.d.annexe)}</p>` : ""}${form}`);
}

export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!suiviAllume("devis") || !lire(token)) return page("<h1>Page introuvable.</h1>", 404);
  if (!rateTake([{ key: `devis-signe:${token}:${clientIp(req) ?? "?"}`, max: 10, windowMs: 10 * 60_000 }])) return page("<h1>Trop d'essais : réessayez dans quelques minutes.</h1>", 429);
  const f = new URLSearchParams(await req.text());
  try {
    signer(token, { nom: f.get("nom") ?? "", mention: f.get("mention") ?? "", empreinteVue: f.get("empreinte") ?? "" });
    const pr = one<{ project_id: string; user_id: string }>("SELECT d.project_id, p.user_id FROM devis_signatures d JOIN projects p ON p.id = d.project_id WHERE d.token=?", token);
    if (pr) notify(pr.user_id, pr.project_id, "Un devis vient d'être signé", `Signé par ${(f.get("nom") ?? "").trim().slice(0, 120)}.`, "info", "gestion?vue=documents");
    try { devisSigneEnLigne(token); } catch { /* le devis est signé : sa fiche se mettra à jour à la prochaine ouverture */ }
    const envoyee = await envoyerLaCopie(token).catch(() => false);
    return page(`<h1>Merci, le devis est signé.</h1><p>Le professionnel est prévenu.${envoyee ? " Votre copie signée part à votre adresse e-mail." : ""}</p><p><a href="?copie=pdf">Télécharger votre copie signée</a></p>`);
  } catch (e) { return page(`<h1>Signature impossible.</h1><p>${esc((e as Error).message)}</p><p><a href="">Revenir au devis</a></p>`, 400); }
}
