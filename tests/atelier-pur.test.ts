/**
 * L'atelier de création (rapport 10 du 22 novembre 2026) : les règles pures, sans base ni appel. Outils accordés
 * seulement, prix en pourcentage du budget du mois chaîne entière comptée, plafond des vidéos, garde-fous d'entrée,
 * Flux en direct, gestes, « vrais pixels reposés » éteint, mentions obligatoires, modèles prêts, vidéos sans mains.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { OUTILS, OUTILS_ECARTES, OUTILS_MAX, OUTIL_DE_SINA, outilPermis, outilsPour } from "@/lib/atelier/outils";
import { plafondTexte, plafondVideos, prixTexte, SOUS_LE_PRIX, VIDEOS_ATELIER_PAR_MOIS } from "@/lib/atelier/prix";
import { PHRASE_A_VERIFIER, phraseRefusee } from "@/lib/atelier/verification-photos";
import { accordValide, CONDITIONS, CONDITIONS_VERSION, controlePersonnes, demandeModeration, lireModeration, modererEntree, MODERATION_INDISPONIBLE, niveauModeration, PHRASE_ACCORD } from "@/lib/atelier/garde-fous";
import { BFL_BASE, BFL_SAFETY, bflExpandRequest, bflImageRequest, bflPoll, bflSize, bflSubmitted, margesPour } from "@/lib/ai/bfl";
import { consigneGeste, demandeIncomplete, GESTES } from "@/lib/atelier/gestes";
import { boiteProduit, JUGE_ETIQUETTE, REGLAGE_VRAIS_PIXELS, reposerVraisPixels, vraisPixelsActifs } from "@/lib/atelier/scene";
import { legendeAvecMentions, mentionsDe, mentionsPour } from "@/lib/atelier/mentions";
import { feteDesMeres, modelesPour, paques } from "@/lib/atelier/modeles-images";
import { GESTES_CAMERA, gesteDuModele, MODELES_VIDEOS, modeleVideo, modelesVideosPour, offreQuiManque } from "@/lib/atelier/modeles-videos";
import { ameliorerDemande, avertissement, conseilOutil, MODES } from "@/lib/atelier/conseil";
import { manifesteStudio, signatureActive, signerImage } from "@/lib/atelier/c2pa";
import { ELEVENLABS_BRANCHE } from "@/lib/atelier/musique";
import { phraseNonServies } from "@/lib/atelier/journal";
import { adaptForPlatform } from "@/lib/social-v2/platforms";
import { avecModele, motionPrompt, revientAuDepart, type Scene } from "@/lib/video-v2/three-scenes";
import { SPACES } from "@/lib/studio-nav";

const tous = () => true;
const aucun = () => false;

describe("les outils de l'atelier (point 8)", () => {
  it("seulement les fournisseurs accordés ; jamais fal, Higgsfield, Bria, Ideogram, MiniMax ni Imagen Product Recontext", () => {
    const accordes = new Set(["openai", "google", "bfl"]);
    for (const o of OUTILS) expect(accordes.has(o.provider)).toBe(true);
    expect(OUTILS.some((o) => /fal|higgs|bria|ideogram|minimax|recontext/i.test(o.id))).toBe(false);
    for (const k of ["fal", "bria", "ideogram", "minimax", "imagen-product-recontext"]) expect(OUTILS_ECARTES[k]).toBeTruthy();
  });

  it("aucun outil de vidéo annoncé : il ne se choisit nulle part ; et un outil que rien ne peut ouvrir (aucun tarif) n'est pas montré", () => {
    expect(OUTILS.every((o) => o.kind === "image" && !o.gestes.includes("video"))).toBe(true);
    expect(outilsPour("video", tous)).toEqual([]);
    const sansAgrandisseur = outilsPour("story", tous, { ouvrable: (id) => id !== "bfl:flux-pro-1.0-expand" });
    expect(sansAgrandisseur.map((o) => o.id)).toEqual([OUTIL_DE_SINA]);
    // Rien ne se dit « bon marché » ni « le moins cher » : l'outil habituel l'est.
    expect(OUTILS.map((o) => o.mieux.join(" ")).join(" ")).not.toMatch(/bon marché|moins cher|petit prix|low-cost|lowest-cost/i);
  });

  it("quatre ou cinq outils au plus, le premier ouvert marqué « conseillé », chacun avec sa ligne « ce qu'il fait de mieux »", () => {
    for (const g of Object.keys(GESTES) as (keyof typeof GESTES)[]) {
      const l = outilsPour(g, tous);
      expect(l.length).toBeLessThanOrEqual(OUTILS_MAX);
      expect(l.filter((o) => o.conseille)).toHaveLength(l.length ? 1 : 0);
      for (const o of l) expect(o.mieux[0].length > 10 && o.mieux[1].length > 10).toBe(true);
    }
    const ferme = outilsPour("fond", (id) => id !== OUTIL_DE_SINA);
    expect(ferme[0].disponible).toBe(false);
    expect(ferme.find((o) => o.conseille)!.id).not.toBe(OUTIL_DE_SINA);
    expect(outilsPour("fond", aucun).some((o) => o.conseille)).toBe(false);
  });

  it("mode « SINA s'en occupe » : OpenAI seulement pour les images ; la scène reste faite par OpenAI dans tous les modes", () => {
    expect(outilsPour("fond", tous, { mode: "sina" }).map((o) => o.id)).toEqual([OUTIL_DE_SINA]);
    expect(outilsPour("scene", tous).map((o) => o.id)).toEqual([OUTIL_DE_SINA]);
    expect(outilPermis("bfl:flux-kontext-pro", "fond", tous, "moi")).toBe(true);
    expect(outilPermis("bfl:flux-kontext-pro", "fond", tous, "sina")).toBe(false);
    expect(outilPermis("bfl:flux-kontext-pro", "fond", aucun, "moi")).toBe(false);
    expect(outilPermis("bfl:flux-kontext-pro", "story", tous, "moi")).toBe(false);
  });
});

describe("le compteur de l'atelier (point 1)", () => {
  it("le prix dit en pourcentage du budget du mois, jamais en euros", () => {
    // Forfait à 69 € : 23 € de budget le mois courant.
    const t = prixTexte(364_000, 23_000_000, "fr");
    expect(t).toMatch(/^environ \d+(,\d)?\s% du budget du mois$/);
    expect(t).not.toMatch(/€|eur|illimit/i);
    expect(prixTexte(1_000, 23_000_000, "fr")).toBe("moins de 0,1 % du budget du mois");
    expect(prixTexte(1_000, 23_000_000, "en")).toBe("less than 0.1% of your monthly budget");
    expect(prixTexte(1_000, null, "fr")).toBe("pris sur le budget du mois");
    // Ce qui est dit est vrai : aucune reprise n'est lancée ni comptée d'avance ; une panne de l'outil ne l'est jamais.
    expect(SOUS_LE_PRIX[0]).toMatch(/compté une seule fois\. Une panne de l'outil n'est jamais comptée/);
    expect(SOUS_LE_PRIX[0]).not.toMatch(/reprise/);
  });

  it("le plafond des vidéos par forfait : 0, 3 et 6 par mois (forfaits validés), dit en clair", () => {
    expect(VIDEOS_ATELIER_PAR_MOIS).toEqual({ creer: 0, vendre: 3, dominer: 6 });
    expect(plafondVideos("vendre", 1)).toEqual({ inclus: 3, faites: 1, restantes: 2 });
    expect(plafondTexte(plafondVideos("vendre", 1), "fr")).toBeNull();
    expect(plafondTexte(plafondVideos("vendre", 3), "fr")).toMatch(/Les 3 vidéos du mois sont faites/);
    expect(plafondTexte(plafondVideos("creer", 0), "fr")).toMatch(/ne comprend pas de vidéo/);
    expect(plafondTexte(plafondVideos(null, 0), "en")).toMatch(/doesn't include videos/);
  });
});

describe("les garde-fous d'entrée (point 2)", () => {
  it("la modération gratuite d'OpenAI lit le texte et les images dans la même demande", () => {
    const b = demandeModeration({ texte: "  un flacon sur du marbre ", images: [{ mime: "image/jpeg", base64: "AAA" }] });
    expect(b.model).toBe("omni-moderation-latest");
    expect(b.input).toEqual([{ type: "text", text: "un flacon sur du marbre" }, { type: "image_url", image_url: { url: "data:image/jpeg;base64,AAA" } }]);
  });

  it("une demande signalée est refusée avec une phrase claire ; sans vérification possible, rien n'est lancé", async () => {
    expect(lireModeration({ results: [{ flagged: false, categories: {} }] }, "fr")).toEqual({ ok: true });
    const v = lireModeration({ results: [{ flagged: true, categories: { violence: true, sexual: false } }] }, "fr");
    expect(v.ok).toBe(false);
    if (!v.ok) { expect(v.raison).toMatch(/^Cette création n'est pas possible : la vérification a trouvé violence\./); expect(v.familles).toEqual(["violence"]); }
    const sansCle = await modererEntree({ texte: "un décor" }, async () => null, "fr");
    expect(sansCle).toEqual({ ok: false, raison: MODERATION_INDISPONIBLE[0], familles: [] });
    const panne = await modererEntree({ texte: "un décor" }, async () => { throw new Error("réseau"); }, "en");
    expect(panne.ok).toBe(false);
    let appels = 0;
    expect(await modererEntree({ texte: "  " }, async () => { appels++; return null; }, "fr")).toEqual({ ok: true });
    expect(appels).toBe(0);
  });

  it("une personne seulement avec sa photo et son accord écrit ; l'accord porte le nom et la phrase recopiée", () => {
    expect(controlePersonnes("ma cliente qui tient le flacon", false, "fr")).toMatch(/^Jamais de personne dans une image sans accord écrit\..*« Autoriser des personnes », dans l'onglet Images/);
    expect(controlePersonnes("ma cliente qui tient le flacon", true, "fr")).toBeNull();
    expect(controlePersonnes("un flacon sur du marbre", false, "fr")).toBeNull();
    expect(controlePersonnes("des mains qui ouvrent la boîte", false, "fr")).not.toBeNull();
    expect(controlePersonnes("a woman holding the bottle", false, "en")).toMatch(/without written consent.*"Allow people" in the Images tab/);
    expect(accordValide({ nom: "Jeanne", phrase: PHRASE_ACCORD[0], par: "u", at: 1 })).toBe(true);
    expect(accordValide({ nom: "Jeanne", phrase: "oui", par: "u", at: 1 })).toBe(false);
    expect(accordValide({ nom: "", phrase: PHRASE_ACCORD[0], par: "u", at: 1 })).toBe(false);
    expect(CONDITIONS.length).toBeGreaterThanOrEqual(5);
  });

  it("la modération des images d'OpenAI n'est jamais « low » : le mot n'est écrit nulle part dans le code", () => {
    expect(() => niveauModeration("low")).toThrow();
    expect(niveauModeration(undefined)).toBe("auto");
    const fichiers: string[] = [];
    const walk = (d: string) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(ts|tsx|mjs)$/.test(f.name)) fichiers.push(p); } };
    walk(path.join(process.cwd(), "src")); walk(path.join(process.cwd(), "worker"));
    for (const f of fichiers) expect(fs.readFileSync(f, "utf8")).not.toMatch(/moderation\s*:\s*["']low["']/);
  });
});

describe("Black Forest Labs (Flux) en direct (points 5 et 8)", () => {
  it("demandes au point d'accès européen, clé dans x-key, modération jamais relâchée", () => {
    const k = bflImageRequest("cle-factice", "flux-kontext-pro", { prompt: "change le fond", references: ["AAA"], aspect: "4:5" });
    expect(k.url).toBe(`${BFL_BASE}/flux-kontext-pro`);
    expect(BFL_BASE).toMatch(/^https:\/\/api\.eu\.bfl\.ai\//);
    expect(k.headers["x-key"]).toBe("cle-factice");
    expect(k.body).toMatchObject({ prompt: "change le fond", input_image: "AAA", aspect_ratio: "4:5", safety_tolerance: BFL_SAFETY, output_format: "png" });
    expect(BFL_SAFETY).toBe(2);
    const f2 = bflImageRequest("k", "flux-2-pro", { prompt: "scène", references: ["A", "B"], aspect: "9:16" });
    expect(f2.body).toMatchObject({ input_image: "A", input_image_2: "B" });
    expect(() => bflImageRequest("k", "flux-pro-1.0-expand", { prompt: "", references: [], aspect: "1:1" })).toThrow();
    const s = bflSize("9:16");
    expect(s.width % 16 + s.height % 16).toBe(0);
    expect(s.height).toBeGreaterThan(s.width);
  });

  it("agrandir le cadre : la photo reste entière au centre ; marges justes pour la story et le carré", () => {
    expect(margesPour(1000, 1000, "9:16")).toEqual({ left: 0, right: 0, top: 389, bottom: 389, width: 1000, height: 1778 });
    expect(margesPour(800, 1000, "1:1")).toEqual({ left: 100, right: 100, top: 0, bottom: 0, width: 1000, height: 1000 });
    const e = bflExpandRequest("k", { image: "A", top: 10.4, bottom: 9000, left: -3, right: 0, prompt: "p" });
    expect(e.body).toMatchObject({ top: 10, bottom: 2048, left: 0, right: 0, safety_tolerance: 2 });
  });

  it("lecture du suivi ; une adresse de suivi hors de bfl.ai est refusée", () => {
    expect(bflSubmitted({ id: "abc", polling_url: "https://api.eu.bfl.ai/v1/get_result?id=abc" }).id).toBe("abc");
    expect(() => bflSubmitted({ id: "abc", polling_url: "https://pirate.example/x" })).toThrow();
    expect(bflPoll({ status: "Pending" })).toEqual({ state: "running" });
    expect(bflPoll({ status: "Ready", result: { sample: "https://delivery.bfl.ai/x.png" } })).toEqual({ state: "done", imageUrl: "https://delivery.bfl.ai/x.png" });
    expect(bflPoll({ status: "Content Moderated" })).toMatchObject({ state: "failed", moderated: true });
  });
});

describe("les gestes simples (point 5)", () => {
  it("les mots du client repris tels quels ; une seule chose change ; la story et le carré ne touchent pas la photo", () => {
    expect(consigneGeste("fond", "un mur de   pierre clair")).toMatch(/^Remplacer seulement le fond de la photo par : un mur de pierre clair\./);
    expect(consigneGeste("fond", "x")).toMatch(/même étiquette et mêmes inscriptions, lettre pour lettre/);
    expect(consigneGeste("retirer", "le câble")).toMatch(/^Retirer seulement ceci de la photo : le câble\./);
    expect(consigneGeste("story", "")).toMatch(/La photo d'origine reste intacte au centre/);
    expect(consigneGeste("story", "")).toMatch(/aucune personne/);
    expect(demandeIncomplete("fond", "", "fr")).toMatch(/^Il manque le nouveau fond/);
    expect(demandeIncomplete("story", "", "fr")).toBeNull();
  });
});

describe("« Mets mon produit dans une scène » (point 3)", () => {
  it("le juge lit l'étiquette mot à mot, dans la consigne de relecture de toute image du vrai produit", async () => {
    const { reviewPrompt } = await import("@/lib/image-v2/deps");
    const brief = { kind: "usage_scene", support: "social", format: { aspect: "4:5", textZone: "none" }, subject: "flacon", positive: [], negative: [], facts: [], artDirection: "x", composition: "x", lighting: "x", framing: "x", productFidelity: true, people: false } as never;
    expect(reviewPrompt(brief)).toContain(JUGE_ETIQUETTE);
    expect(reviewPrompt({ ...(brief as object), productFidelity: false } as never)).not.toContain("LABEL CHECK");
  });

  it("« vrais pixels reposés » reste éteint sans le réglage du propriétaire", () => {
    expect(vraisPixelsActifs(() => null)).toBe(false);
    expect(vraisPixelsActifs((k) => (k === REGLAGE_VRAIS_PIXELS ? "0" : null))).toBe(false);
    expect(vraisPixelsActifs((k) => (k === REGLAGE_VRAIS_PIXELS ? "1" : null))).toBe(true);
  });

  it("essai simulé : les pixels du détourage sont reposés dans la boîte où le modèle a placé le produit", async () => {
    const scene = await sharp({ create: { width: 200, height: 200, channels: 4, background: { r: 200, g: 200, b: 200, alpha: 1 } } }).png().toBuffer();
    const cut = await sharp({ create: { width: 50, height: 100, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } } }).png().toBuffer();
    const masque = await sharp({ create: { width: 200, height: 200, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: await sharp({ create: { width: 40, height: 80, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } } }).png().toBuffer(), left: 80, top: 100 }]).png().toBuffer();
    expect(await boiteProduit(masque)).toEqual({ x: 80, y: 100, w: 40, h: 80 });
    const out = await reposerVraisPixels(scene, cut, masque);
    const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => Array.from(data.subarray((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3));
    expect(px(100, 140)).toEqual([255, 0, 0]);
    expect(px(10, 10)).toEqual([200, 200, 200]);
  });
});

describe("la signature C2PA du Studio (point 4) : préparée, éteinte", () => {
  it("le manifeste cite l'image d'OpenAI ; aucune signature sans le réglage et un certificat", () => {
    const m = manifesteStudio({ titre: "scène", image: Buffer.from("x"), ingredients: [{ titre: "openai", sha256: "ab", faitParIa: true, fabricant: "OpenAI" }], actions: ["placed"] });
    expect(m.ingredients[0]).toMatchObject({ sha256: "ab", relationship: "parentOf" });
    expect(JSON.stringify(m)).toContain("compositeWithTrainedAlgorithmicMedia");
    expect(signatureActive(() => null, Buffer.from("cert"))).toBe(false);
    expect(signatureActive(() => "1", null)).toBe(false);
    expect(() => signerImage()).toThrow(/juriste/);
  });
});

describe("les mentions obligatoires posées seules (point 12)", () => {
  it("« Images virtuelles » pour une personne créée, « Images retouchées » pour une personne fournie modifiée, mention IA des publicités", () => {
    expect(mentionsPour({})).toEqual([]);
    expect(mentionsPour({ personneCreee: true })).toEqual(["images_virtuelles"]);
    expect(mentionsPour({ personneCreee: true, publicite: true })).toEqual(["images_virtuelles", "ia_publicite"]);
    expect(mentionsPour({ personneFournieModifiee: true })).toEqual(["images_retouchees"]);
    expect(mentionsDe({ mentions: ["images_virtuelles", "autre"] })).toEqual(["images_virtuelles"]);
    const l = legendeAvecMentions("Le coffret t'attend.", ["images_virtuelles"]);
    expect(l).toBe("Le coffret t'attend.\n\nImages virtuelles.");
    expect(legendeAvecMentions(l, ["images_virtuelles"])).toBe(l);
  });

  it("la mention reste après la coupe de la légende sur chaque réseau", () => {
    const long = "Une phrase calme. ".repeat(200);
    const a = adaptForPlatform("pinterest", { caption: long, title: "t", hashtags: [], link: null, format: "pin", mediaCount: 1, mentions: ["images_virtuelles"] });
    expect(a.caption.endsWith("Images virtuelles.")).toBe(true);
    const b = adaptForPlatform("instagram", { caption: "Bonjour.", title: "t", hashtags: [], link: null, format: "image", mediaCount: 1 });
    expect(b.caption).toBe("Bonjour.");
    expect("mentions" in b).toBe(false);
  });
});

describe("les modèles prêts en images (point 9)", () => {
  it("les fêtes datées justes (Pâques, fête des mères décalée quand c'est la Pentecôte)", () => {
    expect(paques(2026).toISOString().slice(0, 10)).toBe("2026-04-05");
    expect(feteDesMeres(2026).toISOString().slice(0, 10)).toBe("2026-05-31");
    // 2020 : la Pentecôte tombait le dernier dimanche de mai (31 mai) → fête des mères le 7 juin.
    expect(feteDesMeres(2020).toISOString().slice(0, 10)).toBe("2020-06-07");
    expect(feteDesMeres(2024).toISOString().slice(0, 10)).toBe("2024-05-26");
  });

  it("trois épinglés par SINA : les fêtes des trois semaines, puis la saison, puis la nouveauté ; l'offre seulement avec une offre", () => {
    const fin = modelesPour(new Date(Date.UTC(2026, 11, 10)), { offreSaisie: false });
    expect(fin.filter((m) => m.epingle).map((m) => m.id)).toEqual(["noel", "hiver", "nouveaute"]);
    expect(fin.some((m) => m.id === "offre" && !m.epingle)).toBe(true);
    const avecOffre = modelesPour(new Date(Date.UTC(2026, 11, 10)), { offreSaisie: true });
    expect(avecOffre.filter((m) => m.epingle).map((m) => m.id)).toEqual(["offre", "noel", "hiver"]);
    const juillet = modelesPour(new Date(Date.UTC(2026, 6, 1)), { offreSaisie: false });
    expect(juillet.filter((m) => m.epingle).map((m) => m.id)).toEqual(["ete", "nouveaute", "rentree"]);
    for (const m of fin) expect(`${m.idee[0]} ${m.idee[1]}`).not.toMatch(/personne|femme|homme|enfant|main|person|woman|man|child|hand/i);
  });
});

describe("les vidéos pour vendre (point 10)", () => {
  it("huit modèles et douze gestes de caméra nommés en français", () => {
    expect(MODELES_VIDEOS).toHaveLength(8);
    expect(GESTES_CAMERA).toHaveLength(12);
    for (const g of GESTES_CAMERA) expect(g.nom[0]).not.toBe(g.nom[1].toLowerCase());
  });

  it("« Le déballage » se fait SANS MAINS : la boîte s'ouvre seule, le vrai produit s'y voit déjà au départ, et rien ne la referme", () => {
    const m = modeleVideo("deballage")!;
    expect(m.garde[0]).toMatch(/Sans mains/);
    // L'image de départ montre le produit : il se compare au vrai, et le modèle vidéo n'a pas à l'inventer.
    expect(m.scene).toMatch(/couvercle entrouvert : le produit se voit déjà/);
    expect(m.scene).toMatch(/aucune main, aucune personne/);
    const plan = avecModele({ scenes: [{ still: "boîte", motion: "camera push-in", title: "" }] as Scene[] }, { modele: "deballage" });
    // À l'écran, le geste porte son nom français ; le modèle vidéo reçoit sa consigne exacte.
    expect(plan.scenes[0].motion).toBe(gesteDuModele(m, { photoDuDos: false }).nom[0]);
    const consigne = motionPrompt(plan.scenes[0]);
    expect(consigne).toMatch(/^Camera: high-angle shot looking down on the product/);
    expect(consigne).toMatch(/One thing moves by itself: the lid of the box lifts fully open by itself and uncovers the whole product inside\. Everything else in the scene stays still\./);
    expect(consigne).toMatch(/No people, no hands/);
    // Jamais deux ordres contraires : le produit ne « reste pas immobile » pendant que sa boîte s'ouvre, ni « seulement ce qui se voit déjà ».
    expect(consigne).not.toMatch(/perfectly still|does not move|already visible/i);
    expect(revientAuDepart(plan.scenes[0])).toBe(false);
    // Le scénario accepté tient dans ses limites (le contrat refuse 121 signes).
    expect(plan.scenes[0].moves!.length).toBeLessThanOrEqual(120);
    // Aucun modèle ne montre une main ou une personne : ces mots n'apparaissent que dans « aucune main, aucune personne ».
    for (const x of MODELES_VIDEOS) expect(x.scene.replace(/aucune (main|personne)/gi, "")).not.toMatch(/\b(mains?|personnes?|client|cliente)\b/i);
  });

  it("aucun geste ne demande une chose puis son contraire, et l'image de fin ne sert qu'à un geste qui revient au départ", () => {
    for (const g of GESTES_CAMERA) {
      const scene = { still: "", title: "", motion: g.nom[0] }, consigne = motionPrompt(scene);
      expect(consigne, g.id).not.toMatch(/no orbit|perfectly still|past the/i);
      if (/arc|orbit/.test(consigne)) expect(consigne, g.id).toMatch(/in front of the product/);
      expect(consigne, g.id).toMatch(/never its back or a hidden part/);
      expect(consigne, g.id).toMatch(/keeps exactly the same shape, proportions, colours, details and printed text/);
      expect(revientAuDepart(scene), g.id).toBe(["fixe", "main-legere"].includes(g.id));
    }
    // Le tour complet choisi à la main montrerait un dos que personne n'a photographié : la caméra reste devant.
    expect(motionPrompt({ still: "", title: "", motion: "Tour autour du produit" })).toBe(motionPrompt({ still: "", title: "", motion: "Demi-tour" }));
    // Un métier de services : le même geste, avec « le sujet ».
    expect(motionPrompt({ still: "", title: "", motion: "Travelling latéral" }, { services: true })).toMatch(/^Camera: slow lateral tracking shot, the subject staying fully in frame\./);
    expect(motionPrompt({ still: "", title: "", motion: "Travelling latéral" }, { services: true })).not.toMatch(/product/i);
    // Un mouvement écrit avec ses mots : ce qu'il décrit bouge, le reste non (la vapeur demandée n'est plus interdite juste après).
    const ecrit = motionPrompt({ still: "", title: "", motion: "La vapeur monte de la tasse pendant que la caméra avance." });
    expect(ecrit).toMatch(/^La vapeur monte de la tasse pendant que la caméra avance\. Only what this sentence describes moves; everything else in the scene stays still\./);
    expect(ecrit).not.toMatch(/no smoke|no liquid/);
    expect(revientAuDepart({ motion: "La vapeur monte de la tasse." })).toBe(false);
    expect(motionPrompt({ still: "", title: "", motion: "" })).toMatch(/^Camera: slow push-in towards the product\./);
  });

  it("l'avant-après n'invente jamais l'après ; l'offre s'écrit avec les mots du client, mot pour mot ; le tour complet seulement avec une photo du dos", () => {
    expect(modeleVideo("avant-apres")!.sansIa).toBe(true);
    expect(offreQuiManque(modeleVideo("offre"), "  ", "fr")).toMatch(/jamais inventée/);
    expect(offreQuiManque(modeleVideo("offre", true), undefined, "en")).toMatch(/never made up/);
    expect(offreQuiManque(modeleVideo("offre"), "−20 % sur tout", "fr")).toBeNull();
    expect(offreQuiManque(modeleVideo("cadeau"), "", "fr")).toBeNull();
    const plan = avecModele({ scenes: [{ still: "x", motion: "m", title: "Titre de l'IA" }, { still: "y", motion: "m", title: "Suite" }], line: "La signature" }, { modele: "offre", offre: "−20 % sur tout", offreFin: "Jusqu'au 31 décembre" });
    expect(plan.scenes.map((s) => s.title)).toEqual(["−20 % sur tout", "Suite"]);
    expect(plan.scenes[0]).toMatchObject({ titleSize: "large" });
    expect(plan.line).toBe("Jusqu'au 31 décembre");
    // Sans date de fin, rien n'en parle ; et une offre donnée à un autre modèle n'écrit rien.
    expect(avecModele({ scenes: [{ still: "x", motion: "m", title: "" }], line: "La signature" }, { modele: "offre", offre: "−20 % sur tout" }).line).toBe("La signature");
    expect(avecModele({ scenes: [{ still: "x", motion: "m", title: "Titre" }] }, { modele: "cadeau", offre: "−20 %" }).scenes[0].title).toBe("Titre");
    expect(gesteDuModele(modeleVideo("tourne")!, { photoDuDos: false }).id).toBe("demi-tour");
    expect(gesteDuModele(modeleVideo("tourne")!, { photoDuDos: true }).id).toBe("tour");
    expect(avecModele({ scenes: [{ still: "x", motion: "m", title: "" }] }, {}).scenes[0].motion).toBe("m");
  });

  it("sans modèle vidéo, chaque modèle a sa phrase vraie : ce qui ne se fait pas encore est dit, jamais promis", () => {
    for (const services of [false, true]) for (const m of modelesVideosPour(services).filter((x) => !x.sansIa)) {
      expect(m.pourLInstant, m.id).toHaveLength(2);
      expect(m.pourLInstant![0], m.id).toMatch(/vraies? photos?\b/);
      expect(`${m.garde[0]} ${m.quoi[0]}`, m.id).not.toMatch(/chaque image est relue/);
      if (services) expect(m.pourLInstant!.join(" "), m.id).not.toMatch(/produit|product|emball/i);
    }
    expect(modeleVideo("tourne")!.pourLInstant![0]).toMatch(/ne tourne pas encore/);
    expect(modeleVideo("deballage")!.pourLInstant![0]).toMatch(/Aucune boîte ne s'ouvre encore/);
  });

  it("la musique vient du compositeur du Studio ; ElevenLabs n'est pas branché (point 11)", () => {
    expect(ELEVENLABS_BRANCHE).toBe(false);
  });
});

describe("SINA en direct dans l'atelier (point 7) et « Mes créations » (point 6)", () => {
  it("trois façons de faire ; le conseil d'outil en une phrase ; l'avertissement avant un risque sur l'étiquette", () => {
    expect(MODES.map((m) => m.id)).toEqual(["sina", "ensemble", "moi"]);
    const l = outilsPour("fond", tous);
    expect(conseilOutil("fond", l, "fr")).toMatch(/^Outil conseillé pour « changer le fond » : l'outil habituel de SINA\. /);
    // Le client ne lit jamais le nom d'une société ni d'un modèle (22 décembre 2026) : noms des outils, règles de l'atelier.
    const lus = [...OUTILS.flatMap((o) => [...o.nom, ...o.mieux]), ...CONDITIONS.flat()].join("\n");
    expect(lus).not.toMatch(/OpenAI|GPT|Google|Veo|Flux|Black Forest|Kling|Seedance|BytePlus|Alibaba|Wan\b|Runware/i);
    const kontext = outilsPour("fond", tous).find((o) => o.provider === "bfl")!;
    expect(avertissement({ outil: kontext, produitATexte: true, vraisPixels: false }, "fr")).toMatch(/l'étiquette risque de changer/);
    expect(avertissement({ outil: kontext, produitATexte: false, vraisPixels: false }, "fr")).toBeNull();
    expect(avertissement({ outil: l[0], produitATexte: true, vraisPixels: false }, "fr")).toBeNull();
  });

  it("« Améliorer ma demande avec SINA » : les mots du client d'abord, les ajouts montrés à part, rien d'inventé", () => {
    const a = ameliorerDemande("sur une table en chêne", { couleurs: ["#123456"], ton: "chaleureuse", aspect: "4:5", geste: "scene" }, "fr");
    expect(a.texte.startsWith("sur une table en chêne ; ")).toBe(true);
    expect(a.ajouts.length).toBeGreaterThanOrEqual(3);
    for (const x of a.ajouts) expect(a.texte).toContain(x);
    expect(a.ajouts.join(" ")).toContain("bleu profond"); // le mot, jamais le code
  });

  it("les phrases que l'écran et SINA partagent ne tutoient ni ne vouvoient ; les règles, à l'écran seulement, vouvoient sans être redemandées", () => {
    const partagees = [
      ...Object.values(GESTES).flatMap((g) => [g.nom[0], g.aide[0], g.demande?.label[0] ?? ""]),
      ...[...MODELES_VIDEOS, ...modelesVideosPour(true)].flatMap((m) => [m.nom[0], m.quoi[0], m.garde[0], m.pourLInstant?.[0] ?? ""]), offreQuiManque({ offre: true }, "", "fr")!, ...modelesPour(new Date("2026-05-01"), { offreSaisie: true }).flatMap((m) => [m.nom[0], m.idee[0]]),
      ...OUTILS.flatMap((o) => [o.nom[0], o.mieux[0]]), SOUS_LE_PRIX[0], MODERATION_INDISPONIBLE[0], PHRASE_A_VERIFIER[0], phraseRefusee(["violence"], "fr"),
      prixTexte(500_000, 23_000_000, "fr"), prixTexte(1, null, "fr"), plafondTexte(plafondVideos("vendre", 3), "fr")!, plafondTexte(plafondVideos("creer", 0), "fr")!, phraseNonServies(1, "fr")!, phraseNonServies(3, "fr")!,
      controlePersonnes("des mains qui ouvrent la boîte", false, "fr")!, demandeIncomplete("fond", "", "fr")!,
    ].join("\n");
    expect(partagees).not.toMatch(/(?<![\p{L}-])(tu|toi|ton|ta|tes|te|vous|votre|vos)(?![\p{L}-])/iu);
    // Les erreurs dites en posant une création passent aussi par SINA.
    const erreurs = ["placer.ts", "avant-apres.ts", "retouche.ts"].map((f) => fs.readFileSync(`src/lib/atelier/${f}`, "utf8")).join("\n");
    expect([...erreurs.matchAll(/\bL\(\s*"((?:\\.|[^"\\])*)"/g)].map((m) => m[1]).join("\n")).not.toMatch(/(?<![\p{L}-])(tu|toi|ton|ta|tes|te|vous|votre|vos)(?![\p{L}-])/iu);
    expect(CONDITIONS.map((c) => c[0]).join("\n")).toMatch(/Vous ne déposez que des photos/);
    expect(CONDITIONS_VERSION).toBe("2026-12-23");
  });

  it("la phrase sur ce qui dort", () => {
    expect(phraseNonServies(0, "fr")).toBeNull();
    expect(phraseNonServies(3, "fr")).toBe("3 créations n'ont pas encore servi : elles ont leur place dans le calendrier.");
    expect(phraseNonServies(1, "en")).toMatch(/^1 creation/);
  });

  it("l'atelier a sa place dans « Créer », avec sa phrase en français et en anglais", () => {
    const s = SPACES.find((x) => x.id === "atelier")!;
    expect(s.group).toBe("creer");
    expect(s.purpose[0]).toMatch(/votre vrai produit/);
    expect(s.purpose[1].length).toBeGreaterThan(10);
  });
});
