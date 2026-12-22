// Clap 3.14 : la conversation SMS et la mini-série vont avec beaucoup plus de sujets (demande du propriétaire), sans
// jamais les œuvres protégées, les affaires criminelles, ni les sujets de conseil (santé, argent, psychologie).
import {describe, it, expect} from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const CH = new Function(fs.readFileSync(path.join(KIT, "app/choix.js"), "utf8") + "\nreturn {CLAP_COMPAT, clapVaAvec};")();
const T = fs.readFileSync(path.join(KIT, "recettes/styles.md"), "utf8");
const ligne = (st: string) => [...(T.split("\n").filter((l) => l.startsWith(`| \`${st}\` |`)).pop() || "").split("|")[2].matchAll(/`([a-z]+)`/g)].map((m) => m[1]);

describe("Clap 3.14 : SMS et mini-série élargis", () => {
	it("les SMS : la peur, les mythes, les animaux, l'espace… mais jamais la science expliquée", () => {
		for (const s of ["peur", "mysteres", "mythes", "contes", "animaux", "espace", "moyenage", "antiquite", "nostalgie", "metiers", "cuisine", "sport", "internet", "etsi", "couple", "humour", "sketchs"]) expect(CH.clapVaAvec("sms", s)).toBe(true);
		expect(CH.clapVaAvec("sms", "science")).toBe(false);
	});
	it("la mini-série : l'espace, les dinosaures, le Moyen Âge… toujours une fiction", () => {
		for (const s of ["animaux", "espace", "dinos", "moyenage", "antiquite", "cuisine", "sport", "internet", "techno", "aviation", "humour", "peur"]) expect(CH.clapVaAvec("miniserie", s)).toBe(true);
		expect(CH.clapVaAvec("miniserie", "science")).toBe(false);
		expect(T).toContain("toujours une fiction, qui se voit comme telle");
	});
	it("jamais d'œuvre protégée, d'affaire criminelle ni de sujet de conseil", () => {
		for (const st of ["sms", "miniserie"]) for (const s of ["cinema", "musique", "jeuxvideo", "livres", "crimes", "corps", "argent", "psycho", "vies"]) expect(CH.clapVaAvec(st, s)).toBe(false);
	});
	it("la page et la recette disent la même chose", () => {
		for (const st of ["sms", "miniserie"]) expect(ligne(st).sort()).toEqual([...CH.CLAP_COMPAT[st]].sort());
	});
});

describe("Clap 3.14 : ce que le propriétaire a vu sur son écran", () => {
	const P = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
	it("les idées les plus récentes d'abord (« Ce qui fait parler cette semaine » n'est plus caché), et toutes visibles d'un clic", () => {
    expect(P).toContain("const I = libres.filter((i) => !G.idees_cat || i.categorie === G.idees_cat).reverse();");   // 3.33 : rejoué dans clap-333-refonte
		expect(P).toContain("I.slice(0, VUES)");
		expect(P).toContain("toutesIdees: () => { G.idees_tout = !G.idees_tout; afficher(true); },");
		expect(P).toMatch(/Voir les \$\{I\.length - 8\} autres idées/);
	});
	it("« Par jour » redessine la page, et le message dit qu'on peut aller jusqu'à 6", () => {
		expect(P).toContain('data-g="par_jour" data-redessine');
		expect(P).toContain("tu peux en choisir jusqu’à 6 par jour avec « Par jour », juste au-dessus");
	});
});
