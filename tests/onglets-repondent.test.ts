/** Un projet tout neuf, sans marque ni site : chaque onglet s'ouvre quand même. Les étapes d'après sont dans les deux parcours entiers. */
import { expect, it, vi } from "vitest";
const jeton = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (n === "ecs_session" && jeton.token ? { value: jeton.token } : undefined), set: () => undefined, delete: () => undefined }), headers: async () => new Headers({ host: "studio.test" }) }));
import { account, project } from "./conversation209-fixtures";
import { adressesOubliees, ongletsEnPanne, ouvrirSaSession } from "./onglets-repondent";

it("tout ce que les écrans lisent est couvert ici", () => { expect(adressesOubliees()).toEqual([]); });
it("une boutique toute neuve", async () => { const u = await account(true), pid = project(u, "products") as string; jeton.token = ouvrirSaSession(u.id); expect(await ongletsEnPanne(pid, "products")).toEqual([]); }, 120_000);
it("une entreprise de services toute neuve", async () => { const u = await account(true), pid = project(u, "services") as string; jeton.token = ouvrirSaSession(u.id); expect(await ongletsEnPanne(pid, "services")).toEqual([]); }, 120_000);
