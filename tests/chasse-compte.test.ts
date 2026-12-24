/**
 * La chasse aux défauts, partie « compte et pages publiques » (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de
 * défauts, tu dois donc les trouver et les corrigés tous ») : un choix perdu en route, un réglage qu'on ne retrouve pas, un bouton muet, un refus sans un mot.
 */
import fs from "node:fs";
import path from "node:path";
import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }), useSearchParams: () => null, notFound: () => { throw new Error("introuvable"); } }));

import { createUser } from "@/lib/auth";
import { now, one, run } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/secrets";
import { setUserLang, userLang } from "@/lib/i18n-server";
import { LangProvider } from "@/components/i18n";
import { PACKS_FOR_SALE } from "@/lib/plans";

const lire = (f: string) => fs.readFileSync(f, "utf8");
const uniq = () => `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
const compte = (role = "client") => createUser(`chasse-${uniq()}@test.fr`, "motdepasse-test", "Chasse").then((u) => { run("UPDATE users SET role=? WHERE id=?", role, u.id); return { ...u, role } as typeof u; });
const entrer = (uid: string) => { jar.token = `tok-${uniq()}`; run("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?,?,?,?)", sha256(jar.token), uid, now() + 3600_000, now()); };
const envoi = (url: string, corps: unknown, entetes: Record<string, string> = {}) => new Request(`http://localhost${url}`, { method: "POST", body: JSON.stringify(corps), headers: { "Content-Type": "application/json", ...entetes } });
const ecran = (e: ReactElement, lang: "fr" | "en" = "fr") => renderToStaticMarkup(h(LangProvider, { initial: lang, children: e }));

beforeEach(() => { jar.token = ""; });

describe("Mon compte", () => {
  it("« À l'année » choisi sur la page des forfaits arrive jusqu'au paiement", async () => {
    const { demandeDeLAdresse } = await import("@/components/studio/home"), { NewSubscription } = await import("@/components/studio/new-subscription");
    expect(demandeDeLAdresse("https://studio.test/studio?nouveau=1&plan=vendre&billing=year")).toMatchObject({ nouveau: true, plan: "vendre", billing: "year" });
    expect(demandeDeLAdresse("https://studio.test/studio?nouveau=1&plan=vendre&billing=month").billing).toBeUndefined();
    const annuel = (initialBilling?: "year") => /aria-(?:checked|pressed)="true"[^>]*>(?:<[^>]+>)*\s*(Annuel|Mensuel)/.exec(ecran(h(NewSubscription, { paymentsOpen: true, initialPlan: "vendre", initialBilling })))?.[1];
    expect(annuel("year")).toBe("Annuel");
    expect(annuel()).toBe("Mensuel");
  });

  it("chaque lien du Studio vers une partie de « Mon compte » trouve cette partie", () => {
    const fichiers = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? fichiers(path.join(d, x.name)) : /\.tsx?$/.test(x.name) ? [path.join(d, x.name)] : []));
    const reperes = new Set(fichiers("src").flatMap((f) => [...lire(f).matchAll(/\/studio\/compte(?:\?[^#"`]*)?#([\w-]+)/g)].map((m) => m[1])));
    const page = ["account", "password-forms", "payment-status", "support-panel", "privacy-panel"].map((f) => lire(`src/components/${f}.tsx`)).join("\n");
    expect(reperes.has("forfaits")).toBe(true);
    // « #packs » ne s'affiche que si des recharges sont en vente.
    for (const r of reperes) if (r !== "packs" || PACKS_FOR_SALE.length) expect(page, `#${r}`).toMatch(new RegExp(`id="${r}"`));
  });

  it("un paiement vérifié relit aussi la liste des abonnements", () => {
    const s = lire("src/components/account.tsx");
    expect(s).toContain("const relire = useCallback(() => { void reload(); void relireProjets(); }, [reload, relireProjets]);");
    expect(s).toContain("<PaymentStatus billing={b} onChecked={relire} />");
    expect(s).toContain("setTimeout(relire, 4000)");
  });

  it("l'heure payée avec l'équipe porte son nom dans l'historique : elle se lisait « Recharge »", async () => {
    const { GET } = await import("@/app/api/billing/route"), u = await compte();
    entrer(u.id);
    for (const [kind, label, at] of [["topup", null, 1], ["call", "call", 2]] as const) run("INSERT INTO payments (id, user_id, kind, amount_cents, status, label, created_at) VALUES (?,?,?,?,?,?,?)", `p-${uniq()}`, u.id, kind, 1000, "paid", label, at);
    run("UPDATE payments SET refunded_cents=400 WHERE user_id=? AND kind='call'", u.id);
    expect((await (await GET()).json()).history).toMatchObject([{ label: "Accompagnement téléphonique", amountEur: 10, refundedEur: 4 }, { label: "Recharge", refundedEur: 0 }]);
    expect(lire("src/components/account.tsx")).toContain("{h.refundedEur > 0 && <span");
  });

  it("des factures qui ne se lisent pas le disent, au lieu d'un cadre vide", () => {
    expect(lire("src/components/payment-status.tsx")).toContain("{(data?.available===false||(!data&&error))&&<p");
  });

  it("la demande d'effacement se retrouve en rouvrant la page, et son suivi s'affiche dans l'assistance", async () => {
    const { GET, POST } = await import("@/app/api/me/privacy/route"), support = await import("@/app/api/support/route");
    entrer((await compte()).id);
    expect((await (await GET()).json()).requests).toEqual([]);
    expect((await POST(envoi("/api/me/privacy", { action: "request_erasure", confirmed: true }))).status).toBe(200);
    expect((await (await GET()).json()).requests).toMatchObject([{ status: "pending_policy" }]);
    expect((await (await support.GET(new Request("http://localhost/api/support"))).json()).tickets).toHaveLength(1);
    expect(lire("src/components/privacy-panel.tsx")).toMatch(/useApi<\{requests:.*\("\/api\/me\/privacy"\),faite=data\?\.requests\.find/);
    expect(lire("src/components/support-panel.tsx")).toContain("useRelecture(reload,/^\\/api\\/me\\/privacy$/)");
  });

  it("le sujet choisi pour une demande est rendu et montré ; une réponse de l'équipe ne remet pas la demande « en attente »", async () => {
    const { createSupportRequest, replySupport, supportRequests } = await import("@/lib/support");
    const client = await compte(), equipe = await compte("admin");
    const { id } = createSupportRequest(client, { subject: "Ma facture", category: "billing", text: "Je ne la trouve pas.", requestKey: `cle-${uniq()}` });
    expect(supportRequests(client)[0]).toMatchObject({ id, category: "billing", status: "open" });
    replySupport(equipe, { id, status: "in_progress", requestKey: `cle-${uniq()}` });
    expect(replySupport(equipe, { id, text: "Je regarde.", requestKey: `cle-${uniq()}` }).status).toBe("in_progress");
    // Le client qui écrit rouvre sa demande, comme avant.
    expect(replySupport(client, { id, text: "Merci !", requestKey: `cle-${uniq()}` }).status).toBe("open");
    expect(lire("src/components/support-panel.tsx")).toContain("t(...SUJETS[ticket.category])");
  });

  it("la création dont il parle se choisit dans la liste des siennes, jamais dans celles d'un autre", async () => {
    const { createSupportRequest, creationsRecentes, supportRequests } = await import("@/lib/support"), { account, project } = await import("./conversation209-fixtures"), client = await account(), voisin = await compte();
    const pid = project(client) as string, tache = (u: { id: string }, label: string, status: string, at: number, p: string | null = null) => { const cle = uniq(); run("INSERT INTO jobs(id,user_id,project_id,type,status,label,run_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)", cle, u.id, p, "essai", status, label, at, at, at); return cle; };
    const ratee = tache(client, "Vidéo pour Instagram", "failed", 20, pid), faite = tache(client, "Photo du produit", "done", 10); tache(client, "", "done", 30); const autre = tache(voisin, "Affiche", "failed", 40);
    expect(creationsRecentes(client)).toEqual([expect.objectContaining({ id: ratee, nom: "Vidéo pour Instagram", ratee: true }), expect.objectContaining({ id: faite, nom: "Photo du produit", projet: null, ratee: false })]);
    createSupportRequest(client, { subject: "Ma vidéo", category: "generation", text: "Elle ne part pas.", requestKey: `cle-${uniq()}`, jobId: ratee });
    expect(supportRequests(client)[0]).toMatchObject({ projectId: pid, diagnostic: { id: ratee, status: "failed" } });
    expect(() => createSupportRequest(client, { subject: "Pas à moi", category: "generation", text: "Essai.", requestKey: `cle-${uniq()}`, jobId: autre })).toThrow(/introuvable/);
    expect(lire("src/components/support-panel.tsx")).not.toMatch(/Référence de tâche|relance IA/);
  });
});

describe("connexion, inscription et langue", () => {
  it("« Corriger mon adresse » retrouve le formulaire rempli : il reste monté, caché", () => {
    const s = lire("src/components/auth-form.tsx");
    expect(s).toContain('<form onSubmit={submit} className={cx("mt-8 gap-4", confirmation ? "hidden" : "grid")}>');
    expect(s).not.toMatch(/\) : <form onSubmit=\{submit\}/);
  });

  it("la touche Entrée confirme l'inscription, et un refus dit pourquoi", async () => {
    const { RegistrationConfirmation } = await import("@/components/registration-confirmation");
    const html = ecran(h(RegistrationConfirmation, { token: "x".repeat(43), valid: true }));
    expect(html).toMatch(/<form[^>]*>.*id="confirm-password".*<button[^>]*type="submit"/s);
    const { confirmRegistration } = await import("@/lib/registration"), bcrypt = (await import("bcryptjs")).default, { hmac } = await import("@/lib/secrets");
    const jeton = randomToken(32), email = `inscrit-${uniq()}@test.fr`;
    run("INSERT INTO pending_registrations(email,name,password_hash,token_hash,expires_at,language,next_path,project_idea,created_at) VALUES(?,?,?,?,?,?,?,?,?)", email, "Léa", await bcrypt.hash("le-bon-mot-de-passe", 4), hmac(jeton), now() + 3600_000, "en", "/studio", null, now());
    await expect(confirmRegistration(jeton, "un-autre-mot")).rejects.toThrow(/pas celui choisi à l'inscription/);
    await expect(confirmRegistration(randomToken(32), "un-autre-mot")).rejects.toThrow(/expiré ou a déjà été utilisé/);
    expect((await confirmRegistration(jeton, "le-bon-mot-de-passe")).user.email).toBe(email);
  });

  it("« Vérifier l'autorisation » répond aussi quand le navigateur n'est pas encore autorisé", () => {
    const s = lire("src/components/private-access.tsx");
    expect(s).toContain("setPasEncore(!!demandee && !a.approved);");
    expect(s).toContain("onClick={() => check(true)}");
    expect(s).toMatch(/\{pasEncore && <p role="status"/);
  });

  it("un appareil neuf prend la langue du compte ; un appareil où elle est choisie la donne au compte", async () => {
    const { POST } = await import("@/app/api/auth/login/route"), u = await compte();
    const connexion = (entetes: Record<string, string>) => POST(envoi("/api/auth/login", { email: u.email, password: "motdepasse-test" }, entetes));
    setUserLang(u.id, "en");
    const neuf = await connexion({ "accept-language": "fr-FR" });
    expect(neuf.status).toBe(200);
    expect(neuf.headers.get("set-cookie")).toContain("ecs-lang=en");
    expect(userLang(u.id)).toBe("en");
    const choisi = await connexion({ cookie: "ecs-lang=fr", "accept-language": "en-GB" });
    expect(choisi.headers.get("set-cookie") ?? "").not.toContain("ecs-lang");
    expect(userLang(u.id)).toBe("fr");
    // Le français choisi laisse une trace : un téléphone réglé en anglais le retrouve.
    expect((await connexion({ "accept-language": "en-GB" })).headers.get("set-cookie")).toContain("ecs-lang=fr");
  });

  it("changer de langue relit ce que le serveur a écrit", () => {
    expect(lire("src/components/ui.tsx")).toMatch(/if \(langueLue\.current === lang\) return;\s+langueLue\.current = lang;\s+void reload\(\);\s+\}, \[lang, reload\]\);/);
  });
});

describe("se déconnecter", () => {
  it("une déconnexion qui échoue se dit, au lieu de revenir à l'accueil comme si c'était fait", () => {
    const s = lire("src/components/password-forms.tsx");
    expect(s).not.toMatch(/auth\/logout"[^\n]*\.catch\(\(\) => \{\}\)/);
    expect(s).toMatch(/try \{ await api\("\/api\/auth\/logout", \{ method: "POST" \}\); window\.location\.href = "\/"; \} catch \(e\) \{ toast\("bad"/);
  });
});

describe("la prise de rendez-vous", () => {
  it("compte à l'heure de l'entreprise, où que soit le téléphone du client", async () => {
    const { minutesAvant } = await import("@/components/rdv/reserver");
    const midiAParis = Date.UTC(2026, 11, 24, 11, 0); // midi à Paris, l'hiver
    expect(minutesAvant({ date: "2026-12-24", time: "14:30" }, "Europe/Paris", midiAParis)).toBe(150);
    expect(minutesAvant({ date: "2026-12-24", time: "14:30" }, "America/Martinique", midiAParis)).toBe(150 + 300);
    expect(minutesAvant({ date: "2026-12-25", time: "00:15" }, "Europe/Paris", Date.UTC(2026, 11, 24, 23, 30))).toBe(-15);
    expect(lire("src/components/rdv/reserver.tsx")).not.toMatch(/new Date\(`\$\{mien\.date\}/);
  });

  it("« Mois précédent » reste où le client l'a mis, un jour qui n'a pas répondu se redemande, une prestation retirée se dit", () => {
    const s = lire("src/components/rdv/reserver.tsx");
    expect(s).toContain('if (!recule.current && !Object.values(r.days).includes("open") && mois < dernier) setMois(voisin(1));');
    expect(s).toContain("recule.current = true; setMois(voisin(-1));");
    expect(s).toMatch(/\.catch\(\(\) => vif && setHeures\("ratees"\)\)/);
    expect(s).toMatch(/\}, \[date, clic, q, jeton, appeler\]\);/);
    expect(s).toContain("{deplace && !s && <p");
  });

  describe("dans l'espace du client d'un salon", () => {
    let pid = "";
    beforeAll(async () => {
      const { seedHoldout } = await import("./lot1-holdout-fixtures"), { serviceSpec } = await import("./fixtures"), { salonBlocks } = await import("@/lib/theme/atelier-nuance"), { saveThemeVersion } = await import("@/lib/projects");
      const F = await import("./atelier-nuance-fixtures"), spec = serviceSpec("atelier-nuance" as never);
      const sec = Object.values(spec.groups.header.sections).find((x) => x.type === "an-salon")!;
      const blocs = salonBlocks(F.AN_SERVICES.map((s) => ({ id: s.id, name: s.name, category: s.category, short: s.short, duration: s.duration, price: s.price, from: s.from })) as never, F.AN_STAFF as never);
      sec.blocks = Object.fromEntries(blocs.map((b, i) => [`b${i}`, b])); sec.block_order = blocs.map((_, i) => `b${i}`);
      Object.assign(sec.settings, { booking_mode: "live", service_url: "https://studio.example.invalid/api/public/salon/x", hours_tue: F.AN_HOURS.tue, hours_wed: F.AN_HOURS.wed, hours_thu: F.AN_HOURS.thu, hours_fri: F.AN_HOURS.fri, hours_sat: F.AN_HOURS.sat });
      pid = seedHoldout((await compte()).id, 2, "Salon"); saveThemeVersion(pid, spec, "test", "user");
    });

    it("la lettre cochée à la réservation se retrouve, se décoche pour de vrai, et le rappel se montre tel qu'il est", async () => {
      const { clientAccess, createAppointment, me, updateMe } = await import("@/lib/salon/booking"), AT = Date.UTC(2026, 9, 23, 10, 0);
      const base = { service: "coupe-brushing", staff: "camille", date: "2026-11-10", firstName: "Julie", lastName: "Martin", email: "julie@example.com", phone: "06 12 34 56 78", terms: true };
      const { appointment } = createAppointment(pid, { ...base, time: "14:00", newsletter: true, idem: "idem-lettre-01" }, AT), cle = clientAccess(pid, appointment.client_id, AT);
      const colonne = () => one<{ n: number }>("SELECT newsletter n FROM salon_clients WHERE id=?", appointment.client_id)!.n;
      // Les rappels partent tant qu'ils ne sont pas refusés : la case le montre, au lieu d'être décochée (et de les couper au premier enregistrement).
      expect(me(pid, cle, AT).client.prefs).toMatchObject({ newsletter: true, reminders: true });
      expect(updateMe(pid, cle, { prefs: { newsletter: false } }, AT).prefs).toMatchObject({ newsletter: false, reminders: true });
      expect([colonne(), (me(pid, cle, AT).client.prefs as { newsletter: boolean }).newsletter]).toEqual([0, false]);
      createAppointment(pid, { ...base, time: "16:00", newsletter: true, idem: "idem-lettre-02" }, AT);
      expect([colonne(), (me(pid, cle, AT).client.prefs as { newsletter: boolean }).newsletter]).toEqual([1, true]);
    });
  });
});

describe("renoncer et résilier en ligne", () => {
  it("un refus rend ce que l'acheteur avait écrit", async () => {
    const u = await compte(), pid = `p-${uniq()}`;
    run("INSERT INTO projects(id,user_id,name,created_at,updated_at) VALUES(?,?,?,?,?)", pid, u.id, "Atelier Brume", now(), now());
    const poster = async (route: { POST: (r: Request, c: { params: Promise<{ pid: string }> }) => Promise<Response> }, champs: Record<string, string>) => {
      const f = new FormData(); for (const [k, v] of Object.entries(champs)) f.append(k, v);
      return new URL((await route.POST(new Request(`http://localhost/x/${pid}`, { method: "POST", body: f }), { params: Promise.resolve({ pid }) })).headers.get("location")!, "http://localhost");
    };
    const page = async (m: { default: (p: never) => Promise<ReactElement> }, url: URL) => renderToStaticMarkup(await m.default({ params: Promise.resolve({ pid }), searchParams: Promise.resolve(Object.fromEntries(url.searchParams)) } as never));
    const renonce = await poster(await import("@/app/api/renoncer/[pid]/route"), { nom: "Léa Martin", commande: "#1001", email: "lea-sans-arobase" });
    const formulaire = await page(await import("@/app/renoncer/[pid]/page"), renonce);
    expect(formulaire).toMatch(/role="alert"/);
    for (const v of ["Léa Martin", "#1001", "lea-sans-arobase"]) expect(formulaire).toContain(`value="${v}"`);
    const resilie = await page(await import("@/app/resilier/[pid]/page"), await poster(await import("@/app/api/resilier/[pid]/route"), { nom: "Léa Martin", contrat: "Café du mois", email: "faux", date: "2027-01-31" }));
    for (const v of ["Léa Martin", "Café du mois", "faux", "2027-01-31"]) expect(resilie).toContain(`value="${v}"`);
  });
});

describe("les pages publiques", () => {
  it("« Reprendre » relance la démonstration : le bouton touché ne la garde plus suspendue", () => {
    expect(lire("src/components/home/home-demos.tsx")).toContain("onClick={() => (setAuto((a) => !a), setHold(false))}");
    expect(lire("src/components/home/home-media.tsx")).toMatch(/setPaused\(false\);\s+setAuto\(true\);\s+setHold\(false\);/);
    expect(lire("src/components/files-sorter.tsx")).toContain("setPaused((x) => !x); hold.current = false;");
    // Mouvements réduits : arrêtée au départ, elle doit pouvoir repartir.
    expect(lire("src/components/files-sorter.tsx")).toMatch(/setStep\(FILES_COUNT \* PER \+ 1\);\s+setPaused\(true\);\s+\}/);
    expect(lire("src/components/home/home-demos.tsx")).not.toContain("return setAuto(false)");
  });

  it("un texte modifiable n'est pas redessiné pendant la frappe", async () => {
    const s = lire("src/components/home/home-demos.tsx"), corps = s.slice(s.indexOf("export function SeoDocDemo"), s.indexOf("Réseaux sociaux"));
    expect(corps).not.toMatch(/const \w+ = \(\{[^)]*\}\) => \{/); // aucun composant recréé à chaque rendu
    expect(s).toMatch(/function Texte\(\{ text \}: \{ text: string \}\) \{\s+const \[depart\] = useState\(text\);/);
    const { SeoDocDemo } = await import("@/components/home/home-demos");
    expect(ecran(h(SeoDocDemo, { docs: [{ tab: "Fiche", kind: "Fiche produit", meta: "Casque", blocks: [{ k: "h1", text: "Casque ONDE" }, { k: "p", text: "Livraison : [À compléter : délai]" }] }] }))).toMatch(/Casque ONDE.*<mark[^>]*>\[À compléter : délai\]<\/mark>/s);
  });

  it("« Je m'inscris » à la lettre dit qu'elle n'est pas ouverte, au lieu de se taire", () => {
    const s = lire("src/components/home/accueil-ciel.tsx");
    expect(s).toContain("e.preventDefault(); setLettre(true);");
    expect(s).toContain("votre adresse n'a pas été gardée");
    expect(s).not.toContain("onSubmit={(e) => { e.preventDefault(); }}");
  });
});
