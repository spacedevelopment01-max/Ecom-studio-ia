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
import bcrypt from "bcryptjs";

async function setup() {
  const { stdin, stdout, env } = process;
  if (!stdin.isTTY || !stdout.isTTY || env.CODESPACES !== "true" || !env.CODESPACE_NAME ||
      execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim() !== "codex/sina-ciel-parcours") {
    throw new Error("Cette commande est réservée au terminal privé du Codespace de la branche d’essai.");
  }
  for (const f of [".env.local", ".env"]) if (fs.existsSync(f)) process.loadEnvFile(f);
  if (env.DATABASE_FILE || path.resolve(env.DATA_DIR || "data") !== path.resolve("data") ||
      !fs.existsSync("data/studio.db") || fs.realpathSync("data/studio.db") !== path.resolve("data/studio.db")) {
    throw new Error("Seule la base locale créée par npm run setup est acceptée.");
  }
  const { id, now, one, run, tx } = await import("../src/lib/db");
  const { createSubscription } = await import("../src/lib/project-subscriptions");
  function checkEmpty() {
    if (one("SELECT 1 FROM users LIMIT 1") || one("SELECT 1 FROM pending_registrations LIMIT 1") ||
        one("SELECT 1 FROM settings WHERE key != 'billing.v2.migrated' LIMIT 1") || one("SELECT 1 FROM projects LIMIT 1")) {
      throw new Error("Le Studio contient déjà des données. Utilise tes accès habituels. Aucun compte modifié.");
    }
  }
  checkEmpty();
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
  const client = "client@studio.test";
  const admin = "admin@studio.test";
  try {
    const clientPassword = await password(client);
    const adminPassword = await password(admin);
    if (clientPassword === adminPassword) throw new Error("Choisis deux mots de passe distincts. Aucun compte créé.");
    const clientHash = await bcrypt.hash(clientPassword, 11);
    const adminHash = await bcrypt.hash(adminPassword, 11);
    tx(() => {
      checkEmpty();
      const insert = "INSERT INTO users (id,email,name,password_hash,role,created_at) VALUES (?,?,?,?,?,?)";
      const uid = id();
      run(insert, uid, client, "Client", clientHash, "client", now());
      run(insert, id(), admin, "Administration", adminHash, "admin", now());
      createSubscription(uid, { plan: "dominer", status: "manual", source: "admin" });
    });
    const origin = `https://${env.CODESPACE_NAME}-3000.app.github.dev`;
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
