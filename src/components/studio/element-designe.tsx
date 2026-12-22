"use client";
import { Crosshair, Paperclip, SlidersHorizontal, Upload, X } from "lucide-react";
import { Button, cx } from "../ui";
import { useT } from "../i18n";
import { AssetThumb, type AssetView } from "./common";

/**
 * Ce que le client vient de désigner dans l'aperçu de son site : il le change lui-même (gratuit), ou il dit à SINA ce
 * qu'il veut. Il n'y a pas d'autre conversation que la sienne : la demande part dans son fil, avec l'élément désigné.
 */
export function ElementDesigne({ libelle, image, section, pieces, message, envoi, ecrire, envoyer, modifier, touteLaSection, choisirImage, importerImage, retirerPiece, fermer }: {
  libelle: string | null; image: boolean; section: boolean; pieces: AssetView[]; message: string; envoi: boolean;
  ecrire: (texte: string) => void; envoyer: () => void; modifier: () => void; touteLaSection: () => void;
  choisirImage: () => void; importerImage: () => void; retirerPiece: (id: string) => void; fermer: () => void;
}) {
  const t = useT();
  const puce = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs hover:border-ink";
  return (
    <div className={cx("grid gap-2.5 border border-line bg-card p-3.5 shadow-2xl", "max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-[70] max-sm:max-h-[62dvh] max-sm:overflow-y-auto max-sm:rounded-t-2xl max-sm:pb-[calc(0.875rem+env(safe-area-inset-bottom))]", "sm:absolute sm:inset-x-4 sm:bottom-4 sm:z-30 sm:mx-auto sm:max-w-xl sm:rounded-2xl")} role="dialog" aria-label={t("Élément choisi dans votre site", "Element chosen in your site")} data-element-designe>
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-sm">
          <span className="flex items-center gap-1.5 text-xs text-muted"><Crosshair className="size-3.5 shrink-0" aria-hidden />{libelle ? t("Vous avez choisi", "You chose") : t("Image jointe à votre demande", "Image attached to your request")}</span>
          {libelle && <span className="mt-0.5 line-clamp-2 font-medium">{libelle}</span>}
        </p>
        <button type="button" onClick={fermer} className="grid size-9 shrink-0 place-items-center rounded-full border border-line hover:border-ink" aria-label={t("Fermer", "Close")}><X className="size-4" /></button>
      </div>
      {libelle && <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={modifier} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-ink bg-ink px-3 text-xs text-paper" data-theme-modifier><SlidersHorizontal className="size-3.5" aria-hidden />{t("Modifier moi-même", "Edit it myself")}</button>
        {!section && <button type="button" onClick={touteLaSection} className={puce}>{t("Choisir toute la section", "Choose the whole section")}</button>}
        {image && <>
          <button type="button" onClick={choisirImage} className={puce}><Paperclip className="size-3.5" aria-hidden />{t("Une image du projet", "A project image")}</button>
          <button type="button" onClick={importerImage} className={puce}><Upload className="size-3.5" aria-hidden />{t("Importer une image", "Upload an image")}</button>
        </>}
      </div>}
      {pieces.length > 0 && <div className="flex flex-wrap gap-1.5">
        {pieces.map((a) => (
          <span key={a.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-paper py-0.5 pl-0.5 pr-2 text-xs">
            <AssetThumb a={a} className="size-7 shrink-0 rounded-full" /><span className="min-w-0 truncate">{a.name}</span>
            <button type="button" onClick={() => retirerPiece(a.id)} aria-label={t(`Retirer ${a.name}`, `Remove ${a.name}`)}><X className="size-3.5" /></button>
          </span>
        ))}
      </div>}
      <form onSubmit={(e) => { e.preventDefault(); envoyer(); }} className="flex flex-wrap items-end gap-2">
        <textarea value={message} onChange={(e) => ecrire(e.target.value)} rows={2} maxLength={2000}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer(); } }}
          placeholder={image ? t("Ex. : une photo plus lumineuse, prise de plus près", "E.g. a brighter photo, taken closer") : t("Ex. : une phrase plus courte et plus chaleureuse", "E.g. a shorter, warmer sentence")}
          aria-label={t("Ce que vous voulez changer", "What you want changed")}
          className="min-h-11 min-w-[12rem] flex-1 resize-none rounded-2xl border border-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-ink max-sm:text-base" />
        <Button type="submit" loading={envoi} disabled={!message.trim()} className="max-sm:w-full" data-demander-a-sina>{t("Demander à SINA", "Ask SINA")}</Button>
      </form>
    </div>
  );
}
