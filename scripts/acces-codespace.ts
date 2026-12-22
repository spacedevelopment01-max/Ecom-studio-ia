/**
 * Initialisation volontaire depuis le terminal du propriétaire sur une base locale vide.
 * Aucun mot de passe dans les arguments, dans les journaux ou dans un fichier de configuration.
 * Les comptes se connectent ensuite par le formulaire et les sessions ordinaires du Studio.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

async function setup() {
  const { stdin, stdout, env } = process;
  if (!stdin.isTTY || !stdout.isTTY || env.CODESPACES !== "true" || !env.CODESPACE_NAME || !/^[a-z0-9-]+$/.test(env.CODESPACE_NAME) ||
      execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim() !== "codex/sina-ciel-parcours") {
    throw new Error("Cette commande est réservée au terminal privé du Codespace de la branche d’essai.");
  }
  for (const f of [".env.local", ".env"]) if (fs.existsSync(f)) process.loadEnvFile(f);
  if (env.DATABASE_FILE || path.resolve(env.DATA_DIR || "data") !== path.resolve("data") ||
      !fs.existsSync("data/studio.db") || fs.realpathSync("data/studio.db") !== path.resolve("data/studio.db")) {
    throw new Error("Seule la base locale créée par npm run setup est acceptée.");
  }
  const { approveBrowser, emptyStudio, initializeStudio, localStudioDatabase, privateClient: client, privateAdmin: admin } =
    await import("../src/lib/codespace-access");
  if (!localStudioDatabase() || !emptyStudio()) {
    throw new Error("Le Studio contient déjà des données. Utilise tes accès habituels. Aucun compte modifié.");
  }
  const origin = `https://${env.CODESPACE_NAME}-3000.app.github.dev`;
  if (process.argv.length > 2) {
    if (process.argv.length !== 4 || process.argv[2] !== "navigateur") throw new Error("Utilise la commande affichée par le Studio.");
    if (env.ADMIN_EMAIL?.trim() || (await import("../src/lib/mail")).mailConfigured()) {
      throw new Error("Utilise le parcours d'inscription par e-mail de cette installation.");
    }
    approveBrowser(origin, process.argv[3]);
    console.log("Navigateur autorisé pour une heure. Reviens au Studio pour choisir tes mots de passe. Aucun compte créé pour le moment.");
    return;
  }
  console.log("Installation privée sans envoi de mail. Tu vas choisir deux mots de passe différents.");
  console.log("Le compte client aura un forfait Dominer manuel pour un projet, sans paiement Stripe.");
  console.log("Les générations avec tes clés API restent facturables. Ctrl+C pour annuler avant de valider.");
  const output = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const reader = createInterface({ input: stdin, output, terminal: true, historySize: 0 });
  reader.on("SIGINT", () => reader.close());
  async function password(email: string) {
    stdout.write(`Mot de passe de ${email} (12 caractères minimum, saisie masquée) — `);
    const value = await reader.question("");
    stdout.write("\nConfirme le mot de passe — ");
    const confirmation = await reader.question("");
    stdout.write("\n");
    if (value !== confirmation || value.trim().length < 12 || Buffer.byteLength(value) > 72) {
      throw new Error("Saisies différentes ou longueur invalide (12 caractères minimum, 72 octets maximum). Aucun compte créé.");
    }
    return value;
  }
  try {
    const clientPassword = await password(client);
    const adminPassword = await password(admin);
    if (clientPassword === adminPassword) throw new Error("Choisis deux mots de passe distincts. Aucun compte créé.");
    if (!await initializeStudio(clientPassword, adminPassword, { via: "terminal" })) {
      throw new Error("Le Studio contient déjà des données. Aucun compte modifié.");
    }
    console.log(`Accès créés. Connecte-toi avec ${admin} sur ${origin}/admin pour vérifier les fournisseurs et les tarifs.`);
    console.log(`Déconnecte-toi puis utilise ${client} sur ${origin}/accueil-ciel?essai=1 pour créer ton projet.`);
  } finally {
    reader.close();
  }
}

setup().catch((err) => {
  console.error(err instanceof Error ? err.message : "Initialisation interrompue.");
  process.exitCode = 1;
});
