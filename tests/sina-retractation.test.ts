/**
 * « Renoncer au contrat ici » (directive 2023/2673, en vigueur depuis le 19 juin 2026) : le lien dans chaque pied de page
 * d'une boutique, la déclaration (nom, commande, e-mail), « Confirmer la rétractation », l'accusé daté et le marchand
 * prévenu. Aucun appel d'IA, aucun e-mail réel.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("la rétractation en ligne", async () => {
  const R = await import("@/lib/sites/retractation");
  const { all } = await import("@/lib/db");
  const { account, project } = await import("./conversation209-fixtures");
  const { POST } = await import("@/app/api/renoncer/[pid]/route");

  it("le lien se pose dans chaque pied de page, une seule fois", () => {
    const html = "<main>x</main><footer class=\"tn tn-pied\"><a>Contact</a></footer>";
    const avec = R.avecRetractation(html, "https://studio.exemple/renoncer/p1");
    expect(avec).toContain('<p class="tn-retractation" data-tn-retractation><a href="https://studio.exemple/renoncer/p1" rel="nofollow">Renoncer au contrat ici</a></p></footer>');
    expect(R.avecRetractation(avec, "https://studio.exemple/renoncer/p1")).toBe(avec);
    expect(R.retractationUrl("p 1")).toMatch(/\/renoncer\/p%201$/);
  });

  it("la déclaration demande le nom, la commande et l'e-mail ; l'accusé dit le contenu, la date et l'heure", () => {
    expect(R.declarationValide({ nom: "", commande: "1001", email: "a@b.fr" })).toMatch(/nom/);
    expect(R.declarationValide({ nom: "Léa", commande: "", email: "a@b.fr" })).toMatch(/commande/);
    expect(R.declarationValide({ nom: "Léa", commande: "1001", email: "pas-une-adresse" })).toMatch(/e-mail/);
    expect(R.declarationValide({ nom: "Léa", commande: "1001", email: "lea@exemple.fr" })).toBeNull();
    const t = R.texteAccuse("Atelier Brume", { nom: "Léa Martin", commande: "#1001", email: "lea@exemple.fr" }, Date.UTC(2026, 10, 22, 9, 30));
    expect(t).toContain("reçue le 22 novembre 2026 à 10:30");
    expect(t).toContain("- Nom : Léa Martin\n- Commande : #1001\n- Adresse e-mail : lea@exemple.fr");
  });

  it("« Confirmer la rétractation » : enregistrée, marchand prévenu ; sans envoi d'e-mails, il est averti d'envoyer l'accusé", async () => {
    const u = await account(), pid = project(u) as string;
    const form = new FormData();
    form.set("nom", "Léa Martin"); form.set("commande", "#1001"); form.set("email", "lea@exemple.fr");
    const res = await POST(new Request(`http://x/api/renoncer/${pid}`, { method: "POST", body: form }), { params: Promise.resolve({ pid }) });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toMatch(new RegExp(`^/renoncer/${pid}\\?recu=\\d+&accuse=0$`));
    const rows = R.retractationsDuProjet(pid);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ nom: "Léa Martin", commande: "#1001", email: "lea@exemple.fr", accuse_at: null, accuse_erreur: "envoi des e-mails non configuré" });
    const n = all<{ title: string; body: string; level: string }>("SELECT title, body, level FROM notifications WHERE project_id=? ORDER BY created_at DESC", pid)[0];
    expect(n.title).toBe("Une rétractation vient d'arriver");
    expect(n.body).toMatch(/À rembourser au plus tard le \d+ .+\. L'accusé de réception n'a pas pu partir : il est déjà rédigé dans Gestion, envoie-le aujourd'hui\./);
    // Le champ piège : rien n'est enregistré.
    const bot = new FormData(); bot.set("site_web", "spam"); bot.set("nom", "x"); bot.set("commande", "y"); bot.set("email", "z@z.fr");
    await POST(new Request(`http://x/api/renoncer/${pid}`, { method: "POST", body: bot }), { params: Promise.resolve({ pid }) });
    expect(R.retractationsDuProjet(pid)).toHaveLength(1);
  });

  it("un site en anglais le dit en anglais, de la page à l'accusé ; le marchand, lui, est prévenu dans sa langue", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server"), { run } = await import("@/lib/db"), resiliation = await import("@/lib/sites/resiliation"), { declarationsRecues } = await import("@/lib/sites/declarations");
    const u = await account(), pid = project(u) as string, ctx = { params: Promise.resolve({ pid }) };
    run("UPDATE projects SET settings_json=json_set(COALESCE(settings_json,'{}'),'$.language','en') WHERE id=?", pid);
    const page = async (m: { default: (p: never) => Promise<unknown> }, q: object = {}) => renderToStaticMarkup((await m.default({ ...ctx, searchParams: Promise.resolve(q) } as never)) as never).replace(/<[^>]+>/g, " ");
    const renoncer = await import("@/app/renoncer/[pid]/page"), resilier = await import("@/app/resilier/[pid]/page"), FRANCAIS = /\b(votre|vous|commande|résiliation|rétractation|heure de Paris|au plus tôt)\b/i;
    const vues = [await page(renoncer), await page(renoncer, { recu: "1766570000000", accuse: "1" }), await page(resilier), await page(resilier, { verifier: "1", nom: "Ann Lee", contrat: "1001", email: "ann@example.test" }), await page(resilier, { recu: "1766570000000" })];
    expect(vues[0]).toContain("Withdraw from the contract here"); expect(vues[1]).toContain("(Paris time)"); expect(vues[3]).toContain("as soon as possible");
    for (const v of vues) expect(v).not.toMatch(FRANCAIS);
    const form = new FormData(); form.set("nom", "Ann Lee"); form.set("commande", "#1001"); form.set("email", "faux");
    expect(decodeURIComponent((await POST(new Request(`http://x/api/renoncer/${pid}`, { method: "POST", body: form }), ctx)).headers.get("location")!).replace(/\+/g, " ")).toMatch(/A valid email is required/);
    form.set("email", "ann@example.test"); await POST(new Request(`http://x/api/renoncer/${pid}`, { method: "POST", body: form }), ctx);
    await resiliation.resilier(pid, { nom: "Ann Lee", contrat: "Monthly box", email: "ann@example.test" });
    for (const d of declarationsRecues(pid)) expect(`${d.ecrit.sujet}\n${d.ecrit.texte}`).not.toMatch(FRANCAIS);
    expect(all<{ title: string }>("SELECT title FROM notifications WHERE project_id=? ORDER BY title", pid).map((n) => n.title)).toEqual(["Une résiliation vient d'arriver", "Une rétractation vient d'arriver"]);
    // Un site en français ne change pas d'un mot.
    const fr = project(await account()) as string, ctxFr = { params: Promise.resolve({ pid: fr }), searchParams: Promise.resolve({}) };
    expect(renderToStaticMarkup((await renoncer.default(ctxFr as never)) as never)).toContain("Renoncer au contrat ici");
  });

  it("le site de SINA et la boutique Shopify portent le lien (boutiques seulement)", () => {
    const render = fs.readFileSync("src/lib/syna-agent/custom-theme/render.ts", "utf8");
    expect(render).toContain('(p.business === "services" ? html : avecResiliation(avecRetractation(html, retractationUrl(p.id)), p.id)');
    // Une entreprise de services : son lien de réservation, dans le pied de page de chaque page.
    expect(render).toContain('agenda = p.business === "services" ? lienRdv(p.id) : null');
    expect(render).toContain('avecRendezVous(shell(t.footer, "pied de page"), agenda)');
    expect(render).toContain("return retractation(`<!doctype html>");
    expect(fs.readFileSync("src/lib/syna-agent/custom-theme/install.ts", "utf8")).toContain('for (const s of Object.values(out.spec.customSections)) if (s.liquid.includes("</footer>")) s.liquid = avecResiliation(avecRetractation(s.liquid, retractationUrl(projectId)), projectId);');
  });
});
