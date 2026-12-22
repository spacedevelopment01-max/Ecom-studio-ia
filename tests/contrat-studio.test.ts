/** Résilier ou renoncer à son abonnement au Studio, en ligne ; et des conditions qui disent les vrais forfaits. */
import { createElement as h } from "react";
import fs from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
const poste = vi.hoisted(() => ({ ouvert: false, lettres: [] as { to: string; subject: string; text: string }[] }));
vi.mock("@/lib/mail", async (o) => ({ ...(await o<object>()), mailConfigured: () => poste.ouvert, sendMail: async (m: never) => { poste.lettres.push(m); } }));
import { all, id, now, one, run } from "@/lib/db";
import { account, project } from "./conversation209-fixtures";
import { confirmerDeclaration, contratsDe, declarationInvalide, declarationsDeContrat, marquerTraitee, MOTS } from "@/lib/contrat-studio";
import { legalLinks } from "@/lib/legal";
import { AuthForm } from "@/components/auth-form";

const abonne = async () => { const u = await account(), pid = project(u) as string; run("UPDATE subscriptions SET stripe_subscription_id=?, status='active' WHERE project_id=?", `sub_${id()}`, pid); return { u, pid }; };

describe("Résilier votre contrat, renoncer au contrat", () => {
  it("les mots imposés sont là, avec un lien sur chaque page publique", () => {
    expect(MOTS.resiliation).toMatchObject({ lien: ["Résilier votre contrat", expect.any(String)], confirmer: ["Notification de la résiliation", expect.any(String)] });
    expect(MOTS.retractation).toMatchObject({ lien: ["Renoncer au contrat ici", expect.any(String)], confirmer: ["Confirmer la rétractation", expect.any(String)] });
    expect(legalLinks("fr").map((l) => [l.href, l.label])).toEqual(expect.arrayContaining([["/resilier", "Résilier votre contrat"], ["/renoncer", "Renoncer au contrat ici"]]));
  });
  it("sans connexion : gardée, datée, l'administration est prévenue de ce qui reste à faire", async () => {
    const admin = await account(false); run("UPDATE users SET role='admin' WHERE id=?", admin.id);
    const d = { genre: "resiliation" as const, nom: "Léa Martin", email: "lea@exemple.fr", contrat: "Atelier Brume" };
    expect(declarationInvalide({ ...d, email: "non" })).toMatch(/e-mail/); expect(declarationInvalide(d)).toBeNull();
    const arreter = vi.fn(), r = await confirmerDeclaration(d, null, { arreter: arreter as never });
    expect(r).toMatchObject({ arrete: false, accuse: false }); expect(arreter).not.toHaveBeenCalled();
    expect(one<{ body: string }>("SELECT body FROM notifications WHERE user_id=?", admin.id)!.body).toMatch(/À faire : arrêter le renouvellement, envoyer l'accusé/);
    const [x] = declarationsDeContrat(); expect(x).toMatchObject({ nom: "Léa Martin", contrat: "Atelier Brume", traite_at: null });
    marquerTraitee(x.id); expect(declarationsDeContrat().find((y) => y.id === x.id)!.traite_at).toBeTruthy();
  });
  it("connecté : seul SON projet s'arrête, et l'accusé dit la date de fin", async () => {
    poste.ouvert = true;
    const { u, pid } = await abonne(), autre = await abonne(), fin = Date.UTC(2027, 0, 15, 12);
    expect(contratsDe(u.id).map((c) => c.id)).toEqual([pid]);
    const arreter = vi.fn(async () => ({ cancel_at_period_end: 1, status: "active", current_period_end: fin }));
    const d = { genre: "resiliation" as const, nom: "Léa", email: "lea@exemple.fr", contrat: "x" };
    await confirmerDeclaration({ ...d, projectId: autre.pid }, u, { arreter: arreter as never });
    expect(arreter).not.toHaveBeenCalled();
    expect(await confirmerDeclaration({ ...d, projectId: pid }, u, { arreter: arreter as never })).toMatchObject({ arrete: true, fin, accuse: true });
    expect(arreter).toHaveBeenCalledWith(pid, true);
    expect(poste.lettres.at(-1)).toMatchObject({ to: "lea@exemple.fr" }); expect(poste.lettres.at(-1)!.text).toContain("Il reste ouvert jusqu'au 15 janvier 2027");
  });
  it("le paiement ne répond pas : la déclaration est gardée quand même", async () => {
    const { u, pid } = await abonne(), avant = all("SELECT id FROM declarations_contrat").length;
    const r = await confirmerDeclaration({ genre: "retractation", nom: "Léa", email: "lea@exemple.fr", contrat: "x", projectId: pid }, u, { arreter: (async () => { throw new Error("injoignable"); }) as never });
    expect(r.arrete).toBe(false); expect(r.at).toBeLessThanOrEqual(now()); expect(all("SELECT id FROM declarations_contrat").length).toBe(avant + 1);
  });
});

describe("les pages publiques disent vrai", () => {
  it("les conditions : plus de plateforme fermée, plus de packs ni de quotas à zéro", () => {
    const c = fs.readFileSync("src/app/conditions/page.tsx", "utf8");
    expect(c).not.toMatch(/plateforme européenne|European online dispute|PACKS|quotas\.|Pack Lancement/);
    expect(c.match(/href="\/resilier"/g)).toHaveLength(2); expect(c.match(/href="\/renoncer"/g)).toHaveLength(2);
  });
  it("l'inscription : les conditions sont citées, elle vouvoie, et ne fait pas semblant sans envoi d'e-mails", () => {
    const html = renderToStaticMarkup(h(AuthForm, { mode: "register", idea: { id: "i", text: "Des bougies" } }));
    expect(html).toContain('href="/conditions"'); expect(html).toContain('href="/confidentialite"'); expect(html).toContain("Votre idée pour SINA"); expect(html).not.toMatch(/\bTon idée|Tu pourras/);
    expect(html).not.toContain("disabled="); expect(renderToStaticMarkup(h(AuthForm, { mode: "register", envoiPret: false }))).toMatch(/Écrivez-nous[\s\S]*disabled=""/);
    expect(renderToStaticMarkup(h(AuthForm, { mode: "login" }))).not.toContain('href="/conditions"');
  });
});

describe("rien devant la résiliation", () => {
  it("l'animation d'arrivée ne passe pas devant « Résilier votre contrat » ni « Renoncer au contrat ici »", () => {
    expect(fs.readFileSync("src/components/intro/intro-splash.tsx", "utf8")).toContain("(resilier|renoncer)$/.test(location.pathname))return");
  });
});
