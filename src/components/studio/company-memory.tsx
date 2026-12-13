"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownRight, ChevronDown, ImageIcon } from "lucide-react";
import { DOMAIN_LABELS, PHASE_DOMAINS, type Domain } from "@/lib/syna-agent/memory-domains";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { useT } from "../i18n";

type Company = NonNullable<DashboardData["company"]>;
type Visual = Company["visuals"][number];
const states = {
  client: ["Tes mots", "Your words"],
  confirmed: ["Confirmé", "Confirmed"],
  proposed: ["Proposition", "Suggestion"],
  preference: ["Préférence", "Preference"],
  refused: ["Refus", "Rejected"],
  corrected: ["Corrigé", "Corrected"],
  observed: ["Dans le Studio", "In Studio"],
  measured: ["Mesuré", "Measured"],
} as const;
const choices = {
  reference: ["Référence", "Reference"],
  inspiration: ["Inspiration", "Inspiration"],
  exclude: ["Écartée", "Excluded"],
  available: ["Disponible", "Available"],
  stale: ["À reconfirmer", "Confirm again"],
  official: ["Logo officiel", "Official logo"],
} as const;
const terms: Record<string, [string, string]> = {
  site: ["Site", "Website"],
  publications: ["Publications en préparation", "Posts in progress"],
  publicites: ["Publicités", "Ads"],
  videos: ["Vidéos", "Videos"],
  calendrier: ["À publier", "To publish"],
  fichiers: ["Fichiers", "Files"],
  views: ["vues", "views"],
  clicks: ["clics", "clicks"],
  impressions: ["impressions", "impressions"],
  reach: ["comptes touchés", "accounts reached"],
  interactions: ["interactions", "interactions"],
  likes: ["mentions J’aime", "likes"],
  comments: ["commentaires", "comments"],
  shares: ["partages", "shares"],
  saves: ["enregistrements", "saves"],
  engagement: ["engagement", "engagement"],
  client: ["toi", "you"],
  form: ["formulaire", "form"],
  photo: ["photo", "photo"],
  fiche: ["ta fiche", "your file"],
  catalogue: ["catalogue", "catalogue"],
  studio: ["Studio", "Studio"],
  tout: ["tous les supports", "all media"],
  marque: ["marque", "brand"],
  images: ["images", "images"],
  user: ["toi", "you"],
};
function translated(value: string, t: ReturnType<typeof useT>) {
  return terms[value] ? t(...terms[value]) : value;
}

function VisualChoice({ v, pid, building }: { v: Visual; pid: string; building: boolean }) {
  const t = useT(),
    router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [reason, setReason] = useState(v.reason);
  const save = async (choice: "reference" | "inspiration" | "exclude" | "reset") => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/projects/" + pid + "/company-memory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId: v.id, version: v.version, choice, reason }),
      });
      if (!r.ok) throw new Error();
      router.refresh();
    } catch {
      setError(t("Fichier indisponible ou modifié. Actualise la page.", "File unavailable or changed. Refresh the page."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="rounded-xl border border-line p-2 text-xs">
      <summary className="flex cursor-pointer items-center gap-2">
        <img src={"/api/files/" + v.id} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg bg-white object-contain" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{v.name}</span>
          <span className="text-muted">{t(choices[v.choice][0], choices[v.choice][1])}</span>
        </span>
        <ChevronDown size={14} />
      </summary>
      {v.choice !== "official" &&
        (building ? (
          <p className="mt-2">
            {v.reason || t("Indique ton choix à SINA dans la conversation.", "Tell SINA your choice in the chat.")}
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            <label className="block">
              {t("Ce que SINA doit retenir", "What SINA should remember")}
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={300}
                className="mt-1 w-full rounded-lg border border-line bg-card px-2 py-2 text-sm"
                placeholder={t("Ex. Respecter la couleur du flacon", "E.g. Keep the bottle colour")}
              />
            </label>
            <div className="flex flex-wrap gap-1">
              {(["reference", "inspiration", "exclude", "reset"] as const).map((k) => (
                <button
                  type="button"
                  disabled={busy}
                  key={k}
                  aria-pressed={k === v.choice}
                  className="rounded-lg border border-line px-2 py-2 hover:underline aria-pressed:bg-[#224bc4] aria-pressed:text-white"
                  onClick={() => void save(k)}
                >
                  {k === "reset"
                    ? t("Réinitialiser", "Reset")
                    : k === "exclude"
                      ? t("Écarter", "Exclude")
                      : t(choices[k][0], choices[k][1])}
                </button>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
          </div>
        ))}
      {v.choice === "official" && (
        <p className="mt-2">{t("Tu peux changer ton logo dans la marque.", "Change your logo in Brand.")}</p>
      )}
    </details>
  );
}
export function CompanyPanel({ data, phase }: { data: DashboardData; phase: number }) {
  const t = useT(),
    memory = data.company;
  const [picked, setPicked] = useState<Domain | null>(null);
  if (!memory) return null;
  const { sections, resume, visuals } = memory;
  const key = picked ?? PHASE_DOMAINS[phase]?.[0] ?? "entreprise";
  const active = sections.find((s) => s.key === key)!;
  const date = (n: number) => new Date(n).toLocaleDateString(t("fr-FR", "en-GB"), { timeZone: "Europe/Paris" });
  return (
    <details className="mt-3 rounded-2xl border border-line bg-card text-sm" data-sina-memory>
      <summary className="flex cursor-pointer items-center gap-2 px-4 py-3">
        <span className="min-w-0 flex-1 font-semibold">{t("Mémoire de ton entreprise", "Business memory")}</span>
        <span className="text-xs text-muted">
          {sections.filter((s) => s.total).length} / {sections.length}
        </span>
        <ChevronDown size={16} />
      </summary>
      <div className="border-t border-line p-3">
        {resume.last && (
          <p className="mb-3 text-xs leading-5 text-muted">
            {t("Dernier échange", "Last conversation")} · {date(resume.last.at)}
            {resume.last.status === "waiting_confirmation"
              ? t(" · Ton accord est attendu", " · Waiting for your approval")
              : resume.last.status === "waiting_user"
                ? t(" · SINA attend ta réponse", " · Waiting for your reply")
                : ""}
          </p>
        )}
        {resume.question && (
          <p className="mb-3 rounded-lg bg-paper p-2 text-xs leading-5 [overflow-wrap:anywhere]">{resume.question}</p>
        )}
        <div className="grid grid-cols-2 gap-1.5">
          {sections.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={key === s.key}
              onClick={() => setPicked(s.key)}
              className="flex min-h-10 items-center justify-between gap-1 rounded-xl border border-line p-2 text-left text-xs leading-4 hover:underline aria-pressed:border-[#2347bd] aria-pressed:bg-[#2347bd] aria-pressed:text-white"
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">{t(...DOMAIN_LABELS[s.key])}</span>
              <span className="shrink-0 font-semibold tabular-nums">{s.total}</span>
            </button>
          ))}
        </div>
        <h3 className="mt-4 flex items-center gap-2 font-semibold">
          <ArrowDownRight size={15} />
          {t(...DOMAIN_LABELS[key])}
        </h3>
        {!active.total && (
          <p className="mt-2 text-xs text-muted">
            {key === "resultats"
              ? t("Aucune mesure enregistrée pour le moment.", "No measurements recorded yet.")
              : t("Rien d’enregistré pour le moment.", "Nothing recorded yet.")}
          </p>
        )}
        <ul className="max-h-72 divide-y divide-line overflow-y-auto" aria-live="polite">
          {active.entries.map((e, i) => (
            <li key={key + i} className="py-2 [overflow-wrap:anywhere]">
              <p className="text-xs font-medium text-ink-2">
                {e.label
                  .split(" · ")
                  .map((w) => translated(w, t))
                  .join(" · ")}
              </p>
              <p className="mt-0.5">{e.value}</p>
              <p className="mt-1 text-[11px] text-muted">
                {[
                  t(states[e.state][0], states[e.state][1]),
                  translated(e.source, t),
                  e.at && date(e.at),
                  e.scope && translated(e.scope, t),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ul>
        {active.total > active.entries.length && (
          <p className="text-xs text-muted">{t("Aperçu limité aux 40 premières entrées.", "Showing the first 40 entries.")}</p>
        )}
        {key === "identite" && !!visuals.length && (
          <div className="mt-3 space-y-2">
            <h4 className="flex items-center gap-2 font-semibold">
              <ImageIcon size={16} />
              {t("Repères visuels", "Visual references")}
            </h4>
            <p className="text-xs leading-5 text-muted">
              {t(
                "Ouvre une image pour préciser son rôle. Une inspiration guide le style. Une référence aide à préserver le produit.",
                "Open an image to specify its role. Inspiration guides style. A reference helps preserve the product.",
              )}
            </p>
            {visuals.map((v) => (
              <VisualChoice key={v.id + v.at + v.choice} v={v} pid={data.projectId} building={data.building} />
            ))}
          </div>
        )}
        <a className="mt-3 inline-block text-xs underline underline-offset-2" href="#sina-phase-1">
          {t("Relire et corriger ma fiche", "Review and edit my record")}
        </a>
      </div>
    </details>
  );
}

export function evidenceAt(m: Company | undefined, n: number) {
  const alerts =
    m?.alerts.filter((a) => n === 4 || { site: 5, blog: 7, publications: 7, videos: 7, publicites: 8, fichiers: 9 }[a.area] === n) ??
    [];
  const opportunity = n === 7 || n === 9 ? m?.opportunity : null;
  return { alerts, opportunity };
}
export function Evidence({ memory, phase, pid, building }: { memory?: Company; phase: number; pid: string; building: boolean }) {
  const t = useT(),
    { alerts, opportunity } = evidenceAt(memory, phase);
  const price = (c: number, unit: string) => (c / 100).toLocaleString(t("fr-FR", "en-GB"), { style: "currency", currency: unit });
  return (
    <>
      {alerts.length > 0 && (
        <div className="mt-2 rounded-xl bg-white/[0.07] p-3 text-xs leading-5">
          <p className="font-semibold">
            {t("Anciens montants à vérifier", "Previous prices to check")} · {alerts.length}
          </p>
          <ul className="max-h-48 divide-y divide-white/15 overflow-auto">
            {alerts.map((a, i) => (
              <li key={a.id + i} className="py-1 [overflow-wrap:anywhere]">
                <span className={a.linked ? "text-[#ffb5b5]" : "text-[#ffdb9d]"}>
                  {building ? (
                    a.label
                  ) : (
                    <a
                      className="underline underline-offset-2"
                      href={"/studio/" + pid + "/" + (a.area === "site" ? "boutique" : a.area)}
                    >
                      {a.label}
                    </a>
                  )}{" "}
                  · {price(a.previous, a.currency)}
                </span>
                <span className="block">
                  {a.linked ? a.title : t("Lien à confirmer avec ", "Possible match for ") + a.title} ·{" "}
                  {t("tarif actuel", "current price")} {price(a.current, a.currency)}
                  {a.date && " · " + a.date}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[#d3ddf2]">{t("Vérifie aussi les images et le son.", "Also check imagery and audio.")}</p>
        </div>
      )}
      {opportunity && (
        <div className="mt-2 rounded-xl bg-white/[0.07] p-3 text-xs leading-5">
          <p className="font-semibold text-[#dfc3ff]">
            {t("Piste à tester", "Idea to test")} · {opportunity.top.network}
          </p>
          {[opportunity.top, opportunity.other].map((m) => (
            <p key={m.id} className="[overflow-wrap:anywhere]">
              {m.title || m.format} · {m.value} {translated(m.metric, t)}
            </p>
          ))}
          <p className="mt-1 text-[#d3ddf2]">
            {t(
              "Compare ces deux publications sur une même durée avant de reprendre l’idée.",
              "Compare equal time periods before reusing the idea.",
            )}
          </p>
        </div>
      )}
    </>
  );
}
