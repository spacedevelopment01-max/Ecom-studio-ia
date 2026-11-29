/**
 * REJEU DES DEUX VÉRIFICATIONS DES ANGLES V2 sur les dossiers déjà payés (studio privé d'essai, jamais déployé). La chaîne
 * du Studio ne sait pas rejouer seulement les vérifications : celle de l'étude ne repart que si le dossier n'en a pas, la
 * création repartirait en nouveau dépôt payant, et l'étude gardée avant la correction des sources a `sources = []`.
 *
 * Pour chaque client (son projet trouvé dans la base DATA_DIR, par son nom ou son identifiant : CLIENT=havane ; plusieurs
 * séparés par des virgules ; sans CLIENT, ou CLIENT=tous : tous les projets qui ont un dossier des angles v2, à la suite) :
 *  1. la réponse de recherche gardée (`etude.reponseId`) est RELUE, une seule lecture (GET) avec
 *     include[]=web_search_call.action.sources : aucune réservation ni aucun usage compté par le Studio, aucun dépôt ; l'étude
 *     et ses sources sont refaites par le code de la recherche. Sans identifiant, ou lecture refusée (404 : la chaîne efface
 *     la copie du fournisseur après chaque réponse gardée), c'est dit et le rejeu continue sans les sources ;
 *  2. la vérification de l'étude, en affirmations simples, par le vrai code (celui de la chaîne) ;
 *  3. la vérification des stratégies sur le texte de création déjà gardé (le dernier tour, ou TOUR=<n>), sans rien recréer
 *     ni redéposer chez le modèle de la création ;
 *  4. le rangement : nouvelle vérification et nouvelles conditions dans le dossier du projet et sur les cartes du fil ; dans
 *     <dossier de l'essai>/<client>/ : dossier.avant-rejeu.json (l'ancien, jamais écrasé), dossier.json (le nouveau),
 *     rejeu-<n>.etat.json (l'état, pour reprendre), rapport-rejeu-<n>.txt ; et <dossier de l'essai>/rapport-rejeu-<n>.txt.
 *
 * Le garde-fou de l'essai est allumé avec PLAFOND_ESSAI_EUR (obligatoire) : tout appel dont le pire cas dépasserait ce qui
 * reste est refusé avant de partir. Un appel au résultat incertain n'est jamais relancé : le rejeu s'arrête (code 2) et la
 * même commande le refuse ensuite ; REJEU=<n+1> (par défaut 1) seulement après avoir vérifié la consommation chez le
 * fournisseur. Les appels payés gardent leur clé : relancer la même commande après un arrêt au plafond ne les repaie pas.
 *
 * Usage (depuis la racine du dépôt ; clé Anthropic par STUDIO_ANTHROPIC_KEY dans les réglages de l'environnement, jamais
 * dans le code ni dans la commande) :
 *   NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt DATA_DIR=<base du studio d'essai> CLIENT=havane \
 *     PLAFOND_ESSAI_EUR=0,50 node_modules/.bin/tsx scripts/syna-recette/rejeu-angles-v2-verifications.mts data/essai-angles
 * Devis seul, sans aucun appel : DEVIS_SEULEMENT=1 DATA_DIR=… [CLIENT=…] node_modules/.bin/tsx scripts/syna-recette/rejeu-angles-v2-verifications.mts
 */
import fs from "node:fs";
import path from "node:path";

{
  const devisSeul = process.env.DEVIS_SEULEMENT === "1";
  if (!process.env.DATA_DIR) { console.error("DATA_DIR manquant (dossier du Studio privé d'essai)."); process.exit(1); }
  const dir = path.resolve(process.env.DATA_DIR);
  if (!devisSeul && !fs.existsSync(path.join(dir, "studio.db"))) { console.error(`Aucune base du Studio dans ${dir} (studio.db) : rien n'est lancé.`); process.exit(1); }
  fs.mkdirSync(dir, { recursive: true });
  const { randomBytes } = await import("node:crypto");
  const secretFile = path.join(dir, "app-secret.txt");
  if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, randomBytes(32).toString("hex"));
  Object.assign(process.env, { DATA_DIR: dir, APP_SECRET: fs.readFileSync(secretFile, "utf8").trim(), OPENAI_API_KEY: "sk-proxy-injected", DASHSCOPE_API_KEY: "sk-proxy-injected", FAL_KEY: "proxy-injected", ANTHROPIC_API_KEY: "", GOOGLE_API_KEY: "" });
  const { appliquerTarifsVerifies } = await import("./tarifs-verifies");
  await appliquerTarifsVerifies();
  const R = await import("./rejeu-angles-v2-verifications-outil");
  const { avisDuPlafond, plafondLu } = await import("./plafond-des-essais");

  if (devisSeul) {
    // Aucun appel : la base est seulement lue pour compter les clients (deux par défaut si elle n'en a pas).
    let n = 2;
    try { const cs = await R.clientsDuRejeu(process.env.CLIENT); n = cs.length; console.log(`Clients trouvés : ${cs.map((c) => `${c.nom} (${c.projectId})`).join(", ")}`); }
    catch (e) { console.log(`${(e as Error).message} — devis compté pour ${n} clients.`); }
    console.log(R.devisEnTexte(await R.devisDuRejeu(n)).join("\n"));
    process.exit(0);
  }

  const sortieArg = process.argv[2] ?? process.env.SORTIE;
  if (!sortieArg) { console.error("Dossier de l'essai manquant (premier paramètre, par exemple data/essai-angles : chaque client y a son dossier)."); process.exit(1); }
  if (!process.env.PLAFOND_ESSAI_EUR) { console.error("PLAFOND_ESSAI_EUR manquant : rien n'est lancé."); process.exit(1); }
  const plafond = plafondLu(process.env.PLAFOND_ESSAI_EUR);
  if (plafond == null) { console.error("PLAFOND_ESSAI_EUR illisible : rien n'est lancé."); process.exit(1); }
  const tour = process.env.TOUR ? Number(process.env.TOUR) : undefined;
  if (tour != null && !(Number.isInteger(tour) && tour > 0)) { console.error("TOUR illisible (un numéro de tour, par exemple 1) : rien n'est lancé."); process.exit(1); }
  const rejeu = process.env.REJEU ? Number(process.env.REJEU) : 1;
  let clients: Awaited<ReturnType<typeof R.clientsDuRejeu>>;
  try { clients = await R.clientsDuRejeu(process.env.CLIENT); } catch (e) { console.error((e as Error).message); process.exit(1); }
  const devis = await R.devisDuRejeu(clients.length);
  console.log(`Clients : ${clients.map((c) => `${c.nom} (${c.projectId})`).join(", ")}`);
  console.log(R.devisEnTexte(devis).join("\n"));
  const avis = avisDuPlafond(plafond, { plafondMinimalMicro: devis.maxMicro, probableMicro: devis.probableMicro });
  if (avis) console.log(avis);
  if (process.env.STUDIO_ANTHROPIC_KEY) {
    const { setSetting } = await import("../../src/lib/settings");
    setSetting("provider.anthropic.apiKey", process.env.STUDIO_ANTHROPIC_KEY.trim(), true);
  } else { console.error("STUDIO_ANTHROPIC_KEY absente : les vérifications ne peuvent pas être faites. Rien n'est lancé."); process.exit(1); }
  const sortie = path.resolve(sortieArg);
  try {
    const r = await R.rejeuDesVerifications({ clients, sortie, plafondEuros: process.env.PLAFOND_ESSAI_EUR, rejeu, tour });
    for (const c of r.clients) console.log(`${c.client.nom} : ${c.arret ? `ARRÊT : ${c.arret}` : c.dejaFait ? "déjà fait, rien relancé" : "fini et rangé"} — relecture : ${c.relecture || "non faite"} — dépense ${R.euros(c.depenseMicro)}`);
    console.log(`Dépense comptée par le Studio : ${R.euros(r.depenseMicro)}. Rapport : ${path.join(sortie, `rapport-rejeu-${rejeu}.txt`)}`);
    if (r.arret) { console.log(`Arrêt : ${r.arret}`); if (r.arretPropre) console.log(r.arretPropre.join("\n")); process.exit(2); }
  } catch (e) { console.error((e as Error).message); process.exit(1); }
  process.exit(0);
}
