import { body, handle, ok } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { logError } from "@/lib/db";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { requirePlan } from "@/lib/plan-gates";
import { action } from "@/lib/gestion/modele";
import { lecture, modifier, obtenir } from "@/lib/gestion/store";
import { fichierCsv, imprimer, journal, lignesRegistre } from "@/lib/gestion/export";
import { archive, nomDuFichier, pdfDuDocument } from "@/lib/gestion/fichier";
import { facturx } from "@/lib/gestion/facturx";
import { registre } from "@/lib/gestion/registre";

export const runtime = "nodejs";
const envoyer = (octets: Uint8Array, type: string, nom: string, ouvrir = false) =>
  new Response(new Uint8Array(octets), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": (ouvrir ? "inline" : "attachment") + '; filename="' + nom + '"',
    },
  });
/** Lire et télécharger reste ouvert même sans abonnement : une entreprise doit garder ses factures dix ans. */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const url = new URL(req.url),
    q = url.searchParams,
    cle = q.get("document"),
    format = q.get("format");
  if (cle) {
    if (format === "pdf") {
      const { octets, d } = await pdfDuDocument(p.id, cle);
      return envoyer(octets, "application/pdf", nomDuFichier(d) + ".pdf", q.has("voir"));
    }
    if (format === "xml") {
      const d = obtenir(p.id, cle),
        x = facturx(d);
      if (!x)
        throw new HttpError(
          400,
          L("Ce document n’a pas de fichier électronique.", "This document has no electronic file."),
        );
      return envoyer(x, "application/xml", d.numero + ".xml");
    }
    return imprimer(obtenir(p.id, cle), url.pathname + "?document=" + encodeURIComponent(cle) + "&format=pdf");
  }
  if (format === "archive") {
    const annee = /^\d{4}$/.test(q.get("annee") ?? "") ? q.get("annee")! : "";
    const a = await archive(p.id, annee);
    return envoyer(a.zip, "application/zip", "factures-" + (annee || "completes") + ".zip");
  }
  const vue = lecture(p.id);
  if (format === "csv") return journal(vue);
  if (format === "registre") return fichierCsv("registre-" + vue.jour, lignesRegistre(registre(p.id)));
  return ok(vue);
});
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  requirePlan(user, p.id);
  const a = await body(req, action);
  const cle = modifier(p.id, a);
  // Le PDF d'une facture se fait dès l'émission ; s'il échoue, il se refera à la première ouverture.
  if (["emettre", "convertir", "acompte", "avoir"].includes(a.op))
    void pdfDuDocument(p.id, cle).catch((e) => logError("gestion:pdf", e, { projectId: p.id }));
  return ok({ id: cle });
});
