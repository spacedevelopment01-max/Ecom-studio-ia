/** Premier accès à une copie d'essai vide. Aucun droit n'est accordé par la simple visite du site. */
import { L } from "@/lib/i18n-server";
import { timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { DATA_DIR, db, id, now, one, run, tx } from "./db";
import { createSubscription } from "./project-subscriptions";
import { hmac, randomToken, sha256 } from "./secrets";

export const privateClient = "client@studio.test";
export const privateAdmin = "admin@studio.test";

export function localStudioDatabase() {
  const file = path.resolve("data", "studio.db");
  return !process.env.DATABASE_FILE && path.resolve(DATA_DIR) === path.dirname(file) &&
    fs.existsSync(file) && fs.realpathSync(file) === file && path.resolve(db().name) === file;
}

export function emptyStudio() {
  return !one("SELECT 1 FROM users LIMIT 1") && !one("SELECT 1 FROM pending_registrations LIMIT 1") &&
    !one("SELECT 1 FROM settings WHERE key != 'billing.v2.migrated' LIMIT 1") && !one("SELECT 1 FROM projects LIMIT 1");
}

export function validSetupPasswords(client: string, admin: string) {
  return client !== admin && [client, admin].every(p => p.trim().length >= 12 && Buffer.byteLength(p) <= 72);
}

// Le relais du Codespace peut réécrire ou omettre Origin. Vérifier en plus que le formulaire
// a été servi par cette installation. Cette signature ne remplace jamais l’accord du terminal.
export function setupFormProof(origin: string) {
  const challenge = String(now()) + "." + randomToken(16);
  return challenge + "." + hmac("studio-setup-form:" + origin + ":" + challenge);
}

export function validSetupForm(origin: string, proof: string) {
  if (!/^\d{13}\.[a-zA-Z0-9_-]{22}\.[a-f0-9]{64}$/.test(proof)) return false;
  const [stamp, nonce, signature] = proof.split(".");
  const age = now() - Number(stamp);
  const expected = hmac("studio-setup-form:" + origin + ":" + stamp + "." + nonce);
  return age >= 0 && age < 7200_000 && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

// Seule l'empreinte publique est affichée. La valeur aléatoire du cookie reste dans le navigateur.
export function browserFingerprint(origin: string, cookie: string) {
  return sha256("studio-first-access:" + origin + ":" + cookie).slice(0, 24);
}

function hasApprovalTable() {
  return !!one("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'codespace_first_access'");
}

// Seul le terminal du propriétaire écrit cette autorisation. Aucune migration sur les installations ordinaires.
export function approveBrowser(origin: string, fingerprint: string) {
  if (!/^[a-f0-9]{24}$/.test(fingerprint)) throw new Error(L("Ce navigateur n'est pas reconnu.", "This browser isn't recognized."));
  tx(() => {
    if (!localStudioDatabase() || !emptyStudio()) throw new Error("Cette installation ne peut plus être initialisée.");
    run("CREATE TABLE IF NOT EXISTS codespace_first_access (slot INTEGER PRIMARY KEY CHECK(slot=1), origin TEXT NOT NULL, fingerprint TEXT NOT NULL, expires_at INTEGER NOT NULL)");
    run("INSERT OR REPLACE INTO codespace_first_access VALUES (1, ?, ?, ?)", origin, fingerprint, now() + 3600_000);
  });
}

export function browserApproved(origin: string, fingerprint: string) {
  return hasApprovalTable() && !!one("SELECT 1 FROM codespace_first_access WHERE slot=1 AND origin=? AND fingerprint=? AND expires_at>?", origin, fingerprint, now());
}

type Access = { via: "terminal" } | { via: "browser"; origin: string; fingerprint: string };

export async function initializeStudio(client: string, admin: string, access: Access) {
  const eligible = () => localStudioDatabase() && emptyStudio() &&
    (access.via === "terminal" || browserApproved(access.origin, access.fingerprint));
  if (!validSetupPasswords(client, admin) || !eligible()) return null;
  const clientHash = await bcrypt.hash(client, 11);
  const adminHash = await bcrypt.hash(admin, 11);
  return tx(() => {
    // Une autre fenêtre, le terminal ou une expiration pendant bcrypt ne doivent jamais écraser des données.
    if (!eligible()) return null;
    const insert = "INSERT INTO users (id,email,name,password_hash,role,created_at) VALUES (?,?,?,?,?,?)";
    const uid = id();
    run(insert, uid, privateClient, "Client", clientHash, "client", now());
    run(insert, id(), privateAdmin, "Administration", adminHash, "admin", now());
    createSubscription(uid, { plan: "dominer", status: "manual", source: "admin" });
    if (hasApprovalTable()) run("DELETE FROM codespace_first_access");
    return uid;
  });
}
