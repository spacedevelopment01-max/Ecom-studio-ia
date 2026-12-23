/**
 * LES SPÉCIALISTES DU SITE DESSINÉ, JOUÉS DANS LE VRAI STUDIO (23 décembre 2026). La doublure (`doublure.mjs`) leur passe les vraies
 * demandes du Studio : le concepteur et son juge, le dessinateur, le photographe, celui qui code, celui qui regarde, et SINA qui mène la
 * conversation. Tout le reste est le vrai Studio : ses tâches de fond, ses réservations, ses contrôles dans un vrai navigateur, ses écrans.
 * C'est la répétition gratuite à faire avant tout essai payant de cette méthode.
 *
 * DOUBLURE_SITE=fauteuil (une boutique) ou plombier (une entreprise de services) : le client inventé du parcours entier.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { repondre } from "../../tests/site-dessine-atelier";
import { ajoutFauteuil, ajoutPlombier, PAGES_FAUTEUIL, PAGES_PLOMBIER, PLAN_FAUTEUIL, PLAN_PLOMBIER } from "../../tests/site-dessine-marques";
import { SCENES } from "../../tests/tenue-fauteuil-fixtures";

const sharp = createRequire(path.join(process.cwd(), "package.json"))("sharp") as typeof import("sharp");
const services = process.env.DOUBLURE_SITE === "plombier", PLAN = services ? PLAN_PLOMBIER : PLAN_FAUTEUIL;
const atelier = repondre(PLAN, { pages: services ? PAGES_PLOMBIER : PAGES_FAUTEUIL, mot: services ? "Un prix dit avant de commencer." : "Ta place, le soir.", ajout: services ? ajoutPlombier : ajoutFauteuil });

/** Le spécialiste demandé, reconnu à la forme de sa réponse. */
const QUI: [string, (k: Set<string>) => boolean][] = [
  ["syna-dessin-ajout-1", (k) => k.has("compris") && k.has("sous")],
  ["syna-dessin-plan-1", (k) => k.has("morceaux") && k.has("sections")], ["syna-dessin-plan-pages-1", (k) => k.has("pages") && k.size === 1], ["syna-dessin-retouche-1", (k) => k.has("changements")],
  ["syna-dessin-juge-1", (k) => k.has("corrections") && k.has("avis")], ["syna-dessin-planche-1", (k) => k.has("refus") && k.has("avis")], ["syna-dessin-photo-relecture-1", (k) => k.has("fidele")],
  ["syna-dessin-code-accueil-1", (k) => k.has("feuille")], ["syna-dessin-code-page-1", (k) => k.has("parties") && k.has("notes")], ["syna-dessin-mots-1", (k) => k.has("mots") && k.size === 1],
  ["syna-dessin-fiches-1", (k) => k.has("fiches")], ["syna-dessin-regard-1", (k) => k.has("note") && k.has("defauts")], ["syna-dessin-relecture-1", (k) => k.has("defauts") && k.has("avis")],
];
/** Les jetons que le vrai spécialiste écrirait (réflexion comprise), d'après les coûts mesurés ou attendus (`dessin/couts.ts`) : la dépense jouée ressemble à la vraie. */
const JETONS: Record<string, number> = { "syna-dessin-ajout-1": 5_000, "syna-dessin-plan-1": 5_000, "syna-dessin-juge-1": 1_600, "syna-dessin-relecture-1": 800, "syna-dessin-plan-pages-1": 11_000, "syna-dessin-retouche-1": 2_200, "syna-dessin-planche-1": 1_000, "syna-dessin-photo-relecture-1": 700, "syna-dessin-code-accueil-1": 24_000, "syna-dessin-code-page-1": 11_000, "syna-dessin-mots-1": 3_500, "syna-dessin-fiches-1": 4_000, "syna-dessin-regard-1": 2_200 };
export const jetons = (cles: string[]): number => JETONS[QUI.find(([, f]) => f(new Set(cles)))?.[0] ?? ""] ?? 600;
/** La réponse d'un spécialiste du site ; undefined : cette demande n'est pas pour lui. */
export function reponse(cles: string[], prompt: string): unknown {
  // Le relecteur des images de sa planche : chaque case nommée dans sa demande, jugée bonne.
  const cases = cles.length === 1 && cles[0] === "images" ? /^Cases : (.+)\.$/m.exec(prompt)?.[1] : null;
  if (cases) return { images: cases.split(", ").map((c) => ({ case: c.replace(/ \(.*$/, ""), identique: true, textesLus: [], logoPresent: false, personne: false, logoFonceSurFondSombre: false, produitFidele: /photo du produit/.test(c) ? true : null, texteCoupe: false, note: 9, pourquoi: "Fidèle, avec la lumière demandée.", inventes: [], aussiSurLApercu: [] })) };
  const qui = QUI.find(([, f]) => f(new Set(cles)))?.[0];
  if (!qui) return undefined;
  if (qui === "syna-dessin-retouche-1") {
    // Ses mots entre guillemets deviennent le titre de la deuxième partie de la page dont il parle.
    // La page ou la partie qu'il ajoute, seule sous ses yeux : son titre change.
    const seule = /^PAGE « ([\w-]+) » \(([^)]*)\) :\n1\. (\{.*\})$/m.exec(prompt), mots = /CE QUE LE CLIENT VEUT CHANGER \(ses mots\) : « ([\s\S]*) »$/.exec(prompt)?.[1] ?? "";
    if (seule && seule[1] !== "home" && !/^PAGE « home »/m.test(prompt)) { const s = JSON.parse(seule[3]) as { nom: string; textes: string[] }, titre = [...mots.matchAll(/« ([^»]{3,90}) »/g)].map((m) => m[1]).at(-1) ?? s.textes[0]; return { compris: `Un autre titre pour « ${s.nom} » : je l'écris.`, changements: [{ page: seule[1], section: 1, nouvelle: { ...s, textes: [titre, ...s.textes.slice(1)] } }], ajouts: null, dessins: [] }; }
    // Avant que son site soit construit, une partie de plus se pose sur le dessin de sa voisine.
    if (/^Ajoute une partie/.test(mots)) return { compris: "J'ajoute cette partie juste avant les questions.", changements: [], ajouts: [{ page: "home", apres: 5, nouvelle: (services ? ajoutPlombier : ajoutFauteuil)("").sections[0] }], dessins: [] };
    const dit = [...prompt.matchAll(/« ([^»]{3,90}) »/g)].map((m) => m[1]), page = "home", s = PLAN.sections[1], titre = dit.filter((x) => !/^(Accueil|Contact|Questions|À propos)$/.test(x) && prompt.split(x).length < 4).at(-1) ?? "Ta place à toi, même en appartement.";
    return { compris: `Un autre titre pour « ${s.nom} » : je l'écris.`, changements: [{ page, section: 2, nouvelle: { ...s, textes: [titre.charAt(0).toUpperCase() + titre.slice(1), ...s.textes.slice(1)] } }], ajouts: null, dessins: [] };
  }
  return atelier.reponse({ tache: "strategy", promptKey: qui, prompt, detail: null as never, plafondDeLAppel: null, refus: null } as never);
}

// ---------------------------------------------------------------- les images : ses photos, et les dessins de ses pages
const ICI = process.cwd(), SITE = path.join(ICI, "public/sections/photos"), RESSOURCES = path.join(ICI, "tests/fixtures");
const trouver = (nom: string): string | null => { for (const d of [SITE, ...["tenue-fauteuil", "fauteuil", "tenue"].map((x) => path.join(RESSOURCES, x))]) { const f = path.join(d, nom); if (fs.existsSync(f)) return f; } return null; };
const { photo: photoDuFauteuil } = await import("../../tests/tenue-fauteuil-fixtures");
let nPhoto = 0;
async function unePhoto(w: number, h: number): Promise<Buffer> {
  const i = nPhoto++;
  if (!services) { const l = Object.values(SCENES), s = l[i % l.length]; return sharp(await photoDuFauteuil(s.file, s.crop as never)).resize(w, h, { fit: "cover" }).png().toBuffer(); }
  const l = ["sv-sdb.jpg", "sv-reno.jpg", "sv-depannage.jpg", "sv-cuisine.jpg", "bi-atelier.jpg", "sv-exterieur.jpg", "im-cuisine.jpg", "sv-equipe.jpg", "im-maison.jpg", "bi-carnet.jpg"].map(trouver).filter((x): x is string => !!x);
  return sharp(l[i % l.length]).resize(w, h, { fit: "cover" }).png().toBuffer();
}
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Un texte posé en lignes : [le dessin, sa hauteur]. */
function pose(t: string, x: number, y: number, taille: number, large: number, o: { titre?: boolean; centre?: boolean; couleur: string; gras?: boolean }): [string, number] {
  const max = Math.max(8, Math.floor(large / (taille * (o.titre ? 0.52 : 0.5)))), lignes: string[] = [];
  for (const mot of t.split(/\s+/)) { const l = lignes.at(-1); if (l != null && `${l} ${mot}`.length <= max) lignes[lignes.length - 1] = `${l} ${mot}`; else lignes.push(mot); }
  const pas = taille * (o.titre ? 1.12 : 1.5);
  return [`<text x="${x}" y="${y + taille}" font-family="${o.titre ? "DejaVu Serif" : "Inter"}" font-size="${taille}" ${o.gras ? `font-weight="600"` : ""} fill="${o.couleur}"${o.centre ? ` text-anchor="middle"` : ""}>${lignes.map((l, i) => `<tspan x="${x}"${i ? ` dy="${pas}"` : ""}>${esc(l)}</tspan>`).join("")}</text>`, lignes.length * pas];
}
/** Le dessin d'une page, d'après la demande faite au dessinateur : ses parties dans l'ordre, ses mots, ses photos, l'en-tête et le pied. */
async function unDessin(prompt: string, w: number, h: number): Promise<Buffer> {
  const [encre, papier, doux, accent] = services ? ["#1D2A33", "#FFFFFF", "#EEF2F4", "#1F6F8B"] : ["#2B1B14", "#FBF6EF", "#F1E5D8", "#A4522F"], tel = /Vue TÉLÉPHONE/.test(prompt), marque = "Alcôve";
  const parties = [...prompt.matchAll(/^SECTION \d+ « ([^»]+) » : disposition : (.*?) ; fond : (.*?) ; textes exacts, dans l'ordre : (.*)$/gm)].map(([, nom, disposition, fond, reste]) => ({ nom, disposition, fond, photo: / ; photo : /.test(reste) || fond === "photo", textes: [...reste.split(/ ; (?:la liste montre|photo : |à la place)/)[0].matchAll(/« ([^»]+) »/g)].map((m) => m[1]), lignes: [...(/ ; la liste montre[^:]*: (.*?)(?: ; photo : |\.$)/.exec(reste)?.[1] ?? "").matchAll(/« ([^»]+) »/g)].map((m) => m[1]) }));
  const avecEntete = /EN-TÊTE/.test(prompt) && !/AUCUN logo ni en-tête/.test(prompt), avecPied = /PIED DE PAGE sur fond/.test(prompt) && !tel, haut = avecEntete ? (tel ? 150 : 84) : 0, bas = avecPied ? 210 : 0;
  const vues = tel ? parties.slice(0, 1) : parties, poids = vues.map((p) => (/ouverture|pleine/.test(p.disposition) ? 1.5 : /centré|bandeau/.test(p.disposition) ? 0.75 : 1)), total = poids.reduce((a, b) => a + b, 0) || 1;
  const dessins: string[] = [], photos: { input: Buffer; left: number; top: number }[] = []; let y = haut;
  const poser = async (x: number, py: number, pw: number, ph: number) => { photos.push({ input: await unePhoto(Math.round(pw), Math.round(ph)), left: Math.round(x), top: Math.round(py) }); };
  for (const [i, p] of vues.entries()) {
    const ph = ((h - haut - bas) * poids[i]) / total, marge = tel ? 60 : 64, sombre = /sombre/.test(p.fond), couleur = /couleur/.test(p.fond), plein = p.photo && /pleine/.test(p.disposition), clair = sombre || couleur || plein;
    dessins.push(`<rect x="0" y="${y}" width="${w}" height="${ph}" fill="${sombre ? encre : couleur ? accent : /doux|crème/.test(p.fond) ? doux : papier}"/>`);
    const [titre, ...suite] = p.textes, ink = clair ? "#FFFFFF" : encre, centre = /centré/.test(p.disposition), deux = p.photo && !plein && !/dessous/.test(p.disposition), large = p.photo && /dessous/.test(p.disposition);
    let tx = centre ? w / 2 : marge, ty = y + 44, tl = w - 2 * marge;
    if (plein) { await poser(0, y, w, ph); ty = y + ph * (centre ? 0.38 : tel ? 0.55 : 0.5); dessins.push(`<rect x="0" y="${y}" width="${w}" height="${ph}" fill="#000" opacity=".34"/>`); }
    else if (large) { await poser(0, y, w, ph * 0.68); ty = y + ph * 0.68 + 18; }
    else if (deux) { const agauche = !/à droite$|carrée à droite/.test(p.disposition), m = w / 2; await poser(agauche ? 0 : m, y, m, ph); tx = agauche ? m + 48 : marge; tl = m - 100; ty = y + ph * 0.24; }
    const [t, th] = pose(titre ?? "", tx, ty, tel ? 78 : plein ? 58 : 42, tl, { titre: true, centre, couleur: ink });
    dessins.push(t); ty += th + 14;
    for (const x of p.lignes.slice(0, 5)) { const [l, lh] = pose(x, marge, ty + 8, 21, w - 2 * marge, { couleur: ink }); dessins.push(`<line x1="${marge}" x2="${w - marge}" y1="${ty}" y2="${ty}" stroke="${ink}" stroke-opacity=".2"/>`, l); ty += lh + 22; }
    for (const x of suite) {
      if (ty > y + ph - 34) break;
      if (x.length < 34 && !/[.?]$/.test(x)) { const bw = x.length * (tel ? 19 : 11.5) + (tel ? 90 : 52), bh = tel ? 84 : 50, bx = centre ? tx - bw / 2 : tx; dessins.push(`<rect x="${bx}" y="${ty + 6}" width="${bw}" height="${bh}" rx="${services ? 4 : bh / 2}" fill="${clair ? "#FFFFFF" : encre}"/><text x="${bx + bw / 2}" y="${ty + 6 + bh * 0.64}" text-anchor="middle" font-family="Inter" font-weight="600" font-size="${tel ? 32 : 19}" fill="${clair ? encre : "#FFFFFF"}">${esc(x)}</text>`); ty += bh + 22; }
      else { const [l, lh] = pose(x, tx, ty, tel ? 36 : 20, Math.min(tl, tel ? 900 : 620), { centre, couleur: ink }); dessins.push(l); ty += lh + 10; }
    }
    y += ph;
  }
  if (avecEntete) {
    const menu = [...(/EN-TÊTE[^\n]*?le menu (« [^;]*)/.exec(prompt)?.[1] ?? "").matchAll(/« ([^»]+) »/g)].map((m) => m[1]);
    dessins.push(`<rect x="0" y="0" width="${w}" height="${haut}" fill="${papier}"/>`, tel ? `<g stroke="${encre}" stroke-width="5">${[56, 74, 92].map((k) => `<line x1="60" x2="112" y1="${k}" y2="${k}"/>`).join("")}</g><text x="${w / 2}" y="94" text-anchor="middle" font-family="DejaVu Serif" font-size="58" fill="${accent}">${marque}</text>`
      : `<text x="64" y="54" font-family="DejaVu Serif" font-size="34" fill="${accent}">${marque}</text>${menu.slice(0, 5).map((m, k) => `<text x="${w - 64 - (Math.min(5, menu.length) - 1 - k) * 128}" y="50" text-anchor="end" font-family="Inter" font-size="17" fill="${encre}">${esc(m)}</text>`).join("")}`);
  }
  if (avecPied) dessins.push(`<rect x="0" y="${h - bas}" width="${w}" height="${bas}" fill="${encre}"/><text x="${w / 2}" y="${h - 54}" text-anchor="middle" font-family="DejaVu Serif" font-size="150" fill="${papier}">${marque}</text>`);
  // Les fonds, puis les photos, puis les mots.
  const calque = (l: string[]) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${l.join("")}</svg>`), fonds = dessins.filter((x) => x.startsWith("<rect") && !/opacity/.test(x) && !/<text/.test(x)), dessus = dessins.filter((x) => !fonds.includes(x));
  return sharp(calque(fonds)).composite([...photos, { input: calque(dessus), left: 0, top: 0 }]).png().toBuffer();
}
/** L'image demandée au fournisseur : un dessin de page ou une photo du site ; undefined : une autre image du Studio. */
export async function image(prompt: string, taille: string | undefined): Promise<string | undefined> {
  const [w, h] = /^\d+x\d+$/.test(taille ?? "") ? taille!.split("x").map(Number) : [1024, 1536];
  if (/^SECTION \d+ « /m.test(prompt)) return (await unDessin(prompt, w, h)).toString("base64");
  if (/Photo de site pour la marque/.test(prompt)) return (await unePhoto(w, h)).toString("base64");
  return undefined;
}

// ---------------------------------------------------------------- SINA, pour ce chemin-là seulement
type Bloc = { type: string; text?: string; content?: unknown };
const textes = (c: unknown): string[] => (typeof c === "string" ? [c] : Array.isArray(c) ? (c as Bloc[]).flatMap((b) => (b.type === "text" ? [b.text ?? ""] : b.type === "tool_result" ? textes(b.content) : [])) : []);
const boutons = (...l: string[]) => `\n\n<boutons>\n${l.join("\n")}\n</boutons>`;
/** Ce que SINA répond : ses mots, et ses gestes. undefined : la réponse d'essai ordinaire. */
export function conversation(messages: { role: string; content: unknown }[], outils: string[]): { texte: string; gestes: { name: string; input: unknown }[] } | undefined {
  if (!outils.includes("site_dessiner")) return undefined;
  const dernier = messages.filter((m) => m.role === "user").at(-1), tous = textes(dernier?.content), studio = tous.filter((x) => x.includes("<studio>") || /^Fait|^Pas fait|^Il a cliqué/.test(x)).join("\n"), mots = tous.filter((x) => !x.includes("<studio>") && !/^Fait|^Pas fait|^Il a cliqué/.test(x)).join("\n"), un = Array.isArray(dernier?.content) && (dernier!.content as Bloc[]).some((b) => b.type === "tool_result");
  // Une image de sa planche, refaite avec ses mots : son cahier d'abord, puis le geste, puis ce qu'elle en voit.
  const lumiere = { name: "brand_finish", input: { redo: ["hero"], guidance: "plus lumineuse, comme un matin d'été", mot_au_client: "Une lumière du matin ira très bien à ta grande image. Je la refais, et le reste de ta planche ne bouge pas." } };
  if (/refais la grande image/i.test(mots)) return { texte: "Je regarde ta planche, puis je la refais dans une lumière du matin.", gestes: [{ name: "cahier_ouvrir", input: { etape: "marque" } }] };
  if (/images? de ta planche (?:est|sont) refaites?|est refaite ; le reste/.test(studio)) return { texte: `Voilà. La lumière entre maintenant par la gauche et ton fauteuil se détache mieux ; ton nom se lit toujours d'un coup d'œil.\n\nC'est la lumière que tu voulais ?${boutons("Oui, c'est ça", "Encore plus claire")}`, gestes: [] };
  // Son dernier geste était l'ouverture du cahier : c'est ce geste qui le dit, pas les mots du cahier (il parle de tous les gestes).
  const dernierGeste = (messages.filter((m) => m.role === "assistant").at(-1)?.content as (Bloc & { name?: string; input?: { etape?: string } })[] | undefined)?.filter?.((b) => b.type === "tool_use").at(-1);
  // Sa marque est validée, donc verrouillée : ses mots exacts la rouvrent, dans le même tour que le geste qui la change.
  const demande = messages.filter((m) => m.role === "user").flatMap((m) => textes(m.content)).filter((x) => /^refais la grande image/i.test(x.trim())).at(-1)?.trim();
  if (un && demande && dernierGeste?.name === "cahier_ouvrir" && dernierGeste.input?.etape === "marque") return { texte: "", gestes: [{ name: "etape_rouvrir", input: { partie: "marque", mots: demande } }, lumiere] };
  if (/^Oui, c'est ça$/.test(mots.trim())) return { texte: "", gestes: [{ name: "brand_kit_validate", input: {} }] };
  if (un && dernierGeste?.name === "brand_kit_validate") return { texte: "C'est gardé : c'est cette image qui servira partout, à commencer par ton site et tes publications.", gestes: [] };
  if (/site_dessin_voir — Fait/.test(studio)) {
    if (/Le dessin de ta (?:page|nouvelle partie)|Ton dessin est à jour/.test(studio)) return { texte: `Voilà le dessin. Je l'ai pensé avec ton site sous les yeux, pour qu'il ne redise rien et qu'il soit de la même main.\n\nIl te va, ou tu veux changer quelque chose ?${boutons("Il me va, ajoute-la à mon site", "Je veux changer quelque chose")}`, gestes: [] };
    if (/L(?:a|es) fiches? de .* (?:est|sont) écrites?/.test(studio)) return { texte: `C'est fait : ses mots à elle, relus contre sa fiche, dans la mise en page que tu aimes. Rien d'autre n'a bougé.\n\nTu me dis si quelque chose manque ? Une matière, une taille, un usage : je l'ajoute.`, gestes: [] };
    if (/est sur (?:ton site|ta page|toutes)/.test(studio)) return { texte: `C'est fait : elle est sur ton site, et rien d'autre n'a bougé. Regarde-la d'abord sur ton téléphone.\n\nTes visiteurs la verront quand on mettra ton site à jour. On le fait maintenant ?${boutons("Oui, mets mon site à jour", "Pas encore")}`, gestes: [] };
    if (/Ton site est fait/.test(studio)) return { texte: `Ton site est là, construit d'après tes dessins. Ouvre-le d'abord sur ton téléphone : c'est là que tes clients le verront.\n\nIl te manque encore tes informations légales. Tu me donnes ton numéro SIRET et la forme de ton entreprise ?`, gestes: [] };
    if (/tes autres pages/.test(studio)) return { texte: `Toutes tes pages sont dessinées, dans la même allure que l'accueil. Prends le temps de les ouvrir une par une.\n\nElles te vont, ou tu veux changer quelque chose ?${boutons("Elles me vont, construis le vrai site", "Je veux changer quelque chose")}`, gestes: [] };
    return { texte: `Voilà ton accueil. Je l'ai pensé autour d'une seule idée : ${PLAN.idee.charAt(0).toLowerCase()}${PLAN.idee.slice(1)}\n\nSur téléphone, je t'ai dessiné le premier écran ; le reste, je le vérifie sur le vrai site.\n\nIl te plaît, ou tu veux changer quelque chose ?${boutons("Il me plaît, fais les autres pages", "Je veux changer quelque chose")}`, gestes: [] };
  }
  if (un && /Il a cliqué « Confirmer »/.test(studio)) return { texte: "C'est parti. Je te montre tout dès que c'est prêt, et rien d'autre ne part sans ta réponse.", gestes: [] };
  if (un && /Noté/.test(studio)) return { texte: "C'est noté : ce sera le fil de ton site. Je commence par dessiner ton accueil, pour que tu le voies avant que je construise quoi que ce soit.", gestes: [{ name: "site_dessiner", input: { temps: "accueil", consigne: mots.slice(0, 300) || PLAN.idee } }] };
  // Une page ou une partie de plus, sur un site déjà construit.
  const nouvellePage = /^(?:Ajoute une page à mon site : |Crée une page pour ma prestation )([\s\S]+)$/.exec(mots.trim()), nouvellePartie = /^Ajoute une partie à ma page « ([^»]+) »[^:]*: ([\s\S]+)$/.exec(mots.trim());
  const fiches = /^Écris (?:la fiche|les fiches) de ([\s\S]+?) dans la mise en page/.exec(mots.trim());
  if (fiches) return { texte: "Je l'écris comme ta première fiche : même mise en page, ses mots à elle, et seulement ce qui est vrai.", gestes: [{ name: "site_dessiner", input: { fiches: [...fiches[1].matchAll(/«\s*([^»]+?)\s*»/g)].map((m) => m[1]) } }] };
  if (/me va[.,]? (?:A|a)joute-la/.test(mots)) return { texte: "Je la construis d'après ce dessin, je la regarde sur téléphone et sur ordinateur, puis je la pose dans ton site. Le reste ne bouge pas.", gestes: [{ name: "site_dessiner", input: { temps: "site" } }] };
  if (nouvellePage) return { texte: "Bonne idée : quelqu'un qui cherche exactement ça tombera sur sa réponse. Je la pense avec ton site sous les yeux, puis je te la dessine.", gestes: [{ name: "site_dessiner", input: { ajout: { quoi: nouvellePage[1].slice(0, 600), nom: services ? "Recherche de fuite" : "La livraison" } } }] };
  if (nouvellePartie) return { texte: "Je l'écris pour cette page-là, sans redire ce qu'elle dit déjà, et je te la dessine d'abord.", gestes: [{ name: "site_dessiner", input: { ajout: { quoi: nouvellePartie[2].slice(0, 600), page: nouvellePartie[1] } } }] };
  if (/construi|vrai site|vraie boutique/i.test(mots)) return { texte: "Je construis ton vrai site d'après tes dessins : les photos, chaque page, puis je le vérifie sur téléphone et sur ordinateur.", gestes: [{ name: "site_dessiner", input: { temps: "site" } }] };
  if (/^Sur les dessins, page|change|plutôt/i.test(mots)) return { texte: "Je change ça, et je ne touche à rien d'autre.", gestes: [{ name: "site_dessiner", input: { retouches: mots.slice(0, 600) } }] };
  if (/autres pages/i.test(mots)) return { texte: "Je pense toutes tes autres pages ensemble, pour qu'elles ne se répètent pas, puis je les dessine.", gestes: [{ name: "site_dessiner", input: { temps: "pages" } }] };
  if (/\bsite\b|avis|calme|rassur/i.test(mots)) return { texte: "", gestes: [{ name: "fiche_noter", input: { notes: [{ sujet: "envie du site", value: mots.slice(0, 200), portee: "site" }, { sujet: "preuves", value: /avis/i.test(mots) ? "pas encore d'avis" : "aucune pour l'instant", portee: "site" }] } }] };
  return undefined;
}
