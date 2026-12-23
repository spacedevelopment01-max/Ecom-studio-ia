/**
 * Le suivi dans la durée (recherche 08, points 4 et 5), sans aucun appel réel :
 *  - l'assistante du site se présente comme une IA, ne répond qu'avec la fiche du client, transmet le reste ; éteinte par
 *    défaut depuis le 14 décembre 2026 (« 1 » dans le réglage l'allume ; éteinte, aucune bulle, adresse publique en 404) ;
 *  - les demandes triées en quatre cases (ou « à regarder ») et résumées en cinq champs, par le code ;
 *  - les liens d'un geste : SMS selon le téléphone, WhatsApp, e-mail ; sur ordinateur, pas de SMS.
 */
import { afterEach, describe, expect, it } from "vitest";

describe("suivi : l'assistante du site et la boîte des demandes", async () => {
  const { runWithLang } = await import("@/lib/i18n-server");
  const { setSetting } = await import("@/lib/settings");
  const A = await import("@/lib/suivi/assistante");
  const D = await import("@/lib/suivi/demandes");
  const R = await import("@/lib/suivi/reglages");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  afterEach(() => { setSetting("suivi.assistante", null); setSetting("suivi.envoiGeste", null); setSetting("suivi.demandes", null); delete A.assistanteDeps.ecrire; delete A.assistanteDeps.fiche; });

  // 22 novembre 2026 : allumée par défaut ; 14 décembre 2026 : ÉTEINTE par défaut en attendant l'essai réel (aucun appel
  // payant sans essai ni accord) ; « 1 » dans `suivi.assistante` la rallume, « 0 » l'éteint : aucune bulle, aucune réponse.
  it("éteinte par défaut en attendant l'essai réel (14 décembre 2026) ; « 1 » la rallume et pose la bulle ; « 0 » l'éteint", async () => {
    const { avecAssistante } = await import("@/lib/sites/serve");
    const page = "<html><body><p>x</p></body></html>";
    setSetting("suivi.assistante", null);
    expect(R.suiviAllume("assistante")).toBe(false);
    expect(avecAssistante(page, "p")).toBe(page);
    await expect(fr(() => A.repondreVisiteur({ id: "p", userId: "u", name: "N" }, "Bonjour"))).rejects.toThrow(/éteinte/);
    setSetting("suivi.assistante", "0");
    expect(avecAssistante(page, "p")).toBe(page);
    await expect(fr(() => A.repondreVisiteur({ id: "p", userId: "u", name: "N" }, "Bonjour"))).rejects.toThrow(/éteinte/);
    setSetting("suivi.assistante", "false");
    expect(avecAssistante(page, "p")).toBe(page);
    setSetting("suivi.assistante", "1");
    // Ouverte par le Studio, elle attend encore la décision de chaque client pour son site (23 décembre 2026).
    const { account, project } = await import("./conversation209-fixtures"), pid = project(await account()) as string;
    expect(await fr(() => avecAssistante(page, pid))).toBe(page);
    A.allumerLAssistante(pid, true);
    const avec = await fr(() => avecAssistante(page, pid));
    expect(avec).toMatch(/data-assistante-ia/);
    expect(avec).toMatch(/Assistante IA/);
    expect(avec).toMatch(/je suis l'assistante IA d/);
    setSetting("suivi.assistante", "0");
    expect(await fr(() => avecAssistante(page, pid))).toBe(page);
    setSetting("suivi.assistante", "1");
    A.allumerLAssistante(pid, false);
    expect(await fr(() => avecAssistante(page, pid))).toBe(page);
  });

  it("le premier message dit qu'elle est une IA ; le badge reste au-dessus du champ", async () => {
    expect(await fr(() => A.premierMessage("Atelier Bois", "Marc"))).toBe("Bonjour, je suis l'assistante IA d'Atelier Bois. Je réponds avec les informations que Marc m'a données ; pour le reste, je lui transmets votre question.");
    expect(await fr(() => A.premierMessage("Lueur", null))).toMatch(/^Bonjour, je suis l'assistante IA de Lueur\. Je réponds avec les informations que l'équipe m'a données/);
    const b = A.bulleAssistante("https://studio.test/api/public/assistante/p", "Bonjour", "Assistante IA");
    expect(b.indexOf('t.textContent=B')).toBeLessThan(b.indexOf("f.appendChild(i)"));
    expect(b).not.toMatch(/<\/script>.*<\/script>/s);
    // Un bouton pour envoyer, une réponse qui reste lisible : le formulaire de contact ne s'ouvre que d'un geste.
    expect(b).toContain("Envoyer"); expect(b).toContain("Ouvrir le formulaire de contact"); expect(b).not.toMatch(/écris-nous|ta question/);
  });

  it("relecture par le code : un prix, un délai ou une promesse hors fiche font transmettre la question", () => {
    const fiche = [{ sujet: "Table en chêne", texte: "prix : 890,00 €" }, { sujet: "Zone", texte: "Lyon et 30 km autour" }];
    expect(A.horsFiche("La table en chêne est à 890,00 €.", fiche)).toEqual([]);
    expect(A.horsFiche("Nous venons jusqu'à 30 km de Lyon.", fiche)).toEqual([]);
    expect(A.horsFiche("Elle est à 790 € et livrée sous 5 jours.", fiche)).toEqual(expect.arrayContaining(["790", "5", "sous 5"]));
    expect(A.horsFiche("La livraison est gratuite.", fiche)).toEqual(["gratuite"]);
  });

  it("une réponse hors fiche est remplacée par la transmission et le formulaire ; une réponse juste passe ; sans fiche, aucun appel ; le plafond transmet", async () => {
    setSetting("suivi.assistante", "1");
    const p = { id: `assist-${Math.random()}`, userId: "u", name: "Atelier" };
    let calls = 0, reponse = "Oui, comptez 12 € et c'est livré demain.";
    A.assistanteDeps.fiche = () => [{ sujet: "Table en chêne", texte: "prix : 890,00 €" }];
    A.assistanteDeps.ecrire = async (_s, prompt) => { calls++; expect(prompt).toMatch(/FAITS \(donnés par lui, les seuls permis\)[\s\S]*890,00/); return { reponse, transmettre: false }; };
    const r = await fr(() => A.repondreVisiteur(p, "Combien ?", { prenom: "Marc" }));
    expect(r).toMatchObject({ transmettre: true, formulaire: true, badge: "Assistante IA" });
    expect(r.reponse).toMatch(/je pose la question à Marc\. Pour recevoir la réponse, laissez votre e-mail ou votre téléphone/);
    reponse = "La table en chêne est à 890,00 €.";
    expect(await fr(() => A.repondreVisiteur(p, "Combien la table ?"))).toEqual({ reponse, transmettre: false, formulaire: false, badge: "Assistante IA" });
    A.assistanteDeps.fiche = () => [];
    expect((await fr(() => A.repondreVisiteur(p, "Combien ?"))).transmettre).toBe(true);
    expect(calls).toBe(2);
    A.assistanteDeps.fiche = () => [{ sujet: "Table", texte: "prix : 890,00 €" }];
    const { run, id } = await import("@/lib/db");
    const jour = new Date().toISOString().slice(0, 10);
    for (let i = 0; i < A.PLAFOND_JOUR; i++) run("INSERT INTO assistante_echanges(id,project_id,jour,question,reponse,transmis,created_at) VALUES(?,?,?,?,?,?,?)", id(), p.id, jour, "q", "r", 0, Date.now());
    expect(await fr(() => A.repondreVisiteur(p, "Encore une ?"))).toMatchObject({ transmettre: true, formulaire: true, raison: "plafond" });
    expect(calls).toBe(2);
  });

  it("tri : l'urgence passe avant tout ; un message flou va dans « à regarder » ; résumé à cinq champs sans rien deviner", async () => {
    await fr(() => {
      expect(D.trierDemande({ message: "Fuite sous l'évier, c'est urgent !" }).case).toBe("urgence");
      expect(D.trierDemande({ message: "Pouvez-vous me faire un devis pour une terrasse ?" })).toEqual({ case: "devis", raison: "le message demande « devis »" });
      expect(D.trierDemande({ message: "Je voudrais réserver samedi" }).case).toBe("rendez-vous");
      expect(D.trierDemande({ message: "Vous ouvrez le dimanche ?" }).case).toBe("question");
      expect(D.trierDemande({ message: "Bonjour" })).toEqual({ case: "a-regarder", raison: "je ne sais pas la classer : à regarder" });
      expect(D.trierDemande({ message: "Bonjour" }, "devis").case).toBe("devis");
      expect(D.resumerDemande({ name: "Julie Martin", email: "j@m.fr", phone: "06 12 34 56 78", message: "Une terrasse de 20 m²", ville: "Lyon" })).toEqual({ qui: "Julie Martin", quoi: "Une terrasse de 20 m²", ou: "Lyon", quand: "non donné", coordonnees: "j@m.fr · 06 12 34 56 78" });
    });
  });

  it("liens d'un geste : SMS écrit selon le téléphone, WhatsApp au format international, pas de SMS sur ordinateur", async () => {
    await fr(() => {
      expect(D.appareilDe("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)")).toBe("iphone");
      expect(D.appareilDe("Mozilla/5.0 (Linux; Android 16)")).toBe("android");
      expect(D.appareilDe("Mozilla/5.0 (Windows NT 10.0)")).toBe("ordinateur");
      expect(D.numeroInternational("06 12 34 56 78")).toBe("33612345678");
      expect(D.numeroInternational("+32 470 12 34 56")).toBe("32470123456");
      expect(D.numeroInternational("12")).toBeNull();
      const t = "Bonjour Julie, je passe jeudi à 9 h & je vous apporte le devis.";
      const ios = D.liensEnvoi(t, { telephone: "06 12 34 56 78", email: "j@m.fr", appareil: "iphone" });
      expect(ios.sms).toBe(`sms:0612345678&body=${encodeURIComponent(t)}`);
      expect(ios.whatsapp).toBe(`https://wa.me/33612345678?text=${encodeURIComponent(t)}`);
      expect(ios.email).toMatch(/^mailto:j@m\.fr\?subject=Votre%20demande&body=/);
      expect(D.liensEnvoi(t, { telephone: "0612345678", appareil: "android" }).sms).toBe(`sms:0612345678?body=${encodeURIComponent(t)}`);
      const pc = D.liensEnvoi(t, { telephone: "0612345678", appareil: "ordinateur" });
      expect(pc.sms).toBeNull();
      expect(pc.copier).toBe(t);
      expect(D.liensEnvoi("x".repeat(D.LONGUEUR_MAX_REPONSE + 1), { appareil: "iphone" }).trop_long).toBe(true);
    });
  });
  // 22 décembre 2026 : ce que le code fait seul et ce que SINA ne fait qu'à la demande du client est allumé ; ce qui appelle
  // l'IA de soi-même (l'assistante du site, le mot de SINA dans le point du mois) attend l'essai réel et l'accord du propriétaire.
  it("chaque fonction du suivi a son réglage ; rien de ce qui est allumé au départ n'appelle l'IA de soi-même", async () => {
    const fs = await import("node:fs"), src = fs.readFileSync("src/app/api/admin/settings/route.ts", "utf8");
    const allumees = ["demandes", "studioPhoto", "journee", "devis", "envoiGeste", "ficheGoogle", "brasDroit"], lire = (f: string) => fs.readFileSync(f, "utf8");
    for (const k of ["assistante", "pointDuMois"] as const) expect(R.suiviAllume(k), k).toBe(false);
    for (const f of ["src/lib/suivi/demandes.ts", "src/lib/suivi/studio-photo.ts", "src/lib/suivi/devis.ts", "src/lib/suivi/liens-envoi.ts", "src/lib/suivi/messages.ts", "src/lib/syna-agent/choses-a-faire.ts"]) expect(lire(f), f).not.toMatch(/ai\/llm|media-providers|llmJson/);
    // La journée et le point du code n'appellent rien : le seul appel de ce fichier est derrière `ia`.
    expect(lire("src/lib/syna-agent/rendez-vous.ts").match(/ai\/llm/g)).toHaveLength(1);
    expect(lire("src/lib/syna-agent/rendez-vous.ts").indexOf("if (o.ia === false) return parLeCode;")).toBeLessThan(lire("src/lib/syna-agent/rendez-vous.ts").indexOf("ai/llm"));
    for (const k of Object.keys(R.FONCTIONS_DU_SUIVI) as (keyof typeof R.FONCTIONS_DU_SUIVI)[]) {
      expect(R.suiviAllume(k)).toBe(allumees.includes(k));
      expect(src).toContain(k);
      setSetting(`suivi.${k}`, "0"); expect(R.suiviAllume(k)).toBe(false);
      setSetting(`suivi.${k}`, "false"); expect(R.suiviAllume(k)).toBe(false);
      setSetting(`suivi.${k}`, "1"); expect(R.suiviAllume(k)).toBe(true);
      setSetting(`suivi.${k}`, "true"); expect(R.suiviAllume(k)).toBe(true);
      setSetting(`suivi.${k}`, null);
    }
  });

  it("la boîte des demandes et le contrôle des photos, restés allumés, n'appellent jamais l'IA (aucune part payante)", async () => {
    const fs = await import("node:fs");
    for (const f of ["src/lib/suivi/demandes.ts", "src/lib/suivi/studio-photo.ts"]) {
      const imports = fs.readFileSync(f, "utf8").split("\n").filter((l) => /\bimport\b|require\(/.test(l) && !/^\s*\*/.test(l)).join("\n");
      expect(imports, f).not.toMatch(/ai\/|llm|openai|anthropic|image-v2|fal|media\/generate/i);
      expect(fs.readFileSync(f, "utf8"), f).not.toMatch(/llmJson|llmText|generateImage\(/);
    }
  });

  it("aucun réglage du suivi n'est écrit par le code (seule l'administration les écrit)", async () => {
    const fs = await import("node:fs"), path = await import("node:path");
    const fichiers: string[] = [];
    const walk = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(ts|tsx)$/.test(e.name)) fichiers.push(f); } };
    walk("src"); walk("worker");
    for (const f of fichiers) expect(fs.readFileSync(f, "utf8"), f).not.toMatch(/setSetting\(\s*[`"']suivi\./);
  });

  it("la boîte des demandes : début de réponse au prénom, l'e-mail et « copier » ; SMS et WhatsApp seulement si l'administration les allume", async () => {
    await fr(() => {
      expect(D.debutReponse({ name: "Julie Martin", message: "x" })).toBe("Bonjour Julie,\n\n");
      expect(D.debutReponse({ message: "x" })).toBe("Bonjour,\n\n");
    });
    const L2 = await import("@/lib/suivi/liens-envoi");
    expect(L2.lienEmail("j@m.fr", "Votre demande", "Bonjour Julie")).toBe(`mailto:j@m.fr?subject=Votre%20demande&body=${encodeURIComponent("Bonjour Julie")}`);
    expect(L2.lienEmail("pas-une-adresse", "s", "t")).toBeNull();
    const fs = await import("node:fs");
    const route = fs.readFileSync("src/app/api/projects/[id]/site-publication/route.ts", "utf8");
    expect(route).toMatch(/suiviAllume\("demandes"\) \? siteRequests/);
    expect(route).toMatch(/envoiGeste: suiviAllume\("envoiGeste"\)/);
    const ecran = fs.readFileSync("src/components/studio/site-publication.tsx", "utf8");
    expect(ecran).toMatch(/data-geste="email"/);
    expect(ecran).toMatch(/data-geste="copier"/);
    expect(ecran).toMatch(/envoiGeste && liens\.sms/);
    expect(ecran).toMatch(/envoiGeste && liens\.whatsapp/);
    expect(ecran).toMatch(/data-assistante-studio/);
  });
});
