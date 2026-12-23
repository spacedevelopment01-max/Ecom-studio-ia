/**
 * UN CLIENT INVENTÉ TRAVERSE TOUT LE STUDIO (22 décembre 2026) : le vrai code, du premier « bonjour » à son quotidien. Les tâches de fond
 * passent par les vrais gestionnaires du worker (worker/handlers.ts), avec sa trace, ses plafonds et ses droits ; seules les réponses
 * des intelligences artificielles sont jouées. Aucun appel réel, aucune dépense.
 *
 * Il sert à `parcours-entier.test.ts`. Le client et ses produits sont inventés (un fauteuil, la démonstration des essais de thème) ; rien
 * d'ici n'entre dans une consigne envoyée à l'IA.
 */
import fs from "node:fs";
import sharp from "sharp";
import { aiActiveFor, runForUser } from "@/lib/ai/access";
import { borneDuStudioDe } from "@/lib/ai/borne-du-studio";
import { selonLaCharge, withTrace } from "@/lib/ai/trace";
import { one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { annonceDe, claimNext, completeJob, failJob, getJob, JobCancelled, JobContext, JobPaused, releaseJob, type Job } from "@/lib/jobs";
import { attendreLAccordDeLaTache } from "@/lib/syna-agent/depense-annoncee";
import { runAgentJob } from "@/lib/syna-agent/loop";
import type { AppelNatif, ReponseNative } from "@/lib/ai/llm";
import { handlers, HANDLER_TYPES } from "../worker/handlers";

export const fr = <T,>(f: () => Promise<T> | T): Promise<T> => runWithLang({ ui: "fr", content: "fr" }, async () => f());
export type Penser = (a: AppelNatif) => Promise<ReponseNative>;

/**
 * L'atelier du Studio, une tâche après l'autre, comme worker/index.ts : prise, exécutée dans sa trace et ses plafonds, finie, ratée ou
 * mise en attente d'un accord. SINA reprend seule quand ses créations arrivent. Rend les tâches faites, dans l'ordre.
 */
export async function travailler(penser: Penser, o: { maxi?: number; voir?: (j: Job, resultat: unknown) => void } = {}): Promise<{ type: string; id: string; etat: string; erreur?: string }[]> {
  const faites: { type: string; id: string; etat: string; erreur?: string }[] = [];
  for (let i = 0; i < (o.maxi ?? 40); i++) {
    const job = claimNext(HANDLER_TYPES);
    if (!job) return faites;
    const ctx = new JobContext(job), p = ctx.payload as { costCapMicro?: number; relance?: number };
    const exec = () => (job.type === "syna.agent" ? runAgentJob(ctx, { natif: penser }) : selonLaCharge(ctx.payload as never, () => handlers[job.type](ctx)));
    try {
      const r = await fr(() => runForUser(job.user_id, () => withTrace({ jobId: job.id, projectId: job.project_id, costCapMicro: p.costCapMicro, studioCapMicro: borneDuStudioDe(ctx.payload), annonceMicro: annonceDe(ctx.payload), relance: p.relance } as never, exec as never), "normal", job.project_id ?? null));
      if (attendreLAccordDeLaTache(job.id)) { faites.push({ type: job.type, id: job.id, etat: "attend un accord" }); continue; }
      await fr(() => completeJob(job.id, r));
      o.voir?.(job, r);
      faites.push({ type: job.type, id: job.id, etat: getJob(job.id)!.status });
    } catch (e) {
      if (e instanceof JobCancelled || e instanceof JobPaused) releaseJob(job.id);
      else if (!attendreLAccordDeLaTache(job.id)) await fr(() => failJob(getJob(job.id) ?? job, e));
      faites.push({ type: job.type, id: job.id, etat: getJob(job.id)!.status, erreur: String((e as Error)?.message ?? e).slice(0, 600) });
    }
  }
  throw new Error(`plus de ${o.maxi ?? 40} tâches à la suite : ${faites.slice(-6).map((f) => f.type).join(", ")}`);
}
void aiActiveFor; void run;

// ------------------------------------------------------------------------------------------------ des images qui se tiennent

const svg = (w: number, h: number, dedans: string, fond = "#FFFFFF") => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${fond}"/>${dedans}</svg>`)).png().toBuffer();
const COULEURS = ["#B4532C", "#38231A", "#5A3A24", "#7A8B5A", "#2C5A6B", "#A0522D"];
/** Six dessins simples, bien séparés, avec le nom : la découpe et les contrôles du code travaillent pour de vrai. */
const marque = (n: number, x: number, y: number, nom: string, t = 1) => {
  const c = COULEURS[n % COULEURS.length], f = [
    `<path d="M${x - 46 * t} ${y} a${46 * t} ${46 * t} 0 0 1 ${92 * t} 0 v${34 * t} h${-92 * t}z" fill="${c}"/>`, `<circle cx="${x}" cy="${y - 6 * t}" r="${42 * t}" fill="${c}"/><circle cx="${x}" cy="${y - 6 * t}" r="${20 * t}" fill="#fff"/>`,
    `<rect x="${x - 44 * t}" y="${y - 40 * t}" width="${88 * t}" height="${74 * t}" rx="${30 * t}" fill="${c}"/>`, `<path d="M${x} ${y - 48 * t} l${50 * t} ${82 * t} h${-100 * t}z" fill="${c}"/>`,
    `<rect x="${x - 50 * t}" y="${y - 10 * t}" width="${100 * t}" height="${22 * t}" fill="${c}"/><rect x="${x - 11 * t}" y="${y - 48 * t}" width="${22 * t}" height="${82 * t}" fill="${c}"/>`, `<path d="M${x - 48 * t} ${y + 32 * t} q${48 * t} ${-110 * t} ${96 * t} 0z" fill="${c}"/>`,
  ][n % 6];
  return `${f}<text x="${x}" y="${y + 92 * t}" font-family="DejaVu Serif, serif" font-size="${46 * t}" text-anchor="middle" fill="${c}">${nom}</text>`;
};
export const planchesDEsquisses = (nom: string, tour: number) => svg(1536, 1024, [0, 1].flatMap((r) => [0, 1, 2].map((c) => marque(r * 3 + c + tour, 256 + c * 512, 210 + r * 512, nom))).join(""));
export const logoFini = (nom: string, n: number) => svg(1200, 700, marque(n, 600, 260, nom, 2.4));
export const photoUnie = (c: string, w = 1200, h = 900) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).jpeg().toBuffer();
/** La disposition fixe des planches de marque : toutes ses cases y sont, à leur place. */
const dispositionDesPlanches = () => fs.readFileSync("assets/planche-de-marque/disposition.png");

// ------------------------------------------------------------------------------------------------ les réponses jouées

const PAGE = "https://avis.example/fauteuils", RIVAL = "https://marques.example/salons";
const PAROLES = ["Je voulais un coin à moi pour lire le soir.", "Le tissu est doux mais il bouloche vite.", "On s'enfonce dedans et on n'en sort plus.", "Trop grand pour mon salon, dommage.", "La couleur est plus belle en vrai qu'en photo.", "Livré en retard, mais je ne regrette pas.", "Mon mari l'a adopté avant moi.", "J'ai attendu les soldes trop longtemps.", "Le dossier monte assez haut pour la tête.", "Je cherche encore des chaussons pour les pieds.", "Un fauteuil, c'est un endroit où on a le droit de ne rien faire.", "Il prend toute la lumière près de la fenêtre."];

/** Trois stratégies pour la même marque et la même offre, comme la création les rend : une clientèle et une situation de vie chacune. */
const STRATEGIES = [
  ["Le refuge — Un coin à soi quand le logement est partagé", "Les personnes qui partagent leur logement et cherchent où se poser seules.", "Elles veulent un endroit qui ne se négocie pas.", "Ses bras entourent : on s'y sent déjà ailleurs.", "Le soulagement.", "Le fauteuil qui fait une pièce de plus.", "Une place qui n'est qu'à toi.", "Le canapé est pris ? Tant mieux.", "« Occupé ».** Une série de photos : le fauteuil, un livre ouvert, la lampe allumée."],
  ["La pièce maîtresse — Le salon enfin fini", "Celles et ceux qui viennent d'emménager et à qui il manque la pièce qui tient le salon.", "Ils veulent arrêter de chercher et être fiers d'ouvrir leur porte.", "Une seule silhouette, d'un seul tenant, dans une couleur qui réchauffe tout.", "La fierté tranquille.", "La pièce autour de laquelle le reste s'arrange.", "Le salon commence ici.", "Tout le reste a trouvé sa place le jour où il est arrivé.", "« Avant, après ».** Le même salon, sans lui puis avec lui."],
  ["Le corps au repos — Après une journée debout", "Les personnes qui passent leur journée debout et rentrent les jambes lourdes.", "Elles veulent se laisser tomber sans avoir à choisir une position.", "L'assise est profonde et le dossier monte haut.", "Le relâchement.", "Le fauteuil de l'heure d'après.", "La journée s'arrête ici.", "On s'y laisse tomber, et il fait le reste.", "« 19 h 12 ».** Une heure, une lumière, le fauteuil vide qui attend."],
].map(([titre, clientele, psycho, pourquoi, emotion, position, signature, accroche, campagne], i) => `## ${i + 1}. ${titre}\n\n**Clientèle recherchée.** ${clientele}\n\n**Psychologie et motivation profonde.** ${psycho}\n\n**Pourquoi elles choisiraient la marque.** ${pourquoi}\n\n**Émotion à provoquer.** ${emotion}\n\n**Positionnement global.** ${position}\n\n**Signature :** « ${signature} »  \n**Accroche :** « ${accroche} »\n\n**Campagne — ${campagne}`).join("\n\n");

export async function fausseIA(nom: string, metier: { phrase: string; court: string; produits: string[]; appel: "acheter" | "reserver" | "devis" | "contact"; images: string[] } = { phrase: "une marque qui vend un fauteuil enveloppant en tissu", court: "les fauteuils", produits: ["le fauteuil"], appel: "acheter", images: ["fauteuil près d'une fenêtre", "gros plan du tissu", "livre ouvert sur l'accoudoir", "lampe allumée", "plaid posé", "parquet au soleil"] }) {
  const { route } = await import("./sina-routes-fixtures");
  const C = await import("@/lib/syna-agent/brand-chain"), G = await import("@/lib/syna-agent/logo-graphistes"), P = await import("@/lib/syna-agent/planche-de-marque-tache"), V = await import("@/lib/syna-agent/planche-en-vrai-tache"), PV = await import("@/lib/syna-agent/planche-en-vrai");
  const { domainDeps } = await import("@/lib/syna-agent/brand-domains");
  const journal: string[] = [];
  const noter = (x: string) => { journal.push(x); };
  const libre = (n: string) => `${n.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}.fr`;
  domainDeps.lookup = async () => "libre";
  C.brandPageDeps.read = async (u) => (u === PAGE ? PAROLES.map((p) => `<p>« ${p} »</p>`).join("") : u === RIVAL ? "<p>Grandes Assises : fauteuils en velours, promesse de confort.</p>" : null);

  // ---- l'étude, les idées, les noms, la direction de chaque identité
  const SLOGANS = { A: "Le soir, on sait où te trouver.", B: "Une place qui n'est qu'à toi.", C: "Assieds-toi, le reste attendra.", D: "Le coin que tu ne prêtes pas." } as const;
  const draft = (cle: "A" | "B" | "C" | "D", n: string) => {
    const x = route(cle), { idea, nameCheck: _n, signs, wordmark, ...rest } = x.board as any, { confessionSupport: _c, ...ideaRest } = idea, { symbol: _s, ...mark } = wordmark;
    // Les textes de la planche d'exemple parlent d'autre chose : seuls ceux qui citeraient un fait que cette cliente n'a pas donné changent.
    rest.object = { ...rest.object, front: ["Fauteuil en tissu"], back: ["Ta place est faite."] };
    if (rest.descriptor) rest.descriptor = metier.court.replace(/^les? |^la /, "").replace(/^./, (c: string) => c.toUpperCase());
    return { name: n, nameWhy: x.nameWhy, nameAnchor: x.nameAnchor, nameExpression: x.nameExpression, slogan: SLOGANS[cle], sloganTone: "", promise: x.promise, territory: x.territory, ground: x.ground, ...(x.gradient ? { gradient: x.gradient } : {}), palette: x.palette, paletteFamily: "", fonts: x.fonts, fontStyle: "", tone: x.tone, why: x.why,
      board: { ...rest, idea: { ...ideaRest, simple: "elle croit qu'un coin à soi se mérite chaque soir, et elle se bat contre les canapés où l'on ne fait que passer" }, signs: signs.map(({ symbol: _p, ...s }: any) => ({ ...s, symbolSvg: "" })), wordmark: { ...mark, symbolSvg: "" } } };
  };
  const PAR_FOND: Record<string, "A" | "B" | "C" | "D"> = { sombre: "A", degrade: "B", blanc: "C", uni: "D" };
  C.brandChainDeps.ai = (() => ({
    research: async (id: string) => { noter(`web:${id}`); return id.startsWith("verify") ? [{ url: "https://annuaire.example/meubles", title: "Marques de meubles", category: "competitors", excerpt: "Grandes Assises, fauteuils." }] : id === "paroles" ? [{ url: PAGE, title: "Avis sur les fauteuils", category: "customers", excerpt: PAROLES.map((q) => `« ${q} »`).join(" ") }] : [{ url: RIVAL, title: "Grandes Assises", category: "competitors", excerpt: "Grandes Assises : fauteuils en velours, promesse de confort." }]; },
    ask: async (id: string, c: any) => {
      noter(id);
      const brut = (() => {
        switch (c.kind) {
          case "study": return { quotes: PAROLES.map((text) => ({ text, url: PAGE })), competitors: [{ name: "Grandes Assises", url: RIVAL, codes: "velours, confort" }], mould: "Des mots de confort, du velours partout.", substitutes: ["le canapé du salon"], facts: [], notFound: [] };
          case "strategy": return { job: "Un endroit à soi, le soir.", confessions: [{ text: "Je veux un endroit où j'ai le droit de ne rien faire.", quotes: [0, 2, 10] }], ideas: ["A", "B", "C", "D", "A", "B", "C", "D"].map((k, i) => ({ id: `i${i + 1}`, belief: i < 4 ? route(k as "A").board.idea.belief : `Idée de réserve ${i}`, confession: 0, enemy: route(k as "A").board.idea.enemy, proof: route(k as "A").board.idea.proof, cost: route(k as "A").board.idea.cost, opposite: "les marques pressées", onlyUs: "un seul arrondi, du dossier aux accoudoirs", tone: "franc", strong: i !== 7 })) };
          case "team": case "teamShort": { const mots: Record<string, string[]> = { "team-langue": [nom, "Renfort", "Repli", "Coin Doux", "Bras Ouverts"], "team-mots": ["Alvéole", "Giron", "Coussinière", "Repose", "Terre Cuite"], "team-univers": ["Lisière", "Embrasure", "Pénates", "Veillée", "Clairière"], "team-verite": ["Demeure", "Assise", "Encoignure", "Halte", "Soir Bas"] }; return { names: (mots[id.replace(/-court$|-2$/g, "")] ?? ["Abri", "Havre", "Recoin", "Refuge", "Foyer"]).map((name) => ({ name, detail: "l'arrondi du dossier", second: "un endroit à soi", idea: "" })) }; }
          case "judge": { const noms = [...c.prompt.matchAll(/^- (.+?) \| détail réel/gm)].map((m: RegExpMatchArray) => m[1]); return { kept: noms.slice(0, 12).map((name) => ({ name, seen: "Une niche dans un mur.", why: "On le porterait avec fierté." })), almost: [] }; }
          case "shortlist": return { routes: (/pour (?:les clés|la clé) ([A-D, ]+),/.exec(c.prompt)?.[1] ?? "A, B, C").split(/[, ]+/).filter(Boolean).map((k) => k as "A").map((k, i) => ({ idea: `i${i + 1}`, name: route(k).name, detail: route(k).nameAnchor, second: route(k).nameExpression, why: route(k).nameWhy, trials: "Passe les quatre épreuves.", risks: [], tone: "franc", ground: route(k).ground, hue: "terre cuite", visual: "", reserve: false })) };
          case "verify": return { checks: [] };
          case "direction": case "fix": { const fond = /Fond de page : (\w+)/.exec(c.prompt)?.[1] ?? /"ground":"(\w+)"/.exec(c.prompt)?.[1] ?? "blanc"; return draft(PAR_FOND[fond], /^Nom : (.+?)(?: \(nom (?:gardé|choisi)|$)/m.exec(c.prompt)?.[1] ?? nom); }
          case "review": return { routes: ["A", "B", "C", "D"].map((key) => ({ key, score: 9, verdict: "garder", fixes: [] })), series: "" };
          case "recheck": return { routes: [] };
          case "reader": return { texts: [] };
          case "imagery": return { look: "Lumière de fin d'après-midi.", logo: "Un logo net.", signs: "Les signes brodés.", hero: "Le fauteuil près d'une fenêtre.", object: "Un colis sur le parquet.", site: "Le haut de la page d'accueil.", posts: ["Une scène.", "Un gros plan.", "Un aplat."] };
          default: throw new Error(`appel de marque inattendu : ${id} (${c.kind})`);
        }
      })();
      return c.schema.parse(c.prepare ? c.prepare(brut) : brut);
    },
    draw: async (id: string) => { noter(`image:${id}`); return photoUnie("#B4532C", 1024, 1024); },
    look: async (id: string, c: any) => { noter(id); return c.schema.parse({ images: c.images.map((i: any) => ({ slot: i.label, ok: true, read: [nom], why: "" })) }); },
  })) as never;

  // ---- les esquisses et les logos finis
  // Le nom dessiné est celui de la vraie demande envoyée : un nom abandonné qui traînerait dans une demande se verrait sur le logo.
  let tour = 0, fini = 0, courant = nom, dessine = nom;
  const nomDemande = (t: unknown) => /Le nom « ([^»]+) » reste/.exec(String(t))?.[1] ?? /écris le nom « ([^»]+) » à la place/.exec(String(t))?.[1] ?? /logo contemporain pour ([^,.]+?)[,.]/.exec(String(t))?.[1] ?? courant;
  G.graphistesDeps.ai = () => ({
    metier: async () => { noter("logo:metier"); return { metier: metier.phrase, court: metier.court, piste: "savoir-faire" } as never; },
    planche: async (modele, prompt) => { noter("logo:planche"); courant = /recherche graphique pour ([^,.:\n]+?)(?:,|\.|:|\n| une )/.exec(prompt)?.[1]?.trim() ?? courant; return { png: await planchesDEsquisses(courant, tour++), recu: { endpoint: "POST /v1/images/generations", modele, texteEnvoye: prompt, reglages: {}, requestId: `req_${tour}`, usage: null, coutMicro: 1, dureeMs: 1 } as never }; },
    relireEsquisses: async (images) => { noter("logo:relecture"); return { esquisses: images.map((_b, i) => ({ numero: i + 1, entiere: true, morceauDeVoisine: false, nomLu: courant, arche: false, ok: true, pourquoi: "", piste: `piste ${tour}-${i + 1}` })) } as never; },
    rediger: async (consigne: string) => { noter("logo:texte"); const pour = /Le client (.+?) \(/.exec(consigne)?.[1] ?? courant; return { idee_centrale: "une niche où l'on se pose", texte: `Transforme cette esquisse en véritable logo contemporain pour ${pour}, ${metier.phrase}. Fais évoluer l'idée vers une identité plus aboutie. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif` }; },
    finaliser: async (_e, texte) => { noter("logo:final"); dessine = nomDemande(texte); return { png: await logoFini(dessine, fini++), recu: { endpoint: "POST /v1/images/edits (multipart, image[])", modele: "essai", texteEnvoye: texte, reglages: {}, requestId: "req_fin", usage: null, coutMicro: 1, dureeMs: 1 } as never }; },
    relireLogo: async () => { noter("logo:juge"); return { nomLu: dessine, ideeConservee: true, arche: false, phrase: "", phraseDitLeMetier: false, note: 9, pourquoi: "" } as never; },
  });

  // ---- les planches de marque
  P.plancheDeps.annee = () => 2026;
  P.plancheDeps.domaines = async (n) => ({ taken: [], free: [libre(n)], unknown: [], at: 1 });
  P.plancheDeps.ai = () => ({
    valeurs: async (d) => { noter("planche:valeurs"); return { nom: /« ([^»]+) »/.exec(d)?.[1] ?? nom, traits: ["calme", "enveloppante", "soignée"], emotion: "le soir, quand la maison se tait enfin", images: metier.images, produits: metier.produits, appel: metier.appel } as never; },
    dessiner: async () => { noter("planche:image"); return { png: dispositionDesPlanches(), recu: null }; },
    relire: async (_b, _l, _d, demande) => { noter("planche:juge"); return { nomLu: /Marque : « (.+?) »/.exec(demande)![1], logoFidele: true, copyrightLu: /« (©[^»]+) »/.exec(demande)?.[1] ?? `© 2026 ${nom}`, domaineLu: /écris exactement « (.+?) » et/.exec(demande)?.[1] ?? /« (\S+ — [^»]+) »/.exec(demande)?.[1] ?? "", fautes: [], promesses: [], personnes: false, logoFonceSurFondSombre: false, motMaquette: false, copies: [], note: 9, pourquoi: "Nette." } as never; },
  });

  // ---- la planche en vrai : chaque case refaite, relue face à son aperçu
  V.plancheEnVraiDeps.ai = () => ({
    inventaire: async (images) => { noter("en vrai:inventaire"); return { cases: images.filter((i) => i.label !== "logo").map((i) => ({ case: i.label.replace(/ .*/, ""), logo: false, logoVu: null, textes: [], produit: i.label.startsWith("produit"), personne: false, comprehensible: true, description: "un fauteuil dans une pièce calme" })), polices: { titres: { nom: "Instrument Serif", genre: "serif" }, textes: { nom: "Karla", genre: "sans" } }, couleurs: [], grandsTitres: "serif", icone: "la niche", favicon: "la niche", iconeReprendLeLogo: true } as never; },
    refaire: async (d) => { noter(`en vrai:${d.element}`); const [w, h] = (/^(\d+)x(\d+)$/.exec(d.taille) ?? ["", "1088", "1088"]).slice(1).map(Number); return { png: await sharp(await photoUnie("#E7D6BB", w, h)).composite([{ input: await photoUnie("#B4532C", Math.round(w / 3), Math.round(h / 3)), gravity: "center" }]).png().toBuffer(), recu: null }; },
    relire: async (images) => { noter("en vrai:juge"); return { images: [...new Set(images.map((i) => i.label.split(" ")[0]))].map((c) => ({ case: c, identique: true, textesLus: [], logoPresent: false, personne: false, logoFonceSurFondSombre: false, produitFidele: c.startsWith("produit") ? true : null, texteCoupe: false, note: 9, pourquoi: "Fidèle.", inventes: [], aussiSurLApercu: [] })) } as never; },
  });
  V.logosEnHdDeps.ai = undefined; void PV;

  // ---- les angles : une étude et ses pages, trois stratégies, leurs vérifications
  const A = await import("@/lib/syna-agent/angles-v2/chaine"), VE = await import("@/lib/syna-agent/angles-v2/verification-etude"), VS = await import("@/lib/syna-agent/angles-v2/verification-strategies"), M = await import("@/lib/syna-agent/models");
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  setSetting("provider.openai.apiKey", "sk-faux-pour-les-tests", true);
  setJsonSetting("ai.prices", { "openai:gpt-6.2-sol": { unit: "tokens", inputPerM: 2, cachedInputPerM: 0.2, outputPerM: 10 }, "openai:web_search": { unit: "call", perCall: 0.01 } });
  setJsonSetting("ai.textModels", { "openai:gpt-6.2-sol": { confirmedAt: Date.now() } });
  const STAT = "https://etude.example/meubles", ETUDE = `# Le marché du fauteuil\n\n| Constat | Conséquence |\n|---|---|\n| 58 % des acheteurs de fauteuils en 2025 citent le confort d'assise ([etude.example](${STAT})) | Montrer l'épaisseur du coussin. |`;
  const k0 = ETUDE.indexOf("(["), reponse = (texte: string, citations: unknown[]) => ({ id: `resp_${texte.length}`, status: "completed", model: M.ANGLES_V2_MODELS.creation.model, usage: { input: 90_000, cachedInput: 0, output: 7_000, reasoning: 2_000 }, texte, citations, recherches: citations.length ? [{ statut: "completed", type: "search", requete: "fauteuil avis", url: null, sources: [STAT] }] : [] });
  VE.pagesDeps.lire = async (url: string) => (url === STAT ? { texte: `${"Étude du meuble. ".repeat(20)} En 2025, 58 % des acheteurs de fauteuils citent le confort d'assise.` } : { texte: null, pourquoi: "illisible" as const });
  A.anglesV2Deps.ai = (() => ({
    deposer: async (d: any) => { noter(`angles:${d.etape}`); return d.etape === "recherche" ? reponse(ETUDE, [{ url: STAT, titre: "", debut: k0, fin: ETUDE.indexOf("))", k0) + 2 }]) : reponse(STRATEGIES, []); },
    juger: async (d: any) => {
      noter(`angles:juge ${d.etape}`);
      if (d.etape === "etude") return d.schema.parse({ lignes: [{ id: "a1", verdict: "confirme", portee: "2025, France", note: "" }] });
      return d.schema.parse({ strategies: [0, 1, 2].map(() => ({ titre: "", clientele: "", psychologie: "", pourquoi: "", emotion: "", positionnement: "", signature: "", accroche: "", campagne: "", controles: Object.fromEntries(Object.keys(VS.REGLES).map((r) => [r, { ok: true, detail: "" }])), conditions: [] })) });
    },
  })) as never;
  return { journal, remettre: () => { A.anglesV2Deps.ai = undefined; VE.pagesDeps.lire = undefined; C.brandChainDeps.ai = undefined; C.brandPageDeps.read = undefined; G.graphistesDeps.ai = undefined; P.plancheDeps.ai = undefined; P.plancheDeps.domaines = undefined; P.plancheDeps.annee = undefined; V.plancheEnVraiDeps.ai = undefined; domainDeps.lookup = undefined; } };
}
export const projetDuFil = (cid: string) => one<{ project_id: string | null }>("SELECT project_id FROM agent_conversations WHERE id=?", cid)?.project_id ?? null;

// ------------------------------------------------------------------------------------------------ son site

/**
 * Le concepteur, le rédacteur et le photographe du site, joués : les écrans de l'exemple du fauteuil (`tenue-fauteuil-fixtures.ts`). La
 * conception, le montage, les contrôles, la comparaison et la mise en boutique sont le vrai code. `inconnues` : les pièces que ce
 * rédacteur n'a pas su écrire (le Studio en a choisi une autre que l'exemple).
 */
export async function fauxSite(produit: string) {
  const F = await import("./tenue-fauteuil-fixtures"), T = await import("@/lib/syna-agent/custom-theme/tools"), B = await import("@/lib/syna-agent/custom-theme/brand"), G = await import("@/lib/syna-agent/custom-theme/gallery");
  const X = await import("@/lib/syna-agent/custom-theme/site-job"), N = await import("@/lib/syna-agent/custom-theme/tenue"), S = await import("@/lib/syna-agent/custom-theme/shots"), { CONSIGNES } = await import("@/lib/syna-agent/custom-theme/tenue-base");
  const appels: string[] = [], inconnues: string[] = [];
  const piece = (x: import("./tenue-fauteuil-fixtures").Instance) => ({ section: x.id, ...(x.construction ? { construction: x.construction } : {}), why: "Le moment où le visiteur en a besoin.", says: "Les vrais faits de la marque.", photos: "aucune" });
  T.customDesignDeps.call = async () => { appels.push("conception"); return {
    visitor: "Une personne qui veut un coin à elle pour lire.", levers: ["ce que le produit change dans la journée", "sa silhouette"], objections: [], concept: "Le fauteuil dans sa niche : tout le site reprend l'arrondi du mur.",
    header: F.HEADER.id, headerConstruction: F.HEADER.construction, footer: F.FOOTER.id, search: null, corrections: [], tenue: { ...F.FAUTEUIL_TENUE }, famille: "maison-chaleureuse", familleWhy: "Les tons chauds de sa planche.",
    pages: F.SITE.map((pg) => ({ key: pg.key, label: pg.label, journey: "Le visiteur arrive, comprend, ressent, puis agit sans hésiter.", sections: pg.sections.map(piece) })),
  } as never; };
  const laPiece = (titre: string, page: string) => {
    const id = N.TENUE_SECTIONS.find((x) => x.title === titre)?.id;
    return id === F.HEADER.id ? F.HEADER : id === F.FOOTER.id ? F.FOOTER : F.SITE.find((pg) => pg.label === page)?.sections.find((x) => x.id === id) ?? null;
  };
  B.customBrandDeps.plan = async (prompt) => { appels.push("plan"); return { promesse: "Ce que le produit change.", voix: "Phrases courtes.", menu: ["Le produit", "Notre histoire", "Contact"], sections: [...prompt.matchAll(/^- (s[0-9a-f]{8}) · /gm)].map((m, i) => ({ uid: m[1], message: `Message ${i}`, titre: null, bouton: null, faits: [] })) }; };
  B.customBrandDeps.write = async (prompt) => {
    const m = /Section à adapter : « ([^»]+) » \(([^)]+)\)/.exec(prompt), x = m ? laPiece(m[1], m[2]) : null;
    if (!x) {
      // Une pièce que l'exemple n'avait pas (le Studio l'a choisie pour varier) : ses consignes d'écriture deviennent des textes.
      inconnues.push(m ? `${m[1]} (${m[2]})` : "?");
      const textes = [...new Set([...prompt.slice(prompt.indexOf("HTML actuel")).matchAll(/>([^<>{}]{3,})</g)].map((t) => t[1].trim()).filter((t) => /\p{L}{3}/u.test(t) && !/À compléter/.test(t)))];
      const siens = textes.filter((t) => [...CONSIGNES].some((c) => t.includes(c) || c.includes(t))), autres = ["Le fauteuil", "Son tissu", "Notre histoire", "Un coin à soi, pour lire le soir."];
      return { edits: (siens.length ? siens : textes.slice(0, 1)).map((find, i) => ({ find, replace: siens.length ? autres[i % autres.length] : find })), links: [], photos: [] };
    }
    const change = (x.texts ?? []).filter(([a, b]) => a !== b);
    return { edits: (change.length ? change : (x.texts ?? []).slice(0, 1)).map(([find, replace]) => ({ find, replace })), links: [], photos: (x.photos ?? []).map(([find, scene]) => ({ find, description: scene === "produit" ? "Photo du produit seul." : `scène:${scene} : photo de scène, lumière douce.`, ratio: "4:5" as const, product: scene === "produit" ? produit : null })) };
  };
  B.customBrandDeps.photo = async (prompt) => { const scene = /scène:([\w-]+)/.exec(prompt)?.[1]; appels.push(`photo:${scene}`); if (!scene || !F.SCENES[scene]) throw new Error(`scène inconnue dans : ${prompt.slice(0, 120)}`); return F.photo(F.SCENES[scene].file, F.SCENES[scene].crop); };
  // Ses relectures (les textes, les descriptions de photos), puis son regard sur chaque page, capture comprise.
  B.customBrandDeps.review = async () => { appels.push("relecture des textes"); return { sections: [], site: "Relu." }; };
  B.customBrandDeps.photoReview = async () => { appels.push("relecture des photos"); return { photos: [], site: "Une séance qui se tient." }; };
  B.customBrandDeps.look = async () => { appels.push("regard"); return { cliente: { comprend: true, envie: 9, saitOuToucher: true, avis: "On comprend tout de suite." }, directeurArtistique: { note: 9, avis: "Tenu." }, problemes: [] } as never; };
  S.shotDeps.shoot = async (_html, v) => sharp({ create: { width: v.width, height: Math.min(v.maxHeight, 1600), channels: 3, background: "#F1E5D1" } }).jpeg().toBuffer();
  G.galleryDeps.check = async () => ({ productMatches: true, productWhole: true, texts: [], extraText: [], people: false, notes: [] }) as never;
  X.siteJobDeps.image = async () => ({ statut: "passe", avant: null, note: null, seuil: 48, compares: 0, nonCompares: 0, changements: [] });
  T.customPhotoDeps.unit = () => 150_000;
  return { appels, inconnues, remettre: () => { delete T.customDesignDeps.call; delete B.customBrandDeps.plan; delete B.customBrandDeps.write; delete B.customBrandDeps.photo; delete B.customBrandDeps.review; delete B.customBrandDeps.photoReview; delete B.customBrandDeps.look; delete S.shotDeps.shoot; delete G.galleryDeps.check; delete X.siteJobDeps.image; delete T.customPhotoDeps.unit; } };
}

/**
 * Les trois temps du site dessiné (son accueil dessiné, toutes ses pages dessinées, puis le vrai site) : le concepteur, son juge, le
 * dessinateur, le photographe, celui qui code et celui qui regarde, joués (`site-dessine-atelier.ts`). Le plan, le code posé, les contrôles,
 * la mise en boutique et la mise en ligne sont le vrai code. Les images viennent du `vi.mock` de chaque fichier d'essai.
 */
export async function fauxSiteDessine(plan: import("@/lib/syna-agent/dessin/methode").PlanPage, surprises: Parameters<typeof import("./site-dessine-atelier").repondre>[1]) {
  const { repondre } = await import("./site-dessine-atelier"), { sansDefaut } = await import("./site-dessine-client"), llm = await import("@/lib/ai/llm"), X = await import("@/lib/syna-agent/dessin/site"), { setSetting } = await import("@/lib/settings");
  const a = repondre(plan, surprises);
  setSetting("provider.anthropic.apiKey", "sk-ant-faux-pour-les-tests", true);
  llm.mesureDesAppels.compter = () => 4_000; llm.mesureDesAppels.repondre = a.reponse;
  X.siteDessineDeps.controler = sansDefaut as never;
  return { appels: a.appels, cles: () => a.appels.splice(0).map((x) => x.cle.replace(/^syna-dessin-/, "").replace(/-1$/, "")), remettre: () => { delete llm.mesureDesAppels.compter; delete llm.mesureDesAppels.repondre; setSetting("provider.anthropic.apiKey", "", true); } };
}

// ------------------------------------------------------------------------------------------------ ses publications

/** La stratège des contenus et son juge, joués : trois publications pour ce fauteuil. Le plan, ses contrôles et ses images passent par le vrai code. */
export async function fauxPlanDePublications(produit: string, prix: string, o: { /** Une deuxième série : d'autres titres, d'autres premières phrases. */ autres?: { title: string; caption: string }[] } = {}) {
  const P = await import("@/lib/syna-agent/posts-plan"), demandes: string[] = [];
  const concept = (idea: string) => ({ idea, composition: "Le fauteuil à droite, le mur calme à gauche pour le titre", framing: "Plan moyen, à hauteur d'assise", setting: "Un coin de salon, près d'une fenêtre", light: "Lumière dorée de fin d'après-midi", materials: "Tissu terracotta épais, bois clair, mur à la chaux", typography: "Les polices de la marque", effects: "aucun", rationale: "On voit l'usage tout de suite.", diversity: "Aucune image proche dans la série.", ctaStyle: "none" as const });
  const visuel = "Photographie d'ambiance : le fauteuil en tissu terracotta posé près d'une fenêtre, un plaid clair sur l'accoudoir, un livre ouvert sur l'assise, le mur de gauche reste calme pour le titre.";
  P.postsPlanDeps.plan = async (prompt) => {
    demandes.push(prompt);
    const angleId = /angleId[^«]*« ([\w-]+) »/.exec(prompt)?.[1] ?? "strategie-1", g = (x: object) => ({ angleId, hashtags: ["#fauteuil", "#coinlecture"], visual: visuel, look: "Plan moyen, tons chauds, photo d'ambiance.", product: produit, cta: "Et toi, où le poserais-tu ?", ...x });
    return { groups: [
      g({ subject: "produit", title: "Un fauteuil qui te garde au chaud", points: [`${produit}, ${prix}`, "Tissu terracotta épais", "Des bords qui remontent autour de toi"], caption: `Le soir, la maison se tait enfin. Tu t'assois, et les bords remontent autour de toi. ${produit}, un fauteuil en tissu terracotta, ${prix}, pour avoir un coin à soi même en appartement.`, concept: concept("Le fauteuil comme une niche où l'on se pose") }),
      g({ subject: "conseil", title: "Un coin lecture dans un petit salon", points: ["Une fenêtre sur le côté", "Une lampe basse", "Un mur laissé vide"], caption: "Pas besoin d'une pièce en plus. Une fenêtre sur le côté, une lampe basse, un mur laissé vide : le coin est déjà là, il attend seulement qu'on s'y pose.", visual: visuel.replace("un livre ouvert", "une tasse"), look: "Plan large, lumière du matin.", cta: "Ton coin à toi, il est où ?", concept: concept("Le petit salon qui trouve sa place calme") }),
      g({ subject: "coulisses", title: "Dans l'atelier, le tissu d'abord", points: ["Le tissu se choisit à la main", "La couture suit l'arrondi", "Les pieds se vissent en dernier"], caption: "Tout commence par le tissu : on le touche, on le plie, on regarde comment il prend la lumière. Ensuite seulement vient la forme, celle qui entoure.", visual: visuel.replace("un livre ouvert", "un carnet de croquis"), look: "Gros plan de matière, lumière de côté.", cta: "Quelle couleur ensuite, à ton avis ?", concept: concept("Le tissu avant la forme") }),
    ].map((x, i) => ({ ...x, ...(o.autres?.[i] ?? {}) })) };
  };
  P.postsPlanDeps.judge = async () => ({ groups: [1, 2, 3].map((groupe) => ({ groupe, verdict: "garde", why: "Elle se comprend seule.", fixes: [] })), overall: "Trois publications nettes." });
  return { demandes, remettre: () => { for (const k of ["plan", "judge", "fix"] as const) delete P.postsPlanDeps[k]; } };
}

// ------------------------------------------------------------------------------------------------ son article

/** Le rédacteur du blog et son relecteur, joués : un article qui cite le produit et son prix, avec un lien pris dans la liste donnée. */
export function fauxBlog(produit: string, prix: string) {
  const demandes: string[] = [];
  const phrase = (n: number) => ["Le soir, on ne cherche pas un meuble, on cherche une place, celle où l'on pose son livre sans se demander qui va s'asseoir à côté.", "Il suffit d'un angle libre, d'une lampe basse et d'une assise assez profonde pour y rester une heure.", "On commence par la lumière, parce que c'est elle qui décide de l'endroit, puis on mesure le passage qui reste autour."][n % 3];
  const para = (n: number) => `<p>${Array.from({ length: 4 }, (_, i) => phrase(n + i)).join(" ")}</p>`;
  return {
    demandes,
    json: async (call: { task: string; prompt?: string; context?: unknown }) => {
      if (call.task === "blog_writing") {
        demandes.push(`${typeof call.context === "string" ? call.context : JSON.stringify(call.context ?? "")}\n${call.prompt ?? ""}`);
        const [, titre, url] = /^- (.+?) → (\S+)$/m.exec(call.prompt ?? "") ?? [];
        return {
          title: "Aménager un coin lecture dans un petit salon", slug: "coin-lecture-petit-salon", keyword: "coin lecture petit salon", metaTitle: "Coin lecture dans un petit salon : par où commencer",
          metaDescription: "Un coin lecture dans un petit salon tient dans un angle : la lumière d'abord, l'assise ensuite, puis un mur laissé vide. Les gestes, un par un.", excerpt: "Un coin lecture tient dans un angle du salon.", tags: ["Salon", "Lecture"],
          bodyHtml: `<p>Un coin lecture dans un petit salon tient dans un angle, à condition de commencer par la lumière. ${phrase(0)}</p>${["Où poser son coin lecture ?", "Quelle assise choisir ?", "La lumière, le soir", "Ce qu'on laisse vide"].map((h, i) => `<h2>${h}</h2>${para(i)}${para(i + 1)}`).join("")}<ul><li>Une fenêtre sur le côté</li><li>Une lampe basse</li></ul><p>${produit}, notre fauteuil en tissu, est proposé à ${prix}.${url ? ` <a href="${url}">${titre}</a>` : ""}</p>`,
        };
      }
      if (call.task === "quality_control") return { scores: { specificity: 9, benefits: 9, objections: 8, clarity: 9, voice: 9, seo: 9, conversion: 8 }, issues: [], brief: "" };
      return null;
    },
  };
}

/** Une photo qui a de la matière : les contrôles écartent, à raison, une image unie. */
export async function photoDeMatiere(graine: number, w = 1200, h = 900): Promise<Buffer> {
  const l = 300, k = Math.round((l * h) / w), b = Buffer.alloc(l * k * 3);
  for (let i = 0; i < b.length; i++) b[i] = (i * (31 + graine) + ((i * i) % (241 - (graine % 90)))) % 255;
  return sharp(b, { raw: { width: l, height: k, channels: 3 } }).resize(w, h).jpeg().toBuffer();
}

/** Le site d'une entreprise de services : les pièces de ses pages, et un rédacteur qui réécrit chaque texte de l'exemple. */
const PAGES_DE_SERVICES: [string, string, string[]][] = [
  ["home", "Accueil", ["tn-ouverture-metier", "tn-atouts", "tn-prestations", "tn-deroule", "tn-texte-photo", "tn-exemples-prix", "tn-engagements", "tn-zone", "tn-questions", "tn-devis", "tn-final"]],
  ["prestations", "Prestations", ["tn-presentation", "tn-tarifs", "tn-delais", "tn-annulation", "tn-final"]],
  ["about", "À propos", ["tn-histoire", "tn-fabrication", "tn-citation"]],
  ["contact", "Contact", ["tn-contact", "tn-horaires", "tn-delai-reponse"]],
  ["aide", "Questions", ["tn-questions-rubriques"]], ["legal", "Informations légales", ["tn-legal"]], ["404", "Page introuvable", ["tn-404"]],
];
export async function fauxSiteServices(metier: string) {
  const T = await import("@/lib/syna-agent/custom-theme/tools"), B = await import("@/lib/syna-agent/custom-theme/brand"), G = await import("@/lib/syna-agent/custom-theme/gallery"), F = await import("./tenue-fauteuil-fixtures");
  const X = await import("@/lib/syna-agent/custom-theme/site-job"), S = await import("@/lib/syna-agent/custom-theme/shots"), { CONSIGNES } = await import("@/lib/syna-agent/custom-theme/tenue-base");
  const appels: string[] = [], ecrites: string[] = [];
  T.customDesignDeps.call = async () => { appels.push("conception"); return {
    visitor: "Quelqu'un qui a besoin d'une réponse aujourd'hui.", levers: ["une réponse claire", "un prix dit avant"], objections: [], concept: "Tout est dit avant qu'il appelle : le prix, le délai, la zone.",
    header: "tn-entete-services", footer: "tn-pied-services", search: null, corrections: [], tenue: { ...F.FAUTEUIL_TENUE, cadre: "droit", signe: "le carnet de l'atelier" }, famille: "confiance-savoir-faire", familleWhy: "Un métier que l'on fait venir chez soi.",
    pages: PAGES_DE_SERVICES.map(([key, label, sections]) => ({ key, label, journey: "Le visiteur comprend, se rassure, puis appelle.", sections: sections.map((section) => ({ section, why: "Il en a besoin à ce moment.", says: "Les vrais faits du client.", photos: "aucune" })) })),
  } as never; };
  B.customBrandDeps.plan = async (prompt) => { appels.push("plan"); return { promesse: "Un prix dit avant.", voix: "Phrases courtes.", menu: ["Prestations", "À propos", "Contact"], sections: [...prompt.matchAll(/^- (s[0-9a-f]{8}) · /gm)].map((m, i) => ({ uid: m[1], message: `Message ${i}`, titre: null, bouton: null, faits: [] })) }; };
  let n = 0;
  B.customBrandDeps.write = async (prompt) => {
    const nom = /Section à adapter : « ([^»]+) » \(([^)]+)\)/.exec(prompt), html = prompt.slice(prompt.lastIndexOf("HTML actuel"));
    ecrites.push(nom ? `${nom[1]} (${nom[2]})` : "?");
    const textes = [...new Set([...html.matchAll(/>([^<>{}]{3,})</g)].map((t) => t[1].trim()).filter((t) => /\p{L}{3}/u.test(t) && !/À compléter|__/.test(t)))];
    const propre = (t: string) => { n++; const mots = t.split(/\s+/).length; return mots <= 3 ? t : `${metier}, ${["un prix dit avant de commencer", "une réponse claire le jour même", "un travail propre du début à la fin", "chaque étape expliquée simplement"][n % 4]} (${n}).`; };
    // D'abord les consignes de la bibliothèque, entières (un titre coupé en deux lignes, un métier devant une ville) ; puis le reste.
    const consignes = [...CONSIGNES].filter((c) => html.includes(c)).sort((x, y) => y.length - x.length), reste = textes.filter((t) => !consignes.some((c) => c.includes(t) || t.includes(c)));
    return { edits: [...consignes.map((find) => ({ find, replace: propre(`${find} pour de vrai`) })), ...reste.map((find) => ({ find, replace: propre(find) }))].filter((e) => e.find !== e.replace), links: [], photos: [...new Set([...html.matchAll(/photos\/[\w-]+\.(?:webp|png|jpe?g)/g)].map((m) => m[0]))].map((find) => ({ find, description: "scène : les outils rangés, lumière du matin, personne à l'image.", ratio: "4:5", product: null })) } as never;
  };
  let graine = 0;
  B.customBrandDeps.photo = async () => { appels.push("photo"); return photoDeMatiere(++graine); };
  B.customBrandDeps.review = async () => { appels.push("relecture des textes"); return { sections: [], site: "Relu." }; };
  B.customBrandDeps.photoReview = async () => { appels.push("relecture des photos"); return { photos: [], site: "Une séance qui se tient." }; };
  B.customBrandDeps.look = async () => { appels.push("regard"); return { cliente: { comprend: true, envie: 9, saitOuToucher: true, avis: "On comprend tout de suite." }, directeurArtistique: { note: 9, avis: "Tenu." }, problemes: [] } as never; };
  S.shotDeps.shoot = async (_html, v) => sharp({ create: { width: v.width, height: Math.min(v.maxHeight, 1600), channels: 3, background: "#E9EEF1" } }).jpeg().toBuffer();
  G.galleryDeps.check = async () => ({ productMatches: true, productWhole: true, texts: [], extraText: [], people: false, notes: [] }) as never;
  X.siteJobDeps.image = async () => ({ statut: "passe", avant: null, note: null, seuil: 48, compares: 0, nonCompares: 0, changements: [] });
  T.customPhotoDeps.unit = () => 150_000;
  return { appels, ecrites, remettre: () => { delete T.customDesignDeps.call; for (const k of ["plan", "write", "photo", "review", "photoReview", "look"] as const) delete B.customBrandDeps[k]; delete S.shotDeps.shoot; delete G.galleryDeps.check; delete X.siteJobDeps.image; delete T.customPhotoDeps.unit; } };
}
