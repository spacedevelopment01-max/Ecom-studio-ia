// Le thème Shopify de Clap (fabrique-videos/theme-shopify) : l'accueil du site de vente, découpé en parties modifiables
// dans l'éditeur de Shopify, avec les offres branchées sur les vrais produits (4 décembre 2026 : « tu peux me faire
// l'accueil pour shopify ? donc en vrai theme »).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const T = path.resolve(import.meta.dirname, "../fabrique-videos/theme-shopify");
const lire = (f: string) => fs.readFileSync(path.join(T, f), "utf8");

describe("le thème Shopify de Clap", () => {
  it("a les fichiers obligatoires d'un thème Shopify", () => {
    for (const f of ["layout/theme.liquid", "config/settings_schema.json", "templates/index.json", "templates/product.json",
      "templates/cart.json", "templates/page.conditions.json", "templates/page.mentions.json", "locales/fr.default.json"])
      expect(fs.existsSync(path.join(T, f)), f).toBe(true);
    const l = lire("layout/theme.liquid");
    expect(l).toContain("{{ content_for_header }}");
    expect(l).toContain("{{ content_for_layout }}");
  });
  it("l'accueil range ses parties dans l'ordre de la page, et chacune existe", () => {
    const idx = JSON.parse(lire("templates/index.json"));
    expect(idx.order.length).toBeGreaterThanOrEqual(16);
    expect(idx.order.slice(0, 3)).toEqual(["ouverture", "demo", "machine"]);
    expect(idx.order.at(-1)).toBe("final");
    for (const k of idx.order) expect(fs.existsSync(path.join(T, "sections", idx.sections[k].type + ".liquid")), k).toBe(true);
  });
  it("les offres trouvent seules leur produit par son adresse et l'ajoutent au panier", () => {
    const offres = lire("sections/clap-offres.liquid");
    expect(offres).toMatch(/"type": ?"product"/);
    expect(offres).toContain("all_products[handle]");
    expect(offres).toContain("request.design_mode");
    expect(offres).toContain('"default": "clap-creator"');
    const idx = JSON.parse(lire("templates/index.json"));
    const blocs = Object.values(idx.sections.offres.blocks) as { settings: { handle?: string } }[];
    expect(blocs.map((b) => b.settings.handle)).toEqual(["clap-creator", "clap-pilote"]);
    // un vrai formulaire d'ajout au panier, sur les offres comme sur la fiche produit
    const achat = lire("snippets/clap-bouton-achat.liquid");
    expect(achat).toMatch(/<form method="post" action="\{\{ routes\.cart_add_url \}\}"/);
    expect(achat).toContain('name="id" value="{{ variante.id }}"');
    expect(achat).toContain('name="quantity" value="1"');
    expect(offres).toContain("render 'clap-bouton-achat'");
    expect(lire("sections/clap-produit.liquid")).toContain("render 'clap-bouton-achat'");
    expect(lire("sections/clap-panier.liquid")).toMatch(/name="checkout"[^>]*>\{\{ section\.settings\.bouton/);
    expect(lire("sections/clap-panier.liquid")).toContain('"default": "Passer au paiement"');
  });
  it("les modèles JSON n'ont aucune valeur vide (Shopify refuse le modèle à l'import)", () => {
    const vides: string[] = [];
    const parcourir = (o: unknown, ou: string) => {
      if (o === "" || o === null) vides.push(ou);
      else if (Array.isArray(o)) o.forEach((x, i) => parcourir(x, `${ou}[${i}]`));
      else if (typeof o === "object") for (const [k, v] of Object.entries(o as object)) parcourir(v, `${ou}/${k}`);
      else if (typeof o === "string" && /(?<![\p{Extended_Pictographic}])\uFE0F/u.test(o)) vides.push(`${ou} (sélecteur isolé)`);
    };
    for (const f of fs.readdirSync(path.join(T, "templates")).filter((f) => f.endsWith(".json")))
      parcourir(JSON.parse(lire("templates/" + f)), f);
    parcourir(JSON.parse(lire("config/settings_data.json")), "settings_data");
    expect(vides).toEqual([]);
  });
  it("les conditions et les mentions s'affichent même si leurs pages n'existent pas encore", () => {
    const p404 = lire("sections/clap-404.liquid");
    expect(p404).toContain("request.path");
    expect(p404).toContain("'conditions-de-vente'");
    expect(p404).toContain("'mentions-legales'");
    expect(p404).toContain("render 'clap-conditions-texte'");
    expect(p404).toContain("render 'clap-mentions-texte'");
    const cgv = lire("snippets/clap-conditions-texte.liquid");
    expect(cgv).toContain("encaissé par <b>Shopify</b>");
    expect(cgv + lire("snippets/clap-mentions-texte.liquid")).not.toMatch(/Polar/);
    expect(lire("sections/clap-page-texte.liquid")).toContain("render 'clap-conditions-texte'");
    expect(JSON.parse(lire("templates/page.conditions.json")).sections.texte.settings.texte_de_base).toBe("conditions");
  });
  it("le client ne lit jamais « démo du site » ni « maquette »", () => {
    const tout = ["templates/index.json", ...fs.readdirSync(path.join(T, "sections")).map((f) => "sections/" + f)].map(lire).join("\n");
    expect(tout).not.toMatch(/démo du site|maquette|page de démonstration/i);
  });
  it("3.34 : la galerie et le mur ne montrent que des styles que Clap sait faire, avec leur aperçu et leur image, sans fichier oublié", () => {
    // le propriétaire, 26 décembre 2026 : « remplacer les vidéo de présentation dans clap par les nouvelles et sur l'accueil du site aussi »
    const choix = fs.readFileSync(path.resolve(import.meta.dirname, "../fabrique-videos/kit/app/choix.js"), "utf8"), idx = JSON.parse(lire("templates/index.json")), a = new Set(fs.readdirSync(path.join(T, "assets")));
    const connu = (n: string) => choix.includes(`['${n.replace("histoire-ecran", "histoire_ecran")}', `);
    const st = idx.sections.styles, G = st.block_order.map((b: string) => st.blocks[b].settings), mur = idx.sections.ouverture.settings.videos.split(",").map((x: string) => x.trim());
    expect(G.length).toBe(36); expect(st.settings.etiquette).toBe("37 styles, 36 vraies vidéos"); expect(new Set(G.map((g: any) => g.fichier)).size).toBe(36);
    for (const g of G) { expect(connu(g.fichier.slice(2)), g.fichier).toBe(true); expect(a.has(g.fichier + ".jpg"), g.fichier).toBe(true); expect(a.has(g.fichier + "-apercu.mp4"), g.fichier).toBe(true); expect(fs.statSync(path.join(T, "assets", g.fichier + "-apercu.mp4")).size, g.fichier).toBeLessThan(700_000); }
    for (const m of mur) expect(connu(m), m).toBe(true);
    const servis = new Set([...G.flatMap((g: any) => [g.fichier + ".jpg", g.fichier + "-apercu.mp4"]), ...mur.flatMap((m: string) => [`m-${m}.jpg`, `m-${m}.mp4`])]);
    expect([...a].filter((x) => /^[vm]-/.test(x) && !servis.has(x))).toEqual([]);
    // les nouvelles vidéos ont été montées une à une : le site ne dit plus que rien n'a été touché à la main
    expect(lire("templates/index.json") + lire("sections/clap-styles.liquid")).not.toMatch(/retouché à la main|comme en automatique/);
    expect(lire("templates/index.json")).not.toMatch(/\b(23|31) styles|"valeur": "23"/);
  });
  it("les aperçus des 36 vidéos sont dans le thème, les vidéos complètes se choisissent dans les Fichiers", () => {
    const a = fs.readdirSync(path.join(T, "assets"));
    expect(a.filter((f) => /^v-.+-apercu\.mp4$/.test(f)).length).toBe(36);
    expect(lire("sections/clap-styles.liquid")).toMatch(/"type": ?"video"/);
  });
  it("les vidéos complètes se trouvent toutes seules en ligne : rien à téléverser ni à choisir après un nouveau thème (9 décembre 2026)", () => {
    const sn = lire("snippets/clap-video-src.liquid");
    expect(sn).toContain("https://pub-066b1bdc0c904999acde699755f654ab.r2.dev/site/");
    expect(sn).toContain("assign meilleure = base | append: nom | append: '.mp4'");
    expect(lire("config/settings_schema.json")).toContain('"id": "adresse_videos"');
    expect(lire("sections/clap-styles.liquid").match(/render 'clap-video-src', video: b\.video, nom: b\.fichier/g)?.length).toBe(2);
    expect(lire("sections/clap-demo.liquid")).toContain("nom: 'demo5-clap'");
    expect(lire("sections/clap-installer.liquid")).toContain("nom: 'installer-clap'");
    expect(lire("LISEZMOI.md")).toContain("le thème les trouve tout seul");
    expect(lire("LISEZMOI.md")).not.toContain("choisis `v-dessin.mp4`");
  });
  it("le site est sur fond sombre, sur toutes les pages (4 décembre 2026 : « je le veux sur fond sombre le theme »)", () => {
    for (const f of ["layout/theme.liquid", "layout/password.liquid", "templates/gift_card.liquid"])
      expect(lire(f), f).toContain('<html data-theme="dark"');
    expect(lire("assets/clap.css")).toContain(':root[data-theme="dark"]');
  });
  it("les mots du grand titre gardent leur espace, même si Shopify retire les espaces seuls entre deux balises", () => {
    const o = lire("sections/clap-ouverture.liquid");
    expect(o.match(/\{% unless forloop\.last %\}&#32;\{% endunless %\}/g)?.length).toBe(2);
    expect(o).not.toMatch(/\{% unless forloop\.last %\} \{% endunless %\}/);
  });
  it("les offres retrouvent le produit par son nom, et l'éditeur dit pourquoi un produit ne va pas au panier", () => {
    const o = lire("sections/clap-offres.liquid");
    expect(o).toContain("for p in collections.all.products");
    expect(o).toContain("décoche « Suivre la quantité »");
    expect(o).toContain('href="{{ produit.url }}"');
    expect(lire("LISEZMOI.md")).toContain("Suivre la quantité");
  });
});

describe("la livraison dite sous les offres", () => {
  it("l'accueil dit qu'on reçoit le dossier et la clé d'activation juste après l'achat", () => {
    const T = path.resolve(import.meta.dirname, "../fabrique-videos/theme-shopify");
    const sec = fs.readFileSync(path.join(T, "sections/clap-offres.liquid"), "utf8");
    const idx = fs.readFileSync(path.join(T, "templates/index.json"), "utf8");
    expect(sec).toMatch(/\{%- if s\.livraison != blank %\}/);
    expect(sec).toMatch(/"id": "livraison"/);
    expect(idx).toContain("Juste après ton achat, tu reçois par e‑mail le dossier de Clap avec ta clé d'activation.");
    expect(fs.readFileSync(path.join(T, "assets/clap.css"), "utf8")).toMatch(/\.livraison \{/);
  });
});

describe("l'ouverture : le mur de vidéos de Clap qui défilent derrière les textes", () => {
  // le propriétaire, 14 décembre 2026 : « c'est comme ça que je veux l'accueil, en meilleure qualité encore avec les écrans
  // qui défile et bien sûr on garde les textes du hero, on doit juste bien les voir »
  const fs = require("node:fs"), path = require("node:path");
  const T = path.join(__dirname, "../fabrique-videos/theme-shopify");
  const lire = (f: string) => fs.readFileSync(path.join(T, f), "utf8");
  it("chaque vidéo du mur a son petit fichier et son image, dans le thème", () => {
    const noms = JSON.parse(lire("templates/index.json")).sections.ouverture.settings.videos.split(",").map((n: string) => n.trim());
    expect(noms.length).toBeGreaterThanOrEqual(30);
    expect(new Set(noms).size).toBe(noms.length);
    for (const n of noms) {
      const v = path.join(T, "assets", `m-${n}.mp4`);
      expect(fs.existsSync(v), n).toBe(true);
      expect(fs.statSync(v).size, n).toBeLessThan(800_000);
      expect(fs.existsSync(path.join(T, "assets", `m-${n}.jpg`)), n).toBe(true);
    }
  });
  it("les colonnes inclinées montent et descendent sans fin, trois suites par colonne : l'écran reste toujours plein", () => {
    const o = lire("sections/clap-ouverture.liquid"), css = lire("assets/clap.css");
    expect(o).toContain("for colonne in (0..7)");
    expect(o).toContain("for tour in (1..3)");
    expect(css).toMatch(/@keyframes mur-monte \{ from \{ transform: translateY\(0\) \} to \{ transform: translateY\(calc\(-100% \/ 3 - var\(--ecart\) \/ 3\)\) \} \}/);
    expect(css).toMatch(/\.mur-col\.descend \{ animation-name: mur-descend \}/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.mur-col \{ animation: none \} \}/);
  });
  it("les vidéos du mur restent muettes, ne se chargent qu'une fois à l'écran, et les textes du haut gardent leur voile", () => {
    const o = lire("sections/clap-ouverture.liquid"), js = lire("assets/clap.js"), css = lire("assets/clap.css");
    expect(o).not.toContain('id="son"');
    expect(o).toMatch(/<video muted loop playsinline preload="none"/);
    expect(o).toContain('aria-hidden="true"');
    expect(js).toContain("new IntersectionObserver");
    expect(js).not.toMatch(/querySelector\('#son'\)/);
    expect(css).toMatch(/\.mur::after \{/);
    expect(css).toMatch(/\.ouverture-mur \.texte::before \{/);
    for (const t of ["Ta chaîne publie.", "Voir les offres", "Voir la démo"]) expect(lire("templates/index.json")).toContain(t);
  });
  it("la page ne rame pas : seules les vidéos de la partie claire jouent, pas d'ombre floue sur les écrans, tout s'arrête hors de l'écran", () => {
    // le propriétaire, 14 décembre 2026 : « le hero du theme rame beaucoup » (une vingtaine de vidéos lues à la fois)
    const js = lire("assets/clap.js"), css = lire("assets/clap.css");
    expect(js).toContain("'-55% 0px 0px 0px' : '0px 0px 0px -50%'");
    expect(js).toContain("threshold: .5");
    expect(js).toContain("m.classList.toggle('arret', !e.isIntersecting)");
    expect(css).toContain(".mur.arret .mur-col { animation-play-state: paused }");
    const tuile = css.slice(css.indexOf(".tuile {"), css.indexOf("}", css.indexOf(".tuile {")));
    expect(tuile).not.toContain("box-shadow");
  });
});

describe("les prix du site, toujours écrits à la française", () => {
  // le propriétaire, 5 décembre 2026 : « le signe € n'est pas au même endroit et tu dois écrire en plus gros le une seule fois »
  it("le signe € après le nombre, partout, quel que soit le format de la boutique ; « une seule fois » plus gros", () => {
    const fs = require("node:fs"), path = require("node:path");
    const T = path.join(__dirname, "../fabrique-videos/theme-shopify");
    const lire = (f: string) => fs.readFileSync(path.join(T, f), "utf8");
    expect(lire("snippets/clap-prix.liquid")).toContain("&nbsp;€");
    for (const f of ["sections/clap-offres.liquid", "sections/clap-produit.liquid", "snippets/clap-carte-produit.liquid", "sections/clap-panier.liquid", "templates/gift_card.liquid"]) {
      expect(lire(f), f).not.toMatch(/\|\s*money/);
      expect(lire(f), f).toContain("'clap-prix'");
    }
    expect(lire("assets/clap.css")).toContain(".prix small { font: 500 21px");
  });
});

describe("la vidéo « Installer Clap », juste sous les offres", () => {
  // le propriétaire, 5 décembre 2026 : « tu peux leur mettre une video de ce qu'ils doivent faire avec les dossier ? »
  it("vient juste après les offres, avec ses quatre gestes, et s'ouvre à l'adresse #installer", () => {
    const idx = JSON.parse(lire("templates/index.json"));
    expect(idx.order[idx.order.indexOf("offres") + 1]).toBe("installer");
    expect(idx.sections.installer.type).toBe("clap-installer");
    expect(idx.sections.installer.block_order.length).toBe(4);
    const s = lire("sections/clap-installer.liquid");
    expect(s).toContain('id="installer"');
    expect(s).toContain("'installer-clap.mp4' | asset_url");
    expect(s).toMatch(/<video [^>]*controls[^>]*preload="none"/);
  });
  it("la vidéo et son affiche sont livrées avec le thème", () => {
    for (const f of ["assets/installer-clap.mp4", "assets/installer-clap.jpg"]) expect(fs.existsSync(path.join(T, f)), f).toBe(true);
    expect(fs.statSync(path.join(T, "assets/installer-clap.mp4")).size).toBeLessThan(10 * 1024 * 1024);
  });
});

describe("« Payer une seule fois » se voit sur les offres", () => {
  it("le bouton d'achat dit « Payer une seule fois · Créateur », jaune et animé, calme pour qui refuse les animations", () => {
    const o = lire("sections/clap-offres.liquid");
    expect(o).toMatch(/assign texte_bouton = 'Payer ' \| append: b\.mention \| append: ' · ' \| append: nom_court/);
    expect(o).toMatch(/assign nom_court = b\.nom \| remove_first: 'Clap '/);
    expect(o).toMatch(/assign classe = 'btn btn-une-fois'/);
    expect(o).toMatch(/render 'clap-bouton-achat', variante: variante, texte: texte_bouton/);
    expect(o).not.toMatch(/b\.bouton \| escape/);
    expect(o).not.toMatch(/<small>\{\{ b\.mention/);
    const css = lire("assets/clap.css");
    expect(css).toMatch(/\.btn\.btn-une-fois \{[^}]*background: var\(--craie\)[^}]*animation: une-fois-bat/);
    expect(css).toMatch(/@keyframes une-fois-reflet/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.btn\.btn-une-fois, \.btn\.btn-une-fois::after \{ animation: none \} \}/);
  });
});

describe("la partie des voix montre les voix d'aujourd'hui (3.09)", () => {
  it("50 voix prêtes, 23 langues, aucune voix âgée, et Clap ne promet plus de créer des voix", () => {
    const tout = lire("templates/index.json") + lire("sections/clap-voix.liquid");
    expect(tout).toContain("50 voix françaises prêtes, 25 femmes et 25 hommes");
    expect(tout).toContain("23 langues gratuites");
    for (const ancien of ["Papy", "q-papy", "20 voix", "30 langues", "en crée d'autres", "sans carte graphique"])
      expect(tout, ancien).not.toContain(ancien);
    const sons = [...lire("templates/index.json").matchAll(/"son": "(q-[a-z]+\.mp3)"/g)].map((m) => m[1]);
    expect(sons).toEqual(["q-conteur.mp3", "q-minuit.mp3", "q-petillante.mp3", "q-raleur.mp3", "q-epique.mp3", "q-enqueteuse.mp3"]);
    for (const s of sons) {
      const id = s.replace(".mp3", "");
      expect(fs.existsSync(path.join(T, "assets", s)), s).toBe(true);
      expect(fs.existsSync(path.resolve(T, "../kit/voix-gratuites", id, "extrait.mp3")), id).toBe(true);
    }
    expect(fs.existsSync(path.join(T, "assets/q-papy.mp3"))).toBe(false);
  });
});
