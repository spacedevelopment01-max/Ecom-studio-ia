/**
 * UN CHAMP MAL REMPLI SE DIT AVEC DES MOTS SIMPLES (23 décembre 2026). Vu en remplissant chaque fenêtre du Studio : « Une information n'est pas
 * correcte : url (Too small: expected string to have >=4 characters) », et une panne annoncée pour une adresse de boutique mal écrite. Aucune IA.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { runWithLang } from "@/lib/i18n-server";
import { saisieEnClair, soucisDeSaisie } from "@/lib/saisie-en-clair";
const qui: { user: unknown } = { user: null };
vi.mock("@/lib/auth", async (original) => ({ ...(await original<object>()), currentUser: async () => qui.user, requireUser: async () => qui.user }));

const ANGLAIS = /\b(?:expected|received|Invalid|Too (?:small|big)|string|number|array|pattern|undefined|must)\b/;
const phrase = (s: z.ZodType, v: unknown, ui: "fr" | "en" = "fr") => runWithLang({ ui }, () => { const r = s.safeParse(v); if (r.success) throw new Error("aurait dû être refusé"); return saisieEnClair(r.error.issues); });

describe("ce qui est à corriger se comprend à la première lecture", () => {
  const CAS: [string, z.ZodType, unknown, string][] = [
    ["trop court", z.object({ name: z.string().min(2) }), { name: "a" }, "Une information est à corriger. Nom : 2 caractères au moins."],
    ["vide", z.object({ title: z.string().min(1) }), { title: "" }, "Une information est à corriger. Titre : à remplir."],
    ["absent", z.object({ email: z.string() }), {}, "Une information est à corriger. Adresse e-mail : à remplir."],
    ["trop long", z.object({ text: z.string().max(3) }), { text: "abcdef" }, "Une information est à corriger. Texte : 3 caractères au plus."],
    ["nombre trop petit", z.object({ price: z.number().positive() }), { price: -1 }, "Une information est à corriger. Prix : plus grand que 0."],
    ["nombre à virgule", z.object({ stock: z.number().int() }), { stock: 1.5 }, "Une information est à corriger. Stock : un nombre entier, sans virgule."],
    ["lettres à la place d'un nombre", z.object({ price: z.coerce.number() }), { price: "abc" }, "Une information est à corriger. Prix : un nombre."],
    ["adresse e-mail", z.object({ email: z.string().email() }), { email: "moi" }, "Une information est à corriger. Adresse e-mail : une adresse complète, comme nom@exemple.fr."],
    ["adresse Internet", z.object({ url: z.string().url() }), { url: "moi" }, "Une information est à corriger. Adresse Internet : une adresse complète, qui commence par https://."],
    ["trop de photos", z.object({ photos: z.array(z.string()).max(1) }), { photos: ["a", "b"] }, "Une information est à corriger. Photos : 1 au plus."],
    ["choix inconnu", z.object({ category: z.enum(["a"]) }), { category: "b" }, "Une information est à corriger. Catégorie : ce choix n'est pas proposé ici."],
    ["dans une liste, la ligne", z.object({ services: z.array(z.object({ price: z.number().min(0) })) }), { services: [{ price: 1 }, { price: -3 }] }, "Une information est à corriger. Prix (prestations, ligne 2) : 0 au moins."],
    ["deux à la fois", z.object({ name: z.string().min(1), price: z.number() }), { name: "" }, "Des informations sont à corriger. Nom : à remplir ; prix : à remplir."],
    ["notre propre phrase reste", z.object({ x: z.string().refine(() => false, "Choisir au moins une photo.") }), { x: "a" }, "Une information est à corriger. Choisir au moins une photo."],
    ["un nom donné par une fiche", z.object({ name: z.string().min(1, "nom du plat") }), { name: "" }, "Une information est à corriger. Nom du plat : à remplir."],
    ["un numéro d'entreprise mal tapé", z.object({ siret: z.string().regex(/^\d{9}$/) }), { siret: "53" }, "Une information est à corriger. SIREN ou SIRET : 9 ou 14 chiffres, sans espace."],
    ["un téléphone avec des lettres", z.object({ telephone: z.string().regex(/^\d+$/) }), { telephone: "abc" }, "Une information est à corriger. Téléphone : un numéro, comme 06 12 34 56 78."],
    ["une date qui n'existe pas", z.object({ echeance: z.string().refine(() => false) }), { echeance: "2026-02-31" }, "Une information est à corriger. Échéance : une date valable."],
    ["une règle à nous, sans phrase", z.object({ iban: z.string().refine(() => false) }), { iban: "x" }, "Une information est à corriger. IBAN : ce n'est pas écrit comme attendu."],
    ["un champ que personne ne tape", z.object({ approvedMicro: z.object({}) }).strict(), { approvedMicro: 3, autre: 1 }, "La demande n'a pas été comprise. Recharger la page, puis recommencer."],
  ];
  it.each(CAS)("%s", (_n, schema, valeur, attendu) => {
    expect(phrase(schema, valeur)).toBe(attendu);
    expect(phrase(schema, valeur)).not.toMatch(ANGLAIS);
    // L'écran anglais n'a jamais un mot de français, sauf une phrase écrite telle quelle dans la règle.
    if (!/notre propre/.test(_n)) expect(phrase(schema, valeur, "en")).not.toMatch(/[éèàêç]|\b(?:au moins|corriger|remplir)\b/);
  });

  it("chaque champ d'une fiche que remplit un client a un nom : un refus dit toujours lequel corriger", () => {
    // Ce que l'écran remplit lui-même (identifiants, dates du serveur, coches) : jamais une faute de frappe.
    const DE_LA_PAGE = new Set("id cle clientId assetId type version op valeur mode accord gratuit offert pro debits repartition intact ht d a le sms courriel offres devis versions entreprise mime file x y s n avant variantId".split(" "));
    const sans = ["src/lib/gestion/modele.ts", "src/lib/gestion/marges.ts"].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/(?<![\w.])(\w+): (?:txt|requis|identifiant|date|argent|z\.(?:string|number|enum|union))\b/g)].map((m) => m[1]).filter((k) => !DE_LA_PAGE.has(k) && !new RegExp(`\\b${k}: \\["`).test(readFileSync("src/lib/saisie-en-clair.ts", "utf8"))));
    expect([...new Set(sans)]).toEqual([]);
  });

  it("une panne reste une panne", () => { expect(soucisDeSaisie(new Error("x"))).toBeNull(); expect(soucisDeSaisie({ issues: "x" })).toBeNull(); });

  it("aucune adresse du Studio ne recopie les mots de l'outil de contrôle", () => {
    const vus: string[] = [], va = (d: string) => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) va(p); else if (/\.tsx?$/.test(f) && /issues\.map\(\(i\) => `\$\{i\.path|issues\[0\]\??\.message|first\?\.message/.test(readFileSync(p, "utf8"))) vus.push(p); } };
    va("src/app"); va("src/components");
    expect(vus).toEqual([]);
    expect(readFileSync("src/lib/http.ts", "utf8")).toContain("saisieEnClair(soucis)");
  });
});

describe("relier une boutique avec une adresse mal écrite", () => {
  let pid = "", woo: typeof import("@/app/api/projects/[id]/products/stores/woo-autorisation/route"), lire: typeof import("@/lib/products/connectors/types");
  beforeAll(async () => {
    const { account, project } = await import("./conversation209-fixtures");
    woo = await import("@/app/api/projects/[id]/products/stores/woo-autorisation/route"); lire = await import("@/lib/products/connectors/types");
    const u = await account(); qui.user = u; pid = await project(u);
  }, 60_000);
  const essaie = async (url: string) => { const r = await woo.POST(new Request("http://localhost/x", { method: "POST", body: JSON.stringify({ url }) }), { params: Promise.resolve({ id: pid }) }); return { status: r.status, lu: await r.json() as { error?: string; url?: string } }; };

  it("le clic « relier en un clic » dit quoi corriger, jamais « quelque chose n'a pas marché de notre côté »", async () => {
    const r = await essaie("une phrase à la place");
    expect(r.status).toBe(400);
    expect(r.lu.error).toMatch(/adresse de la boutique n'est pas correcte \(exemple : https:/);
    expect((await essaie("http://boutique.example")).lu.error).toMatch(/https:\/\//);
    const court = await essaie("a");
    expect(court.status).toBe(400);
    expect(court.lu.error).toBe("Une information est à corriger. Adresse Internet : 4 caractères au moins.");
  });

  it("« 93.184.216.34 » ou « maboutique.fr » suffit : personne ne tape https://", async () => {
    expect((await lire.assertStoreUrl("93.184.216.34/boutique")).href).toBe("https://93.184.216.34/boutique");
    await expect(lire.assertStoreUrl("127.0.0.1")).rejects.toThrow(/publique/);
  });
});
