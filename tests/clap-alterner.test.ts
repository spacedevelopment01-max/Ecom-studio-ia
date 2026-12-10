// Clap 3.13 : jamais deux vidéos du même style à la suite (TikTok montre moins ce qui se répète), et Clap le dit au client.
import {describe, it, expect} from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const S = fs.readFileSync(path.join(KIT, "app", "serveur.mjs"), "utf8");
const P = fs.readFileSync(path.join(KIT, "app", "page.html"), "utf8");
const C = fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8");
const H = fs.readFileSync(path.join(KIT, "recettes", "horaires.md"), "utf8");

const bloc = S.slice(S.indexOf("const pad2 = "), S.indexOf("const quandTxt"));
const F = new Function(bloc + "\nreturn {creneauDe, alternerProgramme, repetition, moment};")();
const demain = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
const suite = (e: any) => [...e.plan].filter((x: any) => !x.supprimee).sort((a: any, b: any) => F.moment(e, a.jour, a.heure) - F.moment(e, b.jour, b.heure)).map((x: any) => x.style);

describe("Clap 3.13 : jamais deux vidéos du même style à la suite", () => {
	it("à « Je publie » à son créneau, la vidéo ne suit ni ne précède une vidéo du même style", () => {
		const e: any = {plan_debut: demain, horaires: {heures: ["12h30", "18h30"]}, styles: ["quiz", "histoire"], plan: [], videos: {
			a: {id: "a", style: "quiz", publier: {jour: 1, heure: "12h30"}},
			b: {id: "b", style: "histoire", publier: {jour: 1, heure: "18h30"}},
			v: {id: "v", style: "quiz"},
		}};
		const k = F.creneauDe(e, e.videos.v);
		expect([k.jour, k.heure]).toEqual([2, "12h30"]);   // pas juste avant le quiz de demain midi, ni juste après lui
		expect(F.repetition(e, e.videos.v, k.t)).toBeNull();
		// une vidéo d'un autre style prend la première place libre
		e.videos.w = {id: "w", style: "histoire"};
		expect(F.creneauDe(e, e.videos.w).jour).toBeLessThanOrEqual(2);
	});

	it("son créneau du programme est gardé, sauf s'il touche une vidéo du même style", () => {
		const e: any = {plan_debut: demain, horaires: {heures: ["12h30", "18h30"]}, styles: ["quiz", "histoire"], plan: [], videos: {
			a: {id: "a", style: "histoire", publier: {jour: 3, heure: "12h30"}},
			v: {id: "v", style: "quiz", publier: {jour: 3, heure: "18h30"}},
		}};
		expect(F.creneauDe(e, e.videos.v)).toMatchObject({jour: 3, heure: "18h30"});
		e.videos.a.style = "quiz";
		expect(F.creneauDe(e, e.videos.v)).toMatchObject({jour: 3, heure: "18h30"});   // aucune autre place possible : il garde la sienne
		e.videos.b = {id: "b", style: "histoire", publier: {jour: 4, heure: "12h30"}};
		const k = F.creneauDe(e, e.videos.v);
		expect(k.jour).toBeGreaterThan(3);   // déplacée un peu plus tard, jamais plus tôt que prévu
		expect(k.jour).toBeLessThanOrEqual(5);
	});

	it("le programme écrit est remis en ordre, sans bouger ce qui est déjà tourné", () => {
		const e: any = {plan_debut: demain, styles: ["quiz", "histoire", "top"], videos: {}, plan: [
			{jour: 1, heure: "12h30", style: "quiz", titre: "Q1"}, {jour: 1, heure: "18h30", style: "quiz", titre: "Q2"},
			{jour: 2, heure: "12h30", style: "histoire", titre: "H"}, {jour: 2, heure: "18h30", style: "top", titre: "T"},
			{jour: 3, heure: "12h30", style: "top", titre: "T2"}, {jour: 3, heure: "18h30", style: "quiz", titre: "Q3"},
		]};
		expect(F.alternerProgramme(e)).toBeGreaterThan(0);
		const L = suite(e);
		for (let i = 1; i < L.length; i++) expect(L[i]).not.toBe(L[i - 1]);
		expect(L.slice().sort()).toEqual(["histoire", "quiz", "quiz", "quiz", "top", "top"]);
		expect(F.alternerProgramme(e)).toBe(0);   // déjà en ordre : rien ne bouge
	});

	it("les parties d'une même série se suivent, et une chaîne d'un seul style n'est pas gênée", () => {
		const s = {id: "s1", total: 2};
		const e: any = {plan_debut: demain, styles: ["quiz", "histoire"], videos: {}, plan: [
			{jour: 1, heure: "18h30", style: "histoire", serie: {...s, partie: 1}}, {jour: 2, heure: "18h30", style: "histoire", serie: {...s, partie: 2}},
			{jour: 3, heure: "18h30", style: "quiz"},
		]};
		expect(F.alternerProgramme(e)).toBe(0);
		const u: any = {plan_debut: demain, horaires: {heures: ["18h30"]}, styles: ["quiz"], videos: {a: {id: "a", style: "quiz", publier: {jour: 1, heure: "18h30"}}, v: {id: "v", style: "quiz"}},
			plan: [{jour: 2, heure: "18h30", style: "quiz"}]};
		expect(F.alternerProgramme(u)).toBe(0);
		expect(F.repetition(u, u.videos.v, F.moment(u, 3, "18h30"))).toBeNull();
		const ce_soir = new Date(); ce_soir.setHours(18, 30, 0, 0);
		expect(F.creneauDe(u, u.videos.v).jour).toBe(ce_soir.getTime() > Date.now() + 5 * 60000 ? 0 : 3);   // la première place libre
	});

	it("« maintenant » juste après le même style se confirme, et un déplacement qui en colle deux prévient", () => {
		expect(S).toMatch(/d\.moment === 'maintenant' && !d\.quand_meme \? repetition\(e, v, new Date\(\)\)/);
		expect(S).toMatch(/TikTok montre moins ce qui se répète : publie-la plutôt à son créneau/);
		expect(S).toMatch(/Attention : elle touche « \$\{titreDe\(r\)\} », du même style/);
		expect(S).toMatch(/\['prolonger_programme', 'horaires', 'ajuster_horaires', 'bande_annonce'\]\.includes\(d\.type\)\) \{ try \{ const n = modifier\(d\.compte, alternerProgramme\)/);
	});

	it("la page le dit au client : programme, publication, confirmation", () => {
		expect(P).toContain("const ALTERNER = 'Jamais deux vidéos du même style à la suite : TikTok montre moins ce qui se répète.'");
		expect(P).toMatch(/\$\{ALTERNER\} Je les alterne pour toi/);
		expect(P).toMatch(/\$\{ALTERNER\} À son créneau, je la place toujours après une vidéo d’un autre style/);
		expect(P).toMatch(/titre: 'Publier quand même maintenant \?'/);
		expect(P).toMatch(/\.\.\.\(avant \? \{quand_meme: true\} : \{\}\)/);
		// la même règle côté page : la dernière vidéo partie, même style, sauf même série
		const f = new Function("E", P.slice(P.indexOf("function memeStyleAvant"), P.indexOf("function creneauPrevu")) + "\nreturn memeStyleAvant;");
		const hier = new Date(Date.now() - 864e5).toISOString();
		const E: any = {styles: ["quiz", "histoire"], plan: [], videos: {a: {id: "a", style: "quiz", publiee: hier, titre: "A"}, v: {id: "v", style: "quiz"}, w: {id: "w", style: "histoire"}}};
		expect(f(E)(E.videos.v)?.id).toBe("a");
		expect(f(E)(E.videos.w)).toBeNull();
		E.styles = ["quiz"]; E.videos.w.style = "quiz";
		expect(f(E)(E.videos.v)).toBeNull();
	});

	it("Clap l'écrit dans ses consignes et dans la recette des heures", () => {
		expect(C).toContain("**jamais deux entrées du même style à la suite**");
		expect(C).toContain("**Jamais deux vidéos du même style à la suite** (depuis 3.13 : TikTok montre moins ce qui se répète)");
		expect(C).toContain("qui ne la met ni juste après ni juste avant une vidéo du même style");
		expect(H).toContain("**jamais deux vidéos du même style à la suite**");
		expect(H).toContain("Seule exception : les parties d'une même série");
	});
});
