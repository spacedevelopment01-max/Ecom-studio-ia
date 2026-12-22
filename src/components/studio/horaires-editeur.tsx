"use client";
/** Horaires, créneaux et fermetures : de vrais champs d'heure et de date. Rien ne s'écrit sous forme de code. */
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button, cx, Input, Select } from "../ui";
import { useLang, useT } from "../i18n";
import { creneaux, creneauxEntre, ecrireCreneaux, ecrireFermetures, ecrirePlages, fermetures, fermetureDite, heureDite, plages, type Plage } from "@/lib/contenus/horaires-dits";

const PASTILLE = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-card pl-3.5 pr-1 text-sm";
function Croix({ nom, onClick }: { nom: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-label={nom} className="grid size-7 place-items-center rounded-full text-muted transition hover:bg-paper-2 hover:text-ink"><X className="size-3.5" aria-hidden /></button>;
}

/** Une semaine : chaque jour est ouvert ou fermé, avec une coupure s'il en faut une. */
export function HorairesSemaine({ jours, valeur, onChange }: { jours: [string, number, string, string][]; valeur: Record<string, string>; onChange: (v: Record<string, string>) => void }) {
  const t = useT();
  // Une plage à moitié remplie reste à l'écran sans être enregistrée : le client la finit tranquillement.
  const [enCours, setEnCours] = useState<Record<string, Plage[]>>({});
  const lues = (k: string) => enCours[k] ?? plages(valeur[k] ?? "");
  const poser = (k: string, l: Plage[]) => { setEnCours({ ...enCours, [k]: l }); onChange({ ...valeur, [k]: ecrirePlages(l) }); };
  const lundi = valeur.mon?.trim();
  return (
    <div className="grid gap-2" data-horaires-semaine>
      {!!lundi && <button type="button" className="justify-self-start text-sm underline underline-offset-4" onClick={() => { setEnCours({}); onChange({ ...valeur, tue: lundi, wed: lundi, thu: lundi, fri: lundi }); }}>{t("Les mêmes horaires du lundi au vendredi", "Same hours Monday to Friday")}</button>}
      <ul className="divide-y divide-line rounded-2xl border border-line">
        {jours.map(([k, , fr, en]) => { const l = lues(k), nom = t(fr, en); return (
          <li key={k} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3.5 py-2.5" data-jour={k}>
            <span className={cx("w-24 shrink-0 text-sm font-medium", !l.length && "text-muted")}>{nom}</span>
            {l.length ? <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
              {l.map((p, i) => <span key={i} className="inline-flex items-center gap-1.5 text-sm">
                <Input type="time" step={300} className="w-[7.4rem]" aria-label={t(`${nom}, ouvre à`, `${nom}, opens at`)} value={p.de} onChange={(e) => poser(k, l.map((x, j) => (j === i ? { ...x, de: e.target.value } : x)))} />
                <span className="text-muted">{t("à", "to")}</span>
                <Input type="time" step={300} className="w-[7.4rem]" aria-label={t(`${nom}, ferme à`, `${nom}, closes at`)} value={p.a} onChange={(e) => poser(k, l.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} />
                <Croix nom={l.length > 1 ? t("Retirer ces heures", "Remove these hours") : t(`Fermer le ${nom.toLowerCase()}`, `Close on ${nom}`)} onClick={() => poser(k, l.filter((_, j) => j !== i))} />
              </span>)}
              {l.length < 3 && <button type="button" className="text-sm text-muted underline underline-offset-4 hover:text-ink" onClick={() => poser(k, l.length === 1 && l[0].de < "12:00" && l[0].a > "14:00" ? [{ de: l[0].de, a: "12:00" }, { de: "14:00", a: l[0].a }] : [...l, { de: "", a: "" }])}>{t("Ajouter une coupure", "Add a break")}</button>}
              {l.some((p) => p.de && p.a && p.a <= p.de) && <span className="w-full text-xs text-warn">{t("La fermeture doit venir après l'ouverture.", "Closing time must be after opening time.")}</span>}
            </div> : <>
              <span className="text-sm text-muted">{t("Fermé", "Closed")}</span>
              <button type="button" className="ml-auto text-sm underline underline-offset-4" onClick={() => poser(k, plages(lundi || "09:00-18:00"))}>{t("Ouvrir ce jour", "Open this day")}</button>
            </>}
          </li>); })}
      </ul>
    </div>
  );
}

/** Les heures où l'on peut réserver une table : une pastille par heure, ou tout un service d'un coup. */
export function ListeCreneaux({ nom, valeur, depart, onChange }: { nom: string; valeur: string; depart: [string, string]; onChange: (v: string) => void }) {
  const t = useT(), { lang } = useLang(), l = creneaux(valeur);
  const [de, setDe] = useState(depart[0]), [a, setA] = useState(depart[1]), [pas, setPas] = useState(30);
  return (
    <fieldset className="grid gap-2 rounded-2xl border border-line p-3.5" data-creneaux>
      <legend className="px-1 text-sm font-medium">{nom}</legend>
      {l.length ? <ul className="flex flex-wrap gap-2">{l.map((h) => <li key={h} className={PASTILLE}>{heureDite(h, lang)}<Croix nom={t(`Retirer ${heureDite(h)}`, `Remove ${heureDite(h, "en")}`)} onClick={() => onChange(ecrireCreneaux(l.filter((x) => x !== h)))} /></li>)}</ul> : <p className="text-sm text-muted">{t("Aucune heure : ce service ne se réserve pas.", "No time: this service can't be booked.")}</p>}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{t("De", "From")}</span><Input type="time" step={300} className="w-[7.4rem]" aria-label={t(`${nom} : première heure`, `${nom}: first time`)} value={de} onChange={(e) => setDe(e.target.value)} />
        <span>{t("à", "to")}</span><Input type="time" step={300} className="w-[7.4rem]" aria-label={t(`${nom} : dernière heure`, `${nom}: last time`)} value={a} onChange={(e) => setA(e.target.value)} />
        <Select className="w-auto" aria-label={t("Une table toutes les", "One table every")} value={pas} onChange={(e) => setPas(Number(e.target.value))}>{[15, 30, 45, 60].map((n) => <option key={n} value={n}>{n === 60 ? t("toutes les heures", "every hour") : t(`toutes les ${n} minutes`, `every ${n} minutes`)}</option>)}</Select>
        <Button size="sm" variant="secondary" disabled={!creneauxEntre(de, a, pas).length} onClick={() => onChange(ecrireCreneaux([...l, ...creneauxEntre(de, a, pas)]))}>{t("Ajouter ces heures", "Add these times")}</Button>
      </div>
    </fieldset>
  );
}

/** Un jour férié, des vacances : deux dates, la seconde facultative. */
export function ListeFermetures({ valeur, onChange }: { valeur: string; onChange: (v: string) => void }) {
  const t = useT(), { lang } = useLang(), l = fermetures(valeur);
  const [du, setDu] = useState(""), [au, setAu] = useState(""), envers = !!du && !!au && au < du;
  return (
    <div className="grid gap-2" data-fermetures>
      {l.length > 0 && <ul className="flex flex-wrap gap-2">{l.map((f) => <li key={f.du} className={PASTILLE}>{fermetureDite(f, lang)}<Croix nom={t("Retirer cette fermeture", "Remove this closure")} onClick={() => onChange(ecrireFermetures(l.filter((x) => x.du !== f.du)))} /></li>)}</ul>}
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="grid gap-1">{t("Fermé le (ou du)", "Closed on (or from)")}<Input type="date" value={du} onChange={(e) => setDu(e.target.value)} /></label>
        <label className="grid gap-1">{t("au (si plusieurs jours)", "to (if several days)")}<Input type="date" min={du || undefined} value={au} onChange={(e) => setAu(e.target.value)} /></label>
        <Button size="sm" variant="secondary" className="min-h-10" icon={<Plus className="size-4" />} disabled={!du || envers} onClick={() => { onChange(ecrireFermetures([...l, { du, au: au || du }])); setDu(""); setAu(""); }}>{t("Ajouter", "Add")}</Button>
      </div>
      {envers && <p className="text-xs text-warn">{t("Le dernier jour doit venir après le premier.", "The last day must come after the first.")}</p>}
    </div>
  );
}
