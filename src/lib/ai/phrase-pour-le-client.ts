/**
 * CE QUE LE CLIENT LIT QUAND UN APPEL À L'IA TOMBE EN PANNE (décision du chef d'orchestre du 26 novembre 2026 : « Le client
 * ne doit jamais voir un identifiant de modèle, un texte technique ou une consigne qu'il ne peut pas suivre. »).
 *
 * Une erreur au résultat incertain (« Résultat incertain chez openai:… (Connection error.) … Vérifiez la consommation chez le
 * fournisseur ») ou une coupure du réseau pendant un appel à l'IA garde son texte technique pour le Studio : colonne `error`
 * de la tâche (page d'administration, tâches en échec), journal des erreurs, journal des appels. Le client, lui, ne lit
 * qu'une phrase de SINA, écrite par le code, tutoyée : ce qui est fait est gardé, ce qui n'a pas pu être créé et pourquoi en
 * mots simples, et qu'elle peut le refaire quand il veut. Aucun appel à l'IA ici.
 */
import { L } from "../i18n-server";

export type NatureDeLAppel = "image" | "video" | "texte";
export type ErreurTechniqueDeLIA = { nature: NatureDeLAppel; reseau: boolean };

/** Les textes que seul le Studio doit lire : résultat incertain, consigne au fournisseur, coupure du réseau du SDK. */
const INCERTAIN_RX = /R[ée]sultat incertain|Uncertain (web search )?result|V[ée]rifiez la consommation|Check the provider's usage/i;
const COUPURE_SDK_RX = /^(Connection error\.?|Request timed out\.?|Premature close|terminated|fetch failed|socket hang up|other side closed)$/i;
const RESEAU_RX = /Connection error|timed out|d[ée]lai d[ée]pass[ée]|timeout|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|EPIPE|UND_ERR|socket hang up|fetch failed|other side closed|Premature close|terminated|network/i;
const NOMS_RESEAU_RX = /^API(Connection|ConnectionTimeout)Error$/;

function texteDe(e: unknown): string {
  const parts: string[] = [];
  let cur: any = e;
  for (let i = 0; cur != null && i < 5; i++) {
    parts.push(String(cur instanceof Error ? cur.message : typeof cur === "object" ? (cur.message ?? "") : cur));
    cur = typeof cur === "object" ? cur.cause : null;
  }
  return parts.join(" ← ");
}

/**
 * L'erreur est-elle celle d'un appel à l'IA dont le détail ne va jamais au client (résultat incertain, coupure du réseau) ?
 * Lit aussi un texte déjà enregistré (colonne `error` d'une tâche). `null` : une autre erreur, montrée comme avant.
 */
export function erreurTechniqueDeLIA(e: unknown): ErreurTechniqueDeLIA | null {
  if (e == null) return null;
  const o = typeof e === "object" ? (e as { uncertain?: unknown; nature?: unknown; name?: unknown; constructor?: { name?: string } }) : null;
  const texte = texteDe(e);
  const premier = String(e instanceof Error ? e.message : typeof e === "string" ? e : (o as { message?: unknown } | null)?.message ?? "").trim();
  const nom = typeof o?.name === "string" ? o.name : o?.constructor?.name ?? "";
  const incertain = o?.uncertain === true || INCERTAIN_RX.test(texte);
  const coupure = NOMS_RESEAU_RX.test(nom) || COUPURE_SDK_RX.test(premier);
  if (!incertain && !coupure) return null;
  const nature: NatureDeLAppel = o?.nature === "image" || o?.nature === "video" || o?.nature === "texte"
    ? o.nature
    : /vid[ée]o|video|sora|veo|kling|seedance|wan-?\d/i.test(texte) ? "video"
    : /image|dall-?e|flux|seedream|imagen|qwen-image/i.test(texte) ? "image"
    : "texte";
  return { nature, reseau: coupure || RESEAU_RX.test(texte) };
}

/**
 * CE QUE LE SERVICE D'IA A REFUSÉ, OU QUE SEUL LE STUDIO PEUT RÉGLER (23 décembre 2026). Une clé refusée, un modèle introuvable, un tarif
 * manquant, une demande refusée : ces messages sont écrits pour l'administrateur (« Vérifiez-la dans l'administration »), ou viennent tels
 * quels du service, en anglais. Le client lisait le nom du fournisseur et du modèle dans son fil. Le détail reste au journal des erreurs, dans
 * la tâche et dans l'administration ; le client lit une phrase. Reconnu au texte, comme le résultat incertain : une tâche enregistrée
 * avant ce jour se lit bien aussi.
 */
export type DefautDuService = "reglage" | "refus" | "contenu" | "sature";
const OU_REGLER_RX = /dans l['’]administration|administration ›|r[ée]glages de SINA|in the admin(?:istration| settings| panel)|SINA settings/i;
const QUOI_REGLER_RX = /\bcl[ée]s?\b|mod[èe]le|\btarifs?\b|\bIA\b|longueur de r[ée]ponse|ne sait pas [ée]crire|\bkeys?\b|\bmodels?\b|\bprices?\b|\bAI\b|answer length|can't write text/i;
const FOURNISSEURS = "Anthropic|OpenAI|Gemini|Google|Vertex|Kling|BytePlus|Runware|Alibaba|Black Forest Labs|fal(?:\\.ai)?";
const CLE_RX = new RegExp(`(?:Aucune cl[ée]|cl[ée](?: d'API)?) (?:${FOURNISSEURS})|\\bNo (?:${FOURNISSEURS}) key|\\b(?:${FOURNISSEURS}) key (?:was |is )?(?:rejected|missing)`, "i");
const REFUS_RX = /a refus[ée] la demande ?:|Requ[êe]te refus[ée]e par|(?:rejected|refused) the request:|Request rejected by/i;
const CONTENU_RX = /safety system|moderation_blocked|content[ _-]?policy|content_filter|prohibited_content|sensitive content/i;
/** La réponse du service, telle quelle : « 404 {"type":"error"… », « 429 You exceeded your current quota », « (HTTP 401 — … ». */
const STATUT_RX = /(?:^|\(HTTP |\bHTTP )([45]\d\d)(?: |—)/;
const CODE_BRUT_RX = /(authentication|permission|not_found|rate_limit|overloaded|invalid_request|api)_error|insufficient_quota|invalid_api_key|model_not_found/i;
export function defautDuService(e: unknown): DefautDuService | null {
  if (e == null) return null;
  const texte = String(e instanceof Error ? e.message : typeof e === "object" ? ((e as { message?: unknown }).message ?? "") : e);
  if (!texte) return null;
  const statut = Number((e as { status?: unknown } | null)?.status) || Number(STATUT_RX.exec(texte)?.[1]) || 0, code = CODE_BRUT_RX.exec(texte)?.[0]?.toLowerCase() ?? "";
  const refus = REFUS_RX.test(texte), brut = !!code || STATUT_RX.test(texte);
  if ((refus || brut) && CONTENU_RX.test(texte)) return "contenu";
  if ((OU_REGLER_RX.test(texte) && QUOI_REGLER_RX.test(texte)) || CLE_RX.test(texte)) return "reglage";
  if (!refus && !brut) return null;
  if ([401, 403, 404].includes(statut) || /authentication|permission|not_found|insufficient_quota|invalid_api_key/.test(code)) return "reglage";
  if ([408, 409, 429].includes(statut) || statut >= 500 || /rate_limit|overloaded|^api_error/.test(code)) return "sature";
  return "refus";
}
/** La phrase lue à la place : ni « tu » ni « vous », elle se lit dans le fil de SINA comme sur les écrans. */
export function phraseDuDefaut(d: DefautDuService, nature: NatureDeLAppel = "texte"): string {
  if (d === "sature") return phraseDeSinaApresUnePanne({ nature, reseau: false });
  const garde = L("Tout ce qui est fait est gardé, et rien n'est compté pour elle.", "Everything already done is kept, and nothing is counted for it.");
  if (d === "contenu") return `${L("Cette demande n'est pas acceptée telle qu'elle est écrite : il faut la dire autrement, sans l'élément en cause.", "This request isn't accepted as it's written: it needs saying differently, without the element at issue.")} ${garde}`;
  if (d === "refus") return `${L("Cette étape n'a pas été acceptée telle qu'elle était préparée, et c'est noté au Studio.", "This step wasn't accepted as it was prepared, and the Studio has logged it.")} ${garde}`;
  return `${L("Cette étape est en pause : un réglage du Studio est à corriger, et c'est noté.", "This step is paused: a Studio setting needs fixing, and it has been logged.")} ${garde}`;
}
const CAUSE_DU_DEFAUT = (d: DefautDuService) => d === "sature" ? L("un problème passager", "a temporary problem") : d === "contenu" ? L("une demande à dire autrement", "a request to say differently") : d === "refus" ? L("une demande refusée telle qu'elle était préparée", "a request refused as it was prepared") : L("un réglage du Studio à corriger", "a Studio setting to fix");
/** Le détail d'une erreur reste-t-il au Studio (journal, tâche, administration), le client lisant une phrase simple ? */
export const detailAuStudio = (e: unknown): boolean => !!erreurTechniqueDeLIA(e) || !!defautDuService(e) || panneDuStudio(e);

/** Une panne du Studio lui-même (« no such table », « Cannot read properties of undefined ») : le texte de la machine, jamais écrit pour quelqu'un. */
const MACHINE_RX = /no such (?:table|column)|SQLITE_|constraint failed|is not (?:a function|defined|iterable|a constructor)|Cannot (?:read|set|access|find module|destructure)|Unexpected (?:token|end of)|\bundefined\b|\bENOENT\b|\bEACCES\b|\bENOSPC\b|Maximum call stack|Invalid (?:array length|time value|regular expression)|"path":\s*\[[^\]]*\],\s*"message":|\n\s+at /;
export function panneDuStudio(e: unknown): boolean {
  if (e == null) return false;
  const o = typeof e === "object" ? (e as { name?: unknown; code?: unknown; message?: unknown }) : null;
  if (typeof o?.name === "string" && /^(?:TypeError|RangeError|ReferenceError|SyntaxError|SqliteError|ZodError|AssertionError)$/.test(o.name)) return true;
  if (typeof o?.code === "string" && o.code.startsWith("SQLITE")) return true;
  return MACHINE_RX.test(String(o ? (o.message ?? "") : e));
}

/** La phrase de SINA, tutoyée, sans identifiant ni mot technique. `nombre` : combien d'images (ou de vidéos) sont touchées. */
export function phraseDeSinaApresUnePanne(t: ErreurTechniqueDeLIA, nombre = 1): string {
  const n = Math.max(1, Math.round(nombre));
  const pourquoi = t.reseau ? L("à cause d'un problème de connexion", "because of a connection problem") : L("à cause d'un problème passager", "because of a temporary problem");
  const garde = L("J'ai gardé tout ce qui est fait.", "I kept everything that's done.");
  if (t.nature === "texte") return `${garde} ${L(`Une étape n'a pas pu se terminer, ${pourquoi} : je peux la reprendre quand tu veux.`, `One step couldn't finish ${pourquoi}: I can pick it up again whenever you like.`)}`;
  const image = t.nature === "image";
  if (n === 1) return `${garde} ${image
    ? L(`Une image n'a pas pu être créée, ${pourquoi} : je peux la refaire quand tu veux.`, `One image couldn't be created ${pourquoi}: I can redo it whenever you like.`)
    : L(`Une vidéo n'a pas pu être créée, ${pourquoi} : je peux la refaire quand tu veux.`, `One video couldn't be created ${pourquoi}: I can redo it whenever you like.`)}`;
  return `${garde} ${image
    ? L(`${n} images n'ont pas pu être créées, ${pourquoi} : je peux les refaire quand tu veux.`, `${n} images couldn't be created ${pourquoi}: I can redo them whenever you like.`)
    : L(`${n} vidéos n'ont pas pu être créées, ${pourquoi} : je peux les refaire quand tu veux.`, `${n} videos couldn't be created ${pourquoi}: I can redo them whenever you like.`)}`;
}

/** Une création arrêtée par son plafond de sécurité : rien n'a été dépensé en plus, et son budget n'est pas vide. Ni « tu » ni « vous » : elle se lit aussi dans les écrans. */
export const phraseDuPlafond = (): string => L("Cette création demandait plus que la dépense prévue : elle s'est arrêtée avant de la dépasser. Tout ce qui était fini est gardé, et rien de plus n'est compté.", "This creation needed more than the planned spend: it stopped before going over. Everything already finished is kept, and nothing more is counted.");

/** La phrase d'une nouvelle tentative automatique après une coupure (rien n'avait été payé) : sans le texte du réseau. */
export function phraseDeNouvelleTentative(secondes: number): string {
  return L(`Nouvelle tentative dans ${secondes} s, après un problème de connexion.`, `Retrying in ${secondes} s, after a connection problem.`);
}

/**
 * La cause d'une erreur, à glisser dans une phrase lue par le client (« photo non créée (…) ») : en mots simples pour un
 * appel à l'IA au résultat incertain ou coupé (« un problème de connexion »), sinon le message tel quel.
 */
export function causePourLeClient(e: unknown): string {
  const t = erreurTechniqueDeLIA(e);
  if (t) return t.reseau ? L("un problème de connexion", "a connection problem") : L("un problème passager", "a temporary problem");
  const d = defautDuService(e);
  if (d) return CAUSE_DU_DEFAUT(d);
  if (panneDuStudio(e)) return L("un problème du côté du Studio", "a problem on the Studio's side");
  return String(e instanceof Error ? e.message : (e as { message?: unknown } | null)?.message ?? e);
}

/** Pour un texte d'erreur montré au client : la phrase de SINA s'il est technique, sinon le texte tel quel. */
export function pourLeClient(e: unknown, nombre = 1): string {
  const t = erreurTechniqueDeLIA(e);
  if (t) return phraseDeSinaApresUnePanne(t, nombre);
  const d = defautDuService(e);
  if (d) return phraseDuDefaut(d);
  if (panneDuStudio(e)) return phraseDeSinaApresUnePanne({ nature: "texte", reseau: false });
  return e instanceof Error ? e.message : String(e ?? "");
}

/** Mots que seul l'administrateur du Studio peut suivre : clé, modèle, fournisseur, tarif, réglages. */
const RAISON_TECHNIQUE_RX = /\bcl[ée]s?\b|\bkeys?\b|mod[èe]le|\bmodels?\b|fournisseur|provider|administration|\badmin\b|tarif|openai|gemini|alibaba|qwen|\bfal\b|flux|kling|veo|seedance|elevenlabs|reviewer|contr[ôo]le IA|devis lié|quote bound/iu;

/**
 * Pourquoi une création n'est pas possible maintenant, telle qu'elle se montre à l'écran. Une raison que le client peut
 * suivre (son forfait, son budget) reste telle quelle ; une raison de réglage du Studio devient une phrase simple.
 * L'administrateur, lui, lit le détail : c'est lui qui peut le corriger.
 */
export function raisonPourLeClient(raison: string | null | undefined, user: { role?: string } | null | undefined, quoi: "images" | "videos" | "textes" = "images"): string | null {
  const r = raison?.trim();
  if (!r) return null;
  if (user?.role === "admin" || !RAISON_TECHNIQUE_RX.test(r)) return r;
  if (quoi === "videos") return L("La création de vidéos est en pause au Studio. Rien n'est compté sur votre budget ; vos montages gratuits marchent toujours.", "Video creation is paused at the Studio. Nothing is counted on your budget; your free edits still work.");
  if (quoi === "textes") return L("L'écriture est en pause au Studio. Rien n'est compté sur votre budget ; réessayez un peu plus tard.", "Writing is paused at the Studio. Nothing is counted on your budget; try again a little later.");
  return L("La création d'images est en pause au Studio. Rien n'est compté sur votre budget ; réessayez un peu plus tard.", "Image creation is paused at the Studio. Nothing is counted on your budget; try again a little later.");
}
