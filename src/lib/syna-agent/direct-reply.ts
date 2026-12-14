import { reponseGestion } from "../gestion/reponse";
import { formatPct } from "../budget-pct";
import { loadProject } from "../projects";
import { budgetState } from "./budget";
import { inventory } from "./impact";
import type { SynaMessage, SynaRun } from "./store";

/** Questions entières, sans interprétation. Les conseils, consignes composées, fichiers et missions
 * restent à la charge du modèle principal. Appelé après contrôle d'accès au projet. */
export function directReply(r: SynaRun, last?: SynaMessage): string | null {
  if (
    !r.project_id ||
    last?.runId !== r.id ||
    last.role !== "user" ||
    last.content.attachments?.length ||
    last.content.mission ||
    last.content.resume
  )
    return null;
  const text = String(last.content.text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[?.!]$/, "")
    .trim();
  const gestion = reponseGestion(r.project_id, text);
  if (gestion) return gestion;
  if (/^(quel est le nom de ma marque|comment s'appelle ma marque|what('s| is) my brand name)$/.test(text)) {
    const name = loadProject(r.project_id).brand?.name?.trim();
    if (!name) return null;
    return text.startsWith("what")
      ? "Your saved brand name is “" + name + "”."
      : "Le nom enregistré pour ta marque est « " + name + " ».";
  }
  if (
    /^(quel est mon budget de réponses restant|il me reste combien pour les réponses|how much of my reply budget is left)$/.test(
      text,
    )
  ) {
    const b = budgetState(r.user_id, r.project_id, r.conversation_id);
    if (b.remainingPct == null || b.authorizedPct == null) return null;
    return text.startsWith("how")
      ? "This thread has " +
          formatPct(b.remainingPct, "en") +
          " of your monthly AI budget left for replies, out of " +
          formatPct(b.authorizedPct, "en") +
          " authorised. Creations are counted separately."
      : "Il reste " +
          formatPct(b.remainingPct, "fr") +
          " de ton budget IA mensuel pour les réponses de ce fil, sur " +
          formatPct(b.authorizedPct, "fr") +
          " autorisés. Les créations sont comptées séparément.";
  }
  const fr = text.match(
    /^(?:combien (?:de |d')(fichiers|publications|publicités|vidéos|angles marketing) (?:ai-je|j'ai)|j'ai combien (?:de |d')(fichiers|publications|publicités|vidéos|angles marketing))$/,
  );
  const en = text.match(/^how many (files|posts|ads|videos|marketing angles) do i have$/);
  const key = fr?.[1] ?? fr?.[2] ?? en?.[1];
  if (!key) return null;
  const c = inventory(r.project_id);
  switch (key) {
    case "fichiers":
      return "Fichiers dans la bibliothèque de ce projet · " + c.fichiers;
    case "files":
      return "Files in this project's library · " + c.fichiers;
    case "publications":
      return (
        "Publications en préparation ou à publier · " +
        c.publications +
        ". Les publications annulées ou déjà publiées sont exclues."
      );
    case "posts":
      return "Posts in progress or to publish · " + c.publications + ". Published and cancelled posts are excluded.";
    case "publicités":
      return "Créations publicitaires dans ce projet · " + c.publicites;
    case "ads":
      return "Ad creatives in this project · " + c.publicites;
    case "vidéos":
      return "Projets vidéo dans le Studio · " + c.videos;
    case "videos":
      return "Studio video projects · " + c.videos;
    case "angles marketing":
      return "Angles marketing enregistrés · " + c.angles;
    case "marketing angles":
      return "Saved marketing angles · " + c.angles;
    default:
      return null;
  }
}
