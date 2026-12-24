/**
 * ÇA MARCHE, ÇA TIENT, ÇA SE RETROUVE (24 décembre 2026, le propriétaire devant un réglage qui se défaisait : « tu dois les trouver et les corriger tous »).
 * `boutons.mjs` vérifie que chaque bouton fait quelque chose ; ici, chaque choix, bascule, liste, curseur et champ de chaque écran (onglet, sous-onglet,
 * fenêtre, panneau) est changé ; on regarde qu'il bouge, qu'il tient deux secondes, puis on enregistre, on recharge la page, on refait le chemin, on compare.
 *
 *   node scripts/essai-client/tient.mjs <ESSAI_DIR> <client> <sortie.jsonl> --onglet=gestion,produit [--tel] [--lent] [--sombre] [--duree=300] [--fond=3] [--cadre]
 *   node scripts/essai-client/tient.mjs x alcove <sortie.jsonl> --visite=http://127.0.0.1:4801/a/v1 --onglet=gestion      (la visite, scripts/visite)
 *
 * --lent : une connexion de téléphone (la réponse, lue tout de suite, n'arrive qu'une seconde après) : c'est là qu'une ancienne lecture défait un réglage.
 * --cadre : le menu, l'en-tête et SINA au lieu de l'onglet. Une adresse entière marche aussi : --onglet=/studio/compte, --onglet=/admin (client : son e-mail).
 * À lire dans la sortie : NE BOUGE PAS, SE DÉFAIT, ERREUR, BLOQUÉ (à corriger) ; ENVOYÉ, PAS RETROUVÉ (à regarder : une fiche refusée, ou un vrai oubli) ;
 * « pas gardé » (rien n'a été envoyé : normal pour une recherche ou un filtre). Studio d'essai seulement (DOUBLURE=1), sur une base jetable : il écrit partout.
 */
import fs from "node:fs"; import { createRequire } from "node:module";
const F = process.cwd(), { contexte, lireEssai } = await import(F + "/scripts/essai-client/captures.mjs"), { chromium } = createRequire(F + "/")("playwright");
const [dir, cle, sortie, ...o] = process.argv.slice(2), lu = (n) => o.find((a) => a.startsWith(`--${n}=`))?.split("=")[1], a = (n) => o.includes(`--${n}`);
const VISITE = o.find((x) => x.startsWith("--visite="))?.split("=")[1]; const e = VISITE ? { origine: VISITE, clients: { alcove: { projet: "3yyko40sd7n0o0f7", email: "" } } } : lireEssai(dir), client = e.clients[cle] ?? { email: cle, projet: "" }, tel = a("tel"), T0 = Date.now(), duree = Number(lu("duree") ?? 300) * 1000, fond = Number(lu("fond") ?? 3), reste = () => duree - (Date.now() - T0);
const JAMAIS = /^(FR$|EN$|déconnexion|se déconnecter|supprimer|effacer|vider|retirer|résilier|quitter|tout supprimer|recommencer à zéro|remettre à zéro|réinitialiser|désabonner|arrêter|log ?out|delete|remove|clear|fermer|annuler|close|cancel)/i;
const ENREGISTRER = /^(enregistrer|sauvegarder|valider|garder|mettre à jour|appliquer|c'est bon|terminé|save|apply|update|keep)\b/i;
const dit = (x) => fs.appendFileSync(sortie, JSON.stringify({ client: cle, app: tel ? "tel" : "ordi", ...x }) + "\n");

const dansLaPage = () => {
  const p = (s) => (s ?? "").replace(/\s+/g, " ").trim();
  const sans = (l) => { const c = l.cloneNode(true); c.querySelectorAll("input,select,textarea,button,option,svg").forEach((x) => x.remove()); return p(c.textContent); };
  const vu = (x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (x.checkVisibility?.({ visibilityProperty: true }) ?? true); };
  const fenetre = () => [...document.querySelectorAll('[role="dialog"]')].filter((d) => vu(d) && !d.closest("[data-syna-shell] aside") && d.getBoundingClientRect().width > 60).map((d) => ({ d, r: Number(d.dataset.rang ?? 0) })).sort((x, y) => x.r - y.r).at(-1)?.d ?? null;
  const nom = (x) => p(x.getAttribute("aria-label") || (x.matches("input,select,textarea") ? (x.labels?.[0] ? sans(x.labels[0]) : "") || x.placeholder || x.name || x.id : x.innerText) || x.getAttribute("title") || "").slice(0, 70);
  const section = (x) => { for (let q = x.parentElement; q && q !== document.body; q = q.parentElement) { if (q.matches('[role="dialog"]')) return "▣ " + (q.getAttribute("aria-label") || p(q.querySelector("h2,h3")?.innerText)).slice(0, 44); const h = q.matches("section,fieldset,details,form,article,li,aside,[role=region],[role=tabpanel],[role=radiogroup],[role=group]") && (q.getAttribute("aria-label") || p(q.querySelector(":scope > legend, :scope > summary, h1, h2, h3, h4")?.innerText)); if (h) return h.slice(0, 44); } return ""; };
  const CH = 'input:not([type=hidden]):not([type=file]):not([type=password]):not([type=submit]),select,textarea,[role=switch],[role=radio],[role=checkbox],[role=slider],[role=menuitemradio],[role=menuitemcheckbox],[aria-pressed],[role=tab],[contenteditable=true]', BT = 'button,summary,[role=tab],[role=button],[role=menuitem]';
  const genre = (x) => x.matches("select") ? "liste" : x.matches("textarea,[contenteditable=true]") ? "texte" : x.matches("input") ? (x.type === "checkbox" ? "case" : x.type === "radio" ? "option" : x.type === "range" ? "curseur" : x.type || "text") : x.matches("[role=tab]") ? "onglet" : x.matches("[role=radio],[role=menuitemradio]") ? "option" : x.matches("[role=slider]") ? "curseur" : "bascule";
  const val = (x) => x.matches("input[type=checkbox],input[type=radio]") ? String(x.checked) : x.matches("input,select,textarea") ? x.value : ["aria-pressed", "aria-checked", "aria-selected", "aria-valuenow"].map((k) => x.getAttribute(k)).filter((v) => v !== null).join("|") || p(x.innerText);
  const ou = (x) => (!document.querySelector("main") || x.closest("main") || x.closest('[role="dialog"]') ? "" : "cadre ");
  const lister = (sel, f) => { const n = new Map(), r = fenetre() ?? document; return [...r.querySelectorAll(sel)].filter(vu).map((x) => { const b = f(x), i = n.get(b) ?? 0; n.set(b, i + 1); const cle = i ? `${b}#${i}` : b; x.dataset.tk = cle; return { x, cle }; }); };
  window.__T = {
    champs: () => lister(CH, (x) => `${ou(x)}${genre(x)}|${section(x)}|${nom(x)}`).map(({ x, cle }) => ({ cle, g: genre(x), v: val(x), eteint: x.disabled || x.readOnly || x.getAttribute("aria-disabled") === "true", type: x.type ?? "", mode: x.inputMode ?? "", min: x.min ?? "", max: x.max ?? "", long: x.maxLength > 0 ? x.maxLength : 0, opts: x.options ? [...x.options].filter((q) => !q.disabled).map((q) => q.value) : null, titre: x.getAttribute("title") ?? "", sig: `${genre(x)}|${ou(x)}${String(x.className).slice(0, 80)}|${x.parentElement?.className?.toString().slice(0, 60)}` })),
    boutons: () => lister(BT, (x) => `${ou(x)}bouton|${section(x)}|${nom(x)}`).map(({ x, cle }) => ({ cle, nom: nom(x), eteint: x.disabled || x.getAttribute("aria-disabled") === "true", sig: `${ou(x)}${String(x.className).slice(0, 90)}|${p(x.innerText).slice(0, 26)}`, sig2: `${ou(x)}${String(x.className).slice(0, 90)}|${x.parentElement?.className?.toString().slice(0, 60)}`, cadre: !!ou(x), choisi: ["aria-pressed", "aria-selected", "aria-checked"].some((k) => x.getAttribute(k) === "true") })),
    une: (cle) => { const f = [...document.querySelectorAll("[data-tk]")].find((x) => x.dataset.tk === cle && x.isConnected && vu(x)); if (f) return val(f); window.__T.champs(); const g = [...document.querySelectorAll("[data-tk]")].find((x) => x.dataset.tk === cle && vu(x)); return g ? val(g) : null; },
    etat: () => ({ url: (window.__loc ?? location).pathname + (window.__loc ?? location).search, fenetre: fenetre() ? section(fenetre().querySelector("*") ?? fenetre()) : "", mots: [...document.querySelectorAll('[role="alert"],[role="status"]')].map((x) => p(x.innerText)).filter(Boolean).join(" ; ").slice(0, 200), n: (fenetre() ?? document).querySelectorAll("*").length }),
  };
};

const b = await chromium.launch(), ctx = VISITE ? await b.newContext(tel ? { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, locale: "fr-FR", timezoneId: "Europe/Paris" } : { viewport: { width: 1440, height: 900 }, locale: "fr-FR", timezoneId: "Europe/Paris" }) : await contexte(b, dir, client.email, { telephone: tel });
if (VISITE) await ctx.addInitScript(() => { let f = window.fetch.bind(window); window.__gestes = []; window.__vol = 0; Object.defineProperty(window, "fetch", { configurable: true, get: () => (u, x) => { const m = String(x?.method ?? "GET").toUpperCase(), c = String(u?.url ?? u); if (!/\/api\//.test(c)) return f(u, x); window.__vol++; return f(u, x).then((r) => { if (m !== "GET" || r.status >= 400) window.__gestes.push(`${m} ${c.replace(/^https?:\/\/[^/]+/, "").replace("3yyko40sd7n0o0f7", "…").slice(0, 90)} ${r.status}`); return r; }).finally(() => window.__vol--); }, set: (v) => { f = v.bind(window); } }); });
await ctx.addInitScript(`(${dansLaPage})()`);
if (a("sombre")) await ctx.addInitScript(() => { try { localStorage.setItem("ecs-theme", "dark"); } catch {} });
if (a("grand") || a("cote")) await ctx.request.put(`${e.origine}/api/studio/ui-prefs`, { data: {}, headers: { origin: e.origine } }).catch(() => {});
// Une connexion de téléphone : la réponse est lue tout de suite par le Studio, et n'arrive qu'après. C'est là qu'une ancienne lecture défait un réglage.
if (a("lent")) await ctx.route("**/api/**", async (r) => { const get = r.request().method() === "GET"; try { const rep = await r.fetch({ timeout: 30000 }); await new Promise((x) => setTimeout(x, get ? 1100 : 450)); await r.fulfill({ response: rep }); } catch { await r.abort().catch(() => {}); } });
const tours = new Set(), vus = new Set(), portesVues = new Map(); let nChamps = 0, nEcrans = 0, defauts = 0;

async function ouvrir(onglet) {
  const page = await ctx.newPage(), v = { ecrits: [], erreurs: [], enCours: 0 }; page.setDefaultTimeout(3500);
  const api = (q) => q.url().includes("/api/");
  page.on("request", (q) => { if (api(q)) v.enCours++; }); page.on("requestfinished", (q) => { if (api(q)) v.enCours--; }); page.on("requestfailed", (q) => { if (api(q)) v.enCours--; });
  page.on("pageerror", (x) => v.erreurs.push(String(x.message).slice(0, 200)));
  page.on("response", (r) => { const m = r.request().method(); if (api(r.request()) && (m !== "GET" || r.status() >= 400)) v.ecrits.push(`${m} ${r.url().replace(e.origine, "").replace(client.projet, "…").slice(0, 90)} ${r.status()}`); });
  page.on("dialog", (d) => d.dismiss().catch(() => {})); page.on("popup", (q) => q.close().catch(() => {})); page.on("filechooser", () => {});
  await aller(page, onglet); return { page, v };
}
async function aller(page, onglet) {
  if (VISITE) { await page.goto(`${VISITE}/studio.html`, { waitUntil: "domcontentloaded", timeout: 45000 }); await page.waitForFunction(() => window.next?.router && document.querySelector("main button") && Object.keys(document.querySelector("main button")).some((k) => k.startsWith("__reactProps")), null, { timeout: 20000 }).catch(() => {}); await page.evaluate((u) => window.next.router.push(u), onglet.startsWith("/") ? onglet : `/studio/${client.projet}/${onglet}`); await page.waitForFunction((o) => window.__loc.pathname.endsWith(o), onglet, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(900); await page.waitForFunction(() => !window.__vol && !document.querySelector("main .animate-spin"), null, { timeout: 9000 }).catch(() => {}); await page.waitForTimeout(400); return; }
  await page.goto(onglet.startsWith("/") ? e.origine + onglet : `${e.origine}/studio/${client.projet}/${onglet}`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(() => { const m = document.querySelector("main") ?? document.body; if (!m || m.innerText.trim().length < 30 || m.querySelector(".animate-spin")) return false; const q = [...m.querySelectorAll("button")]; return !q.length || q.some((x) => Object.keys(x).some((k) => k.startsWith("__reactProps"))); }, null, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(700);
}
const calme = async (page, v, ms = 5000) => { const t = Date.now(); if (VISITE) { await page.waitForFunction(() => !window.__vol, null, { timeout: ms }).catch(() => {}); v.ecrits.push(...await page.evaluate(() => window.__gestes?.splice(0) ?? []).catch(() => [])); return; } while (v.enCours > 0 && Date.now() - t < ms) await page.waitForTimeout(80); };
const sel = (cle) => `[data-tk=${JSON.stringify(cle)}]`;
async function appuyer(page, cle) { await page.evaluate(() => { __T.champs(); __T.boutons(); }); const l = page.locator(sel(cle)).first(); if (!(await l.count())) return false; await l.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {}); return l.click({ timeout: 2500 }).then(() => true, () => false); }
async function suivre(page, v, chemin) { for (const c of chemin) { if (!(await appuyer(page, c))) return false; await page.waitForTimeout(450); await calme(page, v, 4000); await page.waitForTimeout(150); } return true; }

const jour = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
function nouvelle(c) {
  const t = c.type;
  if (c.g === "liste") return c.opts.find((x) => x !== c.v && x !== "") ?? c.opts.find((x) => x !== c.v);
  if (t === "number") { const n = Number(c.v || 0), M = c.max === "" ? Infinity : Number(c.max); return String(n + 1 <= M ? n + 1 : n - 1); }
  if (t === "range") { const n = Number(c.v), M = Number(c.max || 100), m = Number(c.min || 0), p = (M - m) / 4; return String(Math.round((n + p <= M ? n + p : n - p) * 100) / 100); }
  if (t === "date") return c.v === jour(9) ? jour(10) : jour(9); if (t === "time") return c.v === "10:30" ? "11:30" : "10:30"; if (t === "month") return "2027-03"; if (t === "datetime-local") return `${jour(9)}T10:30`;
  if (t === "color") return c.v === "#336699" ? "#996633" : "#336699"; if (t === "email") return "essai@exemple.test"; if (t === "tel") return "06 12 34 56 78"; if (t === "url") return "https://exemple.test/essai";
  const N = c.cle.split("|").pop().toLowerCase(), autre = (x, y) => (c.v === x ? y : x);
  if (/siren|siret/.test(N)) return autre("73282932000074", "55208131766522"); if (/iban/.test(N)) return "FR7630006000011234567890189"; if (/tva intra|numéro de tva|n° de tva/.test(N)) return "FR44732829320"; if (/avis google/.test(N)) return "https://g.page/r/CabcDEF123456/review";
  if (/téléphone|portable|whatsapp/.test(N)) return autre("06 12 34 56 78", "06 87 65 43 21"); if (/e-?mail/.test(N) && t !== "email") return "essai@exemple.test"; if (/^(site|adresse du site|lien|instagram|facebook|tiktok)/.test(N) && !c.v) return "https://exemple.test/essai"; if (/heure|horaire|ouvre|ferme/.test(N) && /^\d\d?[h:]\d\d$/.test(c.v)) return c.v.replace(/^\d\d?/, (h) => String((Number(h) + 1) % 24).padStart(2, "0"));
  if (/^-?[\d\s]+([.,]\d+)?\s*(€|%)?$/.test(c.v)) { const n = c.v.replace(/[^\d]/g, ""); return c.v.includes(",") ? "12,50" : c.v.includes(".") ? "12.50" : String((Number(n) || 0) + 1).slice(0, c.long || 9); }
  if (/code postal|postal/i.test(c.cle)) return "69003"; if (/numeric|decimal/.test(c.mode)) return c.v === "12" ? "15" : "12"; if (/siret/i.test(c.cle)) return "73282932000074"; if (/prix|montant|tarif|coût|quantité|stock|budget|objectif/i.test(c.cle) && !c.v) return "12";
  const s = c.v ? `${c.v.slice(0, 400)} essai` : "Essai de saisie"; return c.long ? s.slice(-c.long) : s;
}
/** Change un réglage et dit ce qu'il devient tout de suite, puis après deux secondes. */
async function eprouver(page, v, c) {
  await page.evaluate(() => __T.champs()); const l = page.locator(sel(c.cle)).first(); if (!(await l.count())) return { parti: true };
  const avant = await page.evaluate((k) => __T.une(k), c.cle); if (avant === null) return { parti: true }; const n0 = v.ecrits.length, e0 = v.erreurs.length, etat0 = await page.evaluate(() => __T.etat()); let voulu = null;
  try {
    if (["case", "option", "bascule", "onglet"].includes(c.g)) { if (c.type === "checkbox" || c.type === "radio") { const petit = await l.evaluate((x) => x.getBoundingClientRect().width < 6 || getComputedStyle(x).opacity === "0"); if (petit) await l.evaluate((x) => (x.labels?.[0] ?? x).click()); else await l.click({ timeout: 2000 }); } else await l.click({ timeout: 2500 }); }
    else if (c.g === "curseur" && c.type !== "range") { await l.focus(); await l.press("ArrowRight"); await l.press("ArrowRight"); }
    else { voulu = nouvelle({ ...c, v: avant ?? c.v }); if (voulu === undefined) return { rien: true }; if (c.g === "liste") await l.selectOption(voulu, { timeout: 2000 }); else { await l.fill(voulu, { timeout: 2000 }); } }
  } catch (x) { return { bloque: String(x.message).split("\n")[0].slice(0, 140), avant }; }
  await page.waitForTimeout(260); const v1 = await page.evaluate((k) => __T.une(k), c.cle);
  if (c.g === "texte" || ["text", "email", "tel", "url", "number", "date", "time", "search", "color", "month"].includes(c.g)) await l.evaluate((x) => x.blur()).catch(() => {});
  await page.waitForTimeout(1500); await calme(page, v, 4000); await page.waitForTimeout(250); const v2 = await page.evaluate((k) => __T.une(k), c.cle), etat = await page.evaluate(() => __T.etat());
  return { avant, voulu, v1, v2, ecrits: v.ecrits.slice(n0), erreurs: v.erreurs.slice(e0), etat, change: etat.fenetre !== etat0.fenetre || etat.url !== etat0.url, mots: etat.mots !== etat0.mots ? etat.mots : "" };
}

async function ecran(onglet, chemin) {
  let { page, v } = await ouvrir(onglet).catch((x) => { dit({ onglet, chemin, quoi: "page impossible", detail: String(x.message).slice(0, 160) }); return {}; }); if (!page) return [];
  try {
    if (!chemin.length && !VISITE && !page.url().includes(onglet)) return [];
    if (!(await suivre(page, v, chemin))) { dit({ onglet, chemin, quoi: "chemin perdu" }); return []; }
    nEcrans++; const tous = await page.evaluate(() => __T.champs()), neufs = [];
    for (const c of tous) { if (c.cle.startsWith('cadre') !== a('cadre')) continue; if (/\|(Langue|Language)\|/.test(c.cle) || /^cadre .*(mode (sombre|clair)|dark mode|light mode)/i.test(c.cle)) continue; const k = c.cle.startsWith("cadre") ? c.cle : `${onglet}|${c.cle}`; const s = `${onglet}|${c.sig}|${c.cle.split("|").pop()}`, n = portesVues.get(s) ?? 0; if (vus.has(k) || n >= 2) continue; vus.add(k); portesVues.set(s, n + 1); neufs.push(c); }
    // Les options d'un même groupe se testent l'une après l'autre ; celle déjà choisie est gardée pour la fin.
    const l = neufs.filter((c) => !c.eteint).sort((x, y) => (/^true/.test(x.v) && x.g !== "case" && x.g !== "bascule") - (/^true/.test(y.v) && y.g !== "case" && y.g !== "bascule"));
    for (const c of neufs.filter((x) => x.eteint)) dit({ onglet, chemin, cle: c.cle, quoi: "éteint", titre: c.titre });
    const faits = []; let revoir = false;
    for (const c of l) {
      if (reste() < 8000) break;
      if ((c.g === "option" || c.g === "onglet") && /^true/.test((await page.evaluate((k) => __T.une(k), c.cle)) ?? "")) continue;
      const r = await eprouver(page, v, c); if (r.parti) { vus.delete(c.cle.startsWith('cadre') ? c.cle : `${onglet}|${c.cle}`); revoir = true; continue; } nChamps++; if (r.rien) continue;
      const base = { onglet, chemin, cle: c.cle, avant: String(r.avant).slice(0, 60), voulu: r.voulu?.slice?.(0, 60), v1: String(r.v1).slice(0, 60), v2: String(r.v2).slice(0, 60), ecrits: r.ecrits, mots: r.mots };
      if (r.erreurs?.length) { defauts++; dit({ ...base, quoi: "ERREUR", erreurs: r.erreurs }); }
      if (r.ecrits?.some((x) => / [45]\d\d$/.test(x))) { dit({ ...base, quoi: "REFUS DU SERVEUR" }); }
      if (r.bloque) dit({ ...base, quoi: "BLOQUÉ", detail: r.bloque });
      else if (r.v1 === r.avant && r.v2 === r.avant) { if (!r.change) { defauts++; dit({ ...base, quoi: "NE BOUGE PAS" }); } }
      else if (r.v2 !== r.v1 && r.v2 !== null) { defauts++; dit({ ...base, quoi: "SE DÉFAIT" }); }
      else if (r.v2 !== null) faits.push({ c, r });
      if (r.change) { // une fenêtre s'est ouverte, ou l'adresse a changé : on revient à l'écran de départ
        const ici = await page.evaluate(() => __T.etat()); if (ici.fenetre && !chemin.length) { await page.keyboard.press("Escape"); await page.waitForTimeout(250); } else { await aller(page, onglet); if (!(await suivre(page, v, chemin))) break; faits.length = 0; }
      }
    }
    if (faits.length) {
      // Enregistrer ce qui attend un bouton : le premier « Enregistrer » allumé, puis les suivants.
      const n0 = v.ecrits.length, boutons = (await page.evaluate(() => __T.boutons())).filter((x) => !x.eteint && ENREGISTRER.test(x.nom)).slice(0, 3); let motsE = "";
      for (const q of boutons) { if (await appuyer(page, q.cle)) { await page.waitForTimeout(700); await calme(page, v, 6000); await page.waitForTimeout(400); motsE += (await page.evaluate(() => __T.etat())).mots + " "; } }
      const envois = v.ecrits.slice(n0), S1 = {}; for (const { c, r } of faits) S1[c.cle] = (await page.evaluate((k) => __T.une(k), c.cle)) ?? r.v2;
      await aller(page, onglet); const suivi = await suivre(page, v, chemin);
      if (!suivi) dit({ onglet, chemin, quoi: "chemin perdu après enregistrement", envois });
      else { await page.waitForTimeout(500); const S2 = Object.fromEntries((await page.evaluate(() => __T.champs())).map((x) => [x.cle, x.v]));
        for (const { c, r } of faits) { const apres = S2[c.cle], ecrit = [...r.ecrits, ...(["texte", "text", "number", "date", "time", "email", "tel", "url", "liste", "case", "color"].includes(c.g) ? envois : [])];
          const k = { onglet, chemin, cle: c.cle, avant: String(r.avant).slice(0, 60), pose: String(S1[c.cle]).slice(0, 60), retrouve: apres === undefined ? null : String(apres).slice(0, 60), ecrits: ecrit.slice(0, 4), mots: (r.mots + " " + motsE).trim().slice(0, 160), boutons: boutons.map((x) => x.nom) };
          if (apres === undefined) dit({ ...k, quoi: "plus là après recharge" }); else if (apres !== S1[c.cle]) { if (ecrit.length) defauts++; dit({ ...k, quoi: ecrit.length ? "ENVOYÉ, PAS RETROUVÉ" : "pas gardé" }); } else dit({ ...k, quoi: "tenu" }); } }
    }
    // Les portes : ce qu'un bouton ouvre (fenêtre, panneau, liste), sans recharger tant qu'on peut revenir.
    if (chemin.length >= fond || reste() < 15000) return [];
    const suites = revoir && !tours.has(onglet + chemin.join()) ? (tours.add(onglet + chemin.join()), [chemin]) : [], portes = (await page.evaluate(() => __T.boutons())).filter((x) => { if (x.eteint || x.choisi || !x.nom || (x.cadre && !a('cadre')) || JAMAIS.test(x.nom) || ENREGISTRER.test(x.nom)) return false; const s = (x.cadre ? "cadre" : onglet) + "|" + x.sig, s2 = (x.cadre ? "cadre" : onglet) + "|~" + x.sig2, n = portesVues.get(s) ?? 0, n2 = portesVues.get(s2) ?? 0; if (n >= 1 || n2 >= 6) return false; portesVues.set(s, n + 1); portesVues.set(s2, n2 + 1); return true; });
    for (const q of portes) {
      if (reste() < 9000) break;
      const avant = await page.evaluate(() => __T.etat()), n0 = v.erreurs.length; if (!(await appuyer(page, q.cle))) continue;
      await page.waitForTimeout(420); await calme(page, v, 3500); await page.waitForTimeout(120);
      const apres = await page.evaluate(() => __T.etat()).catch(() => null); if (!apres) { await aller(page, onglet); await suivre(page, v, chemin); continue; }
      if (v.erreurs.length > n0) { defauts++; dit({ onglet, chemin: [...chemin, q.cle], quoi: "ERREUR", erreurs: v.erreurs.slice(n0) }); }
      const ch = await page.evaluate(() => __T.champs()), bt = await page.evaluate(() => __T.boutons());
      const neuf = ch.some((c) => !vus.has(c.cle.startsWith("cadre") ? c.cle : `${onglet}|${c.cle}`) && !c.eteint) || (apres.fenetre !== avant.fenetre && bt.some((x) => !JAMAIS.test(x.nom) && !portesVues.has((x.cadre ? "cadre" : onglet) + "|" + x.sig)));
      if (neuf && apres.url === avant.url) suites.push([...chemin, q.cle]);
      if (apres.url !== avant.url || apres.fenetre !== avant.fenetre || Math.abs(apres.n - avant.n) > 3) { if (apres.fenetre && !avant.fenetre && apres.url === avant.url) { await page.keyboard.press("Escape"); await page.waitForTimeout(260); const r = await page.evaluate(() => __T.etat()); if (r.fenetre) { await aller(page, onglet); await suivre(page, v, chemin); } } else { await aller(page, onglet); if (!(await suivre(page, v, chemin))) break; } }
    }
    return suites;
  } catch (x) { dit({ onglet, chemin, quoi: "contrôle arrêté", detail: String(x.message).split("\n")[0].slice(0, 200) }); return []; } finally { await page.close().catch(() => {}); }
}
for (const onglet of lu("onglet").split(",")) { const t = Date.now(), file = [[]]; const d0 = defauts, c0 = nChamps, e0 = nEcrans; while (file.length && reste() > 10000) file.push(...await ecran(onglet, file.shift())); console.log(`${cle} ${tel ? "tel" : "ordi"} ${onglet} : ${nEcrans - e0} écrans, ${nChamps - c0} réglages, ${defauts - d0} défauts, reste ${file.length} (${Math.round((Date.now() - t) / 1000)} s)`); }
await b.close();
