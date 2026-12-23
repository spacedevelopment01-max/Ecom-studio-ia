/**
 * LES PONTS DE LUMIÈRE : deux clients relient leurs constellations par un code donné de la main à la main. Le serveur décide de ce
 * que chacun voit ; un code deviné, périmé, déjà servi ou à soi-même est refusé avec une phrase claire. Aucune IA, aucun réseau.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
let personne: any = null;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireUser: async () => personne }));
import { account, project } from "./conversation209-fixtures";
import { all, now, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { exportAccountData } from "@/lib/privacy";
import { cielCommun, cleDuProjet, ouvrirAuxVisites } from "@/lib/ciel/ciel-commun";
import { accepter, defaire, ESSAIS, inviter, partenairesDuProjet, PONTS_MAX, VALABLE_MS } from "@/lib/ciel/ponts";
import { projetEtLesAutres } from "@/lib/ciel/projet-et-les-autres";
import { POST } from "@/app/api/ciel/ponts/route";
import { GET } from "@/app/api/ciel/projet/route";

process.env.STUDIO_SYNA_AGENT = "1";
const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const client = async (nom: string) => { const u = await account(), pid = project(u) as string; run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: nom, palette: { primary: "#D9A066" } }), pid); return { u, pid }; };
type C = Awaited<ReturnType<typeof client>>;
const relier = (a: C, b: C) => fr(() => accepter(b.u.id, b.pid, inviter(a.u.id, a.pid).code));
const vuPar = (c: C, x: C) => cielCommun(c.u.id).autres.find((y) => y.cle === cleDuProjet(x.pid));
beforeEach(() => { run("DELETE FROM ciel_ponts"); run("DELETE FROM ciel_invitations"); run("DELETE FROM rate_events"); });

describe("les ponts de lumière", () => {
  it("un code court, sans signe ambigu, qui se dicte ; la base n'en garde que l'empreinte et une copie chiffrée", async () => {
    const a = await client("Copeau"), i = inviter(a.u.id, a.pid);
    expect(i.code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    expect(i.expire - now()).toBeGreaterThan(VALABLE_MS - 5000);
    expect(partenairesDuProjet(a.pid).invitation).toEqual({ code: i.code, expire: i.expire });
    expect(JSON.stringify(all("SELECT * FROM ciel_invitations WHERE project_id=?", a.pid))).not.toContain(i.code.replace("-", ""));
    // La nouvelle invitation remplace l'ancienne : un seul code vaut à la fois.
    const j = inviter(a.u.id, a.pid), b = await client("Vasco");
    expect(() => fr(() => accepter(b.u.id, b.pid, i.code))).toThrow("Ce code n'existe pas");
    expect(fr(() => accepter(b.u.id, b.pid, ` ${j.code.toLowerCase().replace("-", " ")} `)).nom).toBe("Copeau");
  });

  it("avant l'accord, rien ne se voit ; après, chacun voit le nom de l'autre et rien de plus", async () => {
    const a = await client("Copeau"), b = await client("Vasco"), c = await client("Curieux"), i = inviter(a.u.id, a.pid);
    expect(vuPar(b, a)).not.toHaveProperty("nom");
    expect(JSON.stringify(cielCommun(b.u.id))).not.toContain("Copeau");
    fr(() => accepter(b.u.id, b.pid, i.code));
    expect(vuPar(b, a)).toMatchObject({ ouvert: false, nom: "Copeau", partenaire: true });
    expect(vuPar(a, b)).toMatchObject({ ouvert: false, nom: "Vasco", partenaire: true });
    for (const v of [vuPar(b, a)!, vuPar(a, b)!]) expect(Object.keys(v).sort()).toEqual(["cle", "endormi", "famille", "forme", "nom", "ouvert", "partenaire"]);
    // Dans mon ciel, mon extrémité est mon projet ; celle de l'autre, sa clé publique, jamais son vrai numéro.
    expect(cielCommun(b.u.id).ponts).toEqual([{ a: expect.any(String), b: expect.any(String), mien: true }]);
    expect(Object.values(cielCommun(b.u.id).ponts[0])).toEqual(expect.arrayContaining([b.pid, cleDuProjet(a.pid)]));
    expect(JSON.stringify(cielCommun(b.u.id))).not.toContain(a.pid);
    expect(JSON.stringify(projetEtLesAutres(b.u, b.pid))).not.toContain(a.pid);
    // Les autres : ni nom, ni pont, tant que les deux projets ne sont pas ouverts.
    expect(vuPar(c, a)).not.toHaveProperty("nom");
    expect(cielCommun(c.u.id).ponts).toEqual([]);
    ouvrirAuxVisites(a.u.id, a.pid, true);
    expect(cielCommun(c.u.id).ponts).toEqual([]);
    ouvrirAuxVisites(b.u.id, b.pid, true);
    expect(cielCommun(c.u.id).ponts).toEqual([{ a: expect.any(String), b: expect.any(String), mien: false }]);
    expect(new Set([cielCommun(c.u.id).ponts[0].a, cielCommun(c.u.id).ponts[0].b])).toEqual(new Set([cleDuProjet(a.pid), cleDuProjet(b.pid)]));
    ouvrirAuxVisites(b.u.id, b.pid, false);
    expect(cielCommun(c.u.id).ponts).toEqual([]);
    expect(cielCommun(a.u.id).ponts).toHaveLength(1);
  });

  it("refusé avec une phrase claire : inconnu, périmé, à soi-même, déjà servi, déjà reliés, projet d'un autre", async () => {
    const a = await client("Copeau"), b = await client("Vasco"), c = await client("Curieux");
    const essai = (x: C, code: string) => () => fr(() => accepter(x.u.id, x.pid, code));
    expect(essai(b, "ABCD-EFGH")).toThrow("Ce code n'existe pas : vérifie ses huit signes avec ton partenaire.");
    expect(essai(b, "ABC")).toThrow("Ce code n'existe pas");
    const i = inviter(a.u.id, a.pid);
    expect(essai(a, i.code)).toThrow("Ce code est le tien : donne-le à ton partenaire, c'est lui qui l'écrit chez lui.");
    run("UPDATE ciel_invitations SET expire_at=? WHERE project_id=?", now() - 1, a.pid);
    expect(essai(b, i.code)).toThrow("Ce code n'est plus valable");
    expect(partenairesDuProjet(a.pid).invitation).toBeNull();
    const k = inviter(a.u.id, a.pid);
    expect(() => fr(() => accepter(b.u.id, a.pid, k.code))).toThrow("Projet introuvable.");
    essai(b, k.code)();
    expect(essai(c, k.code)).toThrow("Ce code a déjà servi : demande à ton partenaire d'en créer un nouveau.");
    expect(essai(b, inviter(a.u.id, a.pid).code)).toThrow("Vos deux constellations sont déjà reliées.");
    expect(all("SELECT 1 FROM ciel_ponts")).toHaveLength(2);
    expect(() => fr(() => inviter(c.u.id, a.pid))).toThrow("Projet introuvable.");
  });

  it("on ne devine pas un code : après quelques essais, il faut attendre", async () => {
    const a = await client("Copeau"), b = await client("Vasco"), code = inviter(a.u.id, a.pid).code;
    for (let i = 0; i < ESSAIS.max; i++) expect(() => fr(() => accepter(b.u.id, b.pid, `ZZZZ-ZZZ${i % 7 + 2}`))).toThrow("Ce code n'existe pas");
    expect(() => fr(() => accepter(b.u.id, b.pid, code))).toThrow("Trop d'essais : attends une heure");
  });

  it("chacun défait le pont quand il veut : il disparaît des deux ciels et l'autre l'apprend ; un tiers ne peut rien défaire", async () => {
    const a = await client("Copeau"), b = await client("Vasco"), c = await client("Curieux");
    relier(a, b);
    expect(all<{ title: string }>("SELECT title FROM notifications WHERE project_id=?", a.pid).map((n) => n.title)).toEqual(["Un pont de lumière te relie à Vasco"]);
    const pont = partenairesDuProjet(a.pid).ponts[0];
    expect(pont).toMatchObject({ nom: "Vasco" });
    expect(() => fr(() => defaire(c.u.id, c.pid, pont.pont))).toThrow("Ce pont n'existe plus.");
    expect(() => fr(() => defaire(c.u.id, a.pid, pont.pont))).toThrow("Projet introuvable.");
    fr(() => defaire(a.u.id, a.pid, pont.pont));
    expect(partenairesDuProjet(b.pid).ponts).toEqual([]);
    expect(vuPar(b, a)).not.toHaveProperty("nom");
    expect(cielCommun(a.u.id).ponts).toEqual([]);
    expect(all<{ title: string }>("SELECT title FROM notifications WHERE project_id=?", b.pid).map((n) => n.title)).toEqual(["Le pont avec Copeau est défait"]);
    relier(b, a);
    expect(cielCommun(a.u.id).ponts).toHaveLength(1);
  });

  it("un projet supprimé ou masqué éteint ses ponts ; douze au plus par projet", async () => {
    const a = await client("Copeau"), b = await client("Vasco");
    relier(a, b);
    run("UPDATE projects SET archived=1 WHERE id=?", b.pid);
    expect(partenairesDuProjet(a.pid).ponts).toEqual([]);
    expect(cielCommun(a.u.id).ponts).toEqual([]);
    run("UPDATE projects SET archived=0 WHERE id=?", b.pid);
    for (let i = 1; i < PONTS_MAX; i++) { run("DELETE FROM rate_events"); relier(a, await client(`P${i}`)); }
    expect(() => fr(() => inviter(a.u.id, a.pid))).toThrow(`Ton projet a déjà ${PONTS_MAX} ponts`);
    expect(partenairesDuProjet(a.pid).ponts).toHaveLength(PONTS_MAX);
  }, 60_000);

  it("les données exportées d'un client ne livrent ni le code de l'invitation, ni le numéro du projet de son partenaire", async () => {
    const a = await client("Copeau"), b = await client("Vasco");
    relier(a, b);
    const code = inviter(a.u.id, a.pid).code, sorti = JSON.stringify(exportAccountData(a.u.id));
    expect(sorti).toContain("ciel_ponts");
    for (const secret of [code, code.replace("-", ""), b.pid, "code_secret"]) expect(sorti).not.toContain(secret);
  });

  it("les adresses : toujours depuis son propre projet, et un geste inconnu est refusé", async () => {
    const a = await client("Copeau"), b = await client("Vasco"), envoyer = (corps: unknown) => POST(new Request("http://localhost/api", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(corps) }));
    personne = b.u;
    expect((await envoyer({ geste: "inviter", projectId: a.pid })).status).toBe(404);
    expect((await GET(new Request(`http://localhost/api/ciel/projet?projet=${a.pid}`))).status).toBe(404);
    expect((await envoyer({ geste: "voler", projectId: b.pid })).status).toBe(400);
    personne = a.u;
    const { invitation } = await (await envoyer({ geste: "inviter", projectId: a.pid })).json();
    personne = b.u;
    expect(await (await envoyer({ geste: "accepter", projectId: b.pid, code: invitation.code })).json()).toEqual({ nom: "Copeau" });
    const lu = await (await GET(new Request(`http://localhost/api/ciel/projet?projet=${b.pid}`))).json();
    expect(lu.partenaires.ponts).toHaveLength(1);
    expect(lu).not.toHaveProperty("exemple");
    expect((await envoyer({ geste: "defaire", projectId: b.pid, pont: lu.partenaires.ponts[0].pont })).status).toBe(200);
    expect((await envoyer({ geste: "defaire", projectId: b.pid, pont: lu.partenaires.ponts[0].pont })).status).toBe(404);
    personne = null;
  });
});
