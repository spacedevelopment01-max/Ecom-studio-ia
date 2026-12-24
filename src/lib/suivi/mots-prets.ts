/**
 * LES MOTS QUE LE STUDIO SAIT ÉCRIRE SEUL (23 décembre 2026, engagements 7, 11 et 12) : la réponse à une demande reçue, la demande d'avis, le mot
 * d'une année sur l'autre. Écrits par le code, sans aucune IA, avec ses vraies informations et rien d'autre : la demande telle qu'elle a été
 * écrite, sa prestation, son prix s'il est donné, ses horaires, son lien de réservation. Ce qu'il est seul à savoir reste « [À compléter : …] »,
 * et un message à trou ne part pas (`liens-envoi.ts`). Dans la langue de ses clients ; le professionnel relit, retouche et envoie lui-même.
 * SINA peut toujours en écrire un meilleur : celui-ci est là tout de suite, même sans elle.
 */
import { avisInterdits } from "./avis-interdits";
import { HttpError } from "../auth";
import { heureDite } from "../contenus/horaires-dits";
import { now } from "../db";
import { demandeRedite } from "../gestion/dire";
import { L, runWithLang } from "../i18n-server";
import { langueDesClients, loadProject } from "../projects";
import { adresseMontree, companyOf } from "../syna-agent/activity";
import { FETES, jourDit, leBonMoment, raisonDe, type Occasion } from "./bon-moment";
import { carnet, lienDAvis, type AEcarter, type FicheCarnet } from "./carnet";
import { debutReponse, personneDeLaDemande, trierDemande } from "./demandes";
import { OFFRE } from "./fiche-google";
import { defautsDuMessage, destinataire, enAttenteDEnvoi, garderMessage, type MessagePret } from "./messages";

export type Mot = { objet: string; texte: string };
const net = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();

/** Ce qu'il a donné et qui peut se dire à n'importe lequel de ses clients. Une adresse discrète ne sort pas. */
function leProfessionnel(projectId: string) {
  const p = loadProject(projectId), c = companyOf(projectId), s = p.services, langue = langueDesClients(projectId), lien = s.bookingUrl?.trim() ?? "";
  return {
    langue, dire: (fr: string, en: string) => (langue === "en" ? en : fr), nom: (p.brand?.name ?? c.legalName ?? "").trim(), telephone: (s.phone || c.phone || "").trim(),
    horaires: (s.hours ?? "").trim(), zone: (s.area ?? "").trim(), adresse: (adresseMontree(c, s.address).adresse ?? "").replace(/\s*\n\s*/g, ", ").trim(), prestations: s.services ?? [], reserver: /^https?:\/\/\S+$/i.test(lien) ? lien : "",
  };
}
type Pro = ReturnType<typeof leProfessionnel>;
const signature = (pro: Pro) => [pro.nom, pro.telephone].filter(Boolean).join("\n");
const lettre = (...parties: (string | false)[]) => parties.filter(Boolean).join("\n\n").trim();
const CIVILITES: [RegExp, string, string][] = [[/^(?:m\.?|mr\.?|monsieur)\s+/i, "Monsieur ", "Mr "], [/^(?:mme\.?|madame)\s+/i, "Madame ", "Ms "]];
/** « Bonjour Anne Roux, », « Bonjour Madame Roux, » ; sans nom connu, « Bonjour, ». */
function salut(pro: Pro, f: Pick<FicheCarnet, "nom" | "email" | "telephone">): string {
  const nom = f.nom.trim(), inconnu = !nom || nom === f.email || /^[\d\s+().-]+$/.test(nom) || ["sans nom", "no name"].includes(nom), c = CIVILITES.find(([r]) => r.test(nom));
  return inconnu ? pro.dire("Bonjour,", "Hello,") : pro.dire(`Bonjour ${c ? nom.replace(c[0], c[1]) : nom},`, `Hello ${c ? nom.replace(c[0], c[2]) : nom},`);
}

// ------------------------------------------------------------------------------------------------ un avis
/** Le merci dit de quoi l'on parle ; un nom de produit qui sent l'offre (« coffret cadeau ») n'entre pas dans une demande d'avis. */
export function motDAvis(projectId: string, f: FicheCarnet, lien: string, o?: Occasion): Mot {
  const pro = leProfessionnel(projectId), d = pro.dire, c = o?.chose, jour = c ? jourDit(c.le, pro.langue) : "", q = c?.quoi && !OFFRE.test(c.quoi) ? c.quoi : "";
  const merci = c?.sorte === "rendez-vous" ? d(`Merci pour notre rendez-vous du ${jour}.`, `Thank you for our appointment on ${jour}.`)
    : c?.sorte === "table" ? d(`Merci d'avoir choisi notre table le ${jour}.`, `Thank you for dining with us on ${jour}.`)
    : c?.sorte === "achat" ? d(`Merci pour votre commande du ${jour}${q ? ` : « ${q} »` : ""}.`, `Thank you for your order of ${jour}${q ? `: “${q}”` : ""}.`)
    : c?.sorte === "travail" && q ? d(`Merci de votre confiance pour « ${q} ».`, `Thank you for trusting us with “${q}”.`) : d("Merci encore de votre confiance.", "Thank you again for your trust.");
  return {
    objet: d("Votre avis, en deux minutes", "Your review, in two minutes"),
    texte: lettre(salut(pro, f), `${merci} ${d("Si vous avez deux minutes, votre avis sur Google aide les personnes qui nous cherchent :", "If you have two minutes, your Google review helps people who are looking for us:")}\n${lien}`, signature(pro)),
  };
}

// ------------------------------------------------------------------------------------------------ d'une année sur l'autre
/** La loi demande, dans chaque offre, une façon simple de ne plus en recevoir. */
const refus = (pro: Pro) => pro.dire("Si vous ne souhaitez plus recevoir mes messages, dites-le-moi simplement.", "If you no longer wish to receive my messages, just let me know.");
export function motDeRelance(projectId: string, f: FicheCarnet, o: Occasion): Mot {
  const pro = leProfessionnel(projectId), d = pro.dire, { le, quoi, sorte } = o.chose, jour = jourDit(le, pro.langue), auj = new Date().toISOString().slice(0, 10), passe = !!o.vise && o.vise <= auj, q = d(`« ${quoi} »`, `“${quoi}”`);
  const avant = sorte === "table" ? d("vous aviez réservé notre table", "you had booked a table with us") : sorte === "achat" ? (quoi ? d(`vous aviez commandé ${q}`, `you had ordered ${q}`) : d("vous aviez commandé chez nous", "you had ordered from us")) : sorte === "rendez-vous" ? (quoi ? d(`nous avions rendez-vous pour ${q}`, `we had an appointment for ${q}`) : d("nous avions rendez-vous", "we had an appointment")) : d(`vous m'aviez confié ${q}`, `you had entrusted me with ${q}`);
  const reserver = pro.reserver ? d(` Vous pouvez aussi choisir ici : ${pro.reserver}`, ` You can also choose here: ${pro.reserver}`) : "";
  if (o.genre === "fete") {
    const [fr, en] = FETES[o.fete!].nom, vise = jourDit(o.vise!, pro.langue), nom = fr.charAt(0).toUpperCase() + fr.slice(1);
    return {
      objet: d(`${nom} approche`, `${en} is coming`),
      texte: lettre(salut(pro, f), d(`${nom} revient le ${vise}. L'an dernier, ${avant}, le ${jour}.`, `${en} is back on ${vise}. Last year, ${avant}, on ${jour}.`),
        (sorte === "table" ? d("Souhaitez-vous que je vous garde une table cette année ?", "Would you like me to keep a table for you this year?") : d("Souhaitez-vous que je vous prépare quelque chose cette année ?", "Would you like me to prepare something for you this year?")) + reserver, signature(pro), refus(pro)),
    };
  }
  const entretien = o.genre === "entretien";
  return {
    objet: passe ? d(`Un an déjà : ${quoi}`, `A year already: ${quoi}`) : d(`Bientôt un an : ${quoi}`, `Almost a year: ${quoi}`),
    texte: lettre(salut(pro, f),
      entretien ? d(`La dernière fois, c'était le ${jour} : ${q}. ${passe ? "Cela fait un an." : "Cela fera bientôt un an."}`, `Last time was on ${jour}: ${q}. ${passe ? "That was a year ago." : "That will soon be a year ago."}`) : d(`Le ${jour}, ${avant}. La date revient bientôt.`, `On ${jour}, ${avant}. The date is coming round again.`),
      (entretien ? d("Souhaitez-vous que nous fixions la prochaine date ? Dites-moi les jours qui vous arrangent.", "Shall we set the next date? Tell me which days suit you.") : d("Souhaitez-vous que nous en parlions dès maintenant ?", "Would you like to talk about it now?")) + reserver, signature(pro), refus(pro)),
  };
}

// ------------------------------------------------------------------------------------------------ à qui écrire maintenant
export type AEcrire = { ficheId: string; nom: string; /** La chose et sa date : pourquoi elle, pourquoi maintenant. */ raison: string; /** Le message déjà préparé, qui attend d'être envoyé. */ message: MessagePret | null };
export function aQuiEcrire(projectId: string, at = now()): { lienAvis: string | null; /** Son métier ne demande pas d'avis : la raison, à la place du lien. */ sansAvis: string | null; avis: AEcrire[]; relances: AEcrire[] } {
  const m = leBonMoment(projectId, at), vue = (o: Occasion): AEcrire => ({ ficheId: o.ficheId, nom: o.nom, raison: raisonDe(o, at), message: enAttenteDEnvoi(projectId, o.pour, o.ficheId) });
  return { lienAvis: lienDAvis(projectId), sansAvis: avisInterdits(projectId), avis: m.avis.map(vue), relances: m.relances.map(vue) };
}
/** Le message d'un geste, avec les mêmes contrôles que ceux de SINA. Déjà préparé et pas encore parti, il se rouvre au lieu de se doubler. */
export function preparerLeMot(projectId: string, ficheId: string, quoi: AEcarter): MessagePret {
  const f = carnet(projectId).find((x) => x.id === ficheId), lien = quoi === "avis" ? lienDAvis(projectId) : null;
  if (!f) throw new HttpError(404, L("Cette personne n'est plus dans le carnet.", "This person is no longer in the contacts."));
  const interdit = quoi === "avis" ? avisInterdits(projectId) : null;
  if (interdit) throw new HttpError(409, L(`Pas de demande d'avis : ${interdit}.`, `No review request: ${interdit}.`));
  if (quoi === "avis" && !lien) throw new HttpError(409, L("Donnez d'abord le lien où l'on laisse un avis sur votre fiche Google.", "First give the link where people review your Google profile."));
  const deja = enAttenteDEnvoi(projectId, quoi, ficheId);
  if (deja && (!lien || deja.texte.includes(lien))) return deja;
  const moment = leBonMoment(projectId), o = (quoi === "avis" ? moment.avis : moment.relances).find((x) => x.ficheId === ficheId);
  if (quoi === "relance" && !o) throw new HttpError(409, L("Ce n'est plus le moment d'écrire à cette personne : elle est déjà en contact avec vous, ou son message est parti.", "It's no longer the time to write to this person: they're already in touch, or the message has gone."));
  const mot = quoi === "avis" ? motDAvis(projectId, f, lien!, o) : motDeRelance(projectId, f, o!), non = defautsDuMessage(projectId, { pour: quoi, cibleId: ficheId, texte: mot.texte });
  if (non.length) throw new HttpError(409, L(`Pas de message pour ${f.nom} : ${non[0]}.`, `No message for ${f.nom}: ${non[0]}.`));
  return garderMessage(projectId, { pour: quoi, cibleId: ficheId, ...mot, ...destinataire(projectId, quoi, ficheId, {}) });
}

// ------------------------------------------------------------------------------------------------ la réponse à une demande
const lus = (f: Record<string, string>, re: RegExp) => Object.entries(f).filter(([k, v]) => re.test(k) && v.trim()).map(([, v]) => v.replace(/\s+/g, " ").trim());
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** « 2027-01-16 » devient « samedi 16 janvier 2027 », « 14:30 » devient « 14 h 30 » ; le reste se redit comme il l'a écrit. */
function momentDit(v: string, langue: "fr" | "en"): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))) return new Date(`${v}T12:00:00Z`).toLocaleDateString(langue === "en" ? "en-GB" : "fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return /^\d{1,2}:\d{2}$/.test(v) ? heureDite(v.padStart(5, "0"), langue) : v;
}
/** Plusieurs à la suite, pour l'écran des demandes : jamais une date de machine. */
export const momentsDits = (quand: string, langue: "fr" | "en"): string => quand.split(", ").map((v) => momentDit(v, langue)).join(", ");
/** Ce qu'il souhaite, relu dans les champs de son formulaire : rien n'est deviné, un champ vide ne se dit pas. */
function souhait(f: Record<string, string>, langue: "fr" | "en"): string {
  const un = (re: RegExp) => lus(f, re)[0], arrivee = un(/^(arrivee|arrival|check_?in)$/i), depart = un(/^(depart|departure|check_?out)$/i), dit = (v: string) => momentDit(v, langue);
  if (arrivee && depart) return langue === "en" ? `${dit(arrivee)} to ${dit(depart)}` : `du ${dit(arrivee)} au ${dit(depart)}`;
  return [un(/^(date|jour|quand|when|delai|day)$/i), un(/^(heure|moment|creneau|time|hour)$/i), arrivee ?? depart].filter((x): x is string => !!x).map(dit).join(", ");
}

/**
 * La réponse à une demande : ce qu'elle dit, ce que le Studio peut déjà répondre, et ce qui manque, écrit en clair. `r.kind` vient du formulaire
 * de devis. Le début est celui de `debutReponse` ; elle se lit et se retouche dans Gestion › Demandes.
 */
export function reponsePrete(projectId: string, r: { fields: Record<string, string>; kind?: "contact" | "devis"; email?: string | null }, pro: Pro = leProfessionnel(projectId)): Mot {
  const f = r.fields, d = pro.dire, sorte = trierDemande(f, r.kind).case, message = lus(f, /^(body|message|demande|projet|details?|besoin)$/i).join(" "), dit = net(`${message} ${lus(f, /^(sujet|subject|objet)$/i).join(" ")}`);
  const trou = (fr: string, en: string) => L(`[À compléter : ${fr}]`, `[To complete: ${en}]`);
  const demandee = lus(f, /^(prestation|service)$/i)[0] ?? "", memes = pro.prestations.filter((s) => s.name.trim().length > 3 && (demandee ? net(s.name) === net(demandee) : dit.includes(net(s.name)))), prestation = memes.length === 1 ? memes[0] : undefined;
  const nommee = (demandee || prestation?.name || lus(f, /^(sujet|subject|objet)$/i)[0] || "").slice(0, 140), redite = nommee ? { objet: nommee } : demandeRedite(message, pro.langue), quand = souhait(f, pro.langue), ou = personneDeLaDemande(f, r.email).adresse;
  // Son objet s'il est nommé, sinon ses propres mots, entre guillemets.
  const sujet = redite ? ("objet" in redite ? redite.objet : redite.phrase) : "", mots = !!redite && "phrase" in redite, cite = d(`« ${sujet} »`, `“${sujet}”`);
  const note = [sujet && d(`Votre demande : ${mots ? cite : sujet}`, `Your request: ${mots ? cite : sujet}`), quand && d(`Date souhaitée : ${quand}`, `Preferred date: ${quand}`), ou && d(`Lieu : ${ou}`, `Place: ${ou}`)].filter((x): x is string => !!x);
  const merci = note.length > 1 ? `${d("Merci pour votre message. J'ai bien noté :", "Thank you for your message. I have noted:")}\n${note.map((x) => `- ${x}`).join("\n")}`
    : mots ? `${d("Merci pour votre message :", "Thank you for your message:")} ${cite}${/[?!…]$/.test(sujet) ? "" : "."}` : sujet ? d(`Merci pour votre message au sujet de ${cite}.`, `Thank you for your message about ${cite}.`)
    : `${d("Merci pour votre message.", "Thank you for your message.")}${note.length ? ` ${note[0]}.` : ""}`;
  const tarif = prestation?.price?.trim() ? `${d("Le tarif :", "The price:")} ${[prestation.price.trim(), prestation.duration?.trim()].filter(Boolean).join(", ")}.` : "", creneau = pro.reserver ? d(`Vous pouvez choisir votre créneau ici : ${pro.reserver}`, `You can choose your slot here: ${pro.reserver}`) : "", ouvert = pro.horaires ? d(`Nos horaires : ${pro.horaires}.`, `Our hours: ${pro.horaires}.`) : "";
  const suite = ((): string[] => {
    if (sorte === "urgence") return [`${d("J'ai bien compris que c'est urgent :", "I understand this is urgent:")} ${trou("quand vous pouvez intervenir ou rappeler", "when you can come or call back")}.`, pro.telephone ? d(`Vous pouvez me joindre tout de suite au ${pro.telephone}.`, `You can reach me right away on ${pro.telephone}.`) : ""];
    if (sorte === "devis") return tarif ? [tarif, creneau || `${d("Si cela vous convient, je peux vous proposer", "If that suits you, I can offer")} ${trou("une date", "a date")}.`] : [`${d("Pour vous donner un prix juste, il me manque :", "To give you a fair price, I need:")} ${trou("dimensions, photos, adresse… ce qu'il vous faut pour chiffrer", "dimensions, photos, address… whatever you need to quote")}.`, d("Vous recevrez ensuite votre devis.", "You will then receive your quote.")];
    if (sorte === "rendez-vous") return [creneau || (quand ? `${d("Pour cette date :", "For that date:")} ${trou("c'est possible, ou un autre créneau à proposer", "it works, or another slot to offer")}.` : `${d("Je peux vous proposer :", "I can offer:")} ${trou("un ou deux créneaux", "one or two slots")}.`), ouvert, tarif];
    // Une question simple trouve sa réponse dans ce qu'il a déjà donné ; dès qu'il y en a deux, il complète.
    const faits = [/horaires?|ouvert|fermez|heures d'|opening|\bopen\b/.test(dit) && ouvert, /prix|tarif|combien|coute|price|cost/.test(dit) && tarif, /deplacez|intervenez|zone|secteur|\barea\b/.test(dit) && pro.zone && d(`Nous intervenons ici : ${pro.zone}.`, `We work here: ${pro.zone}.`), /ou (?:etes|se trouve|vous trouver)|adresse|where are|address/.test(dit) && pro.adresse && d(`Notre adresse : ${pro.adresse}.`, `Our address: ${pro.adresse}.`), /rendez-vous|\brdv\b|reserver|creneau|\bbook/.test(dit) && creneau].filter((x): x is string => !!x);
    return [...faits, ...(sorte === "question" && faits.length === 1 && (message.match(/\?/g) ?? []).length <= 1 ? [] : [`${trou(faits.length ? "le reste de votre réponse" : "votre réponse", faits.length ? "the rest of your answer" : "your answer")}`])];
  })().filter(Boolean);
  return {
    objet: majuscule(sujet ? d(`votre demande : ${sujet}`, `your request: ${sujet}`) : d("votre demande", "your request")).slice(0, 150),
    texte: lettre(runWithLang({ ui: pro.langue }, () => debutReponse(f)).trim(), merci, suite.join("\n"), d("Bien à vous,", "Kind regards,") + (signature(pro) ? `\n${signature(pro)}` : "")),
  };
}
/** Les réponses de toutes ses demandes : ce qu'il a donné ne se lit qu'une fois. */
export const reponsesPretes = (projectId: string) => { const pro = leProfessionnel(projectId); return (r: Parameters<typeof reponsePrete>[1]) => reponsePrete(projectId, r, pro); };
