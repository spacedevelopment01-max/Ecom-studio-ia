"use client";
/**
 * Une demande prête a des endroits à remplir : « [nouveau prix] ». Ils sont listés au-dessus de la zone où il écrit, et un appui en
 * sélectionne un : il tape par-dessus, sans avoir à le chercher ni à l'effacer (surtout au téléphone).
 */
import { useT } from "../i18n";

export const crochetsDe = (texte: string): string[] => [...new Set(texte.match(/\[[^\][]{1,80}\]/g) ?? [])];

/** Sélectionne ce passage dans la zone d'écriture, et y met le curseur. */
export function choisirLePassage(champ: HTMLTextAreaElement | null | undefined, passage: string) {
  const i = champ?.value.indexOf(passage) ?? -1;
  if (!champ || i < 0) return;
  champ.focus();
  champ.setSelectionRange(i, i + passage.length);
}

export function ACompleter({ texte, attendus, champ }: { texte: string; /** Les passages de la demande prête, tels qu'elle les a écrits. */ attendus: string[]; champ: () => HTMLTextAreaElement | null | undefined }) {
  const t = useT(), reste = attendus.filter((x) => texte.includes(x));
  if (!reste.length) return null;
  return <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-muted" data-a-completer>
    <span>{t("À compléter :", "To fill in:")}</span>
    {reste.map((x) => <button key={x} type="button" className="max-w-full rounded-full border border-line bg-card px-2.5 py-1 text-left text-ink transition hover:border-ink" onClick={() => choisirLePassage(champ(), x)}>{x.slice(1, -1)}</button>)}
  </div>;
}
