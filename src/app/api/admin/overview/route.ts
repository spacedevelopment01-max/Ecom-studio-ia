import { ALERTE_DU_PLAFOND, committedSiteMicro, plafondDeCreation } from "@/lib/ai/site-cap";
import { MEDIA_MODELS } from "@/lib/ai/media-models";
import { shutDown } from "@/lib/ai/media-routing";
import { currentAstraSettings } from "@/lib/ai/astra";
import { etatEffortParMessage } from "@/lib/ai/llm";
import { all, one } from "@/lib/db";
import { handle, ok } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { DEFAULT_PRICES, DEFAULT_ROUTES, PRICE_REVIEW_DAYS, PROVIDERS, TASKS, isGatewayKey, providerKey, routeFor, priceFor, pricesCheckedAt, usdToEur, type ProviderId, type TaskId } from "@/lib/ai/config";
import { mask } from "@/lib/secrets";
import { balance, getSubscription, EUR } from "@/lib/billing";
import { getSetting, getJsonSetting, appUrl } from "@/lib/settings";
import { L } from "@/lib/i18n-server";
import { PROVIDER_INFO, providerConfig, redirectUri, type ProviderKey } from "@/lib/social/oauth";
import { paymentsLive, stripeKeys } from "@/lib/payments";
import { mailConfigured } from "@/lib/mail";
import { textRoutingOverview } from "@/lib/ai/text-routing-admin";
import { alibabaReadiness, mediaRoutingOverview, mediaUsageOverview } from "@/lib/ai/media-routing-admin";
import { coutParEtape, memoireReprise } from "@/lib/ai/memoire";
import { deferredOn } from "@/lib/syna-agent/brand-chain";
import { performanceByService } from "@/lib/syna-agent/performance";
import { coutParTravail } from "@/lib/syna-agent/travaux";
import { sinaConversationStatus } from "@/lib/syna-agent/diagnostic";
import { modelesDuStudio, sansTarif } from "@/lib/ai/modeles-du-studio";

export const GET = handle(async () => {
  await requireAdmin();
  const customPrices = currentAstraSettings(getJsonSetting<Record<string, unknown>>("ai.prices", {}));
  const prices: Record<string, unknown> = { ...DEFAULT_PRICES, ...customPrices };
  for (const m of MEDIA_MODELS) {
    const key = `${m.provider}:${m.model}`;
    if (shutDown(m)) delete prices[key];
    else if (!prices[key]) prices[key] = null;
  }
  const since = Date.now() - 30 * 86400_000;
  const users = all<any>("SELECT id, email, name, role, created_at FROM users ORDER BY created_at DESC LIMIT 200").map((u) => {
    const b = balance(u.id);
    const s = getSubscription(u.id);
    return { ...u, subscription: s.status, stores: s.stores, projects: one<{ n: number }>("SELECT COUNT(*) n FROM projects WHERE user_id = ?", u.id)!.n, availableEur: b.available / EUR, usedPct: b.usedPct };
  });
  const usage = all<any>("SELECT provider, model, unit, COUNT(*) calls, SUM(input_units) inp, SUM(output_units) out, SUM(quantity) q, SUM(cost) cost, SUM(billed) billed, MAX(estimated) est FROM usage_events WHERE created_at >= ? GROUP BY provider, model, unit ORDER BY cost DESC", since).map((r) => ({ ...r, costEur: r.cost / EUR, billedEur: r.billed / EUR }));
  const revenue = all<any>("SELECT kind, SUM(amount_cents - refunded_cents) cents, COUNT(*) n FROM payments WHERE created_at >= ? GROUP BY kind", since);
  // Les tâches ne suffisaient pas : la conversation, les angles, les logos ou la voix ont leur propre modèle (23 décembre 2026).
  const modelesSansTarif = sansTarif(await modelesDuStudio());
  const hb = one<{ beat_at: number; info: string }>("SELECT beat_at, info FROM worker_heartbeat ORDER BY beat_at DESC LIMIT 1");
  return ok({
    appUrl: appUrl(),
    sinaConversation: sinaConversationStatus(),
    siteBudget: {
      cap: plafondDeCreation(), alerte: ALERTE_DU_PLAFOND,
      projects: all<{ cid: string; pid: string | null; name: string | null }>(`SELECT c.id cid, c.project_id pid, p.name
        FROM agent_conversations c LEFT JOIN projects p ON p.id=c.project_id
        WHERE json_extract(c.state_json,'$.parcours.siteFirst')=1
          AND json_extract(c.state_json,'$.parcours.delivery') IS NULL
        ORDER BY c.updated_at DESC LIMIT 10`).map((scope) => ({
          id: scope.cid, name: scope.name, spent: committedSiteMicro(scope),
        })),
    },
    providers: (Object.keys(PROVIDERS) as ProviderId[]).map((p) => ({ id: p, ...PROVIDERS[p], keyMasked: isGatewayKey(providerKey(p)) ? L("fournie par l'hébergement", "provided by the hosting") : mask(providerKey(p)), configured: !!providerKey(p), disabled: getSetting(`provider.${p}.disabled`) === "1" })),
    tasks: (Object.keys(TASKS) as TaskId[]).map((t) => ({ id: t, ...TASKS[t], route: routeFor(t), defaultRoute: DEFAULT_ROUTES[t], price: priceFor(routeFor(t).provider, routeFor(t).model) })),
    prices,
    usdToEur: usdToEur(),
    pricing: {
      custom: Object.keys(customPrices),
      checkedAt: pricesCheckedAt(),
      reviewDays: PRICE_REVIEW_DAYS,
      // Modèles sans tarif valide, parmi tous ceux dont le Studio se sert : ce qui s'en sert est refusé.
      missing: modelesSansTarif.map((m) => ({ task: `${m.provider}:${m.model}`, label: m.sert.map((x) => L(x[0], x[1])).join(", "), key: `${m.provider}:${m.model}` })),
    },
    markup: getJsonSetting<number>("billing.markup", 1),
    textRouting: textRoutingOverview(),
    mediaRouting: mediaRoutingOverview(),
    mediaUsages: mediaUsageOverview(),
    vertexProject: getSetting("provider.vertex.project")?.trim() || "",
    alibaba: alibabaReadiness(),
    oauth: (Object.keys(PROVIDER_INFO) as ProviderKey[]).map((k) => ({ key: k, label: PROVIDER_INFO[k].label, configured: providerConfig(k).configured, secretConfigured: !!providerConfig(k).clientSecret, clientIdMasked: mask(providerConfig(k).clientId), redirectUri: redirectUri(k), needs: PROVIDER_INFO[k].needs, docs: PROVIDER_INFO[k].docs })),
    stripe: { secretMasked: mask(stripeKeys().secret), webhookConfigured: !!stripeKeys().webhookSecret, verifiedAt: getSetting("stripe.verifiedAt"), live: paymentsLive(), webhookUrl: `${appUrl()}/api/stripe/webhook` },
    // SMTP : valeurs masquées uniquement (le port n'est pas un secret).
    smtp: { configured: mailConfigured(), hostMasked: mask(getSetting("smtp.host")), port: getSetting("smtp.port") ?? "", userMasked: mask(getSetting("smtp.user")), passwordConfigured: !!getSetting("smtp.password"), fromMasked: mask(getSetting("smtp.from")) },
    users,
    usage,
    memoire: { ...memoireReprise(since), differe: deferredOn(), etapes: coutParEtape(since), effortParMessage: etatEffortParMessage() },
    travaux: coutParTravail(since),
    services: performanceByService(since),
    revenue,
    errors: all("SELECT id, scope, message, user_id, project_id, created_at FROM error_log ORDER BY created_at DESC LIMIT 60"),
    failedJobs: all("SELECT id, type, label, error, attempts, user_id, project_id, updated_at FROM jobs WHERE status = 'failed' ORDER BY updated_at DESC LIMIT 30"),
    queue: all("SELECT status, COUNT(*) n FROM jobs GROUP BY status"),
    worker: hb ? { lastBeat: hb.beat_at, info: JSON.parse(hb.info || "{}"), alive: Date.now() - hb.beat_at < 60_000 } : null,
  });
});
