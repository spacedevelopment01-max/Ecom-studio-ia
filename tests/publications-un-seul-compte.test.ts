/** Le menu et l'onglet Publications disent le même nombre (23 décembre 2026) : le menu annonçait 1, la page « 10 publications à relire ». */
import { beforeAll, expect, it, vi } from "vitest";
const qui: { user: unknown } = { user: null };
vi.mock("@/lib/auth", async (original) => ({ ...(await original<object>()), currentUser: async () => qui.user, requireUser: async () => qui.user }));

const JOUR = 86_400_000;
let pid = "", projet: typeof import("@/app/api/projects/[id]/route"), social: typeof import("@/app/api/projects/[id]/social/v2/route"), etat: typeof import("@/lib/social-v2/etat"), db: typeof import("@/lib/db");
const ctx = () => ({ params: Promise.resolve({ id: pid }) });
const menu = async () => (await (await projet.GET(new Request("http://localhost/x"), ctx())).json() as { publicationsAFaire: number }).publicationsAFaire;
const page = async () => (await (await social.GET(new Request("http://localhost/x"), ctx())).json() as { posts: Parameters<typeof etat.etatDe>[0][] }).posts.map((p) => etat.etatDe(p, false));

beforeAll(async () => {
  projet = await import("@/app/api/projects/[id]/route"); social = await import("@/app/api/projects/[id]/social/v2/route"); etat = await import("@/lib/social-v2/etat"); db = await import("@/lib/db");
  const { createUser } = await import("@/lib/auth"), { grantProjectPlan } = await import("./communication-choice-fixture"), { loadProject } = await import("@/lib/projects"), { seedImageFixture } = await import("./image-v2-fixtures");
  const s = await import("@/lib/social-v2/soi-meme"), { saveAsset } = await import("@/lib/library"), sharp = (await import("sharp")).default, { runWithLang } = await import("@/lib/i18n-server");
  const u = await createUser(`compte-${Date.now()}@test.fr`, "motdepasse-test", "A"); qui.user = u;
  pid = seedImageFixture(u.id, "cosmetic"); grantProjectPlan(pid, "dominer");
  const photo = (await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 1080, height: 1080, channels: 3, background: "#7a8f6a" } }).jpeg().toBuffer(), name: "moi.jpg", mime: "image/jpeg", role: "original", kind: "image", origin: "upload", width: 1080, height: 1080 })).id;
  const p = loadProject(pid), ecrire = (network: string, caption: string, plus: object = {}) => runWithLang({ ui: "fr", content: "fr" }, () => s.creerSoiMeme(p, u.id, { cle: db.id() + "abcd", networks: [network], title: caption.slice(0, 20), caption, hashtags: "", link: null, media: [photo], at: db.now() + 2 * JOUR, brouillon: false, ...plus } as never)).ids[0];
  ecrire("facebook", "Le soir, la lumière baisse et la peau se repose.");
  const tiktok = ecrire("tiktok", "Au réveil, une noisette suffit pour toute la journée.");
  ecrire("facebook", "Dans le sac de voyage, le flacon tient debout.", { brouillon: true });
  const publiee = ecrire("facebook", "Une goutte, et la salle de bain sent le jardin."), loin = ecrire("facebook", "La saison prochaine, on en reparle.", { brouillon: true });
  db.run("UPDATE posts SET status='approved' WHERE id=?", tiktok); // validée, puis un contrôle la retient : TikTok demande une vidéo
  db.run("UPDATE posts SET status='published', published_at=? WHERE id=?", db.now(), publiee);
  db.run("UPDATE posts SET scheduled_at=? WHERE id=?", db.now() + 200 * JOUR, loin);
}, 90_000);

it("une publication validée mais retenue compte aussi ; une publiée ou très lointaine, non", async () => {
  const vues = await page();
  expect(vues.map((e) => e.cle)).toEqual(expect.arrayContaining(["corriger", "publiee"]));
  const attendu = vues.filter(etat.aFaire).length;
  expect(attendu).toBeGreaterThanOrEqual(2);
  expect(await menu()).toBe(attendu);
});

it("un changement se voit tout de suite dans le menu, malgré le compte gardé un moment", async () => {
  const avant = await menu();
  db.run("UPDATE posts SET status='cancelled', updated_at=? WHERE project_id=? AND network='tiktok'", db.now() + 1, pid);
  expect(await menu()).toBe(avant - 1);
  expect((await page()).filter(etat.aFaire).length).toBe(avant - 1);
});
