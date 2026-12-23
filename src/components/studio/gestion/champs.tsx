"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Button, Input, Modal, Textarea } from "../../ui";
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
  // Un montant en euros s'écrit avec ses centimes entiers : 74,90 et non 74,9.
  const format = (n: number) => (n === 0 ? "" : (unite === "€" && dec === 2 && n % 100 ? (n / 100).toFixed(2) : String(n / facteur)).replace(".", t(",", ".")));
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
/** Un mot d'explication posé à l'endroit où il sert. */
export function Avis({ children, ton = "info" }: { children: ReactNode; ton?: "info" | "attention" }) {
  return (
    <p
      className={
        "min-w-0 rounded-2xl p-3 text-[13px] leading-relaxed " + (ton === "attention" ? "bg-warn-soft text-warn" : "bg-paper-2 text-ink-2")
      }
    >
      {children}
    </p>
  );
}
/** Des réponses à cocher, une seule à la fois, qui se lisent comme une question. */
export function Choix<T extends string>({
  nom,
  v,
  set,
  choix,
  aide,
}: {
  nom: string;
  v: T | "";
  set: (v: T) => void;
  choix: { v: T; nom: string }[];
  aide?: ReactNode;
}) {
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-1.5 text-[13px] font-medium">{nom}</legend>
      <div className="flex flex-wrap gap-2">
        {choix.map((c) => (
          <button
            key={c.v}
            type="button"
            aria-pressed={v === c.v}
            onClick={() => set(c.v)}
            className={
              "min-h-10 rounded-full border px-4 text-[13px] font-medium " +
              (v === c.v ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")
            }
          >
            {c.nom}
          </button>
        ))}
      </div>
      {aide && <p className="text-xs leading-relaxed text-muted">{aide}</p>}
    </fieldset>
  );
}
type Question = {
  titre: string;
  texte: ReactNode;
  bouton: string;
  danger?: boolean;
  /** Une raison à écrire avant de confirmer. */
  raison?: string;
};
/** Une confirmation claire, dans le Studio ; rend la raison écrite (ou « ok »), ou null si l'on renonce. */
export function useConfirmation() {
  const t = useT();
  const [q, poser] = useState<(Question & { suite: (r: string | null) => void }) | null>(null);
  const [raison, ecrire] = useState("");
  const finir = (r: string | null) => {
    q?.suite(r);
    poser(null);
    ecrire("");
  };
  const demander = (question: Question) => new Promise<string | null>((suite) => poser({ ...question, suite }));
  const fenetre = (
    <Modal open={!!q} onClose={() => finir(null)} title={q?.titre ?? ""}>
      {q && (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            finir(q.raison ? raison.trim() : "ok");
          }}
        >
          <div className="grid gap-2 text-sm leading-relaxed text-ink-2">{q.texte}</div>
          {q.raison && <Texte nom={q.raison} v={raison} set={ecrire} max={180} requis />}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => finir(null)}>
              {t("Annuler", "Cancel")}
            </Button>
            <Button variant={q.danger ? "danger" : "primary"} disabled={!!q.raison && !raison.trim()}>
              {q.bouton}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
  return { demander, fenetre };
}
