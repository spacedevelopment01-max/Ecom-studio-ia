"use client";
/**
 * « Corriger partout » : après un changement fait dans un onglet (prix, nom, coordonnée), la liste des endroits où
 * l'ancien est encore écrit. Rien n'est changé sans l'accord ; s'il n'y a rien à corriger, la fenêtre ne s'ouvre pas.
 */
import { useState, type ReactNode } from "react";
import { api, Button, Modal, useToast } from "../ui";
import { useProject } from "./project-context";
import { useT } from "../i18n";
import { useDireASina } from "./contenus-commun";

export type Changement = { genre: "prix"; productId: string; avant: number } | { genre: "texte"; avant: string; apres: string; /** Le nom de la prestation dont c'est le prix. */ autour?: string };
type Endroit = { cle: string; zone: string; id: string; titre: string; date?: string; extrait: string; possible: boolean; raison?: string; sur: boolean };

export function useCorrigerPartout(apres?: () => void): { proposer: (c: (Changement & { mots: string })[]) => Promise<void>; fenetre: ReactNode } {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const sina = useDireASina();
  const [etat, setEtat] = useState<{ changements: (Changement & { mots: string })[]; endroits: Endroit[][] } | null>(null);
  const [coches, setCoches] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const ZONE: Record<string, string> = { site: t("Site", "Website"), publications: t("Publications", "Posts"), publicites: t("Visuels et publicités", "Visuals and ads"), blog: t("Articles", "Articles"), videos: t("Vidéos", "Videos") };
  const sans = (c: Changement & { mots: string }): Changement => (c.genre === "prix" ? { genre: "prix", productId: c.productId, avant: c.avant } : { genre: "texte", avant: c.avant, apres: c.apres, ...(c.autour ? { autour: c.autour } : {}) });
  const proposer = async (changements: (Changement & { mots: string })[]) => {
    if (!changements.length) return;
    try {
      const r = await api<{ endroits: Endroit[][] }>(`/api/projects/${id}/corriger-partout`, { body: { changements: changements.slice(0, 30).map(sans) } });
      if (!r.endroits.some((l) => l.length)) return;
      setCoches(new Set(r.endroits.flatMap((l, i) => l.filter((e) => e.possible && e.sur).map((e) => `${i}|${e.cle}`))));
      setEtat({ changements, endroits: r.endroits });
    } catch (e) { toast("bad", (e as Error).message); }
  };
  const corriger = async () => {
    if (!etat || busy) return;
    setBusy(true);
    try {
      const r = await api<{ corriges: string[]; rates: { titre: string; raison: string }[] }>(`/api/projects/${id}/corriger-partout`, { body: { changements: etat.changements.map(sans), corriger: etat.endroits.map((l, i) => l.filter((e) => coches.has(`${i}|${e.cle}`)).map((e) => e.cle)) } });
      if (r.corriges.length) toast("ok", r.corriges.length > 1 ? t(`${r.corriges.length} endroits corrigés.`, `${r.corriges.length} places fixed.`) : t("Corrigé.", "Fixed."));
      for (const x of r.rates.slice(0, 3)) toast("bad", `${x.titre} : ${x.raison}`);
      setEtat(null); apres?.();
    } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  };
  const reste = etat?.endroits.flat().filter((e) => !e.possible) ?? [];
  const fenetre = etat ? (
    <Modal open onClose={() => setEtat(null)} title={t("À corriger aussi ailleurs", "To correct elsewhere too")} wide>
      <div className="grid gap-5" data-corriger-partout>
        <p className="text-sm text-muted">{t("L'ancienne information est encore écrite ici. Seul ce qui est coché change.", "The old information is still written here. Only ticked items change.")}</p>
        {etat.changements.map((c, i) => etat.endroits[i].length > 0 && (
          <section key={i} className="grid gap-2">
            <p className="font-medium">{c.mots}</p>
            {Object.keys(ZONE).map((z) => { const l = etat.endroits[i].filter((e) => e.zone === z); return l.length > 0 && (
              <div key={z} className="grid gap-1.5"><p className="text-xs text-muted">{ZONE[z]}</p>
                {l.map((e) => { const k = `${i}|${e.cle}`; return (
                  <label key={k} className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
                    <input type="checkbox" className="mt-1" disabled={!e.possible} checked={coches.has(k)} onChange={() => setCoches((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })} />
                    <span className="min-w-0 [overflow-wrap:anywhere]"><b className="font-medium">{e.titre}</b>{e.date && <span className="text-muted"> · {t("prévue le", "due")} {e.date.split("-").reverse().join("/")}</span>}<br /><span className="text-muted">« {e.extrait} »</span>{!e.sur && e.possible && <><br /><span className="text-xs text-warn">{t("Parle peut-être d'autre chose, à vérifier avant de cocher.", "May be about something else, check before ticking.")}</span></>}{e.raison && <><br /><span className="text-xs text-warn">{e.raison}</span></>}</span>
                  </label>); })}
              </div>); })}
          </section>))}
        {etat.endroits.flat().some((e) => e.zone === "publications" && e.possible) && <p className="text-xs text-muted">{t("Une publication corrigée est à valider de nouveau avant de partir.", "A corrected post must be approved again before it goes out.")}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {reste.length > 0 && <Button variant="secondary" loading={sina.busy} onClick={() => sina.dire(t(`${etat.changements.map((c) => c.mots).join(" ")} Reprends pour moi : ${reste.map((e) => `« ${e.titre} »`).join(", ")}.`, `${etat.changements.map((c) => c.mots).join(" ")} Please update: ${reste.map((e) => `“${e.titre}”`).join(", ")}.`))}>{t("Demander le reste à SINA", "Ask SINA for the rest")}</Button>}
          <Button variant="ghost" onClick={() => setEtat(null)}>{t("Laisser tel quel", "Leave as is")}</Button>
          <Button loading={busy} disabled={!coches.size} onClick={corriger}>{t("Corriger ce qui est coché", "Fix ticked items")}</Button>
        </div>
      </div>
    </Modal>
  ) : null;
  return { proposer, fenetre };
}
