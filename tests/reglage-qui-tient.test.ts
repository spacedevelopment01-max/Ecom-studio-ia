/**
 * Un réglage qui vient d'être fait ne se défait pas (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts »).
 * La page se relit toute seule pendant que le client règle quelque chose : une lecture partie avant son geste raconte l'état d'avant.
 */
import fs from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, lireAJour } from "@/components/ui";
import { enregistrementEnCours, nombreDeRefus } from "@/lib/studio-fetch";

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Un Studio qui tient un réglage : chaque lecture dit l'état lu à son départ et arrive après `lent` ms. */
function studio({ lent = 0, garde = 30 } = {}) {
  const s = { etat: "ancien", lectures: 0, lent, garde };
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    if ((init?.method ?? "GET") === "GET") { s.lectures++; const vu = s.etat, delai = s.lent; await pause(delai); return Response.json({ reglage: vu }); }
    await pause(s.garde); s.etat = JSON.parse(String(init!.body)).reglage; await pause(5); return Response.json({ ok: true });
  }));
  return s;
}

beforeEach(() => { vi.stubGlobal("document", { head: { querySelector: () => null } }); vi.stubGlobal("window", { location: new URL("https://studio.test/"), dispatchEvent: () => true }); });
afterEach(() => vi.unstubAllGlobals());

describe("un réglage qui vient d'être fait", () => {
  it("n'est pas remis en arrière par une lecture partie avant lui", async () => {
    const s = studio({ lent: 120 }), lecture = lireAJour<{ reglage: string }>("/api/essai/avant");
    await pause(10);
    s.lent = 5;
    await api("/api/essai/avant", { method: "PATCH", body: { reglage: "nouveau" } });
    expect(await lecture).toEqual({ reglage: "nouveau" });
    expect(s.lectures).toBe(2);
  });

  it("n'est pas remis en arrière par une lecture partie pendant son enregistrement", async () => {
    const s = studio({ lent: 5, garde: 150 }), envoi = api("/api/essai/pendant", { method: "PATCH", body: { reglage: "nouveau" } });
    await pause(10);
    expect(enregistrementEnCours()).toBe(true);
    expect(await lireAJour("/api/essai/pendant")).toEqual({ reglage: "nouveau" });
    await envoi;
    expect(enregistrementEnCours()).toBe(false);
    expect(s.etat).toBe("nouveau");
  });

  it("se retrouve dans une fenêtre refermée puis rouverte aussitôt", async () => {
    const s = studio();
    expect(await lireAJour("/api/essai/fenetre")).toEqual({ reglage: "ancien" });
    await api("/api/essai/fenetre", { method: "PATCH", body: { reglage: "nouveau" } });
    expect(await lireAJour("/api/essai/fenetre")).toEqual({ reglage: "nouveau" });
    expect(s.lectures).toBe(2);
  });

  it("ne multiplie pas les demandes quand rien n'a été enregistré", async () => {
    const s = studio({ lent: 20 });
    await Promise.all([lireAJour("/api/essai/ensemble"), lireAJour("/api/essai/ensemble"), lireAJour("/api/essai/ensemble")]);
    await lireAJour("/api/essai/ensemble");
    expect(s.lectures).toBe(1);
  });

  it("un enregistrement refusé ou perdu en route se sait : le choix d'avant revient", async () => {
    studio();
    const avant = nombreDeRefus();
    await api("/api/essai/refus", { method: "PATCH", body: { reglage: "a" } });
    expect(nombreDeRefus()).toBe(avant);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "non" }, { status: 409 })));
    await expect(api("/api/essai/refus", { method: "PATCH", body: { reglage: "b" } })).rejects.toThrow("non");
    expect(nombreDeRefus()).toBe(avant + 1);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("coupé"); }));
    await expect(api("/api/essai/refus", { method: "PATCH", body: { reglage: "c" } })).rejects.toThrow();
    expect(nombreDeRefus()).toBe(avant + 2);
  });

  it("une création qui dure n'arrête pas les relectures de la page", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const s = studio({ lent: 5, garde: 400 }), longue = api("/api/essai/creation", { method: "POST", body: { reglage: "fini" } });
      vi.setSystemTime(Date.now() + 10_000);
      expect(enregistrementEnCours()).toBe(false);
      expect(await lireAJour("/api/essai/creation")).toEqual({ reglage: "ancien" });
      expect(s.lectures).toBe(1);
      await longue;
    } finally { vi.useRealTimers(); }
  });
});

it("un interrupteur et une liste suivent le doigt sans attendre la réponse du Studio", () => {
  const ui = fs.readFileSync("src/components/ui.tsx", "utf8"), entre = (a: string, b: string) => ui.slice(ui.indexOf(a), ui.indexOf(b));
  expect(entre("export function Toggle(", "export function Progress(")).toMatch(/aria-checked=\{montre\}[\s\S]*onChange\(!montre\); vouloir\(!montre\)/);
  expect(entre("export function Select(", "export function Toggle(")).toMatch(/value: montre/);
});

it("ce que SINA vient de finir se voit sur l'écran ouvert, dans tous les onglets", () => {
  const ui = fs.readFileSync("src/components/ui.tsx", "utf8"), lecture = ui.slice(ui.indexOf("export function useApi"), ui.indexOf("// ---------------------------------------------------------------- notifications"));
  expect(lecture).toMatch(/endsWith\("\/tache-finie"\)\) void load\(true\)/);
  expect(lecture).toMatch(/setData\(\(vu\) => \(memeContenu\(vu, d\) \? vu : d\)\)/);
  // Le projet annonce la fin d'une tâche (la réponse de SINA en est une) : c'est lui qui prévient les écrans.
  expect(fs.readFileSync("src/components/studio/project-context.tsx", "utf8")).toMatch(/new CustomEvent\("studio:ecrit", \{ detail: `\/api\/projects\/\$\{id\}\/tache-finie` \}\)/);
});
