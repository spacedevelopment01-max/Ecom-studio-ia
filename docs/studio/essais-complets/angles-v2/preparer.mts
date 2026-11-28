/**
 * Préparation GRATUITE de l'essai des angles v2 (aucun appel à l'IA ni au réseau), dans la base d'essai DATA_DIR :
 *  - réglage sina.angles.v2 allumé ; tarifs saisis et confirmés : openai:gpt-6.2-sol 2 $ / 10 $ le million de jetons
 *    (relevé NON OFFICIEL, comme le dit text-models.ts) et openai:web_search 0,01 $ l'appel ;
 *  - MODE=havane : le projet de Havane déjà dans la base (PROJET), son fil ; les réponses de départ du client (activité,
 *    offre, prix, clientèle, goûts de la fiche) posées dans le parcours, et l'étape de la marque marquée faite ;
 *  - MODE=fildor : un compte fictif et un projet de services pour Fil d'Or, une identité minimale (le nom seul), les
 *    réponses de départ de la fiche, les étapes jusqu'à la marque marquées faites.
 * Usage : DATA_DIR=… CLIENT_JSON=… MODE=havane|fildor [PROJET=…] [EMAIL=…] node_modules/.bin/tsx docs/studio/essais-complets/angles-v2/preparer.mts
 */
import fs from "node:fs";
import path from "node:path";
const dir = path.resolve(process.env.DATA_DIR!);
const secretFile = path.join(dir, "app-secret.txt");
if (!fs.existsSync(secretFile)) { const { randomBytes } = await import("node:crypto"); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(secretFile, randomBytes(32).toString("hex")); }
Object.assign(process.env, { DATA_DIR: dir, APP_SECRET: fs.readFileSync(secretFile, "utf8").trim() });
const R = "../../../../";
const { one, run } = await import(R + "src/lib/db");
const { getJsonSetting, setJsonSetting } = await import(R + "src/lib/settings");
const { clientDeLEssai, reponsesFacultatives, typeDuProjet, rangerLesFaitsDansLeProjet } = await import(R + "scripts/syna-recette/client-de-l-essai");
const { threadFor } = await import(R + "src/lib/syna-agent/thread");
const { setStep, updateJourney } = await import(R + "src/lib/syna-agent/journey");
const { appliquerTarifsVerifies } = await import(R + "scripts/syna-recette/tarifs-verifies");

await appliquerTarifsVerifies();
setJsonSetting("sina.angles.v2", true);
setJsonSetting("ai.prices", { ...getJsonSetting<Record<string, unknown>>("ai.prices", {}), "openai:gpt-6.2-sol": { unit: "tokens", inputPerM: 2, outputPerM: 10 }, "openai:web_search": { unit: "call", perCall: 0.01 } });
const adm = getJsonSetting<Record<string, Record<string, unknown>>>("ai.textModels", {});
adm["openai:gpt-6.2-sol"] = { ...adm["openai:gpt-6.2-sol"], enabled: true, confirmedAt: Date.now() };
setJsonSetting("ai.textModels", adm);

const client = clientDeLEssai(process.env);
let projectId = process.env.PROJET ?? "";
let userId = "";
if (process.env.MODE === "fildor" && !process.env.PROJET) {
  const { account, project } = await import(R + "tests/conversation209-fixtures");
  const u = await account();
  projectId = project(u, typeDuProjet(client)) as string;
  userId = u.id;
  run("UPDATE projects SET name=? WHERE id=?", client.nom, projectId);
  run("UPDATE subscriptions SET plan='vendre' WHERE user_id=?", u.id);
  const { syncAllowance } = await import(R + "src/lib/billing");
  syncAllowance(u.id);
  const bcrypt = (await import("bcryptjs")).default;
  run("UPDATE users SET email=?, name=?, password_hash=?, role='client' WHERE id=?", process.env.EMAIL ?? "fil-dor@example.com", "Fil d'Or (fictif)", await bcrypt.hash("Recette-492-fictif", 10), u.id);
} else {
  userId = one<{ user_id: string }>("SELECT user_id FROM projects WHERE id=?", projectId)!.user_id;
}
const user = one<import("../../../../src/lib/auth").User>("SELECT id, email, name, role, timezone, created_at FROM users WHERE id=?", userId)!;
await rangerLesFaitsDansLeProjet(userId, projectId, client);
const cid = threadFor(user, projectId);
const at = Date.now();
updateJourney(cid, (x) => {
  x.start = {
    ...x.start,
    business: { value: client.kind === "produits" ? "products" : "services", status: "answered", source: "client", at },
    offer: { value: `${client.metier} : ${client.produits.join(", ")}`, status: "answered", source: "client", at },
    ...reponsesFacultatives(client, at),
  } as never;
  if (process.env.MODE === "fildor" && (!x.identities?.list?.length || !(x.identities.list[0] as { fonts?: unknown }).fonts)) {
    // Identité minimale, de la même forme que celle des essais (enregistrerLeParcours) : le nom, des couleurs neutres
    // et les polices par défaut du Studio, sans logo ni planche (aucun visuel inventé).
    const identite = {
      key: "A", name: client.nom, nameStyle: "", nameWhy: "", nameAnchor: "", nameTest: "", nameExpression: "", nameCandidates: [],
      slogan: "", sloganTone: "", promise: "", territory: "", ground: "blanc",
      palette: { dark: "#1C2A24", primary: "#1C2A24", secondary: "#E8E4DC", accent: "#1C2A24", light: "#F9F8F4" }, paletteFamily: "",
      fonts: { heading: "inter_n7", body: "inter_n4" }, fontStyle: "", tone: { adjectives: [], avoid: [] }, logoStyle: "lettrage", logoIdea: "", why: "",
      board: { idea: { belief: "", confession: "", confessionSupport: 0, enemy: "", proof: "", cost: "" }, nameCheck: "non_verifie", lines: [], toProve: [],
        voice: { sliders: [], thisNotThat: [], houseWords: [], bannedWords: [] }, signs: [],
        wordmark: { case: "asis", tracking: 0, align: "gauche", dot: false, symbolPlace: "gauche" }, object: { kind: "carte", front: [client.nom], back: [] }, images: {} },
    };
    x.identities = { list: [identite], issues: [], comparison: "", at, round: 1 } as never;
    x.identityChoice = { key: "A", mix: {}, at } as never;
  }
  setStep(x, 0, "done"); setStep(x, 1, "done"); setStep(x, 2, "done"); setStep(x, 3, "done");
});
run("UPDATE jobs SET status='cancelled', locked_by=NULL, locked_until=NULL WHERE status IN ('queued','running','paused')");
const email = one<{ email: string }>("SELECT email FROM users WHERE id=?", userId)!.email;
console.log(JSON.stringify({ projectId, conversationId: cid, email, enAttente: one<{ n: number }>("SELECT count(*) n FROM jobs WHERE status IN ('queued','running','paused','blocked')")!.n }));
