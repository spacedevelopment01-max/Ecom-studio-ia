/** Nom lisible d'un champ de formulaire de site (#232) : clés connues des thèmes en français et en anglais, sinon « code_postal » → « Code postal ». Utilisable côté navigateur. */
const NOM = ["Nom", "Name"], PRENOM = ["Prénom", "First name"], FAMILLE = ["Nom", "Last name"], TELEPHONE = ["Téléphone", "Phone"], MESSAGE = ["Message", "Message"], PRESTATION = ["Prestation", "Service"];
const KNOWN_LABELS: Record<string, string[]> = { name: NOM, nom: NOM, first_name: PRENOM, firstName: PRENOM, last_name: FAMILLE, lastName: FAMILLE, email: ["E-mail", "Email"], phone: TELEPHONE, tel: TELEPHONE, body: MESSAGE, message: MESSAGE, service: PRESTATION, subject: ["Objet", "Subject"], ville: ["Ville", "Town"], jour: ["Jour souhaité", "Preferred day"], moment: ["Plutôt", "Time of day"], arrivee: ["Arrivée", "Arrival"], depart: ["Départ", "Departure"], prestation: PRESTATION, bien: ["Bien", "Property"], avec: ["Avec", "With"], client: ["Qui demande", "Who's asking"] };
const nomme = (k: string, i: 0 | 1) => { if (Object.hasOwn(KNOWN_LABELS, k)) return KNOWN_LABELS[k][i]; const x = k.replace(/[_-]+/g, " ").trim(); return x.charAt(0).toUpperCase() + x.slice(1); };
export const fieldLabel = (k: string) => nomme(k, 0);
/** Le même, pour un écran en anglais : la demande y restait en français. */
export const fieldLabelEn = (k: string) => nomme(k, 1);
