/**
 * Parler à SINA (24 décembre 2026, la chasse aux réglages qui se défont et aux boutons sans effet). Ce qu'il lui écrit lui arrive, l'attend s'il n'est pas parti, et
 * ne se prend jamais pour un réglage ; ce qu'il retire est vraiment retiré ; une demande annulée ou en pause depuis le suivi le dit. Aucun appel réel.
 */
import fs from "node:fs";
import sharp from "sharp";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { dit, fournisseur } from "./sina-cerveau-fournisseur";
import { parseSynaUiCommand } from "@/lib/syna-ui/ui-commands";

process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "anthropic" ? "sk-ant-essai-0000000000" : null) }));
const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));

const ecran = (f: string) => fs.readFileSync(`src/components/studio/${f}`, "utf8");

describe("ce qu'il dit à SINA n'est pas un réglage d'affichage", () => {
  it.each(["Un canapé confortable", "Je suis à côté de Lyon", "J'ai une serre", "Une serre", "Un studio confortable", "Un grand écran", "Le fond sombre", "Mets-le à côté", "Je suis en mode sombre", "Agrandis le site", "Plus grand", "Affiche l'aperçu sur téléphone"])("« %s » part à SINA", (texte) => {
    expect(parseSynaUiCommand(texte, { avecSina: true })).toBeNull();
    expect(parseSynaUiCommand(texte)).toBeNull();
  });
  it.each(["Sombre", "Clair", "Encre", "Nuit", "Confortable", "Compact", "À côté", "Dark", "Light", "Texte plus grand", "Plus compact", "Agrandis", "Passe en sombre", "Le thème sombre", "SINA, plus compact"])("« %s », quand elle est là, est peut-être sa réponse : elle la reçoit", (texte) => {
    expect(parseSynaUiCommand(texte, { avecSina: true })).toBeNull();
  });
  it.each([["Grand écran", { mode: "plein" }], ["SINA à côté", { mode: "encre" }], ["Mode sombre", { appearance: "dark" }], ["SINA, passe en mode clair s'il te plaît", { appearance: "light" }], ["Comme l'appareil", { appearance: "auto" }], ["Passe le studio en sombre", { appearance: "dark" }], ["Rends l'affichage un peu plus compact", { density: "compact" }], ["Mets le texte de l'interface plus grand", { textSize: "large" }], ["Replie SINA", { panel: "collapsed" }], ["Ouvre la conversation", { panel: "pinned" }]])("« %s » nomme l'affichage : il change", (texte, patch) => {
    expect(parseSynaUiCommand(texte, { avecSina: true })).toMatchObject({ kind: "set", patch });
  });
  it("les boutons proposés par une commande incomplète sont compris à leur tour", () => {
    for (const x of ["change l'affichage", "agrandis"]) { const c = parseSynaUiCommand(x); expect(c?.kind).toBe("ask"); if (c?.kind === "ask") for (const o of c.options) expect(parseSynaUiCommand(o.command, { avecSina: true })?.kind, o.command).toMatch(/set|width/); }
  });
  it("un bouton, une idée ou un choix de réponse part toujours, sans passer par les commandes", () => {
    expect(ecran("syna-thread.tsx")).toContain("const fait = message || files.length ? null : commande(body);");
    expect(ecran("syna-command.tsx")).toContain("parseSynaUiCommand(texte, { avecSina })");
  });
});

describe("la conversation tient", async () => {
  const { all, json, one, run } = await import("@/lib/db"), { runWithLang } = await import("@/lib/i18n-server"), { sha256 } = await import("@/lib/secrets");
  const { account, project } = await import("./conversation209-fixtures"), { threadFor } = await import("@/lib/syna-agent/thread");
  const { pouls, runAgent, stopRun, submitMessage, threadView } = await import("@/lib/syna-agent/loop"), { getRun } = await import("@/lib/syna-agent/store");
  const { cancelJob, enqueue, getJob, pauseJob, resumeJob } = await import("@/lib/jobs"), { attachmentsOf, retirerPiece, saveAttachment } = await import("@/lib/syna-agent/attachments"), { getAsset } = await import("@/lib/library");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const depart = async () => { const user = await account(), pid = project(user) as string; return { user, pid, cid: threadFor(user, pid) }; };
  let n = 0;
  const dire = (user: never, cid: string, text: string, attachmentIds?: string[]) => submitMessage(user, cid, { requestId: `cadre-${++n}`, text, attachmentIds });
  const evenements = (cid: string) => all<{ c: string }>("SELECT content_json c FROM syna_messages WHERE conversation_id=? AND role='event' ORDER BY seq", cid).map((x) => json<{ kind: string; message?: string; running?: number }>(x.c, { kind: "" }));

  it("annulée depuis le suivi des tâches : elle se referme, et le message d'après ouvre une nouvelle demande", async () => {
    const { user, cid } = await depart(), r = await fr(() => dire(user as never, cid, "Prépare un devis."));
    expect(pouls(user, cid).fait).toMatch(/réfléchit/);
    cancelJob(r.job_id!);
    // L'écran relit : plus rien n'est « en cours », et le fil le dit une seule fois.
    expect(await fr(() => pouls(user, cid))).toMatchObject({ run: null, status: null });
    expect(await fr(() => threadView(user, cid))).toMatchObject({ run: { id: r.id, status: "cancelled" }, background: false });
    expect(evenements(cid)).toEqual([{ kind: "stopped" }]);
    const suite = await fr(() => dire(user as never, cid, "Et maintenant ?"));
    expect(suite.id).not.toBe(r.id);
    expect(suite.status).toBe("queued");
  });

  it("écrire sans que l'écran ait relu : le message ne rejoint jamais une demande morte", async () => {
    const { user, cid } = await depart(), r = await fr(() => dire(user as never, cid, "Un."));
    cancelJob(r.job_id!);
    expect((await fr(() => dire(user as never, cid, "Deux."))).id).not.toBe(r.id);
  });

  it("annulée pendant qu'elle réfléchit : sa réponse ne s'affiche plus", async () => {
    const { user, cid } = await depart(), r = await fr(() => dire(user as never, cid, "Bonjour."));
    const f = fournisseur([() => { cancelJob(r.job_id!); threadView(user, cid); return [dit("Trop tard.")]; }]);
    await fr(() => runAgent(r.id, r.job_id!, { natif: f.penser }));
    expect(getRun(r.id)!.status).toBe("cancelled");
    expect(all("SELECT 1 FROM syna_messages WHERE conversation_id=? AND role='assistant'", cid)).toHaveLength(0);
  });

  it("sa tâche n'a pas survécu : elle s'arrête et dit pourquoi, au lieu de « réfléchir » pour toujours", async () => {
    const { user, cid } = await depart(), r = await fr(() => dire(user as never, cid, "Bonjour."));
    run("UPDATE jobs SET status='failed', error='boom', message=? WHERE id=?", "Le Studio s'est arrêté en route. Rien n'est perdu.", r.job_id!);
    run("UPDATE syna_runs SET status='running' WHERE id=?", r.id);
    expect((await fr(() => threadView(user, cid))).run).toMatchObject({ status: "failed" });
    expect(evenements(cid)).toEqual([{ kind: "error", message: "Le Studio s'est arrêté en route. Rien n'est perdu." }]);
  });

  it("en pause depuis le suivi : elle le dit, puis reprend ; une création en pause le dit aussi", async () => {
    const { user, pid, cid } = await depart(), r = await fr(() => dire(user as never, cid, "Bonjour."));
    pauseJob(r.job_id!);
    expect((await fr(() => pouls(user, cid))).fait).toMatch(/^En pause\..*« Reprendre »/);
    expect((await fr(() => threadView(user, cid))).run!.fait).toMatch(/^En pause/);
    resumeJob(r.job_id!);
    expect((await fr(() => pouls(user, cid))).fait).toMatch(/réfléchit/);
    // Elle attend une création : c'est la création qui est en pause.
    const creation = enqueue({ userId: (user as { id: string }).id, projectId: pid, type: "syna.image", label: "Ton image", payload: {} });
    run("UPDATE syna_runs SET status='waiting_jobs', waiting_jobs=? WHERE id=?", JSON.stringify([creation.id]), r.id);
    expect(threadView(user, cid)).toMatchObject({ background: true, pause: false });
    pauseJob(creation.id);
    expect(threadView(user, cid)).toMatchObject({ background: true, pause: true });
    expect(ecran("syna-thread.tsx")).toContain("Ta création est en pause.");
  });

  it("« Reprendre » et « Annuler » dans le suivi répondent à sa question « je continue ? » : la carte se referme, et elle suit la tâche", async () => {
    const { user, pid, cid } = await depart(), r = await fr(() => dire(user as never, cid, "Vas-y, crée ma marque.")), { mettreEnAttenteDAccord } = await import("@/lib/jobs");
    jar.token = `suivi-${cid}`;
    run("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?,?,?,?)", sha256(jar.token), (user as { id: string }).id, Date.now() + 3600_000, Date.now());
    const jid = enqueue({ userId: (user as { id: string }).id, projectId: pid, type: "syna.brand", label: "Ta marque", payload: { projectId: pid, annonceMicro: 1_000_000 } }).id, muette = { reason: async () => { throw new Error("aucune réflexion attendue"); } };
    const tache = await import("@/app/api/jobs/[jid]/route"), toutes = await import("@/app/api/projects/[id]/pause/route"), poste = (corps: unknown) => new Request("http://x/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    run("UPDATE syna_runs SET status='waiting_jobs', waiting_jobs=? WHERE id=?", JSON.stringify([jid]), r.id);
    // Elle s'arrête avant de dépasser ce qu'elle avait annoncé, et pose sa question.
    const demander = async () => { mettreEnAttenteDAccord(jid, { depenseMicro: 1_900_000, annonceMicro: 1_000_000 }); await fr(() => runAgent(r.id, getRun(r.id)!.job_id!, muette as never)); expect(getRun(r.id)!.status).toBe("waiting_confirmation"); };
    const suivie = async () => { expect(getJob(jid)!.status).toBe("queued"); expect(threadView(user, cid).run).toMatchObject({ status: "queued" }); await fr(() => runAgent(r.id, getRun(r.id)!.job_id!, muette as never)); expect(getRun(r.id)!).toMatchObject({ status: "waiting_jobs", waiting_jobs: JSON.stringify([jid]), pending_json: null }); };
    await demander();
    expect((await tache.POST(poste({ action: "resume" }), { params: Promise.resolve({ jid }) })).status).toBe(200);
    await suivie();
    await demander();
    expect((await toutes.POST(poste({ action: "resume" }), { params: Promise.resolve({ id: pid }) } as never)).status).toBe(200);
    await suivie();
    // Mettre en pause une autre fois ne répond à rien ; annuler vaut non.
    await demander();
    expect((await toutes.POST(poste({ action: "pause" }), { params: Promise.resolve({ id: pid }) } as never)).status).toBe(200);
    expect(getRun(r.id)!.status).toBe("waiting_confirmation");
    expect((await tache.POST(poste({ action: "cancel" }), { params: Promise.resolve({ jid }) })).status).toBe(200);
    expect(evenements(cid).map((e) => e.kind).filter((k) => k === "approved" || k === "declined")).toEqual(["approved", "approved", "declined"]);
    expect(getRun(r.id)!.status).toBe("queued");
    expect(getJob(jid)!.status).toBe("cancelled");
  });

  it("« Arrêter » pendant une pause retire aussi sa tâche du suivi", async () => {
    const { user, cid } = await depart(), r = await fr(() => dire(user as never, cid, "Bonjour."));
    pauseJob(r.job_id!); await fr(() => stopRun(user, cid));
    expect(getRun(r.id)!.status).toBe("cancelled");
    expect(getJob(r.job_id!)!.status).toBe("cancelled");
  });

  const photo = async () => ({ name: "photo.png", type: "image/png", data: await sharp({ create: { width: 80, height: 60, channels: 3, background: "#a56" } }).png().toBuffer() });
  it("« Retirer » une photo avant l'envoi : SINA ne s'en sert plus, et elle quitte ses fichiers", async () => {
    const { user, cid } = await depart(), a = await fr(async () => saveAttachment(user, cid, await photo()));
    expect(getAsset(a.assetId!)!.deleted_at).toBeNull();
    await fr(() => retirerPiece(user, cid, a.id));
    expect(attachmentsOf(cid)).toEqual([]);
    expect(getAsset(a.assetId!)!.deleted_at).toBeGreaterThan(0);
    expect(fs.existsSync(a.path)).toBe(false);
  });
  it("partie dans un message, elle y reste ; posée ailleurs entre-temps, elle reste dans ses fichiers ; jamais celle d'un autre compte", async () => {
    const { user, pid, cid } = await depart(), envoyee = await fr(async () => saveAttachment(user, cid, await photo())), posee = await fr(async () => saveAttachment(user, cid, await photo()));
    await fr(() => dire(user as never, cid, "Voici ma photo.", [envoyee.id]));
    await fr(() => retirerPiece(user, cid, envoyee.id));
    expect(attachmentsOf(cid).map((x) => x.id)).toContain(envoyee.id);
    run("INSERT INTO asset_usages (asset_id, target_type, target_id, label, created_at) VALUES (?,?,?,?,?)", posee.assetId, "brand", pid, "Marque", Date.now());
    const autre = await depart();
    await expect(fr(() => retirerPiece(autre.user, cid, posee.id))).rejects.toMatchObject({ status: 404 });
    // Par l'adresse que l'écran appelle.
    const { DELETE } = await import("@/app/api/syna/[cid]/attachments/route"); jar.token = `cadre-${cid}`;
    run("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?,?,?,?)", sha256(jar.token), (user as { id: string }).id, Date.now() + 3600_000, Date.now());
    const rep = await DELETE(new Request("http://x/api", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: posee.id }) }), { params: Promise.resolve({ cid }) } as never);
    expect(rep.status).toBe(200);
    expect(attachmentsOf(cid).map((x) => x.id)).toEqual([envoyee.id]);
    expect(getAsset(posee.assetId!)!.deleted_at).toBeNull();
    expect(one("SELECT 1 FROM syna_attachments WHERE id=?", posee.id)).toBeUndefined();
  });
});

describe("rien ne se perd et rien n'échoue en silence, à l'écran", () => {
  const fil = ecran("syna-thread.tsx"), saisie = ecran("sina-conversation.tsx"), cadre = ecran("syna-shell.tsx");
  it("son message commencé et ses fichiers l'attendent, dans la conversation comme dans la barre du bas", () => {
    expect(fil).toMatch(/useBrouillon\(`sina:\$\{fil\}`, \{ depart: fil \? "" : null, valeur: \{ text, files, trous \}/);
    expect(cadre).toMatch(/useBrouillon\(`barre:\$\{projectId\}`/);
    // La barre s'efface : son texte passe dans la conversation, jamais caché avec elle.
    expect(cadre).toMatch(/barreAvant\.current && !barreEnBas && agentUi && cmdValue\.trim\(\)\) \{ offer\(\{ projectId, text: cmdValue\.trim\(\) \}\)/);
    expect(fil).toMatch(/if \(!parti\) attendre\(\)/);
  });
  it("une relecture manquée se refait : « Ta création se prépare… » ne reste plus affiché pour toujours", () => {
    expect(fil).toMatch(/\.catch\(\(\) => \{ manquees\.current\+\+; setV\(\(x\) => x && \{ \.\.\.x \}\); \}\)/);
  });
  it("ce qu'il lui a dit depuis son téléphone se lit sur l'ordinateur resté ouvert : la conversation se relit à la fin d'une tâche, comme les autres écrans", () => {
    expect(fil).toContain("useRelecture(() => void load().catch(() => undefined), /\\/tache-finie$/);");
    // La brique commune relit aussi quand un autre écran a parlé à SINA.
    expect(ecran("publications-commun.tsx")).toContain('window.addEventListener("syna:refresh", agent)');
  });
  it("arrêt, accord, ouverture et envoi d'un fichier : un refus se lit", () => {
    expect(fil).toContain("SINA n'a pas pu être arrêtée.");
    expect(fil).toMatch(/\/decision`[\s\S]{0,140}setError\(e\.message\); await load\(\)/);
    expect(fil).toMatch(/error && <> <button[\s\S]{0,220}Réessayer/);
    expect(fil).toMatch(/refus\.push\(`« \$\{f\.name\} » : \$\{e\.message\}`\)/);
    expect(fil).toContain("fichiers au plus : envoie d'abord ceux-ci, puis les autres.");
    expect(fil).toContain('"Ajoute un mot pour me dire quoi en faire."');
  });
  it("le nombre de fichiers permis à l'écran est celui que la demande accepte", () => {
    const n = Number(/const PIECES = (\d+);/.exec(fil)![1]);
    for (const r of ["route.ts", "mission/route.ts"]) expect(fs.readFileSync(`src/app/api/syna/[cid]/${r}`, "utf8")).toContain(`attachmentIds: z.array(z.string().max(40)).max(${n})`);
  });
  it("repliée puis rouverte, la zone où il écrit garde sa hauteur", () => {
    expect(saisie).toMatch(/if \(z\.scrollHeight\) z\.style\.height/);
    expect(saisie).toMatch(/new ResizeObserver\(\(\) => \{ if \(cadre\.clientWidth !== largeur\)/);
  });
  it("la carte de son site dit son état d'aujourd'hui, et une case de son calendrier refusée n'efface pas le calendrier", () => {
    expect(fil).toMatch(/<SiteCard projectId=\{v\.projectId\} card=\{tm\.content\.data\.customTheme\}/);
    expect(fil).toMatch(/if \(occupee\.current && !busy\) void reload\(\)/);
    expect(fil).toContain('if (!v) return err ? <p');
    expect(fil).toContain("if (!(await copier(i.copyText)))");
  });
  it("la carte des esquisses demande le nombre que le Studio accepte, et garde ses cases et sa phrase", async () => {
    const { auMoinsDEsquisses } = await import("@/lib/syna-agent/choix-esquisses"), { controleDuChoix } = await import("@/lib/syna-agent/logo-graphistes"), { EsquissesCards } = await import("@/components/studio/syna-thread");
    const carte = (max: number, n: number) => renderToStaticMarkup(createElement(EsquissesCards, { esquisses: { max, choix: [], logos: [], list: Array.from({ length: n }, (_, i) => ({ numero: i + 1, href: `/a/${i + 1}.png`, piste: "" })) }, busy: false, onChoose: () => undefined }));
    for (const [max, n] of [[2, 4], [3, 6], [4, 12], [1, 4], [3, 1]]) {
      const etat = { max, esquisses: Array.from({ length: n }, (_, i) => ({ numero: i + 1, assetId: `a${i}`, modele: "m", piste: "", tour: 1, recherche: 1, requestId: null })) }, auMoins = auMoinsDEsquisses(max, n);
      // Le bouton s'allume exactement quand le Studio accepte.
      expect(controleDuChoix(etat, etat.esquisses.slice(0, auMoins).map((e) => e.numero)), `${max}/${n}`).toBeNull();
      if (auMoins > 1) expect(controleDuChoix(etat, [1])).toMatch(/au moins deux/);
      expect(carte(max, n)).toContain(auMoins > 1 ? "Coche au moins deux esquisses" : "Coche une esquisse");
    }
    expect(fil).toContain("disabled={busy || sel.length < auMoins}");
    expect(fil).toMatch(/useBrouillon\(`esquisses:\$\{esquisses\.list\[0\]\?\.href \?\? ""\}`, \{ depart: choisies, valeur: \{ sel, phr \}/);
  });
  it("sa retouche d'un message préparé par SINA l'attend, tant que le message n'est pas parti et que SINA ne l'a pas réécrit", () => {
    expect(ecran("message-pret.tsx")).toContain("useBrouillon(`message:${message.id}`, { depart: message.texte, valeur: texte, modifie: !m.envoyeLe && texte !== insecables(message.texte), remettre: setTexte });");
  });
  it("une commande dite dans la conversation se confirme, et s'annule, là où le client se retrouve", () => {
    expect(cadre).toContain("confirmation={{ mot: cmdFeedback, dire: setCmdFeedback }}");
    // SINA ouverte au téléphone : une seule fois, dans la conversation.
    expect(ecran("syna-shell.css")).toContain(".syna-ui .ss-cmd-zone[data-sina-ouverte] .ss-cmd-feedback { display: none; }");
  });
  it("au téléphone, la bulle « Première visite ? » ne recouvre plus les boutons de SINA", () => {
    expect(ecran("syna-shell.css")).toMatch(/body:has\(\.syna-ui \.ss-panel\.is-overlay:not\(\[hidden\]\)\) \[data-tuto-nudge\] \{ visibility: hidden; \}/);
  });
});
