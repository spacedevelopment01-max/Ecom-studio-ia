/**
 * Le premier dessin d'une page est celui du serveur (24 décembre 2026) : ce que seul l'appareil sait dire (réglé en sombre, clavier
 * d'Apple, fuseau horaire) ne se lit jamais en plein dessin. Sinon la page contredit le serveur et se redessine entièrement à l'ouverture :
 * c'est ce qui arrivait à chaque écran du Studio sur un téléphone réglé en sombre.
 */
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAppareilSombre, useClavierMac } from "@/components/appareil";

const racine = path.resolve(__dirname, "../src/components");
const fichiers = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? fichiers(path.join(d, f.name)) : /\.tsx?$/.test(f.name) ? [path.join(d, f.name)] : []));
const lignes = (f: string) => fs.readFileSync(f, "utf8").split("\n");

afterEach(() => vi.unstubAllGlobals());

describe("le premier dessin d'une page", () => {
  it("ne dépend pas du réglage sombre ni du clavier de l'appareil", () => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }) });
    vi.stubGlobal("navigator", { platform: "MacIntel", userAgent: "Macintosh" });
    const Essai = () => createElement("p", null, `${useAppareilSombre() ? "sombre" : "clair"}, ${useClavierMac() ? "mac" : "autre"}`);
    expect(renderToString(createElement(Essai))).toBe("<p>clair, autre</p>");
  });

  it("aucun écran du Studio ne lit l'appareil en plein dessin", () => {
    const fautes = fichiers(path.join(racine, "studio")).flatMap((f) => lignes(f).flatMap((l, i) => (/typeof (window|navigator) !== "undefined" && (window\.matchMedia|\/Mac)/.test(l) ? [`${path.relative(racine, f)}:${i + 1}`] : [])));
    expect(fautes).toEqual([]);
  });

  it("les dates du ciel sont celles de Paris, sur le serveur comme chez le client", () => {
    const sans = fichiers(path.join(racine, "studio/ciel")).flatMap((f) => lignes(f).flatMap((l, i) => (/DateTimeFormat\(|toLocaleDateString\(/.test(l) && !/timeZone/.test(l) ? [`${path.relative(racine, f)}:${i + 1}`] : [])));
    expect(sans).toEqual([]);
  });
});
