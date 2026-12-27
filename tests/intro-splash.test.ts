import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { INTRO_HTML } from "@/components/intro/intro-source";
import { INTRO_EN, IntroSplash } from "@/components/intro/intro-splash";

describe("intro animée", () => {
  it("le code intégré est la copie exacte du fichier fourni", () => {
    const file = fs.readFileSync(path.join(process.cwd(), "src/components/intro/ecom-studio-ia-intro-site.html"), "utf8");
    expect(INTRO_HTML).toBe(file);
  });
  it("garde les réglages demandés (identifiants ecs-, z-index, une fois par visite)", () => {
    expect(INTRO_HTML).toContain("z-index:2147483000");
    expect(INTRO_HTML).toContain("sessionStorage.getItem('ecsSeen')");
    expect(INTRO_HTML).toContain('id="ecs-splash"');
  });
  it("au téléphone, « tout-en-un » et « e-commerce » restent d'un seul tenant, dans les deux langues, sans toucher au fichier fourni", () => {
    // « La plateforme tout-en-un du e- / commerce » : la toute première phrase lue par un nouveau client (27 décembre 2026).
    const code = renderToStaticMarkup(createElement(IntroSplash)), m = /var m=t\.content\.querySelector\('\.ecs-sub'\);if\(m\)\{(.+?)\}\n/.exec(code)!;
    for (const phrase of ["La plateforme tout-en-un du e-commerce", INTRO_EN.sub]) {
      const el = { style: {} as Record<string, string>, innerHTML: phrase };
      new Function("m", m[1])(el);
      expect(el.style.textWrap).toBe("balance"); expect(el.innerHTML.replace(/<[^>]+>/g, "")).toBe(phrase); expect([...el.innerHTML.matchAll(/<span style="white-space:nowrap">([^<]+)<\/span>/g)].map((x) => x[1])).toEqual(phrase.match(/\S+-\S+/g));
    }
    // Posé après la traduction, juste avant l'affichage.
    expect(code.indexOf("var m=t.content")).toBeGreaterThan(code.indexOf(INTRO_EN.skip)); expect(code.indexOf("var m=t.content")).toBeLessThan(code.indexOf("b.insertBefore"));
  });
});
