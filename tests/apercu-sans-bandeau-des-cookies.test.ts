/** Dans la fenêtre du Studio, le bandeau des cookies ne cache plus le bas du site ; ouvert en grand ou en ligne, il s'affiche (22 décembre 2026). */
import fs from "node:fs";
import { expect, it } from "vitest";
import { previewTools } from "@/lib/theme/preview-tools";

it("la règle vaut pour le bandeau de chaque thème, dans la fenêtre du Studio seulement", () => {
  const outils = previewTools("fr");
  expect(outils).toContain('.es-pv-studio [role][class$="-cookies"]{display:none!important}');
  expect(outils).toContain("if(window.top!==window.self) document.documentElement.classList.add('es-pv-studio')");
  const bandeaux = fs.readdirSync("theme-base/sections").flatMap((f) => [...fs.readFileSync(`theme-base/sections/${f}`, "utf8").matchAll(/<div class="([\w-]+)"[^>]*\bdata-\w+-cookies\b[^>]*>/g)].map((m) => ({ f, classe: m[1], role: / role="/.test(m[0]) })));
  expect(bandeaux.length).toBeGreaterThan(5);
  for (const b of bandeaux) { expect(b.classe, b.f).toMatch(/-cookies$/); expect(b.role, b.f).toBe(true); }
  // Le site monté par SINA : pareil dans l'aperçu posé dans le Studio, et nulle part ailleurs.
  expect(fs.readFileSync("src/lib/syna-agent/custom-theme/render.ts", "utf8")).toContain("${o.embed ? `<style>.tb-bar,[data-tn-cookies]{display:none!important}");
});
