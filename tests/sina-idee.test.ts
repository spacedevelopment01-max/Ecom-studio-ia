import { expect, it } from "vitest";
import { createUser } from "@/lib/auth";
import { id, now, one, run } from "@/lib/db";
import { createSubscription } from "@/lib/project-subscriptions";
import { projectIdea, visitorIdea, clearIdea, readIdea, saveIdea } from "@/lib/syna-agent/idee";
import { openThread } from "@/lib/syna-agent/thread";
import { submitMessage } from "@/lib/syna-agent/loop";
import { descentes, ecartsDuNom, placerNom, zoneAutour, zoneDuNom } from "@/components/studio/ciel/etiquettes";

const compte = () => createUser("idee-" + id() + "@example.test", "recette-fictive", "Atelier");

it("un repère seul ne révèle rien et un autre onglet ne peut pas reprendre le brouillon", () => {
  const key = id(), text = "Apprendre à faire du pain 🥖";
  const cookie = key + "." + Buffer.from(text).toString("base64url");
  expect(visitorIdea(key)).toBeUndefined();
  expect(visitorIdea(id(), cookie)).toBeUndefined();
  expect(visitorIdea(key, cookie)).toEqual({ id: key, text });
  expect(projectIdea.safeParse("a".repeat(81)).success).toBe(false);
  expect(projectIdea.safeParse("a\nb").success).toBe(false);
});

it("les brouillons sont isolés par compte et expirent, même sans réouverture du Studio", async () => {
  const a = await compte(), b = await compte();
  saveIdea(a.id, "Parfum");
  const ancien = readIdea(a.id)!;
  clearIdea(b.id, ancien.id);
  expect(readIdea(a.id)).toEqual(ancien);
  expect(readIdea(b.id)).toBeUndefined();
  saveIdea(a.id, "Bougies");
  clearIdea(a.id, ancien.id);
  expect(readIdea(a.id)?.text).toBe("Bougies");
  run("UPDATE sina_project_ideas SET expires_at=? WHERE user_id=?", now() - 1, a.id);
  expect(readIdea(a.id)).toBeUndefined();
  saveIdea(b.id, "Savons");
  expect(one("SELECT 1 FROM sina_project_ideas WHERE user_id=?", a.id)).toBeUndefined();
});

it("seul un envoi accepté dans le nouveau fil consomme l’idée, une seule fois", async () => {
  const user = await compte();
  saveIdea(user.id, "Projet depuis l’accueil");
  const draft = readIdea(user.id)!;
  expect(() => openThread(user, null)).toThrow();
  expect(readIdea(user.id)).toEqual(draft);
  createSubscription(user.id, { plan: "creer", source: "admin", status: "manual" });
  const pid = id();
  run("INSERT INTO projects(id,user_id,name,created_at,updated_at) VALUES(?,?,?,?,?)", pid, user.id, "Existant", now(), now());
  createSubscription(user.id, { projectId: pid, plan: "vendre", source: "admin", status: "manual" });
  expect(openThread(user, pid)).not.toHaveProperty("projectIdea");
  const view = openThread(user, null);
  expect(view).toMatchObject({ projectIdea: draft, run: null });
  expect(view.messages.filter((m) => m.role === "user")).toHaveLength(0);
  expect(one("SELECT 1 FROM jobs WHERE user_id=?", user.id)).toBeUndefined();
  const input = { ideaId: draft.id, requestId: id(), text: "Mon autre idée" };
  expect(() => submitMessage(user, view.conversationId, { ...input, mission: true })).toThrow();
  expect(readIdea(user.id)).toEqual(draft);
  const a = submitMessage(user, view.conversationId, input);
  expect(readIdea(user.id)).toBeUndefined();
  saveIdea(user.id, "Une idée pour la suite");
  expect(submitMessage(user, view.conversationId, input).id).toBe(a.id);
  expect(readIdea(user.id)?.text).toBe("Une idée pour la suite");
  expect(openThread(user, null)).not.toHaveProperty("projectIdea");
});

it("les noms se décalent quand une autre étoile est dans le passage sur téléphone", () => {
  const centre = { x: 156, y: 242 }, p = { x: 231, y: 251 };
  const obstacle = zoneAutour({ x: 256, y: 251 }, 10);
  const nom = placerNom(p, centre, 74, 30, 312, 480, [obstacle, zoneAutour(p, 9)]);
  expect(nom.x).toBeGreaterThanOrEqual(6);
  expect(nom.x + nom.w).toBeLessThanOrEqual(306);
  expect(nom.y >= obstacle.y + obstacle.h || nom.y + nom.h <= obstacle.y ||
    nom.x >= obstacle.x + obstacle.w || nom.x + nom.w <= obstacle.x).toBe(true);
});

it("un nom de projet long a sa vraie place : l'état d'une étoile ne passe plus derrière lui (téléphone, 23 décembre 2026)", () => {
  const centre = { x: 180, y: 245 }, rayon = 26, nom = { w: 147, h: 30 };
  const zone = zoneDuNom(centre, rayon, nom.w, nom.h);
  expect(zone.w).toBe(147);
  expect(zoneDuNom(centre, rayon, 0, 0)).toMatchObject({ w: 90, h: 42 });
  // Trois étoiles serrées à droite du cœur, comme sur la photo de l'écran.
  const obstacles = [zoneAutour(centre, 26), zone];
  const poses = [{ x: 270, y: 212 }, { x: 287, y: 250 }, { x: 232, y: 300 }].map((p) => { const q = placerNom(p, centre, 80, 40, 358, 500, obstacles); obstacles.push(q); return q; });
  for (const q of poses) expect(q.x < zone.x + zone.w && zone.x < q.x + q.w && q.y < zone.y + zone.h && zone.y < q.y + q.h).toBe(false);
});

it("l'accueil du ciel : les noms se séparent d'après leur vraie place, sans jamais passer sur le titre ni sur le nom du projet", async () => {
  // La place calculée est celle que la feuille de style donne : le bouton de l'étoile fait 48 points, son nom part du bord opposé.
  const css = (await import("node:fs")).readFileSync("src/components/studio/ciel/ciel.css", "utf8");
  const lu = (etroit: boolean, cote: string, propriete: string) => Number(new RegExp(`${etroit ? "\\.ciel\\[data-etroit\\] " : "\\n"}\\.ciel-etoile\\[data-cote="${cote}"\\] > span \\{ ${propriete}: (\\d+)px`).exec(css)?.[1]) - 24;
  for (const etroit of [false, true]) {
    const e = ecartsDuNom(etroit);
    expect([lu(etroit, "droite", "left"), lu(etroit, "gauche", "right"), lu(etroit, "dessus", "bottom")]).toEqual([e.cote, e.cote, e.haut]);
  }
  // Le cas vu le 23 décembre 2026 sur téléphone : « La communication », repoussée sous le nom du projet, tombait sur « Dans la durée ».
  const boites = [
    { x0: 189, x1: 257, y: 96, h: 36 }, // « Le site », sous le titre
    { x0: 242, x1: 352, y: 467, h: 36 }, { x0: 170, x1: 252, y: 548, h: 36 },
    { x0: 108, x1: 268, y: 470, h: 68, fixe: true }, { x0: 16, x1: 236, y: 14, h: 98, fixe: true },
  ];
  const d = descentes(boites), poses = boites.map((b, i) => ({ ...b, y: b.y + d[i] }));
  expect(d.slice(3)).toEqual([0, 0]);
  for (let i = 0; i < poses.length; i++) for (let j = 0; j < i; j++) { const A = poses[i], B = poses[j]; expect(A.x0 < B.x1 && B.x0 < A.x1 && A.y < B.y + B.h && B.y < A.y + A.h).toBe(false); }
});
