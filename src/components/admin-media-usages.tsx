"use client";
/**
 * Administration › Images & Vidéos › Réglages par usage : pour chaque usage (logos, images produit, retouches
 * produit, publicités, décors et ambiances, vidéos produit, vidéos UGC), un principal, un secours et un mode
 * choisis indépendamment. Sans choix propre, l'usage suit le réglage général de son type.
 */
import { Badge, Button, Card, cx, Field, ListeGardee, useChoix } from "./ui";
import { useT } from "./i18n";

export type MediaUsageData = {
  usage: string;
  kind: "image" | "video";
  label: string;
  detail: string;
  mode: "manual" | "auto";
  modeInherited: boolean;
  primary: string;
  primaryInherited: boolean;
  primaryProblem: string | null;
  backup: string | null;
  backupInherited: boolean;
  off: boolean;
  canBeOff: boolean;
  /** Modèle imposé (logos) : ni choix, ni secours, ni mode automatique. */
  impose: boolean;
  /** Pas de choix automatique (logos, publications). */
  sansAuto: boolean;
  current: { key: string; role: "primary" | "backup" | "auto" } | null;
  explicit: boolean;
  /** Une image choisie ailleurs que chez OpenAI : ce choix n'est pas suivi. */
  nonSuivi: boolean;
  options: { key: string; label: string; incompatible: string | null; canBePrimary: boolean; canBeBackup: boolean }[];
}[];

type Post = (b: Record<string, unknown>, msg?: string) => Promise<unknown>;

const INHERIT = "__inherit__";
const NONE = "__none__";

/** Une case qui s'enregistre aussitôt cochée. */
function Case({ coche, onChoix }: { coche: boolean; onChoix: (v: boolean) => Promise<unknown> }) {
  const [v, choisir] = useChoix(coche, onChoix);
  return <input type="checkbox" className="size-5" checked={v} onChange={(e) => choisir(e.target.checked)} />;
}

export function MediaUsagesPanel({ data, post }: { data: MediaUsageData; post: Post }) {
  const t = useT();
  const label = (u: MediaUsageData[number], key: string | null) => (key ? u.options.find((o) => o.key === key)?.label ?? key : t("aucun", "none"));
  const send = (usage: string, b: Record<string, unknown>, msg: string) => post({ mediaUsage: { usage, ...b } }, msg);
  return (
    <Card className="grid gap-4 p-5">
      <div>
        <p className="font-display text-lg font-semibold">{t("Réglages par usage", "Settings per usage")}</p>
        <p className="text-sm text-ink-2">
          {t(
            "Chaque usage a son propre modèle principal, son secours et son mode. Tant qu'un réglage n'est pas choisi ici, l'usage suit le réglage général de son type (tableaux ci-dessous). Seuls les modèles confirmés, tarifés et capables de l'usage peuvent être choisis.",
            "Each usage has its own primary model, backup and mode. Until a setting is chosen here, the usage follows the general setting of its type (tables below). Only confirmed, priced models able to serve the usage can be chosen.",
          )}
        </p>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {data.map((u) => {
          const own = !u.primaryInherited || !u.backupInherited || !u.modeInherited || u.off;
          return (
            <section key={u.usage} aria-labelledby={`usage-${u.usage}`} className="grid gap-3 rounded-2xl border border-line p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 id={`usage-${u.usage}`} className="font-semibold">
                    {u.label} <span className="text-xs font-normal text-muted">· {u.kind === "image" ? t("image", "image") : t("vidéo", "video")}</span>
                  </h3>
                  <p className="text-xs text-muted">{u.detail}</p>
                </div>
                <div className="flex gap-1.5" role="radiogroup" aria-label={t(`Mode : ${u.label}`, `Mode: ${u.label}`)}>
                  {(["manual", "auto"] as const).map((m) => (
                    <button key={m} role="radio" aria-checked={u.mode === m} disabled={m === "auto" && u.sansAuto} title={m === "auto" && u.sansAuto ? t("Cet usage n'a pas de choix automatique.", "This usage has no automatic choice.") : undefined} onClick={() => u.mode !== m && send(u.usage, { mode: m }, m === "auto" ? t(`${u.label} : mode automatique.`, `${u.label}: automatic mode.`) : t(`${u.label} : mode manuel.`, `${u.label}: manual mode.`))} className={cx("min-h-11 rounded-full border px-4 text-sm disabled:opacity-50", u.mode === m ? "border-ink bg-ink text-paper" : "border-line bg-card")}>
                      {m === "manual" ? t("Manuel", "Manual") : t("Automatique", "Automatic")}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("Principal", "Primary")} htmlFor={`p-${u.usage}`} hint={u.impose ? t("modèle imposé : il ne se change pas ici", "required model: it can't be changed here") : u.primaryInherited ? t("suit le réglage général", "follows the general setting") : undefined}>
                  <ListeGardee id={`p-${u.usage}`} disabled={u.impose} value={u.primaryInherited ? INHERIT : u.primary} onChoix={(v) => send(u.usage, { primary: v === INHERIT ? null : v }, t(`${u.label} : principal enregistré.`, `${u.label}: primary saved.`))}>
                    <option value={INHERIT}>{t("Réglage général", "General setting")}{u.primaryInherited ? ` (${label(u, u.primary)})` : ""}</option>
                    {u.options.map((o) => (
                      <option key={o.key} value={o.key} disabled={!o.canBePrimary || !!o.incompatible}>
                        {o.label}{o.incompatible ? ` — ${o.incompatible}` : !o.canBePrimary ? ` — ${t("à confirmer / tarif à saisir", "to confirm / price to enter")}` : ""}
                      </option>
                    ))}
                  </ListeGardee>
                </Field>
                <Field label={t("Secours", "Backup")} htmlFor={`b-${u.usage}`} hint={u.backupInherited ? t("suit le réglage général", "follows the general setting") : undefined}>
                  <ListeGardee id={`b-${u.usage}`} disabled={u.impose} value={u.backupInherited ? INHERIT : u.backup ?? NONE} onChoix={(v) => send(u.usage, v === INHERIT ? { inheritBackup: true } : { backup: v === NONE ? null : v }, t(`${u.label} : secours enregistré.`, `${u.label}: backup saved.`))}>
                    <option value={INHERIT}>{t("Réglage général", "General setting")}{u.backupInherited ? ` (${label(u, u.backup)})` : ""}</option>
                    <option value={NONE}>{t("Aucun secours", "No backup")}</option>
                    {u.options.filter((o) => o.key !== u.primary).map((o) => (
                      <option key={o.key} value={o.key} disabled={!o.canBeBackup || !!o.incompatible}>
                        {o.label}{o.incompatible ? ` — ${o.incompatible}` : !o.canBeBackup ? ` — ${t("non utilisable", "not usable")}` : ""}
                      </option>
                    ))}
                  </ListeGardee>
                </Field>
              </div>
              {u.canBeOff && (
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <Case coche={u.off} onChoix={(off) => send(u.usage, { off }, off ? t("Réglage coupé : les photos du produit prennent le modèle de « Images produit ».", "Setting off: product photos use the \"Product images\" model.") : t("Réglage rétabli.", "Setting restored."))} />
                  {t("Couper ce réglage : les photos du produit prennent le modèle de « Images produit »", "Turn this setting off: product photos use the \"Product images\" model")}
                </label>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {t("Appelé maintenant\u00a0:", "Called now:")}{" "}
                  {u.off ? <Badge>{t("coupé", "off")}</Badge> : u.current ? (
                    <>
                      <span className="font-mono">{u.current.key}</span>{" "}
                      <Badge tone="ok" dot>{u.current.role === "primary" ? t("principal", "primary") : u.current.role === "backup" ? t("secours", "backup") : t("automatique", "automatic")}</Badge>
                    </>
                  ) : (
                    <Badge tone="warn">{u.explicit ? t("modèle choisi inutilisable (clé, tarif ou capacité) : génération bloquée, aucun autre modèle en silence", "chosen model unusable (key, price or capability): generation blocked, no other model silently") : t("aucun modèle utilisable pour l'instant", "no usable catalog model: historical Router V2 fallback")}</Badge>
                  )}
                </span>
                {own && !u.impose && <Button size="sm" variant="ghost" onClick={() => send(u.usage, { reset: true }, t(`${u.label} : réglage général rétabli.`, `${u.label}: general setting restored.`))}>{t("Revenir au réglage général", "Back to general setting")}</Button>}
              </div>
              {u.nonSuivi && <p className="text-xs text-warn" data-usage-non-suivi={u.usage}>{t(`${label(u, u.primary)} est choisi, mais toutes les images de SINA sont faites par OpenAI : ce choix n'est pas suivi.`, `${label(u, u.primary)} is chosen, but all of SINA's images are made by OpenAI: this choice isn't followed.`)}</p>}
              {u.primaryProblem && !u.nonSuivi && <p className="text-xs text-warn">{t("Le principal ne convient pas à cet usage\u00a0:", "The primary doesn't fit this usage:")} {u.primaryProblem}. {u.explicit ? t("Le secours prend le relais s'il convient ; sinon rien n'est généré.", "The backup takes over if it fits; otherwise nothing is generated.") : t("Le secours, puis le réglage d'origine du Studio, prennent le relais.", "The backup, then the historical Router V2 fallback, take over.")}</p>}
            </section>
          );
        })}
      </div>
    </Card>
  );
}
