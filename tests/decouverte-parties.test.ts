/** La page Découverte (24 décembre 2026) : « Images et vidéos » y était un titre et rien dessous. Chaque onglet mène à une partie, et chaque partie montre quelque chose. */
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, replace() {}, refresh() {} }), usePathname: () => "/studio/decouverte", useSearchParams: () => new URLSearchParams() }));
import Page from "@/app/studio/decouverte/page";
import { LangProvider } from "@/components/i18n";
import { createElement } from "react";

it("chaque onglet a sa partie, et aucune partie n'est vide", async () => {
  const html = renderToStaticMarkup(createElement(LangProvider, { initial: "fr", children: (await Page()) as never } as never));
  const parties = [...html.matchAll(/<section id="([\w-]+)"[^>]*>([\s\S]*?)(?=<section id="|<\/main>)/g)].map((m) => [m[1], m[2]] as const), onglets = [...html.matchAll(/<a href="#([\w-]+)"/g)].map((m) => m[1]);
  expect(parties.length).toBeGreaterThan(6);
  for (const o of onglets) expect(parties.map(([k]) => k), o).toContain(o);
  for (const [k, contenu] of parties) {
    const dessous = contenu.replace(/^<div class="mb-8 max-w-2xl"><h2[\s\S]*?<\/h2><p[\s\S]*?<\/p><\/div>/, "");
    expect(dessous.length, `la partie « ${k} » ne montre rien`).toBeGreaterThan(120);
  }
});
