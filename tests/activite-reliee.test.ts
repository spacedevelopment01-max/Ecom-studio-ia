/**
 * CE QU'IL A DIT À SINA REMPLIT SON PROJET (22 décembre 2026) : son métier raconté une fois se lit dans l'onglet « Activité », avec ses
 * mots ; il se corrige en parlant à SINA, l'onglet suit ; ce qu'il a écrit lui-même ne bouge pas ; après le choix d'un angle, plus rien
 * ne change dans son dos. Aucune IA.
 */
import { expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { one } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject, saveProduct } from "@/lib/projects";
import { journeyOf, setStep, updateJourney, type StartField } from "@/lib/syna-agent/journey";
import { rattraperLActivite, relierLActivite } from "@/lib/syna-agent/relier-activite";
import { threadFor } from "@/lib/syna-agent/thread";
import { account, project } from "./conversation209-fixtures";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const commence = async (business: "products" | "services") => {
  const u = await account(), pid = project(u, business) as string, cid = threadFor(one<any>("SELECT * FROM users WHERE id=?", u.id), pid);
  const dire = (o: Partial<Record<StartField, string>>) => updateJourney(cid, (j) => { for (const [k, v] of Object.entries(o)) j.start[k as StartField] = { value: v!, status: "answered", source: "client", at: 1 }; });
  return { pid, cid, dire, relie: () => fr(() => relierLActivite(pid, cid)), fiche: () => loadProject(pid).product };
};

it("un métier dit en « je » : ses mots en présentation, son secteur ; jamais un intitulé en « je »", async () => {
  const c = await commence("services"), offre = "Je répare des chaudières à domicile : dépannage, entretien annuel, remplacement.";
  c.dire({ business: "services", offer: offre, difference: "Je donne le prix avant de commencer." });
  expect(c.relie()).toEqual(["présentation", "secteur", "différence"]);
  expect(c.fiche()).toMatchObject({ summary: offre, summaryStatus: "provided", name: "", sector: "batiment" });
  expect(c.fiche().facts).toEqual([expect.objectContaining({ key: "difference", value: "Je donne le prix avant de commencer.", status: "confirmed", source: "user" })]);
  expect(c.relie()).toEqual([]);
});

it("« je suis… » : le métier qu'il se donne devient son intitulé, sans son prénom ni sa ville", async () => {
  for (const [offre, attendu] of [
    ["Je suis plombier chauffagiste à Lyon. Dépannage et installation.", "Plombier chauffagiste"],
    ["Bonjour, je suis Marie, coiffeuse à domicile à Nantes", "Coiffeuse à domicile"],
    ["Je suis une photographe de mariage et je me déplace partout", "Photographe de mariage"],
    ["Nous sommes traiteurs dans le Var", "Traiteurs"],
    ["Je suis installé à Nantes, je répare des vélos", ""],
    ["Je suis en train de monter mon activité", ""],
  ] as const) {
    const c = await commence("services");
    c.dire({ business: "services", offer: offre });
    c.relie();
    expect(c.fiche().name, offre).toBe(attendu);
  }
});

it("il se corrige en parlant à SINA : son onglet suit, sans rien doubler", async () => {
  const c = await commence("services");
  c.dire({ business: "services", offer: "Plombier à Tours. Dépannage et installation.", difference: "Devis gratuit" });
  expect(c.relie()).toEqual(["présentation", "secteur", "activité", "métier", "différence"]);
  c.dire({ offer: "Plombier chauffagiste à Tours. Dépannage seulement.", difference: "Devis gratuit sous 24 heures" });
  expect(c.relie()).toEqual(["présentation", "activité", "métier", "différence"]);
  expect(c.fiche()).toMatchObject({ summary: "Plombier chauffagiste à Tours. Dépannage seulement.", name: "Plombier chauffagiste à Tours", category: "Plombier chauffagiste à Tours" });
  expect(c.fiche().facts.map((f) => f.value)).toEqual(["Devis gratuit sous 24 heures"]);
});

it("ce que le client a écrit lui-même ne bouge jamais, même quand il en reparle ; une case qu'il a vidée reste vide", async () => {
  const c = await commence("services");
  saveProduct(c.pid, { ...c.fiche(), category: "Coaching privé" });
  c.dire({ business: "services", offer: "Coach sportif à Lyon, en salle ou dehors. Séances d'une heure." });
  c.relie();
  expect(c.fiche()).toMatchObject({ name: "Coach sportif à Lyon, en salle ou dehors", category: "Coaching privé", summary: "Coach sportif à Lyon, en salle ou dehors. Séances d'une heure." });
  saveProduct(c.pid, { ...c.fiche(), summary: "Ma présentation à moi.", name: "" });
  c.dire({ offer: "Coach sportif à Lyon, en petit groupe." });
  expect(c.relie()).toEqual([]);
  expect(c.fiche()).toMatchObject({ summary: "Ma présentation à moi.", name: "", category: "Coaching privé" });
});

it("une boutique : le nom d'un produit vient du catalogue, jamais d'une phrase", async () => {
  const c = await commence("products");
  c.dire({ business: "products", offer: "Café en grains torréfié à la main. Trois origines." });
  c.relie();
  expect(c.fiche()).toMatchObject({ name: "", category: "Café en grains torréfié à la main", sector: "alimentation" });
});

it("un projet commencé avant se rattrape à la demande suivante, une seule fois ; rien tant que sa fiche n'est pas validée", async () => {
  const c = await commence("services");
  c.dire({ business: "services", offer: "Fleuriste de mariage à Nantes. Bouquets et décors." });
  rattraperLActivite(c.pid, c.cid);
  expect(c.fiche().summary).toBe("");
  updateJourney(c.cid, (j) => setStep(j, 0, "done"));
  rattraperLActivite(c.pid, c.cid); rattraperLActivite(null, c.cid);
  expect(c.fiche()).toMatchObject({ summary: "Fleuriste de mariage à Nantes. Bouquets et décors.", name: "Fleuriste de mariage à Nantes" });
  saveProduct(c.pid, { ...c.fiche(), summary: "" });
  rattraperLActivite(c.pid, c.cid);
  expect(c.fiche().summary).toBe("");
  expect(journeyOf(c.cid).activite?.name).toBe("Fleuriste de mariage à Nantes");
});
