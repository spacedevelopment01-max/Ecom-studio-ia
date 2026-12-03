// Clap 2.50 (fabrique-videos/kit) : Pilote prépare la veille les vidéos du lendemain, une à la fois (la suivante quand la
// précédente est écrite), pour user l'abonnement d'IA doucement. Depuis 2.72, la règle du propriétaire : « il doit préparer la
// veille toutes les vidéos du lendemain et pas les autres » (ni celles du jour pas encore faites, ni un jour manqué).
import { describe, expect, it } from "vitest";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const simuler = `
import sys, json, datetime
sys.path.insert(0, 'outils'); import pilote as P
aujourdhui = datetime.date.today().isoformat()
plan = [{'jour': 1, 'heure': '12h30', 'titre': 'A1'}, {'jour': 1, 'heure': '18h30', 'titre': 'A2'},
        {'jour': 2, 'heure': '12h30', 'titre': 'B1'}, {'jour': 2, 'heure': '18h30', 'titre': 'B2'}] + [{'jour': j, 'heure': '12h30', 'titre': 'X'} for j in range(3, 9)]
e = {'pilote': {'actif': True, 'heure': sys.argv[1], 'depuis': aujourdhui}, 'plan_debut': aujourdhui, 'plan': plan, 'demandes': []}
lancees = []
for tour in range(8):
    P.pilote({'id': 'c'}, e)
    nv = [d for d in e['demandes'] if d['type'] == 'nouvelle_video']
    en_cours = [d for d in nv if d['statut'] == 'en_attente']
    if len(en_cours) > 1: print(json.dumps({'erreur': 'plusieurs en même temps'})); sys.exit()
    for d in en_cours: lancees.append(d['sujet']); d['statut'] = 'faite'
print(json.dumps({'lancees': lancees}))
`;
const lancer = (heure: string) => JSON.parse(execFileSync("python3", ["-c", simuler, heure], { cwd: KIT, encoding: "utf8" }));

describe("Pilote prépare la veille, une vidéo à la fois", () => {
  it("seulement les vidéos de demain, jamais celles du jour pas encore faites, jamais deux en même temps", () => {
    expect(lancer("0h00").lancees).toEqual(["B1", "B2"]);
  });
  it("avant l'heure choisie, il ne prépare rien", () => {
    const h = new Date().getHours();
    if (h >= 23) return;   // le test n'a de sens qu'avant 23 h
    expect(lancer("23h59").lancees).toEqual([]);
  });
});
