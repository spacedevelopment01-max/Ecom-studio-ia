/**
 * LES ÉCRANS IMAGES, VIDÉOS, ATELIER ET PUBLICITÉS TIENNENT LEURS RÉGLAGES (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce
 * genre de défauts »). Un défaut par essai. Ce qui se dessine est dessiné ; ce qui ne se voit qu'au clic a été vérifié dans un vrai navigateur, et l'essai
 * relit ici le code pour qu'il ne revienne pas. Aucun appel à l'IA, aucune dépense, aucun réseau.
 */
import fs from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadImage } from "@/components/studio/ad-editor/resources";
import { LayersPanel, PropertiesPanel } from "@/components/studio/ad-editor/panels";
import { hauteurDuRang, prendreRang } from "@/components/fenetres";
import { ScenarioVideo } from "@/components/studio/scenario-video";
import type { AdDocument, ImageLayer, Layer, ShapeLayer, TextLayer } from "@/lib/ad-doc/types";
import type { FontCatalog } from "@/lib/ad-doc/fonts-client";
import { docMetrics } from "@/lib/ad-doc/server";
import { runWithLang } from "@/lib/i18n-server";
import { ScenePlanSchema } from "@/lib/video-v2/scene-contract";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const DOSSIER = "src/components/studio/";
const brut = (f: string) => fs.readFileSync(f.startsWith("src/") ? f : DOSSIER + f, "utf8");
/** Le code d'un écran sans ses espaces : une remise en forme du fichier ne fait pas échouer l'essai. */
const code = (f: string) => brut(f).replace(/\s+/g, "");
const dessine = (e: ReactElement) => renderToStaticMarkup(e);

const base = (id: string, role: Layer["role"]) => ({ id, name: id, role, x: 60, y: 120, w: 700, h: 100, rotation: 0, opacity: 1, visible: true, locked: false, anchor: { h: "left" as const, v: "top" as const } });
const titre = (x: Partial<TextLayer> = {}): TextLayer => ({ ...base("title", "title"), kind: "text", text: "Un titre", font: { family: "Inter", weight: 700, size: 80, italic: false }, color: "#FFFFFF", align: "left", lineHeight: 1.1, letterSpacing: 0, uppercase: false, autoFit: null, shadow: null, ...x });
const forme = (x: Partial<ShapeLayer> = {}): ShapeLayer => ({ ...base("forme", "shape"), kind: "shape", shape: "rect", fill: "#112233", stroke: null, radius: 16, shadow: null, ...x });
const photo = (): ImageLayer => ({ ...base("photo", "image"), kind: "image", assetId: "a1", fit: "cover", crop: null, radius: 0, shadow: null });
const creation = (layers: Layer[]): AdDocument => ({ version: 1, width: 1080, height: 1080, background: "#222222", safe: { top: 54, bottom: 54, side: 54 }, format: { platform: "meta_feed", aspect: "1:1" }, layers, brand: { palette: { primary: "#111111", accent: "#E65100", dark: "#111111", light: "#FFFFFF" }, fonts: { heading: "Inter", body: "Inter" }, name: "Essai" }, meta: { source: "user" } }) as unknown as AdDocument;
const polices = { Inter: { kind: "sans", weights: [400, 700].map((weight) => ({ weight, alias: `Inter@${weight}`, file: "x" })), italic: { alias: "Inter@i", file: "y" } } } as unknown as FontCatalog;
const reglages = (layer: Layer) => dessine(createElement(PropertiesPanel, { doc: creation([layer]), layer, apply: () => {}, catalog: polices, onPickImage: () => {}, onUploadImage: () => {}, onDuplicate: () => {}, onDelete: () => {} }));
/** Le contenu d'un élément qui porte ce repère. */
const balise = (html: string, repere: string) => html.match(new RegExp(`<[a-z]+[^>]*data-testid="${repere}"[^>]*>`))?.[0] ?? "";

describe("l'éditeur de publicité", () => {
  const E = code("ad-editor/ad-editor.tsx");

  it("ses fenêtres (versions, export, accord) s'ouvrent devant lui, et Échap ne ferme que la plus haute", () => {
    const editeur = prendreRang(), versions = prendreRang();
    expect(hauteurDuRang(versions.rang)).toBeGreaterThan(hauteurDuRang(editeur.rang));
    versions.fermer(); editeur.fermer();
    // Il prend son rang comme une fenêtre ; sa hauteur fixe (95) le mettait devant toutes les autres.
    expect(E).toContain("constplace=prendreRang();setRang(place.rang);returnplace.fermer;");
    expect(E).toContain(`role:"dialog","aria-modal":true`);
    expect(E).toContain(`"data-rang":rang,style:{zIndex:hauteurDuRang(rang)}`);
    expect(E).not.toMatch(/z-\[9\d\]/);
  });

  it("un calque au nom long garde ses boutons dans le panneau, sur téléphone aussi", () => {
    const long = dessine(createElement(LayersPanel, { doc: creation([titre({ text: "Un très long titre ".repeat(8) })]), selectedId: null, onSelect: () => {}, apply: () => {} }));
    expect(balise(long, "layers-panel")).toContain("grid-cols-1");
    expect(long).toContain("truncate");
    // La feuille « Plus » du téléphone : sa colonne ne dépasse plus de l'écran, et sa demande passe à la ligne.
    expect(E).toContain(`sheet==="more"&&(<divclassName="gridgrid-cols-1gap-4">`);
    expect(E).toContain(`<formclassName="flexflex-wrapitems-centergap-2"`);
  });

  it("ce qui ne peut pas s'appliquer est éteint et le dit : l'italique à une seule graisse, le dégradé et l'arrondi d'une ligne", () => {
    const italique = reglages(titre({ font: { family: "Inter", weight: 700, size: 80, italic: true } }));
    expect(italique).toContain("L&#x27;italique de cette police n&#x27;a qu&#x27;une graisse.");
    expect(reglages(titre())).not.toContain("italique de cette police");
    const ligne = reglages(forme({ shape: "line", fill: null, stroke: { color: "#AA0000", width: 6 }, radius: 0 })), rectangle = reglages(forme());
    expect(balise(ligne, "prop-gradient")).toContain("disabled");
    expect(balise(rectangle, "prop-gradient")).not.toContain("disabled");
    // La couleur montrée est celle du trait : elle disait noir, et en changer ne changeait rien.
    expect(balise(ligne, "prop-fill")).toContain(`value="#AA0000"`);
    expect(balise(rectangle, "prop-fill")).toContain(`value="#112233"`);
  });

  it("dupliquer un élément choisit la copie : une seconde copie ne recouvre plus la première", () => {
    expect(E).toContain(`if(applyMany([{op:"duplicate",id:layer.id,newId}]))setSelected(newId);`);
  });

  it("Ctrl+S enregistre partout, Ctrl+Z marche après une liste ou un curseur, et le texte en cours est validé avant d'enregistrer", () => {
    expect(E).toContain(`if(mod&&k==="s")e.preventDefault();`);
    expect(E).toContain(`!["range","checkbox","color","file"].includes(`);
    expect(E).toContain(`if(editing)(document.activeElementasHTMLElement|null)?.blur();`);
    expect(E).toContain("disabled={!dirty&&!saving&&!editing}onClick={enregistrer}");
    // Une fenêtre devant l'éditeur : ses raccourcis l'attendent.
    expect(E).toContain(`some((x)=>Number(x.dataset.rang)>rang))return;`);
  });

  it("la même photo s'importe deux fois de suite, et un texte ne dépasse pas ce qui s'enregistre", () => {
    expect(code("ad-editor/panels.tsx")).toContain(`e.target.value="";if(f)onUploadImage(f);`);
    expect(reglages(photo())).toContain(`data-testid="upload-image"`);
    expect(balise(reglages(titre()), "prop-text")).toContain(`maxLength="600"`);
    expect(brut("ad-editor/canvas.tsx")).toMatch(/maxLength=\{/);
  });

  it("une demande payante reste écrite tant qu'elle n'est pas acceptée, et la fin de l'attente se dit", () => {
    const fond = E.slice(E.indexOf("constgenerateBackground="), E.indexOf("consteditPhotoAi="));
    expect(fond.indexOf(`setAsk("")`)).toBeGreaterThan(fond.indexOf("cost.confirm("));
    expect(fond).toContain("L'imagen'estpasencoreprête:vouslaretrouverezdansl'ongletImages.");
    expect(E.slice(E.indexOf("constaskEdit="), E.indexOf("constexportAs="))).not.toMatch(/setPhotoChoice\([^)]*\);setAsk\(""\)/);
  });

  it("une ouverture ratée se dit, avec « Réessayer » et « Fermer » ; après une copie, SINA voit la copie", () => {
    expect(E).toContain("setEchec((easError).message)");
    expect(E).toContain(`onClick={ouvrir}>{t("Réessayer","Tryagain")}`);
    expect(E).toContain(`onClick={onClose}>{t("Fermer","Close")}`);
    expect(E).toContain(`useALEcran("publicite",docKey)`);
  });

  it("une photo qui n'a pas pu se charger est redemandée ensuite, au lieu de manquer jusqu'au rechargement", async () => {
    vi.useFakeTimers();
    let demandes = 0, panne = true;
    vi.stubGlobal("Image", class { onload = () => {}; onerror = () => {}; set src(_: string) { demandes++; const ko = panne; queueMicrotask(() => (ko ? this.onerror() : this.onload())); } });
    expect(await loadImage("photo-essai")).toBeNull();
    expect(await loadImage("photo-essai")).toBeNull();
    expect(demandes).toBe(1);
    panne = false;
    await vi.advanceTimersByTimeAsync(5000);
    expect(await loadImage("photo-essai")).not.toBeNull();
    await vi.advanceTimersByTimeAsync(60_000);
    await loadImage("photo-essai");
    expect(demandes).toBe(2);
    // Les polices : la lecture ratée n'est pas gardée non plus.
    expect(code("ad-editor/resources.ts")).toContain("(e)=>{catalogPromise=null;throwe;}");
  });

  it("les points à vérifier se disent dans la langue de l'écran", () => {
    const d = creation([titre({ color: "#2A2A2A", font: { family: "Inter", weight: 400, size: 12, italic: false } })]);
    const dits = (ui: "fr" | "en") => runWithLang({ ui, content: "fr" }, () => docMetrics(d, new Map())).problems.map((p) => p.message).join(" · ");
    expect(dits("fr")).toMatch(/contraste .+ trop petit sur mobile/);
    expect(dits("en")).toMatch(/contrast .+ too small on a phone/);
    expect(dits("en")).not.toMatch(/contraste|trop petit/);
  });
});

describe("la vidéo guidée", () => {
  const G = code("guided-video.tsx");

  it("le modèle de l'atelier arrive une fois : un rechargement garde les réglages du client", () => {
    expect(G).toContain(`constm=q.get("atelierModele")`);
    expect(G).toMatch(/useAdresse\(\(q\)=>\{if\(initialSlot\)return;/);
    expect(G).toMatch(/return\[[^\]]*"atelierModele"/);
    expect(G).not.toContain("URLSearchParams(window.location.search)");
  });

  it("le scénario écrit et corrigé revient quand on remet le réglage d'avant", () => {
    expect(G).toContain("parReglages.current.set(quoteContext.current,scenarioDuMoment.current)");
    expect(G).toContain("setScenario(parReglages.current.get(context)??null)");
  });

  it("un prix refusé dit pourquoi, et l'écriture d'un scénario déjà écrit n'est plus annoncée", () => {
    expect(G).toContain("setPrixRefuse((easError).message)");
    expect(G).toContain("data-video-prix-refuse");
    expect(G).toContain("!scenario?.scenario&&(quote?.scriptMicro??0)>0");
  });

  it("la voix choisie se voit tout de suite, et la photo choisie se dit", () => {
    expect(G).toContain(`value={voixEnCours??(data?.voice.voice==="on"`);
    expect(G).toContain("data-video-photos-choisies");
  });

  it("sans mémoire sur l'appareil (navigation privée), l'écran ne tombe pas", () => {
    expect(G).toContain("try{localStorage.setItem(draftKey,");
  });

  it("chaque champ du scénario s'arrête où le serveur s'arrête : plus de scénario refusé en entier au moment de valider", () => {
    const html = dessine(createElement(ScenarioVideo, { scenario: { scenes: [{ still: "La tasse sur la table, le matin.", motion: "Plongée", title: "Le matin", voice: "Le café est prêt." }], line: "Café du port", cta: "Voir la boutique", voiceEnd: "À demain." } as never, ambiance: false, onChange: () => {}, corriger: async () => {} } as never));
    const max = (repere: RegExp) => Number(html.match(repere)?.[1]);
    const S = ScenePlanSchema.shape, longueur = (s: unknown) => (s as { maxLength: number }).maxLength, scene = S.scenes.element.shape;
    expect(max(/data-video-plan-field="line"[^>]*maxLength="(\d+)"/)).toBe(longueur(S.line.unwrap()));
    expect(max(/data-video-plan-field="cta"[^>]*maxLength="(\d+)"/)).toBe(longueur(S.cta));
    expect(max(/data-video-plan-field="voiceEnd"[^>]*maxLength="(\d+)"/)).toBe(longueur(S.voiceEnd.unwrap()));
    expect(max(/data-video-scene-title="0"[^>]*maxLength="(\d+)"/)).toBe(longueur(scene.title.unwrap()));
    expect(html).toContain(`maxLength="${longueur(scene.motion)}"`);
  });
});

describe("Vidéos", () => {
  const F = code("video-v2-panel.tsx");

  it("« Dupliquer » ouvre la copie, et une vidéo illisible le dit au lieu d'une fenêtre vide", () => {
    expect(F).toContain(`if(key==="dup"&&r?.docKey)setDocKey(r.docKey);elseawaitreload();`);
    expect(F).toContain(`error?<divrole="alert"`);
    // Une retouche faite quitte le champ : appuyer deux fois l'appliquait deux fois.
    expect(F).toContain(`if(key==="edit")setInstruction("");`);
  });

  it("un plan demandé pour les réglages d'avant ne s'affiche pas sous les nouveaux", () => {
    expect(F).toContain("if(demande.current===numero)setPlan(p);");
    expect(F).toContain("demande.current++;montrerPlan(p);");
  });

  it("le plan se lit en français : « Accroche », jamais « hook »", () => {
    expect(F).toContain("{t(...(PARTIES[s.part]??[s.part,s.part]))}");
    const parties = [...(brut("video-v2-panel.tsx").match(/const PARTIES[^\n]+/)?.[0] ?? "").matchAll(/(\w+): \["([^"]+)"/g)].map((m) => [m[1], m[2]]);
    expect(parties.map(([k]) => k)).toEqual(["hook", "development", "demonstration", "proof", "conclusion", "cta"]);
    expect(parties.map(([, fr]) => fr).join(" ")).not.toMatch(/hook|cta|proof|development\b/);
  });

  it("« Avec musique » remet la musique de cette vidéo, pas un autre morceau", () => {
    expect(F).toContain(`music:on?data.musique:null`);
  });

  it("tous les fichiers choisis partent, dans Images comme dans Vidéos", () => {
    for (const f of ["tab-images.tsx", "tab-videos.tsx"]) {
      expect(code(f), f).toContain("envoyerFichiers(id,Array.from(files)");
      expect(code(f), f).not.toMatch(/Array\.from\(files\)\.slice/);
    }
  });

  it("la demande venue du site est lue une fois : elle ne se colle plus aux créations suivantes", () => {
    for (const f of ["tab-images.tsx", "tab-videos.tsx"]) {
      expect(code(f), f).toMatch(/useAdresse\(\(q\)=>\{/);
      expect(code(f), f).toMatch(/return\[["']themeSlot["'],["']themeVersion["']\]/);
      expect(code(f), f).not.toContain("URLSearchParams(window.location.search)");
    }
  });
});

describe("Images", () => {
  const I = code("tab-images.tsx");

  it("« Supprimées » attend sa liste : les images vivantes s'affichaient avec « Restaurer »", () => {
    expect(I).toMatch(/status==="trash"\?\(.*?loading\?<p.*?<TrashGrid/);
  });

  it("un prix refusé se dit, avec de quoi le redemander", () => {
    expect(I).toContain("prixRefuse={prixRefuse}redemander={redemander}");
    const A = code("ai-image-actions.tsx");
    expect(A).toContain("(e)=>live&&setKo((easError).message)");
    // Le prix montré est celui du format choisi, jamais celui d'avant.
    expect(A).toContain("letlive=true;setQuote(null);setKo(null);");
  });
});

describe("l'atelier", () => {
  const A = code("tab-atelier.tsx");

  it("prendre une idée prête ne change plus la façon de travailler choisie", () => {
    const vers = A.slice(A.indexOf("constversLaScene="), A.indexOf("constversLaScene=") + 260);
    expect(vers).toContain(`setType("image")`);
    expect(vers).not.toContain("setMode(");
  });

  it("le format ajouté par SINA à la demande suit le format choisi ensuite", () => {
    expect(A).toContain("setAjouts(ajouts.map((x)=>x.replaceAll(aspect,v)));garderAspect(v);");
    expect(A).toContain(`.join(lang==="en"?";":";").slice(0,600)`);
  });

  it("une photo agrandie garde la façon choisie (SINA, ensemble, moi) dans « Mes créations »", () => {
    expect(code("src/lib/image-v2/native-edit-approval.ts")).toContain("r.gesteas'story'|'carre',a.route,r.mode)");
    expect(code("src/lib/atelier/retouche.ts")).toContain(`nom:geste==="story"?"story":"carre",mode})`);
  });

  it("passer du vertical au carré garde l'outil choisi", () => {
    expect(A).toContain("setOutil((o)=>(geste?.outils.some((x)=>x.id===o&&x.disponible)?o:");
  });

  it("toutes les photos ajoutées depuis l'atelier partent, une par une", () => {
    expect(A).toContain(`envoyerFichiers(projectId,Array.from(files),{role:"original",medias:true,t})`);
    expect(A).not.toContain("Array.from(files).slice(");
  });

  it("un bouton éteint dit ce qui manque", () => {
    for (const raison of ["Choisissezd'abordvosdeuxphotos.", "Choisissezd'aborduneimage."]) expect(A).toContain(raison);
  });
});

describe("Publicités", () => {
  const P = code("tab-publicites.tsx"), N = code("ad-editor/ad-creatives.tsx"), Q = code("ad-editor/ai-ad-creator.tsx");

  it("la tuile « Vidéos » montre les vidéos", () => {
    expect(P).toContain(`counts?.videos??null,"bibliotheque","video"]`);
    expect(P).toContain("onClick={()=>onGo(s,{genre})}");
    expect(P).toContain("<AdsLibrarykey={genre}genre={genre}");
  });

  it("un lien suivi depuis Publicités même change d'écran", () => {
    expect(P).toContain("useAdresse((_reglages,rubrique)=>lire(rubrique))");
  });

  it("l'offre et le public s'arrêtent où le serveur s'arrête, même quand la marque a un long public", () => {
    expect(N).toContain("maxLength={200}value={form.offer}");
    expect(N).toContain("maxLength={600}value={form.audience}");
    expect(N).toContain(`(data?.brand?.audience??"").slice(0,600)`);
    expect(code("src/app/api/projects/[id]/campaigns/v2/route.ts")).toMatch(/audience:z\.string\(\)\.max\(600\).*offer:z\.string\(\)\.max\(200\)/);
  });

  it("aucune case de nombre du Studio ne reprend l'ancienne valeur pendant qu'il la retape", () => {
    const ecrans = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? ecrans(`${d}/${x.name}`) : x.name.endsWith(".tsx") ? [`${d}/${x.name}`] : []));
    for (const f of ecrans("src/components")) for (const [c] of brut(f).matchAll(/<(?:Input|input)\b[^\n]*?type="number"[^\n]*/g)) expect(c.split("/>")[0], f).not.toMatch(/onChange=\{\(e\) => \w+\((?:\{[^}]*)?(?:Number|parseInt|parseFloat)\(/);
    for (const f of ["social-autopilot.tsx", "social-create.tsx", "ad-editor/ad-creatives.tsx", "ad-editor/panels.tsx"]) expect(brut(f), f).toMatch(/useNombreLibre\(/);
  });
  it("le nombre d'images se vide et se retape", () => {
    expect(N).toContain("<NombreDImages");
    expect(N).toContain("{...useNombreLibre(valeur,(n)=>poser(Math.round(n)),1,6)}");
    expect(N).not.toContain("+e.target.value||1");
  });

  it("une création annulée ou bloquée n'est plus dite « prête »", () => {
    expect(N).toContain(`if(j?.status!=="done")toast("bad"`);
  });

  it("un prix refusé se dit, avec de quoi le redemander ; changer d'angle est une nouvelle demande", () => {
    expect(Q).toContain("setQuoteKo((easError).message)");
    expect(Q).toContain(`t("Redemanderleprix"`);
    expect(Q).toContain("operation.current=null;},[request,subjectKey,aspect,angleId]);");
  });
});

describe("les campagnes", () => {
  const C = code("ad-campaigns.tsx");

  it("une création choisie se retire, et ne s'ajoute pas deux fois", () => {
    expect(C).toContain("data-retirer-creation");
    expect(C).toContain("x.media.filter((y)=>y.id!==m.id)");
    expect(C).toContain("m.filter((x)=>!ads[picker].media.some((y)=>y.id===x.id))");
  });

  it("des annonces proposées pour une campagne ne se posent jamais dans une autre, et gardent les créations choisies entre-temps", () => {
    expect(C).toContain("if(ouverture.current!==numero)");
    expect(C).toContain("media:e.plan.ads?.[i]?.media??[]");
  });

  it("« Enregistrée » attend la relecture : l'ancienne campagne ne revient plus à l'écran", () => {
    expect(C).toContain("awaitreload();setModifie(false);");
  });

  it("le nom et le public s'arrêtent où le serveur s'arrête", () => {
    expect(C).toContain(`id="cname"maxLength={120}`);
    expect(C).toContain(`id="caud"rows={2}maxLength={600}`);
    expect(code("src/app/api/projects/[id]/campaigns/draft/route.ts")).toContain("audience:z.string().max(600)");
  });
});

it("une prestation au nom long (160 signes, ce que la fiche permet) sert aussi pour créer une image ou une vidéo", () => {
  for (const f of ["campaigns/v2", "creative/video", "videos/v2"]) {
    const s = code(`src/app/api/projects/[id]/${f}/route.ts`);
    expect(s, f).toMatch(/kind:z\.literal\("service"\),name:z\.string\(\)(\.min\(1\))?\.max\(160\)/);
    expect(s, f).not.toMatch(/name:z\.string\(\)(\.min\(1\))?\.max\(120\)/);
  }
});

it("les réglages de création se retrouvent, une clé par outil ; jamais une demande écrite, ni un nombre d'images qui fait le prix", () => {
  const ecrans = ["animate-post.tsx", "montage-photos.tsx", "tab-videos.tsx", "tab-images.tsx", "tab-atelier.tsx", "video-v2-panel.tsx", "ad-editor/ad-creatives.tsx", "ad-editor/ai-ad-creator.tsx"];
  const cles = ecrans.flatMap((f) => [...code(f).matchAll(/=useGarde(?:<.+?>)?\((["`])(.+?)\1/g)].map((m) => m[2].replace(/\$\{[^}]*\}/g, "*")));
  expect([...cles].sort()).toEqual([
    "animer:musique", "animer:style",
    "atelier:facon", "atelier:format", "atelier:modele", "atelier:type",
    "images:chercher:format", "images:chercher:type:*", "images:creer:format", "images:creer:type:*",
    "publicites:image:format", "publicites:plusieurs:format",
    "videos:avancee:diffusion:*", "videos:avancee:type:*", "videos:chercher:format", "videos:montage:duree", "videos:montage:format", "videos:montage:musique", "videos:plan:format",
  ]);
});
