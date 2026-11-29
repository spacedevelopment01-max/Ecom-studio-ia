/**
 * LE REJEU DES DEUX VÉRIFICATIONS DES ANGLES V2 sur un dossier déjà payé : la partie qui se teste (appels simulés dans les
 * essais). Le script à lancer est scripts/syna-recette/rejeu-angles-v2-verifications.mts ; son en-tête dit tout.
 *
 * Pourquoi un rejeu à part : la chaîne du Studio (chaine.ts) ne peut pas rejouer seulement les deux vérifications. La
 * vérification de l'étude ne repart que si le dossier n'en a pas ; la création repartirait en nouveau dépôt payant (sa
 * demande contient la vérification) ; l'étude gardée avant la correction des sources a `sources = []`.
 *
 * Ce que fait le rejeu, pour chaque client, dans cet ordre :
 *  1. la relecture GRATUITE de la réponse de recherche gardée (`etude.reponseId`), une seule lecture (GET), avec
 *     include[]=web_search_call.action.sources : aucune réservation, aucun usage compté (`relireUneReponse`), aucun dépôt.
 *     L'étude et ses sources sont refaites par le code de la recherche (`etudeDeLaReponse`), le texte gardé à l'identique.
 *     Sans identifiant, ou lecture refusée (404 : la chaîne efface la copie du fournisseur après chaque réponse gardée),
 *     c'est dit et le rejeu continue sans les sources ;
 *  2. la vérification de l'étude, en affirmations simples, par le vrai code (`verificationDeLEtudeV2`, celui de la chaîne) ;
 *  3. la vérification des stratégies sur le texte de création déjà gardé (`dossier.tours[…].texte`, le dernier tour ou
 *     celui donné), par le vrai code (`verificationDesStrategiesV2`), SANS rien recréer ni redéposer chez le modèle de la
 *     création ;
 *  4. le rangement : la nouvelle vérification et les nouvelles conditions dans le dossier (et sur les cartes du fil), le
 *     dossier d'avant gardé à côté (dossier.avant-rejeu.json, et dans la mémoire du projet), un rapport lisible.
 *
 * Un appel au résultat incertain n'est jamais relancé : le rejeu s'arrête, l'écrit dans son état, et la même commande le
 * refuse ensuite (REJEU=<n+1> seulement après avoir vérifié la consommation chez le fournisseur). Les appels payés gardent
 * leur clé (`…:rejeu-<n>:…`) : une reprise ne les repaie pas.
 */
import fs from "node:fs";
import path from "node:path";
import type { AnglesV2Ai } from "../../src/lib/syna-agent/angles-v2/chaine";
import type { DossierDesAngles, EtudeGardee, StrategieV2, VerdictDocumentaire, VerificationDeLEtude } from "../../src/lib/syna-agent/angles-v2/dossier";
import { euros } from "./client-de-l-essai";
import { lignesDeLArret, plafondConseilleMicro } from "./plafond-des-essais";

export { euros };

/** Ce que la relecture redemande : les sources rendues par l'outil de recherche (comme la chaîne à chaque lecture). */
export const INCLUDE_DES_SOURCES = ["web_search_call.action.sources"] as const;
export const VERDICTS: VerdictDocumentaire[] = ["confirme", "partiel", "absent", "non_verifiable", "faux"];
const LIBELLE: Record<VerdictDocumentaire, string> = { confirme: "Confirmé", partiel: "Partiel", absent: "Absent", non_verifiable: "Non vérifiable", faux: "Faux" };

/** Le nom d'un client, réduit pour le comparer et nommer son dossier (« Fil d'Or » → « fil-dor »). */
export const slugDuClient = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const compact = (t: string) => slugDuClient(t).replace(/-/g, "");

export type ClientDuRejeu = { projectId: string; userId: string; nom: string; slug: string; conversationId: string | null };

/**
 * Les projets de la base d'essai (DATA_DIR) qui ont un dossier des angles v2 (mémoire du projet, clé `angles.v2.dossier`).
 * `demande` : un nom ou un identifiant (CLIENT=havane), plusieurs séparés par des virgules, ou rien / « tous » / « les-deux ».
 */
export async function clientsDuRejeu(demande?: string | null): Promise<ClientDuRejeu[]> {
  const { all, one } = await import("../../src/lib/db");
  const { CLE_DU_DOSSIER } = await import("../../src/lib/syna-agent/angles-v2/dossier");
  const lignes = all<{ project_id: string }>("SELECT DISTINCT project_id FROM memory WHERE kind='artifact' AND key=?", CLE_DU_DOSSIER);
  const trouves: ClientDuRejeu[] = lignes.map((l) => {
    const p = one<{ id: string; user_id: string; name: string | null }>("SELECT id, user_id, name FROM projects WHERE id=?", l.project_id);
    if (!p) return null;
    const conv = one<{ id: string }>("SELECT id FROM agent_conversations WHERE project_id=? AND user_id=?", p.id, p.user_id);
    const nom = String(p.name ?? "").trim() || p.id;
    return { projectId: p.id, userId: p.user_id, nom, slug: slugDuClient(nom) || p.id, conversationId: conv?.id ?? null };
  }).filter((x): x is ClientDuRejeu => !!x);
  const d = String(demande ?? "").trim();
  if (!d || /^(tous|les-deux|les deux|deux)$/i.test(d)) {
    if (!trouves.length) throw new Error("Aucun projet de cette base (DATA_DIR) n'a de dossier des angles v2 : rien n'est lancé.");
    return trouves;
  }
  return d.split(",").map((x) => x.trim()).filter(Boolean).map((x) => {
    const c = trouves.find((t) => t.projectId === x) ?? trouves.find((t) => t.slug === slugDuClient(x)) ?? trouves.find((t) => compact(t.nom) === compact(x));
    if (!c) throw new Error(`Client « ${x} » introuvable parmi les projets qui ont un dossier des angles v2 (${trouves.map((t) => `${t.nom} : ${t.projectId}`).join(" ; ") || "aucun"}) : rien n'est lancé.`);
    return c;
  });
}

export type DevisDuRejeu = {
  etude: { maxMicro: number; probableMicro: number }; strategies: { maxMicro: number; probableMicro: number };
  clients: number; probableMicro: number; maxMicro: number; plafondConseilleMicro: number;
};
/** Le devis du rejeu : les deux vérifications, une fois par client (la relecture est gratuite). */
export async function devisDuRejeu(clients: number): Promise<DevisDuRejeu> {
  const { devisDesVerifications } = await import("../../src/lib/syna-agent/angles-v2/devis");
  const v = devisDesVerifications();
  if (!v) throw new Error("Un tarif manque pour les modèles des deux vérifications (administration › modèles) : rien n'est lancé.");
  const probableMicro = clients * (v.etude.probableMicro + v.strategies.probableMicro), maxMicro = clients * (v.etude.maxMicro + v.strategies.maxMicro);
  return { ...v, clients, probableMicro, maxMicro, plafondConseilleMicro: plafondConseilleMicro(probableMicro) };
}
export function devisEnTexte(d: DevisDuRejeu): string[] {
  return [
    `Devis du rejeu des deux vérifications (tarifs du Studio d'essai ; la relecture de la recherche est gratuite, aucune création) :`,
    `- vérification de l'étude : probable ${euros(d.etude.probableMicro)}, au plus ${euros(d.etude.maxMicro)} par client`,
    `- vérification des stratégies : probable ${euros(d.strategies.probableMicro)}, au plus ${euros(d.strategies.maxMicro)} par client`,
    `- pour ${d.clients} client${d.clients > 1 ? "s" : ""} : probable ${euros(d.probableMicro)}, au plus ${euros(d.maxMicro)}`,
    `Plafond conseillé (deux fois le probable, arrondi au demi-euro du dessus) : ${euros(d.plafondConseilleMicro)}${d.plafondConseilleMicro >= d.maxMicro ? " (il couvre aussi le pire cas)" : ""}`,
    "Hors devis : une réponse mal formée à réparer, à la charge du Studio (comptée dans le plafond de l'essai).",
  ];
}

/** L'état du rejeu d'un client, gardé dans son dossier : une reprise ne refait rien de ce qui est fait. */
export type EtatDuRejeu = {
  rejeu: number; round: number; projectId: string;
  relecture?: { ok: boolean; note: string; sources?: number; citations?: number };
  etude?: EtudeGardee | null;
  verification?: VerificationDeLEtude;
  strategies?: { strategies: StrategieV2[]; issues: string[] };
  incertain?: string; fini?: boolean;
};

export type ResultatDUnClient = {
  client: ClientDuRejeu; dossier: string; round: number; relecture: string; sourcesAvant: number; sourcesApres: number;
  verdictsAvant: Record<VerdictDocumentaire, number>; verdictsApres: Record<VerdictDocumentaire, number> | null;
  cartes: { titre: string; avant: string[]; apres: string[] | null }[];
  depenseMicro: number; arret?: string; dejaFait?: boolean;
};
export type ResultatDuRejeu = { clients: ResultatDUnClient[]; depenseMicro: number; arret?: string; arretPropre?: string[]; incertain?: boolean; appels: { cle: string | null; modele: string | null; reserveMicro: number; reelMicro: number | null; statut: string }[] };

export const compteDesVerdicts = (v?: VerificationDeLEtude | null): Record<VerdictDocumentaire, number> =>
  Object.fromEntries(VERDICTS.map((x) => [x, (v?.lignes ?? []).filter((l) => l.verdict === x).length])) as Record<VerdictDocumentaire, number>;

const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;
const raisonDe = (e: unknown) => String((e as Error)?.message ?? e).replace(/\s+/g, " ").slice(0, 400);
class ArretDuRejeu extends Error { constructor(m: string, readonly cause2: unknown, readonly incertain: boolean, readonly plafond: boolean) { super(m); } }

/**
 * Le rejeu. `juger` : le juge des vérifications (par défaut le vrai, celui de la chaîne, sous le plafond de l'essai) ;
 * `relire` : la relecture d'une réponse (par défaut `relireUneReponse`, un GET gratuit).
 */
export async function rejeuDesVerifications(o: {
  clients: ClientDuRejeu[]; sortie: string; plafondEuros: string; rejeu?: number; tour?: number;
  juger?: (who: { userId: string; projectId: string }) => AnglesV2Ai["juger"];
}): Promise<ResultatDuRejeu> {
  const plafond = Number(String(o.plafondEuros ?? "").replace(",", "."));
  if (!Number.isFinite(plafond) || plafond <= 0) throw new Error("PLAFOND_ESSAI_EUR manquant ou illisible : rien n'est lancé.");
  const rejeu = o.rejeu ?? 1;
  if (!Number.isInteger(rejeu) || rejeu < 1) throw new Error("REJEU doit être un entier positif : rien n'est lancé.");
  const plafondMicro = Math.floor(plafond * 1_000_000);
  const devis = await devisDuRejeu(o.clients.length);
  // Le garde-fou de l'essai (src/lib/ai/plafond-essai.ts) : tout appel dont le pire cas dépasserait ce qui reste est refusé avant de partir.
  process.env.STUDIO_ESSAI_PLAFOND_EUROS = String(plafond);
  const debut = Date.now();
  process.env.STUDIO_ESSAI_DEBUT = String(debut);

  const { all, one } = await import("../../src/lib/db");
  const { remember } = await import("../../src/lib/projects");
  const { runForUser } = await import("../../src/lib/ai/access");
  const { runWithLang } = await import("../../src/lib/i18n-server");
  const { ProviderHttpError } = await import("../../src/lib/ai/text-providers");
  const { relireUneReponse, reponseGardee } = await import("../../src/lib/ai/reponse-differee");
  const { PlafondDeLEssaiAtteint, depensesDeLEssai } = await import("../../src/lib/ai/plafond-essai");
  const { CostCapReached } = await import("../../src/lib/ai/trace");
  const D = await import("../../src/lib/syna-agent/angles-v2/dossier");
  const C = await import("../../src/lib/syna-agent/angles-v2/chaine");
  const { etudeDeLaReponse } = await import("../../src/lib/syna-agent/angles-v2/recherche");
  const { ficheDesAngles } = await import("../../src/lib/syna-agent/angles-v2/consignes");
  const J = await import("../../src/lib/syna-agent/journey");

  const res: ResultatDuRejeu = { clients: [], depenseMicro: 0, appels: [] };
  fs.mkdirSync(o.sortie, { recursive: true });

  for (const client of o.clients) {
    const dossierAvant = D.lireDossier(client.projectId);
    const dir = path.join(o.sortie, client.slug);
    fs.mkdirSync(dir, { recursive: true });
    const tour = o.tour != null ? dossierAvant.tours.find((t) => t.round === o.tour) : D.dernierTour(dossierAvant);
    const r: ResultatDUnClient = {
      client, dossier: dir, round: tour?.round ?? 0, relecture: "", sourcesAvant: dossierAvant.etude?.sources.length ?? 0, sourcesApres: dossierAvant.etude?.sources.length ?? 0,
      verdictsAvant: compteDesVerdicts(dossierAvant.verification), verdictsApres: null,
      cartes: (tour?.strategies ?? []).map((s) => ({ titre: s.titre, avant: s.conditions, apres: null })), depenseMicro: 0,
    };
    res.clients.push(r);
    const ecrireLeRapport = () => fs.writeFileSync(path.join(dir, `rapport-rejeu-${rejeu}.txt`), `${rapportDUnClient(r, { rejeu, plafondMicro, devis }).join("\n")}\n`);
    if (!dossierAvant.etude) { r.arret = "le dossier n'a pas d'étude gardée : rien à vérifier"; ecrireLeRapport(); continue; }
    if (!tour || !tour.texte.trim()) { r.arret = o.tour != null ? `le tour ${o.tour} n'est pas dans le dossier (tours : ${dossierAvant.tours.map((t) => t.round).join(", ") || "aucun"})` : "le dossier n'a aucun texte de création gardé"; ecrireLeRapport(); continue; }
    if (!client.conversationId) { r.arret = "le fil du projet est introuvable : la fiche du client ne peut pas être relue"; ecrireLeRapport(); continue; }

    // Le dossier d'avant, gardé à côté (jamais écrasé par un second rejeu) et dans la mémoire du projet.
    const avantFichier = path.join(dir, "dossier.avant-rejeu.json");
    if (!fs.existsSync(avantFichier)) fs.writeFileSync(avantFichier, json(dossierAvant));
    const CLE_AVANT = `${D.CLE_DU_DOSSIER}.avant-rejeu`;
    if (!one("SELECT 1 FROM memory WHERE project_id=? AND kind='artifact' AND key=?", client.projectId, CLE_AVANT)) remember(client.projectId, { kind: "artifact", key: CLE_AVANT, value: JSON.stringify(dossierAvant), source: "ai", origin: "system" });

    const etatFichier = path.join(dir, `rejeu-${rejeu}.etat.json`);
    const etat: EtatDuRejeu = fs.existsSync(etatFichier) ? JSON.parse(fs.readFileSync(etatFichier, "utf8")) : { rejeu, round: tour.round, projectId: client.projectId };
    const garder = () => fs.writeFileSync(etatFichier, json(etat));
    if (etat.round !== tour.round) throw new Error(`Le rejeu n° ${rejeu} de ${client.nom} portait sur le tour ${etat.round}, pas ${tour.round} : rien n'est lancé (REJEU=${rejeu + 1} pour un autre tour).`);
    if (etat.incertain) {
      r.arret = `le rejeu n° ${rejeu} a déjà un appel au résultat incertain (${etat.incertain}) : il n'est jamais relancé. Vérifiez la consommation chez le fournisseur, puis REJEU=${rejeu + 1} pour un nouveau rejeu.`;
      res.arret = r.arret; res.incertain = true; ecrireLeRapport(); break;
    }
    if (etat.fini) {
      r.dejaFait = true; r.relecture = etat.relecture?.note ?? ""; r.sourcesApres = (etat.etude ?? dossierAvant.etude).sources.length;
      r.verdictsAvant = compteDesVerdicts(JSON.parse(fs.readFileSync(avantFichier, "utf8")).verification);
      r.verdictsApres = compteDesVerdicts(etat.verification);
      const avant = (JSON.parse(fs.readFileSync(avantFichier, "utf8")) as DossierDesAngles).tours.find((t) => t.round === tour.round);
      r.cartes = (etat.strategies?.strategies ?? []).map((s, i) => ({ titre: s.titre, avant: avant?.strategies[i]?.conditions ?? [], apres: s.conditions }));
      ecrireLeRapport(); continue;
    }
    const depenseAvant = depensesDeLEssai(debut);

    // 1. La relecture gratuite de la réponse de recherche gardée (un GET, avec les sources).
    if (!etat.relecture) {
      const ancienne = dossierAvant.etude;
      const id = String(ancienne.reponseId ?? "").trim();
      if (!id) { etat.relecture = { ok: false, note: "l'identifiant de la réponse de recherche n'a pas été gardé dans le dossier : le rejeu continue sans les sources" }; etat.etude = null; }
      else {
        try {
          const brute = await relireUneReponse(id, INCLUDE_DES_SOURCES);
          const g = reponseGardee(brute);
          if (g.status !== "completed") { etat.relecture = { ok: false, note: `réponse ${id} relue, mais pas terminée (${g.status || "statut inconnu"}) : le rejeu continue sans les sources` }; etat.etude = null; }
          else if (g.texte.trim() !== ancienne.texte.trim()) { etat.relecture = { ok: false, note: `réponse ${id} relue, mais son texte n'est pas celui de l'étude gardée : l'étude gardée reste telle quelle, sans les sources` }; etat.etude = null; }
          else {
            const e = { ...etudeDeLaReponse(g), at: ancienne.at };
            etat.etude = e;
            etat.relecture = { ok: true, note: `réponse ${id} relue (gratuit, une lecture) : ${e.sources.length} source(s), ${e.citations?.length ?? 0} citation(s), ${e.recherches.length} recherche(s)`, sources: e.sources.length, citations: e.citations?.length ?? 0 };
          }
        } catch (err) {
          const http = err instanceof ProviderHttpError ? err.status : null;
          etat.relecture = { ok: false, note: http != null ? `relecture de ${id} refusée par le fournisseur (HTTP ${http}${http === 404 ? " : identifiant expiré, ou effacé après la réponse gardée" : ""}) : le rejeu continue sans les sources` : `relecture de ${id} impossible (${raisonDe(err)}) : le rejeu continue sans les sources` };
          etat.etude = null;
        }
      }
      garder();
    }
    r.relecture = etat.relecture.note;
    const etude = etat.etude ?? dossierAvant.etude;
    r.sourcesApres = etude.sources.length;

    // 2 et 3 : les deux vérifications, par le vrai code de la chaîne, sous le plafond de l'essai.
    const fiche = ficheDesAngles(J.journeyOf(client.conversationId), client.projectId);
    const juge = o.juger ? o.juger({ userId: client.userId, projectId: client.projectId }) : C.jugeDesAnglesV2({ userId: client.userId, projectId: client.projectId, jobId: null, capMicro: plafondMicro });
    let erreur: unknown = null;
    const jugeSurveille: AnglesV2Ai["juger"] = async (d) => { try { return await juge(d); } catch (e) { erreur = e; throw e; } };
    const arreter = (etape: string): never => {
      const e = erreur;
      const incertain = !!(e as { uncertain?: boolean })?.uncertain, plafondAtteint = e instanceof PlafondDeLEssaiAtteint || e instanceof CostCapReached;
      if (incertain) { etat.incertain = `${etape} : ${raisonDe(e)}`; garder(); }
      throw new ArretDuRejeu(`${etape} : ${incertain ? "résultat incertain, jamais relancé : " : plafondAtteint ? "" : "appel refusé ou en échec, rien n'est rangé : "}${raisonDe(e)}`, e, incertain, plafondAtteint);
    };
    try {
      await runWithLang({ ui: "fr", content: "fr" }, () => runForUser(client.userId, async () => {
        if (!etat.verification) {
          const v = await C.verificationDeLEtudeV2(etude, fiche, jugeSurveille, `${client.projectId}:angles-v2:rejeu-${rejeu}:verification-etude`);
          // verifierLEtude garde une panne du vérificateur pour lui (« vérificateur indisponible ») : le rejeu, lui, s'arrête.
          if (erreur) arreter("vérification de l'étude");
          etat.verification = v; garder();
        }
        if (!etat.strategies) {
          try {
            etat.strategies = await C.verificationDesStrategiesV2({ projectId: client.projectId, fiche, verification: etat.verification, texte: tour.texte, juger: jugeSurveille, usageKey: `${client.projectId}:angles-v2:rejeu-${rejeu}:verification-strategies:${tour.round}` });
          } catch (e) { if (!erreur) erreur = e; arreter("vérification des stratégies"); }
          garder();
        }
      }));
    } catch (e) {
      r.depenseMicro = depensesDeLEssai(debut) - depenseAvant;
      const a = e instanceof ArretDuRejeu ? e : new ArretDuRejeu(raisonDe(e), e, false, false);
      r.arret = a.message; res.arret = `${client.nom} — ${a.message}`; res.incertain = a.incertain;
      r.verdictsApres = etat.verification ? compteDesVerdicts(etat.verification) : null;
      ecrireLeRapport();
      if (a.plafond) {
        res.arretPropre = lignesDeLArret({
          depenseMicro: depensesDeLEssai(debut), plafondMicro, plafondMinimalMicro: devis.maxMicro,
          fait: res.clients.filter((c) => !c.arret).map((c) => `${c.client.nom} : rejeu fini et rangé`).concat(etat.verification ? [`${client.nom} : vérification de l'étude faite (gardée dans ${path.basename(etatFichier)})`] : []),
          reprendre: `pour reprendre là, sans repayer : la même commande, avec REJEU=${rejeu} et un plafond pour ce qui reste.`,
        });
      }
      break;
    }
    const { strategies, issues } = etat.strategies!;
    if (strategies.some((s) => !s.clientele || !s.accroche)) {
      r.arret = "une stratégie n'a pas pu être relue en entier (clientèle ou accroche manquante) : rien n'est rangé dans le dossier";
      r.depenseMicro = depensesDeLEssai(debut) - depenseAvant; ecrireLeRapport(); continue;
    }

    // 4. Le rangement : le dossier (étude relue, nouvelle vérification, nouvelles conditions du tour), les cartes du fil.
    const apres = D.ecrireDossier(client.projectId, (d) => {
      if (etat.etude) d.etude = etat.etude;
      d.verification = etat.verification;
      d.tours = d.tours.map((t) => (t.round === tour.round ? { ...t, strategies, issues } : t));
    });
    J.updateJourney(client.conversationId, (x) => {
      if (x.angles?.methode !== "v2" || x.angles.round !== tour.round) return;
      x.angles = { ...x.angles, list: strategies.map(C.angleDeLaStrategie), sourceCount: (etat.etude ?? apres.etude)?.sources.length ?? x.angles.sourceCount };
    });
    fs.writeFileSync(path.join(dir, "dossier.json"), json(apres));
    etat.fini = true; garder();
    r.verdictsApres = compteDesVerdicts(etat.verification);
    r.cartes = strategies.map((s, i) => ({ titre: s.titre, avant: tour.strategies[i]?.conditions ?? [], apres: s.conditions }));
    r.depenseMicro = depensesDeLEssai(debut) - depenseAvant;
    ecrireLeRapport();
  }

  res.depenseMicro = depensesDeLEssai(debut);
  res.appels = all<Record<string, any>>("SELECT * FROM ai_reservations WHERE created_at>=? ORDER BY created_at, rowid", debut)
    .map((x) => ({ cle: x.operation_key ?? null, modele: x.model ? `${x.provider ?? ""}:${x.model}` : null, reserveMicro: x.amount, reelMicro: x.actual ?? null, statut: x.status }));
  const general = [
    `Rejeu n° ${rejeu} des deux vérifications des angles v2 — ${o.clients.map((c) => c.nom).join(", ")}`,
    `Plafond de l'essai : ${euros(plafondMicro)}`, "", ...devisEnTexte(devis), "",
    ...res.clients.map((c) => `- ${c.client.nom} : ${c.arret ? `ARRÊT : ${c.arret}` : c.dejaFait ? "déjà fait (rien relancé)" : "fini et rangé"} · dépense comptée ${euros(c.depenseMicro)} · rapport ${path.join(c.dossier, `rapport-rejeu-${rejeu}.txt`)}`),
    "", "Appels comptés par le Studio pendant ce rejeu (réservé au plus → réglé) :",
    ...(res.appels.length ? res.appels.map((a) => `- ${a.modele ?? "?"} · réservé ${euros(a.reserveMicro)} → réglé ${a.reelMicro == null ? "—" : euros(a.reelMicro)} (${a.statut})`) : ["- aucun appel payant"]),
    "", `Dépense comptée par le Studio : ${euros(res.depenseMicro)}`,
    ...(res.arret ? ["", `ARRÊT : ${res.arret}`] : []), ...(res.arretPropre ?? []),
  ];
  fs.writeFileSync(path.join(o.sortie, `rapport-rejeu-${rejeu}.txt`), `${general.join("\n")}\n`);
  return res;
}

/** Le rapport lisible d'un client : verdicts avant et après, conditions avant et après par carte, dépense comptée. */
export function rapportDUnClient(r: ResultatDUnClient, o: { rejeu: number; plafondMicro: number; devis: DevisDuRejeu }): string[] {
  const total = (v: Record<VerdictDocumentaire, number> | null) => (v ? VERDICTS.reduce((t, x) => t + v[x], 0) : null);
  const liste = (xs: string[] | null) => (xs == null ? ["    (pas refait)"] : xs.length ? xs.map((c) => `    - ${c}`) : ["    (aucune condition)"]);
  return [
    `Rejeu n° ${o.rejeu} des deux vérifications — ${r.client.nom} (projet ${r.client.projectId})${r.round ? `, tour ${r.round}` : ""}`,
    "Ni création ni dépôt chez le modèle de la création : le texte des stratégies est celui déjà gardé.",
    ...(r.arret ? [`ARRÊT : ${r.arret}`] : []), "",
    `Relecture de la recherche (gratuite, un GET avec include[]=${INCLUDE_DES_SOURCES.join(",")}) : ${r.relecture || "non faite"}`,
    `Sources de l'étude : avant ${r.sourcesAvant}, après ${r.sourcesApres}`, "",
    "Vérification de l'étude (affirmations) :",
    `  Verdict           Avant   Après`,
    ...VERDICTS.map((x) => `  ${LIBELLE[x].padEnd(16)}  ${String(r.verdictsAvant[x]).padStart(5)}   ${r.verdictsApres ? String(r.verdictsApres[x]).padStart(5) : "    —"}`),
    `  ${"Total".padEnd(16)}  ${String(total(r.verdictsAvant)).padStart(5)}   ${r.verdictsApres ? String(total(r.verdictsApres)).padStart(5) : "    —"}`, "",
    "Conditions, carte par carte :",
    ...r.cartes.flatMap((c, i) => [`  Carte ${i + 1} — ${c.titre}`, "   Avant :", ...liste(c.avant), "   Après :", ...liste(c.apres)]),
    "", `Dépense comptée par le Studio pour ce client : ${euros(r.depenseMicro)} (devis : probable ${euros(o.devis.etude.probableMicro + o.devis.strategies.probableMicro)}, au plus ${euros(o.devis.etude.maxMicro + o.devis.strategies.maxMicro)} ; plafond de l'essai ${euros(o.plafondMicro)})`,
  ];
}
