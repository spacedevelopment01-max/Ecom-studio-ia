// Clap 3.13 : deux vidéos du même style à la suite, Clap le dit au client (TikTok montre moins ce qui se répète).
// Il ne bloque et ne déplace rien : le client reste libre de son choix (« on doit le dire au client, après ils sont libres »).
import {describe, it, expect} from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const S = fs.readFileSync(path.join(KIT, "app", "serveur.mjs"), "utf8");
const P = fs.readFileSync(path.join(KIT, "app", "page.html"), "utf8");

const bloc = S.slice(S.indexOf("const pad2 = "), S.indexOf("const quandTxt"));
const F = new Function(bloc + "\nreturn {creneauDe, repetition, moment};")();
const demain = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();

describe("Clap 3.13 : le même style deux fois de suite, Clap prévient sans rien bloquer", () => {
	it("Clap ne déplace rien : le créneau reste celui du programme, même à côté du même style", () => {
		const e: any = {plan_debut: demain, horaires: {heures: ["12h30", "18h30"]}, styles: ["quiz", "histoire"], plan: [], videos: {
			a: {id: "a", style: "quiz", publier: {jour: 3, heure: "12h30"}},
			v: {id: "v", style: "quiz", publier: {jour: 3, heure: "18h30"}},
		}};
		expect(F.creneauDe(e, e.videos.v)).toMatchObject({jour: 3, heure: "18h30"});
		expect(F.repetition(e, e.videos.v, F.moment(e, 3, "18h30"))?.w?.id).toBe("a");   // mais il sait la repérer
		expect(S).not.toContain("alternerProgramme");
		expect(S).not.toContain("quand_meme");
	});

	it("pas de signal pour les parties d'une même série, ni pour une chaîne d'un seul style", () => {
		const s = {id: "s1", total: 2};
		const e: any = {plan_debut: demain, styles: ["quiz", "histoire"], plan: [], videos: {
			a: {id: "a", style: "histoire", serie: {...s, partie: 1}, publier: {jour: 1, heure: "18h30"}},
			v: {id: "v", style: "histoire", serie: {...s, partie: 2}, publier: {jour: 2, heure: "18h30"}},
		}};
		expect(F.repetition(e, e.videos.v, F.moment(e, 2, "18h30"))).toBeNull();
		const u: any = {plan_debut: demain, styles: ["quiz"], plan: [], videos: {a: {id: "a", style: "quiz", publier: {jour: 1, heure: "18h30"}}, v: {id: "v", style: "quiz"}}};
		expect(F.repetition(u, u.videos.v, F.moment(u, 2, "18h30"))).toBeNull();
	});

	it("une vidéo glissée à côté du même style : Clap la déplace et le signale, c'est le client qui choisit", () => {
		expect(S).toMatch(/Attention : elle touche « \$\{titreDe\(r\)\} », du même style\. TikTok montre moins ce qui se répète : mieux vaut une vidéo d’un autre style entre les deux, mais c’est toi qui choisis\./);
	});

	it("la page le dit au client, sans confirmation ni blocage", () => {
		expect(P).toContain("const ALTERNER = 'Conseil : évite deux vidéos du même style à la suite, TikTok montre moins ce qui se répète.'");
		expect(P).toMatch(/\$\{ALTERNER\} Si deux se suivent dans ta grille, je te le signale ; c’est toi qui choisis\./);
		expect(P).toMatch(/\$\{ALTERNER\} Tu restes libre de ton choix\./);
		expect(P).toMatch(/mieux vaut publier une vidéo d’un autre style entre les deux\. C’est toi qui choisis\./);
		expect(P).not.toContain("Publier quand même");
		expect(P).not.toContain("quand_meme");
		const f = new Function("E", P.slice(P.indexOf("function memeStyleAvant"), P.indexOf("function creneauPrevu")) + "\nreturn memeStyleAvant;");
		const hier = new Date(Date.now() - 864e5).toISOString();
		const E: any = {styles: ["quiz", "histoire"], plan: [], videos: {a: {id: "a", style: "quiz", publiee: hier, titre: "A"}, v: {id: "v", style: "quiz"}, w: {id: "w", style: "histoire"}}};
		expect(f(E)(E.videos.v)?.id).toBe("a");
		expect(f(E)(E.videos.w)).toBeNull();
		E.styles = ["quiz"]; E.videos.w.style = "quiz";
		expect(f(E)(E.videos.v)).toBeNull();
	});
});
