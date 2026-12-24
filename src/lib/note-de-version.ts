/**
 * CE QU'UNE VERSION A CHANGÉ, DIT AU CLIENT (24 décembre 2026). La liste des versions montrait les notes telles que le Studio se les écrit : « moteur — essai 2 (PASS) »,
 * « copie de ad:3f9c… », et toujours en français. null : la note n'apprend rien de plus que « création du Studio » ou « vos modifications ». Sans serveur.
 */
export function noteDeVersion(note: string | null | undefined): [fr: string, en: string] | null {
  const n = (note ?? "").trim(), trouve = (r: RegExp) => r.exec(n);
  let m: RegExpExecArray | null;
  if (!n || /^moteur\b/i.test(n) || /^(?:modification manuelle|rendu sina)$/i.test(n)) return null;
  if (trouve(/^copie de\b/i)) return ["copie", "copy"];
  if ((m = trouve(/^restauration de la version (\d+)$/i))) return [`retour à la version ${m[1]}`, `back to version ${m[1]}`];
  if ((m = trouve(/^rendu de la version (\d+)$/i))) return [`version ${m[1]} recréée`, `version ${m[1]} made again`];
  if ((m = trouve(/^adaptation au format (\S+)$/i))) return [`adaptée au format ${m[1]}`, `adapted to ${m[1]}`];
  if ((m = trouve(/^retouche locale : (.+)$/i))) return [m[1], m[1]];
  if (trouve(/^modèle :/i)) return ["autre modèle", "other layout"];
  if (trouve(/^plan \S+ remplacé/i)) return ["un plan remplacé", "one shot replaced"];
  if (trouve(/^affiche de publication$/i)) return ["image de la publication", "post image"];
  if (trouve(/^retouche sina$/i)) return ["retouche de SINA", "SINA's edit"];
  if (trouve(/^montage sina\b/i)) return ["montage de SINA", "SINA's edit"];
  if (trouve(/modification concurrente|interruption du rendu/i)) return ["gardée à part", "kept aside"];
  return [n, n];
}
