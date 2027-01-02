// Clap 3.37 (2 janvier 2027). Le propriétaire : « clap fait des vidéos sur des jours bien plus loin que celle du lendemain […] clap ne
// doit faire que les vidéo du jour où du lendemain au plus tard jamais les autres avant, et […] tant qu'une video n'est pas
// complètement fini, il n'en n'attaque pas d'autre ». Les deux règles sont rejouées sur le vrai serveur (tests/clap-337-banc.mjs).
import { describe, it, expect, afterAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
// @ts-ignore (un fichier simple, sans types)
import { clap, dors } from "./clap-337-banc.mjs";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const iso = (k: number) => { const x = new Date(); x.setDate(x.getDate() + k); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
type Ligne = { t: number; x: string };
const aRanger: (() => void)[] = []; afterAll(() => aRanger.forEach((f) => { try { f(); } catch { /* déjà rangé */ } }));
const ouvrir = async (comptes: any[]) => { const c = await clap(KIT, comptes); aRanger.push(c.stop); return c; };
const jusqua = async (f: () => boolean | Promise<boolean>, s: number) => { for (let i = 0; i < s * 4; i++) { if (await f()) return true; await dors(250); } return false; };
/** les vidéos dans l'ordre où Clap les a commencées, et la preuve qu'aucune n'a commencé avant que la précédente soit contrôlée */
const ordreDe = (L: Ligne[]) => L.filter((l) => l.x.startsWith("debut texte ")).map((l) => l.x.slice(12));
function uneALaFois(L: Ligne[]) {
  let ouverte: string | null = null; const fautes: string[] = [];
  for (const { x } of L) {
    const m = x.match(/^(debut|fin) (texte|voix|montage|controle) (.+)$/); if (!m) continue;
    if (ouverte && m[3] !== ouverte) fautes.push(`${x} alors que ${ouverte} n'est pas finie`);
    ouverte = m[1] === "fin" && m[2] === "controle" ? null : m[3];
  }
  return fautes;
}
const caseJ = (jour: number, heure = "12h00") => ({ jour, heure, titre: `Jour ${jour} ${heure}`, style: "dossier", par: "toi" });

describe.concurrent("Clap 3.37 : le vrai serveur, de l'écriture au contrôle", () => {
  it("Pilote : celle d'aujourd'hui en retard, puis celles de demain, une seule à la fois ; jamais un jour plus loin", async () => {
    // hier = jour 1, aujourd'hui = jour 2, demain = jour 3. Une vidéo écrite pour le jour 8 attend déjà, et le client clique sur le jour 9
    const plan = Array.from({ length: 12 }, (_, i) => caseJ(i + 1));
    const c = await ouvrir([{ id: "chaine", etat: { plan_debut: iso(-1), plan, horaires: { par_jour: 1, heures: ["12h00"] }, ordre_videos: ["loin-8"],
      videos: { "loin-8": { id: "loin-8", titre: "Loin", style: "dossier", texte: [{ phrase: "x" }], accroche_choisie: 0, prix_voix: 0, publier: { jour: 8, heure: "12h00" } } },
      pilote: { actif: true, plafond_mois: 50, heure: "0h00", accord: { texte: "oui", date: new Date().toISOString() } } } }]);
    const r = await c.demande({ type: "nouvelle_video", plan: 8, jour: 9, heure: "12h00", sujet: "Jour 9", style: "dossier", compte: "chaine" });
    expect(r).toMatchObject({ code: 200, statut: "en_attente", retenue: { quoi: "veille", jour: 9 } });
    expect(await jusqua(() => c.suivi().some((l: Ligne) => l.x === "fin controle v-j3-1200"), 75)).toBe(true);
    await dors(4000);
    const L = c.suivi(); expect(ordreDe(L)).toEqual(["v-j2-1200", "v-j3-1200"]); expect(uneALaFois(L)).toEqual([]);
    expect(L.some((l: Ligne) => /loin-8|j9/.test(l.x))).toBe(false);
    const e = await c.etat(); expect(e.attentes[r.id]).toEqual({ quoi: "veille", jour: 9 }); expect(e.videos["loin-8"].pour_la_veille).toBe(8);
  }, 110000);

  it("à la main : la deuxième vidéo attend que la première soit montée et vérifiée, et la page sait pourquoi", async () => {
    const c = await ouvrir([{ id: "chaine", etat: { plan_debut: iso(0), plan: [], horaires: { par_jour: 1, heures: ["12h00"] } } }]);
    const a = await c.demande({ type: "nouvelle_video", sujet: "Un", style: "dossier", compte: "chaine" }), b = await c.demande({ type: "nouvelle_video", sujet: "Deux", style: "dossier", compte: "chaine" });
    expect(a.retenue).toBeUndefined(); expect(b.retenue).toMatchObject({ quoi: "finir" });
    expect(await jusqua(() => c.suivi().some((l: Ligne) => l.x === "fin texte v-un"), 20)).toBe(true); await dors(3500);
    expect(ordreDe(c.suivi())).toEqual(["v-un"]);   // écrite, sa voix attend le client : rien d'autre ne commence
    expect((await c.etat()).attentes[b.id]).toMatchObject({ quoi: "toi", video: "v-un", titre: "Un" });
    expect((await c.demande({ type: "payer_voix", video: "v-un", prix: 0, compte: "chaine" })).code).toBe(200);
    expect(await jusqua(() => c.suivi().some((l: Ligne) => l.x === "fin texte v-deux"), 30)).toBe(true);
    const L = c.suivi(); expect(uneALaFois(L)).toEqual([]); expect(L.findIndex((l: Ligne) => l.x === "fin controle v-un")).toBeLessThan(L.findIndex((l: Ligne) => l.x === "debut texte v-deux"));
  }, 80000);

  it("une série : seule la partie 1 s'écrit ; chaque suite a sa demande, et attend la partie d'avant puis sa veille", async () => {
    const c = await ouvrir([{ id: "chaine", etat: { plan_debut: iso(0), plan: [], horaires: { par_jour: 1, heures: ["23h59"] }, pilote: { actif: true, plafond_mois: 50, heure: "0h00", accord: { texte: "oui", date: new Date().toISOString() } } } }]);
    await c.demande({ type: "nouvelle_video", sujet: "Affaire", style: "dossier", parties: 4, compte: "chaine" });
    const suites = () => c.lu("chaine").demandes.filter((d: any) => d.source === "serie");
    expect(await jusqua(() => suites().length === 3, 20)).toBe(true);
    expect(suites().map((d: any) => [d.sujet, d.serie.partie, d.statut])).toEqual([["Affaire (partie 2/4)", 2, "en_attente"], ["Affaire (partie 3/4)", 3, "en_attente"], ["Affaire (partie 4/4)", 4, "en_attente"]]);
    expect(Object.values((await c.etat()).attentes).map((x: any) => x.quoi)).toEqual(["partie", "partie", "partie"]);
    expect(await jusqua(() => c.suivi().some((l: Ligne) => l.x === "fin controle v-affaire-partie-2-4-"), 75)).toBe(true); await dors(3000);
    const L = c.suivi(); expect(uneALaFois(L)).toEqual([]); expect(ordreDe(L)).toEqual(["v-affaire", "v-affaire-partie-2-4-"]);   // aujourd'hui et demain
    expect((await c.etat()).attentes[suites()[1].id]).toEqual({ quoi: "veille", jour: 3 });
    // annuler la partie 3 : la partie 4, qui ne se ferait jamais, part avec elle ; les vidéos finies ne bougent pas
    expect((await c.poste("/api/annuler", { id: suites()[1].id, compte: "chaine" })).code).toBe(200);
    expect(suites().map((d: any) => d.statut)).toEqual(["faite", "annulee", "annulee"]); expect(Object.keys(c.lu("chaine").videos)).toHaveLength(2);
  }, 110000);

  it("supprimer la première partie d'une série : les suites qui l'attendaient partent avec elle, rien ne les refait", async () => {
    const serie = (partie: number) => ({ id: "s", partie, total: 3 });
    const c = await ouvrir([{ id: "chaine", etat: { plan_debut: iso(0), plan: [], ordre_videos: ["un"], videos: { un: { id: "un", titre: "Un", style: "dossier", texte: [{ phrase: "x" }], arretee: true, serie: serie(1), publier: { jour: 1, heure: "23h59" } } },
      demandes: [2, 3].map((k) => ({ id: "p" + k, type: "nouvelle_video", sujet: "Un " + k, style: "dossier", serie: serie(k), source: "serie", statut: "en_attente", quand: new Date().toISOString(), compte: "chaine" })) } }]);
    await dors(2500); expect((await c.etat()).attentes.p2).toMatchObject({ quoi: "partie", decide: true }); expect(ordreDe(c.suivi())).toEqual([]);
    const r = await c.poste("/api/supprimer-video", { compte: "chaine", video: "un" }); expect(r.code, JSON.stringify(r)).toBe(200);
    expect(c.lu("chaine").demandes.filter((d: any) => d.source === "serie").map((d: any) => d.statut)).toEqual(["annulee", "annulee"]); await dors(2500); expect(ordreDe(c.suivi())).toEqual([]);
  }, 60000);

  it("les trois premières vidéos d'une chaîne, lancées d'un coup : celles d'aujourd'hui et de demain, jamais la troisième", async () => {
    const dem = (i: number) => ({ id: "b" + i, type: "nouvelle_video", sujet: "Premiere " + i, style: "dossier", source: "bande_annonce", statut: "en_attente", quand: new Date(Date.now() + i).toISOString(), compte: "chaine" });
    const c = await ouvrir([{ id: "chaine", etat: { plan_debut: iso(0), plan: [], horaires: { par_jour: 1, heures: ["23h59"] }, demandes: [dem(1), dem(2), dem(3)], pilote: { actif: true, plafond_mois: 50, heure: "0h00", accord: { texte: "oui", date: new Date().toISOString() } } } }]);
    expect(await jusqua(() => c.suivi().some((l: Ligne) => l.x === "fin controle v-premiere-2"), 75)).toBe(true); await dors(4000);
    const L = c.suivi(); expect(ordreDe(L)).toEqual(["v-premiere-1", "v-premiere-2"]); expect(uneALaFois(L)).toEqual([]);
    expect((await c.etat()).attentes.b3).toEqual({ quoi: "veille", jour: 3 });
  }, 110000);
});
