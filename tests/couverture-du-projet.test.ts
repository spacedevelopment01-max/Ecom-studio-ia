/**
 * L'image qui représente un projet (carte de « Mes projets », vignette de la colonne) : la scène d'ouverture de son site, puis ses autres
 * scènes, puis ses photos ; jamais une image refusée, supprimée, un logo ou une vidéo ; jamais celle d'un autre projet.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
const state = vi.hoisted(() => ({ user: null as any }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), requireUser: async () => state.user, currentUser: async () => state.user }));
import { createUser } from "@/lib/auth";
import { run } from "@/lib/db";
import { saveAsset } from "@/lib/library";
import { seedImageFixture } from "./image-v2-fixtures";
import { GET as unProjet } from "@/app/api/projects/[id]/route";
import { GET as mesProjets } from "@/app/api/projects/route";

let uid = "";
const image = async (pid: string, role: string, name: string, quand: number) => {
  const a = await saveAsset({ userId: uid, projectId: pid, data: await sharp({ create: { width: 60, height: 40, channels: 3, background: "#345" } }).jpeg().toBuffer(), name, mime: "image/jpeg", role, origin: role === "original" ? "upload" : "ai" } as any);
  run("UPDATE assets SET created_at = ? WHERE id = ?", quand, a.id);
  return a.id;
};
const colonne = async (pid: string) => (await (await unProjet(new Request("http://localhost/x"), { params: Promise.resolve({ id: pid }) } as any)).json()) as any;
const carte = async (pid: string) => ((await (await mesProjets()).json()) as any).projects.find((p: any) => p.id === pid);
const lien = (o: unknown) => JSON.stringify(o);

beforeEach(async () => {
  const u = await createUser(`couverture-${crypto.randomUUID()}@example.invalid`, "synthetic-test-only", "Essai");
  uid = u.id;
  state.user = { ...u, role: "client" };
});

describe("l'image d'un projet", () => {
  it("la scène d'ouverture du site passe avant tout, même si une autre image est plus récente", async () => {
    const pid = seedImageFixture(uid, "cosmetic");
    run("DELETE FROM assets WHERE project_id = ?", pid);
    await image(pid, "original", "photo du client.jpg", 1000);
    const ouverture = await image(pid, "site", "ouverture.jpg", 2000);
    await image(pid, "site", "section 3.jpg", 9000);
    await image(pid, "lifestyle", "ambiance.jpg", 9500);
    expect(lien(await colonne(pid))).toContain(ouverture);
    expect(lien(await carte(pid))).toContain(ouverture);
  });
  it("sans site : une scène, puis une photo du client ; jamais une image refusée ni supprimée, jamais le logo", async () => {
    const pid = seedImageFixture(uid, "cosmetic");
    run("DELETE FROM assets WHERE project_id = ?", pid);
    const logo = await image(pid, "logo", "logo.png", 9900);
    expect(lien((await carte(pid)) ?? {})).not.toContain(logo);
    const photo = await image(pid, "original", "photo du client.jpg", 1000);
    expect(lien(await carte(pid))).toContain(photo);
    const refusee = await image(pid, "site", "ouverture.jpg", 5000);
    run("UPDATE assets SET status = 'rejected' WHERE id = ?", refusee);
    const retiree = await image(pid, "scene", "scene.jpg", 6000);
    run("UPDATE assets SET deleted_at = ? WHERE id = ?", Date.now(), retiree);
    expect(lien(await carte(pid))).toContain(photo);
    const scene = await image(pid, "scene", "scene 2.jpg", 500);
    expect(lien(await carte(pid))).toContain(scene);
    expect(lien(await colonne(pid))).toContain(scene);
  });
  it("chaque projet garde la sienne", async () => {
    const a = seedImageFixture(uid, "cosmetic"), b = seedImageFixture(uid, "cosmetic");
    run("DELETE FROM assets WHERE project_id IN (?, ?)", a, b);
    const ia = await image(a, "site", "ouverture.jpg", 1000), ib = await image(b, "site", "ouverture.jpg", 2000);
    expect(lien(await carte(a))).toContain(ia);
    expect(lien(await carte(a))).not.toContain(ib);
    expect(lien(await carte(b))).toContain(ib);
  });
});
