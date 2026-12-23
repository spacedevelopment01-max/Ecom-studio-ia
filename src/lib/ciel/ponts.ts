/**
 * LES PONTS DE LUMIÈRE (23 décembre 2026) : deux clients du Studio qui travaillent ensemble relient leurs constellations. L'un crée
 * une invitation, un code court qu'il donne lui-même à son partenaire ; l'autre l'écrit depuis son projet. Chacun défait le lien
 * quand il veut.
 *
 * CE QUI SE VOIT, décidé ici et dans `ciel-commun.ts`. Avant l'accord : rien, le code ne dit pas de qui il vient. Après : chaque
 * partenaire voit le nom de l'autre, et seulement son nom (ni ses couleurs, ni son avancement si l'autre est fermé). Tous les autres :
 * un pont sans nom, et seulement si les DEUX projets sont ouverts aux visites. Un projet fermé a la promesse de n'être « qu'une
 * constellation sans nom » : un pont dirait avec qui il travaille.
 *
 * Le code sert une seule fois, pendant trois jours. La base n'en garde que l'empreinte et une copie chiffrée, pour le remontrer à son
 * propriétaire. Un pont est deux lignes, une par projet : aucune ne porte le numéro de l'autre, qui ne doit pas sortir avec
 * l'export des données d'un client.
 */
import { randomInt } from "node:crypto";
import { HttpError } from "../auth";
import { all, id as nouvelId, json, now, one, run, tx } from "../db";
import { L, runWithLang, userLang } from "../i18n-server";
import { notify } from "../projects";
import { rateTake } from "../rate-limit";
import { decrypt, encrypt, sha256 } from "../secrets";

/** Sans O ni 0, ni I ni 1 ni L : un code se dicte au téléphone. */
const SIGNES = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", LONGUEUR = 8;
export const VALABLE_MS = 3 * 86_400_000;
/** Au-delà, le ciel ne se lit plus. */
export const PONTS_MAX = 12;
/** Essais de codes par heure et par compte : personne ne devine un code. */
export const ESSAIS = { max: 10, windowMs: 3_600_000 };

const nu = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");
const empreinte = (code: string) => sha256(`pont:${nu(code)}`);
export const enDeux = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;
const aLui = (userId: string, projectId: string) => !!one("SELECT 1 FROM projects WHERE id=? AND user_id=? AND archived=0 AND hidden=0", projectId, userId);
const introuvable = () => new HttpError(404, L("Projet introuvable.", "Project not found."));
/** Le nom d'un projet pour son partenaire : celui de sa marque, sinon celui du projet. */
function nomDe(projectId: string): string {
  const p = one<{ name: string; brand_json: string | null }>("SELECT name, brand_json FROM projects WHERE id=?", projectId), marque = json<{ name?: unknown }>(p?.brand_json ?? "{}", {}).name;
  return typeof marque === "string" && marque.trim() ? marque.trim() : p?.name ?? "";
}

export type Pont = { pont: string; projet: string; autre: string; depuis: number };
/** Tous les ponts entiers : leurs deux projets existent, et ne sont ni supprimés ni masqués. */
export const lesPonts = (): Pont[] => all<Pont>(
  `SELECT x.pont, x.project_id projet, y.project_id autre, x.created_at depuis FROM ciel_ponts x JOIN ciel_ponts y ON y.pont=x.pont AND y.project_id>x.project_id
   JOIN projects a ON a.id=x.project_id AND a.archived=0 AND a.hidden=0 JOIN projects b ON b.id=y.project_id AND b.archived=0 AND b.hidden=0 ORDER BY x.created_at, x.pont`);
const duProjet = (projectId: string) => lesPonts().flatMap((p) => (p.projet === projectId ? [{ pont: p.pont, autre: p.autre, depuis: p.depuis }] : p.autre === projectId ? [{ pont: p.pont, autre: p.projet, depuis: p.depuis }] : []));

export type PartenairesDuProjet = { ponts: { pont: string; nom: string; depuis: number }[]; invitation: { code: string; expire: number } | null };
/** Ce que le propriétaire lit sous sa constellation : ses partenaires, et l'invitation qui attend encore. */
export function partenairesDuProjet(projectId: string, at = now()): PartenairesDuProjet {
  const i = one<{ code_secret: string; expire_at: number }>("SELECT code_secret, expire_at FROM ciel_invitations WHERE project_id=? AND utilisee_at IS NULL AND expire_at>? ORDER BY created_at DESC LIMIT 1", projectId, at), code = decrypt(i?.code_secret);
  return { ponts: duProjet(projectId).map((p) => ({ pont: p.pont, nom: nomDe(p.autre), depuis: p.depuis })), invitation: i && code ? { code: enDeux(code), expire: i.expire_at } : null };
}

/** Une invitation : une seule à la fois par projet, la nouvelle remplace celle qui attendait. */
export function inviter(userId: string, projectId: string, at = now()): { code: string; expire: number } {
  if (!aLui(userId, projectId)) throw introuvable();
  if (duProjet(projectId).length >= PONTS_MAX) throw new HttpError(409, L(`Ton projet a déjà ${PONTS_MAX} ponts : défais-en un avant d'en créer un autre.`, `Your project already has ${PONTS_MAX} bridges: remove one before adding another.`));
  return tx(() => {
    run("DELETE FROM ciel_invitations WHERE project_id=? AND utilisee_at IS NULL", projectId);
    // Les codes finis depuis un mois ne servent plus à personne ; ceux d'avant expliquent encore un refus.
    run("DELETE FROM ciel_invitations WHERE expire_at<?", at - 30 * 86_400_000);
    let code = "";
    do code = Array.from({ length: LONGUEUR }, () => SIGNES[randomInt(SIGNES.length)]).join(""); while (one("SELECT 1 FROM ciel_invitations WHERE code_hash=?", empreinte(code)));
    run("INSERT INTO ciel_invitations(id, project_id, code_hash, code_secret, expire_at, created_at) VALUES(?,?,?,?,?,?)", nouvelId(), projectId, empreinte(code), encrypt(code), at + VALABLE_MS, at);
    return { code: enDeux(code), expire: at + VALABLE_MS };
  });
}
export function annulerLInvitation(userId: string, projectId: string): void {
  if (!aLui(userId, projectId)) throw introuvable();
  run("DELETE FROM ciel_invitations WHERE project_id=? AND utilisee_at IS NULL", projectId);
}

const prevenir = (projectId: string, titre: () => string, texte: () => string) => {
  const u = one<{ user_id: string }>("SELECT user_id FROM projects WHERE id=?", projectId)?.user_id, lang = userLang(u);
  if (u) runWithLang({ ui: lang, content: lang }, () => notify(u, projectId, titre(), texte(), "info", "pilote"));
};

/** Il écrit le code de son partenaire : le pont s'allume dans les deux ciels. Chaque refus dit pourquoi, sans jamais dire de qui vient le code. */
export function accepter(userId: string, projectId: string, code: string, at = now()): { nom: string } {
  if (!aLui(userId, projectId)) throw introuvable();
  if (!rateTake([{ key: `ciel-pont:${userId}`, ...ESSAIS }])) throw new HttpError(429, L("Trop d'essais : attends une heure, puis demande le code exact à ton partenaire.", "Too many tries: wait an hour, then ask your partner for the exact code."));
  const inconnu = () => new HttpError(404, L("Ce code n'existe pas : vérifie ses huit signes avec ton partenaire.", "This code doesn't exist: check its eight characters with your partner."));
  if (nu(code).length !== LONGUEUR) throw inconnu();
  const fait = tx(() => {
    const i = one<{ id: string; project_id: string; expire_at: number; utilisee_at: number | null; user_id: string }>("SELECT i.id, i.project_id, i.expire_at, i.utilisee_at, p.user_id FROM ciel_invitations i JOIN projects p ON p.id=i.project_id AND p.archived=0 AND p.hidden=0 WHERE i.code_hash=?", empreinte(code));
    if (!i) throw inconnu();
    if (i.user_id === userId) throw new HttpError(409, L("Ce code est le tien : donne-le à ton partenaire, c'est lui qui l'écrit chez lui.", "This code is yours: give it to your partner, they enter it on their side."));
    if (i.utilisee_at) throw new HttpError(409, L("Ce code a déjà servi : demande à ton partenaire d'en créer un nouveau.", "This code has already been used: ask your partner to create a new one."));
    if (i.expire_at <= at) throw new HttpError(410, L("Ce code n'est plus valable : demande à ton partenaire d'en créer un nouveau.", "This code has expired: ask your partner to create a new one."));
    const siens = duProjet(projectId);
    if (siens.some((p) => p.autre === i.project_id)) throw new HttpError(409, L("Vos deux constellations sont déjà reliées.", "Your two constellations are already linked."));
    if (siens.length >= PONTS_MAX || duProjet(i.project_id).length >= PONTS_MAX) throw new HttpError(409, L(`Un projet a au plus ${PONTS_MAX} ponts : il faut en défaire un d'abord.`, `A project has at most ${PONTS_MAX} bridges: one must be removed first.`));
    const pont = nouvelId();
    run("UPDATE ciel_invitations SET utilisee_at=? WHERE id=?", at, i.id);
    for (const x of [projectId, i.project_id]) run("INSERT INTO ciel_ponts(pont, project_id, created_at) VALUES(?,?,?)", pont, x, at);
    return i.project_id;
  });
  prevenir(fait, () => L(`Un pont de lumière te relie à ${nomDe(projectId)}`, `A bridge of light links you to ${nomDe(projectId)}`), () => L("Ton partenaire a écrit ton code : vos deux constellations sont reliées dans le ciel. Chacun peut défaire ce pont quand il veut.", "Your partner entered your code: your two constellations are linked in the sky. Either of you can remove this bridge at any time."));
  return { nom: nomDe(fait) };
}

/** L'un ou l'autre défait le pont : il disparaît des deux ciels, et l'autre l'apprend simplement. */
export function defaire(userId: string, projectId: string, pont: string): void {
  if (!aLui(userId, projectId)) throw introuvable();
  const p = duProjet(projectId).find((x) => x.pont === pont);
  if (!p) throw new HttpError(404, L("Ce pont n'existe plus.", "This bridge no longer exists."));
  run("DELETE FROM ciel_ponts WHERE pont=?", pont);
  prevenir(p.autre, () => L(`Le pont avec ${nomDe(projectId)} est défait`, `The bridge with ${nomDe(projectId)} has been removed`), () => L("Vos deux constellations ne sont plus reliées dans le ciel. Rien d'autre ne change dans ton projet.", "Your two constellations are no longer linked in the sky. Nothing else changes in your project."));
}
