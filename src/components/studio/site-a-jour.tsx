"use client";
/**
 * « Votre site en ligne ne montre pas encore ce que vous venez de changer » (22 décembre 2026) : la même ligne dans tous les onglets dont
 * le site se sert, avec le geste qui règle la question sur place. Rien ne s'affiche quand le site est à jour, ou pas encore en ligne.
 * Un site refait qui attend son avis se regarde d'abord : la ligne y mène, elle ne le met pas en ligne à sa place.
 */
import { useEffect, useRef, useState } from "react";
import { Button, api, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { useProject } from "./project-context";
import { vouvoyer } from "./vouvoyer";
import type { EtatEnLigne } from "@/lib/sites/a-jour";

/** `suit` : ce qui change quand le client enregistre dans l'onglet ; la ligne se relit alors. `tu` : posée sous sa constellation, où l'on se tutoie. */
export function SiteAJour({ suit, tu = false }: { suit?: unknown; tu?: boolean }) {
  const { id, data: p } = useProject(), t = useT(), toast = useToast();
  // Une boutique est en ligne chez sa plateforme : le Studio n'héberge que les sites des entreprises de services.
  const { data, reload } = useApi<EtatEnLigne>(p?.business === "services" ? `/api/projects/${id}/site-publication/a-jour` : null);
  const [busy, setBusy] = useState(false), [manque, setManque] = useState<string[]>([]);
  const vu = useRef(suit);
  useEffect(() => { if (vu.current === suit) return; vu.current = suit; setManque([]); void reload(); }, [suit, reload]);
  if (!data?.enLigne || (data.aJour && !data.aValider)) return null;
  if (data.aValider) return <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-warn-soft px-4 py-3 text-sm" role="status" data-site-a-valider>
    <p className="min-w-0 flex-1 basis-64">{t(tu ? "Ton nouveau site attend ton avis. Tes visiteurs voient toujours l'ancien." : "Votre nouveau site attend votre avis. Vos visiteurs voient toujours l'ancien.", "Your new site is waiting for your approval. Your visitors still see the previous one.")}</p>
    <a className="inline-flex min-h-9 items-center rounded-full bg-ink px-4 text-sm font-medium text-paper" href={`/studio/${id}/boutique`}>{t("Le regarder", "Have a look")}</a>
  </div>;
  const mettre = async () => {
    setBusy(true);
    try {
      const r = await api<EtatEnLigne & { manque: string[] }>(`/api/projects/${id}/site-publication/a-jour`, { method: "POST", body: {} });
      setManque(r.manque);
      if (!r.manque.length) toast("ok", t(tu ? "C'est en ligne : tes visiteurs voient tes changements." : "C'est en ligne : vos visiteurs voient vos changements.", "It's live: your visitors see your changes."));
      await reload();
    } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  };
  return <div className="mb-4 grid gap-2 rounded-2xl bg-warn-soft px-4 py-3 text-sm" role="status" data-site-a-jour>
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="min-w-0 flex-1 basis-64">{t(tu ? "Ton site en ligne ne montre pas encore tes derniers changements." : "Votre site en ligne ne montre pas encore vos derniers changements.", "Your live site doesn't show your latest changes yet.")}{data.retouches && <> {t(tu ? "Tes retouches du site partiront avec." : "Vos retouches du site partiront avec.", "Your website edits will go with them.")} <a className="underline underline-offset-2" href={`/studio/${id}/boutique`}>{t("Les revoir d'abord", "Review them first")}</a></>}</p>
      <Button size="sm" loading={busy} disabled={busy} onClick={() => void mettre()}>{t("Mettre mon site à jour", "Update my live site")}</Button>
    </div>
    {!!manque.length && <div role="alert"><p className="font-medium">{t(tu ? "Il manque encore quelque chose. Tes visiteurs voient toujours le site d'avant." : "Il manque encore quelque chose. Vos visiteurs voient toujours le site d'avant.", "Something is still missing. Your visitors still see the previous site.")}</p>
      <ul className="mt-1 list-disc pl-5">{manque.slice(0, 6).map((m) => <li key={m}>{tu ? m : vouvoyer(m)}</li>)}</ul>
      <a className="mt-1 inline-block underline underline-offset-2" href={`/studio/${id}/boutique`}>{t("Le compléter dans mon site", "Complete it in my website")}</a></div>}
  </div>;
}
