"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Input, Textarea } from "../../ui";
import { useT, useLang } from "../../i18n";
import { euros } from "@/lib/gestion/marges";
import type { Action, Gestion, Fiche } from "@/lib/gestion/modele";

export type Props = { g: Gestion; enregistrer: (a: Action) => Promise<string | null>; busy: boolean };
export const classe = "grid min-w-0 content-start gap-1.5 text-[13px] font-medium text-ink";
export const grille = "grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2";
export const cadre = "grid min-w-0 gap-4 rounded-3xl border border-line bg-card p-4 sm:p-5";
export function useEuros() {
  const { lang } = useLang();
  return (c: number) => euros(c, lang);
}
export function identite(f?: Fiche<unknown>) {
  return { id: f?.id ?? crypto.randomUUID(), version: f?.version ?? 0 };
}
export function Texte({
  nom,
  v,
  set,
  large = false,
  max = 240,
  type = "text",
  requis = false,
  exemple,
}: {
  nom: string;
  v: string;
  set: (s: string) => void;
  large?: boolean;
  max?: number;
  type?: string;
  requis?: boolean;
  exemple?: string;
}) {
  const props = {
    value: v,
    required: requis,
    onChange: (e: { target: { value: string } }) => set(e.target.value),
    maxLength: max,
    placeholder: exemple,
  };
  return (
    <label className={classe}>
      {nom}
      {large ? <Textarea rows={2} {...props} /> : <Input type={type} {...props} />}
    </label>
  );
}
export function Nombre({
  nom,
  v,
  set,
  dec = 2,
  max = 100_000_000,
  min = 0,
  unite = "€",
}: {
  nom: string;
  v: number;
  set: (n: number) => void;
  dec?: number;
  max?: number;
  min?: number;
  unite?: string;
}) {
  const t = useT(),
    facteur = 10 ** dec;
  const format = (n: number) => (n === 0 ? "" : String(n / facteur).replace(".", t(",", ".")));
  const [raw, setRaw] = useState(format(v));
  const parse = (s: string) => Math.round(Number(s.replace(",", ".")) * facteur);
  useEffect(() => {
    if (parse(raw) !== v) setRaw(format(v));
  }, [v]);
  const motif = dec ? "[0-9]*([.,][0-9]{0," + dec + "})?" : "[0-9]*";
  return (
    <label className={classe}>
      {nom}
      <span className="relative block min-w-0">
        <Input
          inputMode={dec ? "decimal" : "numeric"}
          autoComplete="off"
          className="pr-10 tabular-nums"
          placeholder="0"
          required={min > 0}
          value={raw}
          onFocus={(e) => e.target.select()}
          onBlur={() => setRaw(format(v))}
          onChange={(e) => {
            const s = e.target.value;
            if (!new RegExp("^" + motif + "$").test(s)) return;
            const n = s === "," || s === "." ? 0 : parse(s);
            if (n <= max) {
              setRaw(s);
              set(n);
            }
          }}
        />
        {unite && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{unite}</span>
        )}
      </span>
    </label>
  );
}
export function LigneInfo({ nom, children, fort = false }: { nom: string; children: ReactNode; fort?: boolean }) {
  return (
    <div
      className={
        "flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 " +
        (fort ? "border-t border-line pt-3 font-semibold" : "text-sm")
      }
    >
      <span className={fort ? "" : "text-muted"}>{nom}</span>
      <span className="tabular-nums">{children}</span>
    </div>
  );
}
export function Indicateur({ nom, children, bad = false }: { nom: string; children: ReactNode; bad?: boolean }) {
  return (
    <div className="grid min-w-0 content-start gap-1 rounded-2xl border border-line bg-card px-3 py-3 sm:px-4">
      <span className="text-xs text-muted">{nom}</span>
      <span
        className={
          "text-lg font-semibold leading-tight tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-xl " +
          (bad ? "text-bad" : "")
        }
      >
        {children}
      </span>
    </div>
  );
}
