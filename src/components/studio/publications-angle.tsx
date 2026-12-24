"use client";
/** « Elle convient toujours » : les publications validées avant l'angle ou les informations d'aujourd'hui (22 décembre 2026). */
import { useEffect, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { enUS, fr } from "date-fns/locale";
import { Check, Eye } from "lucide-react";
import Link from "next/link";
import { api, Button, Modal, useToast } from "../ui";
import { useLang, useT } from "../i18n";
import { useProject } from "./project-context";
import { AssetThumb } from "./common";
import { Dot, NET } from "./publications-commun";
import type { Data, PostV } from "./social-studio";

/** Le geste, partagé par la liste et par la publication ouverte. */
export function useConvient(fini: () => unknown) {
  const { id } = useProject(), t = useT(), toast = useToast();
  const [occupe, setOccupe] = useState<string | null>(null);
  const convient = async (ids: string[], cle: string) => {
    if (occupe || !ids.length) return;
    setOccupe(cle);
    try {
      const r = await api<{ confirmees: string[]; refusees: { id: string; raison: string }[] }>(`/api/projects/${id}/social/v2`, { body: { action: "convient", ids } });
      const n = r.confirmees.length;
      if (n) toast("ok", n > 1 ? t(`${n} publications confirmées. Leur date ne change pas.`, `${n} posts confirmed. Their dates stay the same.`) : t("Publication confirmée. Sa date ne change pas.", "Post confirmed. Its date stays the same."));
      if (r.refusees.length) toast("bad", t(`${r.refusees.length} à revoir : ${r.refusees[0].raison}`, `${r.refusees.length} to go over: ${r.refusees[0].raison}`));
      await fini();
    } catch (e) { toast("bad", (e as Error).message); } finally { setOccupe(null); }
  };
  return { convient, occupe };
}

/** Dans une publication ouverte : pourquoi elle attend, et le geste. */
export function ConvientToujours({ p, fini, bloque }: { p: PostV; fini: () => unknown; /** Un texte pas encore enregistré : on enregistre d'abord. */ bloque?: boolean }) {
  const { id } = useProject(), t = useT(), { convient, occupe } = useConvient(fini);
  if (!p.horsAngle) return null;
  return (
    <div className="grid gap-3 rounded-2xl bg-warn-soft p-4 text-sm text-warn" data-hors-angle>
      <p>{t("Votre angle ou vos informations ont changé depuis que vous l'avez validée. Relisez-la : convient-elle toujours ?", "Your angle or your information has changed since you approved it. Read it again: does it still fit?")}</p>
      {p.horsAngle.angleARevoir ? <Link href={`/studio/${id}/strategie`} className="inline-flex min-h-11 items-center justify-self-start font-medium underline underline-offset-4">{t("Revoir d'abord mon angle", "Go over my angle first")}</Link>
        : <div className="flex flex-wrap items-center gap-3"><Button size="sm" className="min-h-11 sm:min-h-0" icon={<Check className="size-4" />} disabled={bloque} loading={!!occupe} onClick={() => convient([p.id], p.id)} data-action="convient">{t("Elle convient toujours", "It still fits")}</Button><span className="text-xs">{bloque ? t("Enregistrez d'abord vos changements.", "Save your changes first.") : t("Sinon, changez son texte ci-dessous, puis validez-la.", "Otherwise, change its text below, then approve it.")}</span></div>}
    </div>
  );
}

/** En haut des écrans des publications : combien attendent, la liste pour les revoir, un seul bouton pour toutes. */
export function AngleAConfirmer({ data, reload, onOpen }: { data: Data; reload: () => unknown; onOpen: (id: string) => void }) {
  const { id } = useProject(), t = useT(), { lang } = useLang(), [ouvert, setOuvert] = useState(false);
  const { convient, occupe } = useConvient(reload);
  const tz = data.timezone || "Europe/Paris";
  const liste = data.posts.filter((p) => p.horsAngle).sort((a, b) => (a.scheduledAt ?? 9e15) - (b.scheduledAt ?? 9e15)), n = liste.length;
  // Toutes confirmées, la fenêtre se ferme pour de bon : elle se rouvrait seule au prochain changement d'angle.
  useEffect(() => { if (!n) setOuvert(false); }, [n]);
  if (!n) return null;
  const angleARevoir = liste.some((p) => p.horsAngle!.angleARevoir);
  return (
    <>
      <aside className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-warn-soft px-4 py-3 text-sm" data-angle-a-confirmer>
        <p className="min-w-0 flex-1 basis-64">{n > 1 ? t(`${n} publications ont été validées avant votre angle ou vos informations d'aujourd'hui. Conviennent-elles toujours ?`, `${n} posts were approved before your current angle or information. Do they still fit?`) : t("Une publication a été validée avant votre angle ou vos informations d'aujourd'hui. Convient-elle toujours ?", "A post was approved before your current angle or information. Does it still fit?")}</p>
        <Button size="sm" className="min-h-11 sm:min-h-0" icon={<Eye className="size-4" />} onClick={() => setOuvert(true)} data-action="revoir-angle">{n > 1 ? t("Les revoir", "Go over them") : t("La revoir", "Go over it")}</Button>
      </aside>
      <Modal open={ouvert} onClose={() => setOuvert(false)} title={t("Conviennent-elles toujours ?", "Do they still fit?")} wide>
        <div className="grid min-w-0 gap-4" data-liste-angle>
          <p className="text-sm text-muted">{angleARevoir ? t("Vos informations ont changé : revoyez d'abord votre angle, puis revenez confirmer ces publications.", "Your information has changed: go over your angle first, then come back to confirm these posts.") : t("Celles qui conviennent gardent leur texte, leur image et leur date. Les autres se changent en les ouvrant. Rien n'est publié d'ici.", "Those that fit keep their text, image and date. Open the others to change them. Nothing is posted from here.")}</p>
          <ul className="grid divide-y divide-line">{liste.map((p) => (
            <li key={p.id} className="grid min-w-0 gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" data-hors={p.id}>
              <div className="flex min-w-0 items-start gap-3">
                {p.media[0] && <AssetThumb a={p.media[0]} className="size-20 shrink-0 rounded-xl" />}
                <div className="grid min-w-0 gap-1">
                  <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted"><Dot n={p.network} />{NET[p.network]?.label}{p.scheduledAt ? ` · ${formatInTimeZone(p.scheduledAt, tz, lang === "en" ? "EEE, MMM d, HH:mm" : "EEE d MMM à HH:mm", { locale: lang === "en" ? enUS : fr })}` : ""}</p>
                  {p.title && !p.caption.startsWith(p.title) && <p className="break-words text-sm font-medium">{p.title}</p>}
                  <p className="line-clamp-4 whitespace-pre-line break-words text-sm text-ink-2">{p.caption}</p>
                  {p.horsAngle!.depuis && <p className="text-xs text-muted">{t(`Écrite avec l'angle « ${p.horsAngle!.depuis} »`, `Written with the angle “${p.horsAngle!.depuis}”`)}</p>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 sm:grid">
                {!angleARevoir && <Button size="sm" className="min-h-11 sm:min-h-0" variant="secondary" icon={<Check className="size-4" />} disabled={!!occupe} loading={occupe === p.id} onClick={() => convient([p.id], p.id)} data-action="convient">{t("Elle convient toujours", "It still fits")}</Button>}
                <Button size="sm" className="min-h-11 sm:min-h-0" variant="ghost" onClick={() => { setOuvert(false); onOpen(p.id); }}>{t("La changer", "Change it")}</Button>
              </div>
            </li>
          ))}</ul>
          <div className="sticky -bottom-5 z-10 -mx-5 flex flex-wrap justify-end gap-2 border-t border-line bg-card px-5 py-3 empty:hidden sm:-bottom-7 sm:-mx-7 sm:px-7">
            {angleARevoir ? <Link href={`/studio/${id}/strategie`} className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-paper">{t("Revoir mon angle", "Go over my angle")}</Link>
              : n > 1 && <Button icon={<Check className="size-4" />} disabled={!!occupe} loading={occupe === "toutes"} onClick={() => convient(liste.map((p) => p.id), "toutes")} data-action="toutes-conviennent">{t(`Les ${n} conviennent toujours`, `All ${n} still fit`)}</Button>}
          </div>
        </div>
      </Modal>
    </>
  );
}
