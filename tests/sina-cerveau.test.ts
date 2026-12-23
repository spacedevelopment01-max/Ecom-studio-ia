/**
 * LE NOUVEAU CERVEAU DE SINA (22 décembre 2026) : la conversation libre, avec de vrais outils et sa réflexion gardée d'un
 * pas à l'autre. Demande du propriétaire : « a la base sina est une ia de conversation donc tout ce qu'on lui demande elle
 * doit le comprendre et le faire ». Le modèle est joué par un faux fournisseur qui refuse toute demande mal formée
 * (`sina-cerveau-fournisseur.ts`). Aucun appel réel, aucune dépense.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { dit, fournisseur, geste, pense, prolonge, type Script } from "./sina-cerveau-fournisseur";

process.env.STUDIO_SYNA_AGENT = "1";
/** Une clé factice : le nouveau cerveau est le chemin normal dès qu'Anthropic est branché. Aucun appel réel ne part (faux fournisseur). */
const cle = vi.hoisted(() => ({ anthropic: true }));
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "anthropic" && cle.anthropic ? "sk-ant-essai-0000000000" : null) }));

describe("SINA — le nouveau cerveau", async () => {
  const { all, json, one } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  const { FilRefuse } = await import("@/lib/ai/llm");
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { decidePending, runAgent, stopRun, submitMessage, threadView } = await import("@/lib/syna-agent/loop");
  const { getRun } = await import("@/lib/syna-agent/store");
  const { etatDuFil, noterLEtatDuFil } = await import("@/lib/syna-agent/cerveau/fil");
  const { lireLeMessage } = await import("@/lib/syna-agent/cerveau/boucle");
  const { journeyOf, setStep, updateJourney } = await import("@/lib/syna-agent/journey");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  let n = 0;
  const lignes = (cid: string) => all<{ seq: number; role: string; content_json: string }>("SELECT seq,role,content_json FROM syna_messages WHERE conversation_id=? ORDER BY seq", cid).map((m) => ({ seq: m.seq, role: m.role, c: json<any>(m.content_json, {}) }));
  const vus = (user: any, cid: string) => threadView(user, cid).messages.filter((m: any) => m.role === "assistant" && (m.content.message || m.content.question)).map((m: any) => m.content);

  /** Un message du client, puis SINA jusqu'à ce qu'elle s'arrête (réponse, carte, création en cours). */
  const parler = (user: any, cid: string, texte: string, script: Script, o: { discussion?: boolean; mission?: boolean } = {}) => fr(async () => {
    const f = fournisseur(script), r = submitMessage(user, cid, { requestId: `cerveau-${++n}`, text: texte, ...o });
    await tourner(r.id, f);
    return { f, r: getRun(r.id)! };
  });
  const tourner = async (id: string, f: ReturnType<typeof fournisseur>) => {
    for (let i = 0; i < 6; i++) {
      const r = getRun(id)!;
      if (r.status !== "queued") return;
      await runAgent(id, r.job_id!, { natif: f.penser });
    }
  };
  const brouillon = async () => { const user = await account(); return { user, cid: threadFor(user, null) }; };
  const avecProjet = async () => { const user = await account(), pid = project(user), cid = threadFor(user, pid); return { user, pid, cid }; };

  afterEach(() => { setSetting("sina.cerveau", null); setSetting("sina.etapes_ouvertes", null); });

  it("on peut tout lui demander : une recette de cuisine reçoit une recette, avec ses mots à elle, sans être ramenée à une étape", async () => {
    const { user, cid } = await brouillon();
    const recette = "Pour ce soir, je te propose des crêpes.\n\n- 250 g de farine\n- 4 œufs\n- un demi-litre de lait\n\nMélange, laisse reposer une demi-heure, et c'est prêt. Tu es combien à table ?";
    const { f, r } = await parler(user, cid, "Dis, tu as une idée de repas pour ce soir ?", [[pense(), dit(recette)]]);
    // Un seul appel, aucune réécriture : ce qu'elle a écrit est ce qu'il lit.
    expect(f.appels).toHaveLength(1);
    expect(vus(user, cid).map((m) => m.message)).toEqual([recette]);
    expect(r.status).toBe("done");
    // Son message arrive tel quel, après l'état du projet.
    expect(f.dernier()).toContain("Dis, tu as une idée de repas pour ce soir ?");
    expect(f.lu()).toContain("Le cahier de l'étape en cours");
    expect(f.lu()).toContain("Faire connaissance");
  });

  it("sa réflexion est gardée d'un pas à l'autre, et ce qui est déjà parti ne change plus jamais", async () => {
    const { user, cid } = await brouillon();
    const a = pense(), noter = geste("fiche_noter", { notes: [{ genre: "aime", sujet: "ambiance", value: "le bois clair" }] });
    const { f } = await parler(user, cid, "J'adore le bois clair.", [[a, noter], [dit("C'est noté : le bois clair guidera tes images.")]]);
    expect(f.appels).toHaveLength(2);
    expect(prolonge(f.appels[0], f.appels[1])).toBe(true);
    // Le second envoi lui rend sa propre réponse, réflexion et signature comprises, puis le résultat de son geste.
    expect(f.appels[1].messages.at(-2)).toEqual({ role: "assistant", content: [a, noter] });
    expect((f.appels[1].messages.at(-1)!.content as any[])[0]).toMatchObject({ type: "tool_result", tool_use_id: noter.id });
    // Et au message suivant, le fil continue encore.
    const suite = await parler(user, cid, "Et le lin aussi.", [[dit("Le lin et le bois clair vont très bien ensemble.")]]);
    expect(prolonge(f.appels[1], suite.f.appels[0])).toBe(true);
    expect(lignes(cid).filter((m) => m.c.kind === "fil")).toHaveLength(1);
  });

  it("ses questions gardent leurs boutons, sans texte à trous ni bouton répété", async () => {
    expect(lireLeMessage("Je pars sur ce nom.\n\nTu le gardes ?\n<boutons>\n- Oui, on le garde\n2. Montre-m'en d'autres\nOui, on le garde\nOui, à [prix]\nPlutôt…\n</boutons>"))
      .toEqual({ message: "Je pars sur ce nom.", question: { text: "Tu le gardes ?", choices: ["Oui, on le garde", "Montre-m'en d'autres"] } });
    // Une balise oubliée ou une liste juste au-dessus ne perd rien de ce qu'elle a écrit.
    expect(lireLeMessage("Deux pistes :\n- la première\n- la seconde\n<boutons>\nLa première\nLa seconde")).toEqual({ message: "Deux pistes :\n- la première\n- la seconde", question: { text: "", choices: ["La première", "La seconde"] } });
    // Un long paragraphe reste dans le message : le cadre des boutons ne porte que sa question, quand il y en a une.
    const long = "Le 13 est le plus net des deux : un bleu profond, des contours propres, la même vague et les mêmes bulles, et il se lira aussi bien sur une étiquette que sur un tampon. C'est celui que je garderais, parce qu'il dit ton nom au premier regard sans rien ajouter d'inutile autour.";
    expect(lireLeMessage(`Je les ai comparés.\n\n${long} On le garde ?\n<boutons>\nOui, on le garde\n</boutons>`)).toEqual({ message: `Je les ai comparés.\n\n${long}`, question: { text: "On le garde ?", choices: ["Oui, on le garde"] } });
    expect(lireLeMessage(`${long}\n<boutons>\nJe garde le 13\n</boutons>`)).toEqual({ message: long, question: { text: "", choices: ["Je garde le 13"] } });
    expect(lireLeMessage("Rien à choisir ici.")).toEqual({ message: "Rien à choisir ici." });
    const { user, cid } = await brouillon();
    const { r } = await parler(user, cid, "Bonjour", [[dit("Bonjour ! Raconte-moi ton projet.\n\nTu vends quoi ?\n<boutons>\nDes produits\nDes prestations\n</boutons>")]]);
    expect(r.status).toBe("waiting_user");
    expect(vus(user, cid)[0]).toMatchObject({ message: "Bonjour ! Raconte-moi ton projet.", question: { text: "Tu vends quoi ?", choices: ["Des produits", "Des prestations"] } });
  });

  it("une dépense ouvre une carte avec le mot de SINA ; rien ne part sans son clic, et son refus revient à SINA", async () => {
    const { user, cid, pid } = await avecProjet();
    updateJourney(cid, (x) => { setStep(x, 0, "done"); x.start.offer = { value: "des bougies", status: "answered", source: "client", at: 1 }; });
    const demande = geste("identity_propose", { mot_au_client: "Je cherche ton nom et tes logos, d'après ce que tu m'as dit du bois clair." });
    const { f, r } = await parler(user, cid, "Vas-y, crée ma marque.", [[pense(), demande]]);
    expect(r.status).toBe("waiting_confirmation");
    const p = threadView(user, cid).run!.pending!;
    expect(p.tool).toBe("identity.propose");
    expect(p.preview).toMatch(/Coût probable : environ .*%/);
    // Ce qu'elle lui dit s'affiche au-dessus de la carte ; aucune tâche n'est lancée.
    expect(vus(user, cid).at(-1)).toMatchObject({ message: "Je cherche ton nom et tes logos, d'après ce que tu m'as dit du bois clair." });
    expect(one("SELECT 1 FROM jobs WHERE project_id=? AND type='syna.brand'", pid)).toBeUndefined();
    expect(f.appels).toHaveLength(1);
    // Il refuse : elle le lit comme le résultat de son geste, et lui répond.
    const f2 = fournisseur([[dit("Pas de souci. Qu'est-ce qui te retient ?")]]);
    await fr(async () => { const x = decidePending(user, cid, { pendingId: p.id, approve: false }); await tourner(x.id, f2); });
    const retour = (f2.appels[0].messages.at(-1)!.content as any[])[0];
    expect(retour).toMatchObject({ type: "tool_result", tool_use_id: demande.id, is_error: true });
    expect(JSON.stringify(retour)).toContain("Le client a refusé cette action");
    expect(prolonge(f.appels[0], f2.appels[0])).toBe(true);
  });

  it("il accepte : la création part, et SINA continue avec lui pendant qu'elle se fait", async () => {
    const { user, cid, pid } = await avecProjet();
    updateJourney(cid, (x) => { setStep(x, 0, "done"); x.start.offer = { value: "des bougies", status: "answered", source: "client", at: 1 }; });
    await parler(user, cid, "Crée ma marque.", [[geste("identity_propose", { mot_au_client: "Je m'y mets." })]]);
    const p = threadView(user, cid).run!.pending!, f = fournisseur([[dit("C'est parti, j'en ai pour quelques minutes. Pendant ce temps : tes bougies, tu les coules toi-même ?")]]);
    const r = await fr(async () => { const x = decidePending(user, cid, { pendingId: p.id, approve: true }); await tourner(x.id, f); return getRun(x.id)!; });
    expect(one("SELECT 1 FROM jobs WHERE project_id=? AND type='syna.brand'", pid)).toBeTruthy();
    expect(f.dernier()).toContain("C'est parti, en arrière-plan");
    expect(vus(user, cid).at(-1).message).toContain("Pendant ce temps");
    // La demande attend la création ; il peut continuer à écrire.
    expect(r.status).toBe("waiting_jobs");
    expect(threadView(user, cid).background).toBe(true);
    const suite = await parler(user, cid, "Oui, dans mon garage.", [[dit("Parfait, ça se racontera très bien sur ton site.")]]);
    expect(suite.f.lu()).toContain("Travaux en cours");
    expect(vus(user, cid).at(-1).message).toContain("se racontera");
  });

  it("il écrit au lieu de répondre à la carte : le geste n'est pas parti, elle le sait et suit ce qu'il dit", async () => {
    const { user, cid } = await avecProjet();
    updateJourney(cid, (x) => { setStep(x, 0, "done"); x.start.offer = { value: "des bougies", status: "answered", source: "client", at: 1 }; });
    const g = geste("identity_propose", { mot_au_client: "Je m'y mets." });
    await parler(user, cid, "Crée ma marque.", [[g]]);
    const { f } = await parler(user, cid, "Attends, je voudrais changer le nom de mes bougies d'abord.", [[dit("Bien sûr. Tu pensais à quoi ?")]]);
    const tour = f.appels[0].messages.at(-1)!.content as any[];
    expect(tour[0]).toMatchObject({ type: "tool_result", tool_use_id: g.id });
    expect(tour[0].content).toMatch(/^Pas lancé/);
    expect(tour.at(-1).text).toContain("Attends, je voudrais changer le nom");
  });

  it("plusieurs gestes d'un coup : les gratuits se font, une seule carte s'affiche, chacun reçoit son résultat", async () => {
    const { user, cid } = await avecProjet();
    updateJourney(cid, (x) => { setStep(x, 0, "done"); x.start.offer = { value: "des bougies", status: "answered", source: "client", at: 1 }; });
    const a = geste("identity_propose", { mot_au_client: "Ta marque d'abord." }), b = geste("fiche_noter", { notes: [{ genre: "refuse", sujet: "couleurs", value: "jamais de rose" }] }), c = geste("identity_propose", { mot_au_client: "Et une seconde." });
    await parler(user, cid, "Crée ma marque, et jamais de rose.", [[a, b, c]]);
    // La note est prise même écrite après la carte.
    expect(lignes(cid).find((m) => m.role === "tool" && m.c.toolUseId === b.id)?.c.ok).toBe(true);
    expect(lignes(cid).find((m) => m.role === "tool" && m.c.toolUseId === c.id)?.c.summary).toMatch(/une seule carte à la fois/);
    expect(threadView(user, cid).run!.pending!.tool).toBe("identity.propose");
    const p = threadView(user, cid).run!.pending!, f = fournisseur([[dit("Je note.")]]);
    await fr(async () => { const x = decidePending(user, cid, { pendingId: p.id, approve: false }); await tourner(x.id, f); });
    expect((f.appels[0].messages.at(-1)!.content as any[]).filter((x) => x.type === "tool_result").map((x) => x.tool_use_id).sort()).toEqual([a.id, b.id, c.id].sort());
  });

  it("un outil inconnu, des arguments faux : elle le lit et se corrige, le client n'en voit rien", async () => {
    const { user, cid } = await avecProjet();
    const { f } = await parler(user, cid, "Note que je livre en Belgique.", [
      [geste("fiche_noter", { notes: "je livre en Belgique" }), geste("fiche_noter", { notes: [{ genre: "fait", sujet: "livraison", value: "je livre en Belgique" }] })],
      [dit("C'est noté : tu livres en Belgique.")],
    ]);
    const res = (f.appels[1].messages.at(-1)!.content as any[]);
    expect(res[0].is_error).toBe(true);
    expect(res[0].content).toMatch(/Arguments invalides/);
    // Une note ratée n'empêche pas la suivante : elles ne dépendent pas l'une de l'autre.
    expect(res[1].content).toMatch(/^Fait : Noté : livraison/);
    expect(threadView(user, cid).messages.filter((m: any) => m.role === "tool" && !m.content.internal && !m.content.ok)).toHaveLength(0);
  });

  it("« En discuter seulement » : elle répond, et aucun geste qui écrit ou qui crée ne passe", async () => {
    const { user, cid } = await avecProjet();
    const { f } = await parler(user, cid, "Et si je passais au rose ?", [[geste("fiche_noter", { notes: [{ genre: "aime", sujet: "couleurs", value: "le rose" }] })], [dit("Le rose irait contre ton bois clair. Je garderais le miel.")]], { discussion: true });
    expect(f.appels[0].messages.at(-1)!.content).toEqual(expect.arrayContaining([expect.objectContaining({ text: expect.stringContaining("En discuter seulement") })]));
    expect(f.dernier()).toContain("Rien n'est fait");
    expect(lignes(cid).filter((m) => m.role === "tool" && m.c.ok)).toHaveLength(0);
  });

  it("ouvrir un cahier fait venir ses outils ; une recherche en quelques mots aussi", async () => {
    const { user, cid } = await avecProjet();
    const { f } = await parler(user, cid, "Je veux répondre à un avis Google.", [
      [geste("cahier_ouvrir", { etape: "duree" })],
      // Les notices sont arrivées : l'outil est utilisable au pas suivant (le faux fournisseur le vérifie).
      [geste("demandes_lire", {})],
      [geste("outils_chercher", { mots: "calendrier des publications" })],
      [dit("Colle-moi l'avis, je t'écris la réponse.")],
    ]);
    const refs = (f.appels[1].messages.at(-1)!.content as any[])[0].content.map((x: any) => x.tool_name);
    expect(refs).toContain("gestion_lire");
    expect(refs).toContain("droit_informer");
    expect(f.dernier(1)).toContain("Dans la durée");
    // Rouvrir le même cahier ne le recopie pas.
    const g = await parler(user, cid, "Tu peux relire tes notes ?", [[geste("cahier_ouvrir", { etape: "duree" })], [dit("C'est fait.")]]);
    expect(g.f.dernier()).toContain("déjà plus haut dans ce fil");
  });

  it("l'étape change grâce à ses gestes : le nouveau cahier et ses outils arrivent aussitôt, sans rien refaire", async () => {
    const { user, cid } = await avecProjet();
    updateJourney(cid, (x) => { for (const k of [0, 1, 2, 3]) setStep(x, k, "done"); });
    const { f } = await parler(user, cid, "Finalement, pas d'angle marketing.", [
      [geste("angles_passer", { mots: "pas d'angle marketing" })],
      [geste("activity_plan", {})],
      [dit("C'est noté. Passons à ton activité.")],
    ]);
    expect(journeyOf(cid).sansAngle).toBeTruthy();
    expect(f.dernier(1)).toContain("L'activité");
    expect((f.appels[1].messages.at(-1)!.content as any[])[0].content).toEqual(expect.arrayContaining([{ type: "tool_reference", tool_name: "activity_plan" }]));
    expect(etatDuFil(cid)!.cahiers).toEqual(["angles", "activite"]);
  });

  it("un nouveau fil commence quand l'ancien est froid et long, trop long, ou écrit avec d'autres outils ; rien n'est perdu", async () => {
    const { user, cid } = await avecProjet();
    await parler(user, cid, "Mes bougies s'appellent Lueur et brûlent quarante heures.", [[dit("Lueur, quarante heures : je retiens.")]]);
    // Froid mais court : il continue.
    noterLEtatDuFil(cid, { dernierAppel: Date.now() - 3 * 60 * 60_000 });
    await parler(user, cid, "Tu te souviens ?", [[dit("Bien sûr.")]]);
    expect(lignes(cid).filter((m) => m.c.kind === "fil")).toHaveLength(1);
    // Une autre signature (outils, consigne ou modèle changés) : un fil neuf, avec vos échanges en clair.
    noterLEtatDuFil(cid, { signature: "autre" });
    const { f } = await parler(user, cid, "Combien de temps elles brûlent, déjà ?", [[dit("Quarante heures.")]]);
    expect(lignes(cid).filter((m) => m.c.kind === "fil")).toHaveLength(2);
    expect(f.appels[0].messages).toHaveLength(1);
    expect(f.lu()).toContain("Mes bougies s'appellent Lueur et brûlent quarante heures.");
    expect(f.lu()).toContain("Combien de temps elles brûlent, déjà ?");
    // Sa question n'y est qu'une fois : dans son message, pas aussi dans le rappel.
    expect(f.lu().split("Combien de temps elles brûlent, déjà ?")).toHaveLength(2);
  });

  it("un fil allégé en plein travail garde le cahier qu'elle avait ouvert, avec ses outils ; le lendemain, il repart de l'étape en cours", async () => {
    const { user, cid } = await avecProjet();
    updateJourney(cid, (j) => { for (let n = 0; n <= 13; n++) setStep(j, n, "done"); j.delivery = { at: 1 } as never; });
    noterLEtatDuFil(cid, { signature: "autre" });
    await parler(user, cid, "Prépare mes publications.", [[geste("cahier_ouvrir", { etape: "communication" })], [dit("Trois publications, une par type de client.")]]);
    expect(etatDuFil(cid)).toMatchObject({ cahiers: ["duree", "communication"], enCours: { cahier: "communication", etape: "duree" } });
    // Le fil est refait au milieu de ce travail : ses outils sont là d'office, et le quotidien n'est pas réannoncé.
    noterLEtatDuFil(cid, { signature: "autre" });
    const { f } = await parler(user, cid, "Elles sont parfaites, je valide.", [[dit("C'est validé.")]]);
    const dOffice = (a: { tools: unknown[] }) => (a.tools as { name: string; defer_loading?: boolean }[]).filter((t) => !t.defer_loading).map((t) => t.name);
    expect(dOffice(f.appels[0])).toEqual(expect.arrayContaining(["posts_validate", "calendar_plan"]));
    expect(f.lu()).toContain("# La communication");
    expect(f.lu()).not.toContain("L'étape en cours est maintenant");
    expect(etatDuFil(cid)).toMatchObject({ cahiers: ["communication"], enCours: { cahier: "communication", etape: "duree" } });
    // Le lendemain, un fil neuf repart du quotidien.
    noterLEtatDuFil(cid, { signature: "autre", dernierAppel: Date.now() - 20 * 60 * 60_000 });
    const demain = await parler(user, cid, "Bonjour !", [[dit("Bonjour ! Une demande est arrivée.")]]);
    expect(dOffice(demain.f.appels[0])).toContain("demandes_lire");
    expect(dOffice(demain.f.appels[0])).not.toContain("posts_validate");
    expect(etatDuFil(cid)).toMatchObject({ cahiers: ["duree"], enCours: null });
  });

  it("le fournisseur refuse un fil : un seul nouvel essai, sur un fil neuf ; un second refus s'arrête proprement", async () => {
    const { user, cid } = await avecProjet();
    const { f } = await parler(user, cid, "Bonjour", [new FilRefuse("messages.3 : thinking"), [dit("Bonjour ! On reprend où on en était.")]]);
    expect(f.appels).toHaveLength(2);
    expect(vus(user, cid).at(-1).message).toContain("On reprend");
    await expect(parler(user, cid, "Encore", [new FilRefuse("messages.3"), new FilRefuse("messages.3")])).rejects.toThrow();
    expect(threadView(user, cid).run!.status).toBe("failed");
  });

  it("une réponse coupée se poursuit ; un refus du modèle ou une réponse vide ne laisse jamais le client sans rien", async () => {
    const { user, cid } = await avecProjet();
    const a = await parler(user, cid, "Écris-moi un long texte.", [{ blocs: [pense(), dit("Première moitié."), geste("fiche_noter", {})], stop: "max_tokens" }, [dit("Seconde moitié.")]]);
    expect(a.f.appels).toHaveLength(2);
    // Le geste inachevé n'est ni exécuté ni gardé dans le fil.
    expect(JSON.stringify(a.f.appels[1].messages)).not.toContain("tool_use");
    expect(vus(user, cid).map((m) => m.message)).toEqual(["Première moitié.", "Seconde moitié."]);
    const b = await parler(user, cid, "Autre chose.", [{ blocs: [], stop: "refusal" }]);
    expect(b.r.status).toBe("done");
    expect(vus(user, cid).at(-1).message).toMatch(/je ne peux pas t'aider/);
    const c = await parler(user, cid, "Et là ?", [[pense()], [dit("Me voilà.")]]);
    expect(c.f.dernier()).toContain("n'a rien reçu de toi");
    expect(vus(user, cid).at(-1).message).toBe("Me voilà.");
  });

  it("arrêtée pendant qu'elle travaille : aucun geste ne part, et le message suivant repart sur un fil juste", async () => {
    const { user, cid } = await avecProjet();
    const g = geste("fiche_noter", { notes: [{ genre: "aime", sujet: "style", value: "le noir" }] });
    await parler(user, cid, "Note que j'aime le noir.", [() => { stopRun(user, cid); return [g]; }]);
    expect(lignes(cid).filter((m) => m.role === "tool")).toHaveLength(0);
    const { f } = await parler(user, cid, "Finalement non, le blanc.", [[dit("Le blanc, noté.")]]);
    expect(f.lu()).toContain("Finalement non, le blanc.");
  });

  it("l'écran ne reçoit ni sa réflexion, ni l'état écrit pour elle, ni ses notes internes", async () => {
    const { user, cid } = await avecProjet();
    await parler(user, cid, "Note : je livre à Nantes.", [[pense(), dit("Je regarde ça."), geste("fiche_noter", { notes: [{ genre: "fait", sujet: "livraison", value: "je livre à Nantes" }] })], [dit("Noté.")]]);
    const v = JSON.stringify(threadView(user, cid).messages);
    for (const x of ["signature", "vuJusqua", "Le cahier de l'étape", "\"kind\":\"fil\"", "\"kind\":\"etat\"", "toolu_essai", "Je regarde ça"]) expect(v, x).not.toContain(x);
    expect(v).toContain("Noté.");
  });

  it("une mission : elle la mène jusqu'au bout avec ses outils, sans plan à remplir ni carte de mission", async () => {
    const { user, cid } = await avecProjet();
    const { f } = await parler(user, cid, "Occupe-toi de tout pour ma livraison.", [[dit("Je m'en occupe. Tu livres où ?")]], { mission: true });
    expect(f.dernier()).toContain("Il te confie une mission");
    expect(threadView(user, cid).mission).toBeNull();
  });

  it("un message qu'il a demandé d'oublier n'est plus jamais relu : le fil repart sans lui", async () => {
    const { user, cid } = await avecProjet();
    await parler(user, cid, "Mon fournisseur s'appelle Tartempion.", [[dit("Entendu.")]]);
    const { excludePrevious } = await import("@/lib/syna-agent/recalled-messages");
    excludePrevious(cid, ["Tartempion"]);
    const { f } = await parler(user, cid, "Parlons de mes couleurs.", [[dit("Avec plaisir.")]]);
    expect(f.lu()).not.toContain("Tartempion");
  });

  it("l'ancien cerveau reste joignable tant que le nouveau n'a pas réussi son essai réel : un seul réglage", async () => {
    const { cerveauNatif, cerveauDeSina } = await import("@/lib/syna-agent/cerveau/reglage");
    expect(cerveauDeSina()).toEqual({ mode: "natif", model: "claude-opus-5-6", effort: "medium" });
    expect(cerveauNatif()).toBe(true);
    // Sans clé du fournisseur, l'ancien chemin répond et dit ce qui manque.
    cle.anthropic = false;
    expect(cerveauNatif()).toBe(false);
    cle.anthropic = true;
    setJsonSetting("sina.cerveau", { mode: "formulaire" });
    expect(cerveauDeSina().mode).toBe("formulaire");
    expect(cerveauNatif()).toBe(false);
    // Un choix écrit dans l'administration l'emporte : la conversation confiée à l'autre fournisseur.
    setSetting("sina.cerveau", null); setJsonSetting("sina.openaiAgents", true);
    expect(cerveauNatif()).toBe(false);
    setSetting("sina.openaiAgents", null);
    // Aucun geste du nouveau cerveau n'entre dans le catalogue de l'ancien.
    const { toolCatalog, toolVisible, allTools } = await import("@/lib/syna-agent/registry");
    for (const t of allTools().filter((x) => x.natif)) { expect(toolVisible(t.name, { inJourney: true, legacyMockups: false })).toBe(false); expect(toolCatalog(true, { inJourney: true, legacyMockups: false })).not.toContain(`### ${t.name} `); }
    expect(getTool("logo.ameliorer")?.natif).toBe(true);
  });
});
