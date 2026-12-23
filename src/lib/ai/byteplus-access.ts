import { L } from "../i18n-server";
import { getSetting } from "../settings";
import { activeProviderKey } from "./config";
import { BYTEPLUS_BASE } from "./video-direct";

type Access = { ok: boolean; message: string };
const failure = (fr: string, en: string): Access => ({ ok: false, message: L(fr, en) });

/** ModelArk, List video generation tasks. Lecture seule, aucune création de tâche.
 * Ne jamais renvoyer le contenu des tâches ou un message brut du fournisseur. */
export async function checkBytePlusAccess(): Promise<Access> {
  const key = activeProviderKey("byteplus");
  if (!key) {
    if (getSetting("provider.byteplus.disabled") === "1") {
      return failure("BytePlus est désactivé. Réactive-le avant le test.", "BytePlus is disabled. Re-enable it before testing.");
    }
    return failure("Enregistrez votre clé API BytePlus ModelArk avant le test.", "Save your BytePlus ModelArk API key before testing.");
  }
  if (/[^\x21-\x7e]/.test(key)) {
    return failure("Collez uniquement la clé API ModelArk, sans espaces ni préfixe Bearer.", "Paste only the ModelArk API key, without spaces or a Bearer prefix.");
  }

  let response: Response;
  try {
    response = await fetch(`${BYTEPLUS_BASE}/contents/generations/tasks?page_size=1`, {
      method: "GET",
      headers: { Authorization: `Bearer ${key}` },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    return failure("BytePlus est injoignable. Test non concluant, réessaie dans un instant.", "BytePlus is unreachable. The check was inconclusive. Try again shortly.");
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    switch (response.status) {
      case 401:
        return failure("BytePlus a refusé la clé (401). Vérifiez qu’elle vient de ModelArk, région Asie du Sud-Est, et qu’elle est encore active.", "BytePlus rejected the key (401). Check that it is an active ModelArk API key for Southeast Asia.");
      case 403:
        return failure("BytePlus refuse la lecture des tâches vidéo (403). Vérifiez les droits du projet dans ModelArk.", "BytePlus denied access to video tasks (403). Check project permissions in ModelArk.");
      case 429:
        return failure("BytePlus limite les requêtes (429). Réessayez dans quelques minutes.", "BytePlus is rate limiting requests (429). Try again in a few minutes.");
      default:
        return failure(`Vérification impossible pour le moment (BytePlus ${response.status}). Réessayez plus tard.`, `Unable to verify access right now (BytePlus ${response.status}). Try again later.`);
    }
  }

  const data = await response.json().catch(() => null);
  if (!Array.isArray(data?.items) || data.error) {
    return failure("Réponse inattendue de BytePlus. La clé reste à vérifier.", "Unexpected BytePlus response. The key could not be verified.");
  }
  return {
    ok: true,
    message: L(
      "BytePlus accepte la clé pour lire les vidéos en cours. Aucune vidéo n'a été créée. Vérifiez le modèle Seedance dans « Images & Vidéos » avant d'en lancer une.",
      "BytePlus accepts the key for reading videos in progress. No video was created. Check the Seedance model in \"Images & Videos\" before starting one.",
    ),
  };
}
