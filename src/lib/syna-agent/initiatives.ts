/** Une seule piste au repos, sans appel de modèle. L'ouverture du fil ne lance ni tâche ni modification. */
import { json, one, readSnapshot } from "../db";
import { L } from "../i18n-server";
import { priceAlerts, pricePattern, type PriceHit } from "./price-impact";
import { loadProject } from "../projects";
import { listProducts } from "../products/catalog";
import { hiddenValues, measurements } from "./company-memory";
import { readCalendar } from "./calendar";
import { checks } from "./impact";
import { hash } from "./studio/core";
import { draft, postVersion } from "./revisions";
import { refusVerrou } from "./verrous";
import { propositionOuverte } from "./devants";
import { strategyStamp } from "../strategy-consumption";
import { activeRun, type SynaRun } from "./store";

export type Initiative = {
  key: string;
  kind: "price" | "calendar" | "review" | "performance";
  title: string;
  detail: string;
  prompt?: string;
};
type Edit = { kind: "post"; postId: string; caption: string };
type Suggestion = { card: Initiative; edits?: Edit[] };
const amount = (n: number, u: string) => (n / 100).toFixed(2).replace(".", ",") + " " + (u === "EUR" ? "€" : u);

function correction(hit: PriceHit, allHits: PriceHit[], p: ReturnType<typeof loadProject>, cid: string) {
  if (!hit.linked || hit.area !== "publications" || hit.date || hit.currency !== "EUR" || refusVerrou(cid, "posts.edit"))
    return;
  const products = listProducts(p.id);
  const product = products.find((x) => x.id === hit.productId);
  if (
    !product ||
    product.data.compareAt != null ||
    product.variants.some((x) => x.compareAt != null || (x.price != null && x.price !== product.data.price))
  )
    return;
  if (allHits.some((x) => x.id === hit.id && x.area === hit.area && x.productId !== hit.productId)) return;
  try {
    const r = draft(p, hit.id);
    // Une correspondance textuelle est un indice. L'accord sur le texte entier reste obligatoire.
    const allText = r.title + "\n" + r.caption;
    if (hiddenValues(p.id)(allText)) return;
    if (
      products.some(
        (x) =>
          x.id !== hit.productId &&
          x.data.title.trim().length >= 3 &&
          allText.toLowerCase().includes(x.data.title.trim().toLowerCase()),
      )
    )
      return;
    if (
      /(?:(?<![\p{L}\d])(?:au lieu|promo|barré|avant|ancien|offre|économie|solde|réduction|remise|deux|pack|lot |dès |à partir|jusqu|https?:|livraison)|[%~])/iu.test(
        allText,
      )
    )
      return;
    if ((allText.match(/€|\beuros?\b|\beur\b/gi) ?? []).length !== 1) return;
    if (!hit.title.trim() || !r.caption.toLocaleLowerCase().includes(hit.title.trim().toLocaleLowerCase())) return;
    const pattern = pricePattern(hit.previous, hit.currency);
    if (!pattern.test(r.caption) || r.caption.length > 1400) return;
    const caption = r.caption.replace(pattern, amount(hit.current, hit.currency));
    if (hiddenValues(p.id)(caption)) return;
    return { edit: { kind: "post", postId: hit.id, caption } as Edit, version: postVersion(r) };
  } catch {
    return;
  }
}
function pick(pid: string, cid: string): Suggestion | undefined {
  const hidden = hiddenValues(pid);
  const hits = priceAlerts(pid).filter(
    (h) => !hidden([h.label, h.title, amount(h.current, h.currency), amount(h.previous, h.currency)].join(" ")),
  );
  const hit = hits[0];
  const stamp = strategyStamp(pid);
  if (hit) {
    const change = correction(hit, hits, loadProject(pid), cid);
    const detail = L(
      "« " +
        hit.label +
        " » mentionne " +
        amount(hit.previous, hit.currency) +
        ". Le tarif actuel de « " +
        hit.title +
        " » est de " +
        amount(hit.current, hit.currency) +
        ".",
      "“" +
        hit.label +
        "” mentions " +
        amount(hit.previous, hit.currency) +
        ". The current price of “" +
        hit.title +
        "” is " +
        amount(hit.current, hit.currency) +
        ".",
    );
    return {
      card: {
        kind: "price",
        title: change
          ? L("Un ancien tarif dans un brouillon", "An old price in a draft")
          : L("Un montant à vérifier", "Check this amount"),
        key: hash([pid, cid, stamp, hit, change]),
        detail: hit.linked
          ? detail
          : detail + L(" Le lien avec le produit reste à confirmer.", " Check whether it refers to the same product."),
        ...(!change
          ? {
              prompt: L(
                "Compare le premier ancien tarif signalé aux supports concernés. Montre les écarts et propose une correction sans rien modifier.",
                "Check the first price alert and propose a correction without changing anything.",
              ),
            }
          : {}),
      },
      edits: change ? [change.edit] : undefined,
    };
  }
  const cal = readCalendar(pid);
  if (cal) {
    const pending = cal.entries.filter((x) => x.mode === "manuel" && x.status === "a_publier").sort((a, b) => a.at - b.at);
    const due = pending.filter((x) => x.at <= Date.now());
    if (due.length || cal.missing > 0) {
      return {
        card: {
          kind: "calendar",
          key: hash([pid, cid, stamp, cal.updatedAt, due.map((x) => x.id), cal.missing]),
          title: due.length
            ? L("Des créneaux sont passés", "Past time slots")
            : L("Ton calendrier a des places libres", "Your calendar has gaps"),
          detail: due.length
            ? L(
                `${due.length} créneau(x) passé(s) sans confirmation de publication. Vérifie les envois avant de les déplacer.`,
                `${due.length} past slots without publication confirmation. Check them before rescheduling.`,
              )
            : L(
                `Il manque ${cal.missing} publication(s) pour remplir le calendrier.`,
                `${cal.missing} posts are missing from your schedule.`,
              ),
          prompt: due.length
            ? L(
                "Relis mon calendrier et propose de nouvelles dates pour les créneaux passés. Attends ma confirmation.",
                "Review overdue items and suggest new dates. Wait for confirmation.",
              )
            : L(
                "Regarde les places libres dans mon calendrier et propose des sujets adaptés à ma marque, sans publier.",
                "Review the open calendar slots and suggest topics for my brand. Do not publish.",
              ),
        },
      };
    }
  }
  const check = checks(pid).sort((a, b) => b.at - a.at)[0];
  if (check)
    return {
      card: {
        kind: "review",
        key: hash([pid, cid, stamp, check.reviewId]),
        title: L(check.fr + " à vérifier", "Review " + check.en),
        detail: L(
          "Le projet a évolué. Ce contenu pourrait encore reprendre une ancienne information.",
          "The project changed. This content might still use older information.",
        ),
        prompt: L(
          "Vérifie la cohérence de la rubrique « " +
            check.fr +
            " » avec les derniers changements. Signale les écarts précis sans rien modifier.",
          "Check " + check.en + " for discrepancies with recent changes, without editing anything.",
        ),
      },
    };
  const result = measurements(pid).comparison;
  if (
    result &&
    result.top.id !== result.other.id &&
    !hidden([result.top.title, result.other.title, result.top.angle, result.other.angle].join(" "))
  ) {
    const top = result.top,
      other = result.other;
    const labels: Record<string, string> = {
      views: "vues",
      clicks: "clics",
      impressions: "impressions",
      reach: "comptes atteints",
      interactions: "interactions",
      likes: "mentions J’aime",
      comments: "commentaires",
      shares: "partages",
      saves: "enregistrements",
      engagement: "engagement",
    };
    return {
      card: {
        kind: "performance",
        key: hash([pid, cid, stamp, top.id, other.id, top.metric, top.value, other.value]),
        title: L("Une idée à tester sur " + top.network, "An idea to test on " + top.network),
        detail: L(
          "« " +
            top.title +
            " » a obtenu " +
            top.value +
            " " +
            labels[top.metric] +
            ", contre " +
            other.value +
            " pour « " +
            other.title +
            " ». Ce sont des volumes bruts.",
          "“" +
            top.title +
            "” recorded " +
            top.value +
            " " +
            top.metric +
            " compared with " +
            other.value +
            " for “" +
            other.title +
            "”. These are raw counts.",
        ),
        prompt: L(
          "Compare les publications à l’origine de cette suggestion, indique ce qui reste incertain et propose un test éditorial sans publier.",
          "Compare these posts and suggest an editorial experiment without publishing.",
        ),
      },
    };
  }
}
export function candidate(pid: string, cid: string) {
  return readSnapshot(() => pick(pid, cid));
}
export function initiativeFor(cid: string, pid: string | null, r: SynaRun | null): Suggestion | undefined {
  if (
    !pid ||
    activeRun(cid) ||
    (r && ["waiting_user", "failed", "cancelled"].includes(r.status)) ||
    propositionOuverte(cid, pid)?.ouverte
  )
    return;
  const user = one(
    "SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='user' ORDER BY seq DESC LIMIT 1",
    cid,
  );
  if (json<any>(user?.content_json, {}).discussion) return;
  const selected = candidate(pid, cid);
  if (!selected) return;
  const seen = one(
    "SELECT 1 FROM syna_messages WHERE conversation_id=? AND role='event' AND json_extract(content_json,'$.kind')='initiative_hidden' AND json_extract(content_json,'$.key')=? LIMIT 1",
    cid,
    selected.card.key,
  );
  return seen ? undefined : selected;
}
