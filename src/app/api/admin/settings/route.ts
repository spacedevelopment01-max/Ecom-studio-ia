import { isPriceKey, SEARCH_TOOLS } from "@/lib/ai/price-catalogue";
import { currentAstraSettings } from "@/lib/ai/astra";
import { REQUIRED_LOGO_MODEL, REQUIRED_LOGO_PROVIDER } from "@/lib/ai/logo-policy";
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { HttpError, requireAdmin } from "@/lib/auth";
import { getSetting, setSetting, setJsonSetting, getJsonSetting } from "@/lib/settings";
import { paymentMode } from "@/lib/payments";
import { PROVIDER_IDS, DEFAULT_ROUTES, TASKS, priceFor, priceValid, type TaskId } from "@/lib/ai/config";
import { SINA_AGENT_SETTING } from "@/lib/syna-agent/models";
import { effortValues, modelStatus, textModel } from "@/lib/ai/text-models";
import { mediaModel } from "@/lib/ai/media-models";
import { incompatibility, MEDIA_USAGES, mediaPrimary, mediaStatus, priceUnitFits, USAGE_INFO, usageNeed, usagePrimary, usageSettings, imagesQuiLAppellent, type UsageSetting } from "@/lib/ai/media-routing";
import { L } from "@/lib/i18n-server";
import { ALIBABA_ENDPOINT_RE } from "@/lib/ai/alibaba";
import { REQUIRED_SOCIAL_IMAGE_PROVIDER } from "@/lib/ai/social-image-policy";
import { REGLAGE_PLAFOND_DE_CREATION } from "@/lib/ai/site-cap";

const pos = z.number().positive().finite();
/** Un tarif incomplet serait compté 0 € : chaque champ de coût doit être un nombre positif. */
const PriceSchema = z.discriminatedUnion("unit", [
  z.object({ unit: z.literal("tokens"), inputPerM: pos, outputPerM: pos, imageInputPerM: pos.optional(), imageOutputPerM: pos.optional(), cachedInputPerM: pos.optional(), audioInputPerM: pos.optional(), audioOutputPerM: pos.optional() }),
  z.object({ unit: z.literal("image"), perImage: pos, perImage2K: pos.optional(), perInputImage: pos.optional(), perReferenceMP: pos.optional(), inputPerM: pos.optional(), imageInputPerM: pos.optional(), outputPerM: pos.optional() }),
  z.object({ unit: z.literal("video_second"), perSecond: pos, outputPerM: pos.optional(), draftPerSecond: pos.optional() }),
  z.object({ unit: z.literal("call"), perCall: pos }),
]);

// Réglages SMTP (serveur, identifiant, mot de passe, expéditeur) : chiffrés comme les clés, jamais renvoyés en clair.
const SECRET_KEYS = /apiKey$|clientSecret$|secretKey$|webhookSecret$|^smtp\.(host|user|password|from)$/;
const ALLOWED = /^(provider\.alibaba\.(region|endpoint|workspace)|provider\.vertex\.project|oauth\.(meta|tiktok|youtube|pinterest|canva|shopify)\.(clientId|clientSecret)|stripe\.(secretKey|webhookSecret)|smtp\.(host|port|user|password|from)|app\.url|meta\.graphVersion|shopify\.apiVersion|suivi\.(assistante|demandes|envoiGeste|studioPhoto|ficheGoogle|devis|carnet|brasDroit|journee|pointDuMois))$/;

/** Réglages d'administration. Les secrets sont chiffrés et jamais renvoyés en clair. */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const b = await body(
    req,
    z.object({
      set: z.array(z.object({ key: z.string(), value: z.string().nullable() })).optional(),
      route: z.object({ task: z.string(), provider: z.enum(["anthropic", "openai", "google", "fal", "alibaba", "vertex", "kling", "byteplus", "runware", "bfl"]), model: z.string().min(2).max(120), effort: z.string().max(20).optional() }).optional(),
      // Routage des modèles de texte : manuel (défaut, routage actuel inchangé) ou automatique multifournisseur.
      routingMode: z.enum(["manual", "auto"]).optional(),
      // Effort des moments forts de SINA par un message dans la conversation (fonction en essai d'Anthropic) : s'éteint ici.
      effortParMessage: z.boolean().optional(),
      sinaOpenAIAgents: z.boolean().optional(),
      // Plafond fixe d'une création, en euros (null : la limite est le budget du forfait du client).
      plafondDeCreation: z.number().min(1).max(500).nullable().optional(),
      pinTask: z.object({ task: z.string(), pinned: z.boolean() }).optional(),
      // Routage multimédia (images, vidéos) : mode, principal, secours, confirmation et activation des modèles.
      mediaMode: z.object({ kind: z.enum(["image", "video"]), mode: z.enum(["manual", "auto"]) }).optional(),
      mediaPrimary: z.object({ kind: z.enum(["image", "video"]), key: z.string().max(160) }).optional(),
      mediaBackup: z.object({ kind: z.enum(["image", "video"]), key: z.string().max(160).nullable() }).optional(),
      mediaModel: z.object({ key: z.string().max(160), enabled: z.boolean().optional(), confirm: z.boolean().optional() }).optional(),
      // Réglage d'un USAGE (logos, images produit…) : principal (null = suivre le réglage général), secours (null =
      // aucun), mode, retour au réglage général, coupure (retouches produit).
      mediaUsage: z
        .object({
          usage: z.enum(MEDIA_USAGES),
          mode: z.enum(["manual", "auto"]).optional(),
          primary: z.string().max(160).nullable().optional(),
          backup: z.string().max(160).nullable().optional(),
          inheritBackup: z.boolean().optional(),
          off: z.boolean().optional(),
          reset: z.boolean().optional(),
        })
        .optional(),
      textModel: z.object({ key: z.string().regex(/^(anthropic|openai|google):[\w.-]+$/), enabled: z.boolean().optional(), confirm: z.boolean().optional() }).optional(),
      price: z.object({ key: z.string().refine(isPriceKey, { error: () => L("Le modèle doit s'écrire « service:modèle ».", "The model must be written \"service:model\".") }), value: PriceSchema.nullable() }).optional(),
      pricesChecked: z.literal(true).optional(),
      usdToEur: z.number().min(0.3).max(3).optional(),
      // Coefficient au moins égal à 1 : l'enveloppe ne peut pas être débitée moins que le coût réel.
      markup: z.number().min(1).max(5).optional(),
    }),
  );
  for (const s of b.set ?? []) {
    const credential = PROVIDER_IDS.some(id => s.key === `provider.${id}.apiKey` || s.key === `provider.${id}.disabled`);
    if (!credential && !ALLOWED.test(s.key)) throw new HttpError(400, L(`Réglage non autorisé : ${s.key}`, `Setting not allowed: ${s.key}`));
    if (s.key === "smtp.port" && s.value && !/^\d{2,5}$/.test(s.value.trim())) throw new HttpError(400, L("Le numéro de port de l'envoi d'e-mails n'est pas correct (en général 587 ou 465).", "The e-mail sending port isn't correct (usually 587 or 465)."));
    if (s.key === "smtp.from" && s.value && !/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$|^[^<>]*<[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+>$/.test(s.value.trim())) throw new HttpError(400, L("L'adresse d'expédition n'est pas correcte (exemple : studio@exemple.fr ou Studio <studio@exemple.fr>).", "The sender address isn't correct (example: studio@example.com or Studio <studio@example.com>)."));
    // Sans « https:// », les liens des e-mails et les retours de connexion partaient vers une adresse qui ne s'ouvre pas.
    if (s.key === "app.url" && s.value?.trim() && !(/^https?:\/\//i.test(s.value.trim()) && URL.canParse(s.value.trim()))) throw new HttpError(400, L("L'adresse du Studio doit être complète, par exemple https://studio.exemple.fr.", "The Studio address must be complete, for example https://studio.example.com."));
    if (s.key === "provider.alibaba.region" && s.value && !["intl", "us", "cn", "eu"].includes(s.value)) throw new HttpError(400, L("Région inconnue.", "Unknown region."));
    // Adresse personnalisée : HTTPS vers un domaine Alibaba Cloud seulement (jamais une autre destination).
    if (s.key === "provider.alibaba.endpoint" && s.value && !ALIBABA_ENDPOINT_RE.test(s.value.trim())) throw new HttpError(400, L("L'adresse n'est pas correcte : elle doit être de la forme https://…aliyuncs.com (exemple : https://dashscope-intl.aliyuncs.com/api/v1).", "The address isn't correct: it must look like https://…aliyuncs.com (example: https://dashscope-intl.aliyuncs.com/api/v1)."));
    if (s.key === "provider.vertex.project" && s.value && !/^[a-z][a-z0-9-]{4,62}$/.test(s.value.trim())) throw new HttpError(400, L("Le nom du projet Google Cloud n'est pas correct.", "The Google Cloud project name isn't correct."));
    if (s.key === "provider.alibaba.workspace" && s.value && !/^[\w-]{1,80}$/.test(s.value.trim())) throw new HttpError(400, L("Le nom de l'espace de travail n'est pas correct.", "The workspace name isn't correct."));
    // Région ou adresse changée : la connexion doit être testée à nouveau.
    if (/^provider\.alibaba\.(region|endpoint|apiKey|workspace)$/.test(s.key)) setSetting("provider.alibaba.lastTest", null);
    const avant = getSetting(s.key), mode = paymentMode();
    setSetting(s.key, s.value?.trim() ?? null, SECRET_KEYS.test(s.key));
    // « Actif et vérifié » vaut pour ce code de signature et ce mode (essai ou réel). Avec un autre, les paiements restaient ouverts sans preuve que Stripe sait prévenir le Studio.
    if ((s.key === "stripe.webhookSecret" && getSetting(s.key) !== avant) || paymentMode() !== mode) setSetting("stripe.verifiedAt", null);
  }
  if (b.route) {
    if (!(b.route.task in DEFAULT_ROUTES)) throw new HttpError(400, L("Tâche inconnue.", "Unknown task."));
    // Tâche de texte : modèle du catalogue uniquement, effort parmi les valeurs acceptées par CE modèle.
    if (TASKS[b.route.task as TaskId].kind === "llm") {
      const m = textModel(b.route.provider, b.route.model);
      if (!m) throw new HttpError(400, L(`Le Studio ne connaît pas ce modèle de texte : ${b.route.provider}:${b.route.model}. Choisissez-en un dans la liste.`, `The Studio doesn't know this text model: ${b.route.provider}:${b.route.model}. Choose one from the list.`));
      if (b.route.effort && !effortValues(m.provider, m.model).includes(b.route.effort)) throw new HttpError(400, L(`${m.label} n'accepte pas le niveau de réflexion « ${b.route.effort} ».`, `${m.label} doesn't accept the "${b.route.effort}" thinking level.`));
      // Modèle non confirmé ou sans tarif : chaque appel échouerait — refusé ici plutôt qu'une tâche cassée.
      const st = modelStatus(m);
      if (!st.usable) throw new HttpError(400, L(`${m.label} n'est pas utilisable : ${st.reasons.join(", ")}.`, `${m.label} isn't usable: ${st.reasons.join(", ")}.`));
    } else {
      if (b.route.effort) throw new HttpError(400, L("Les modèles d'image et de vidéo n'ont pas de réglage d'effort.", "Image and video models have no effort setting."));
      // Image / vidéo : seulement un modèle du catalogue, du bon type, confirmé et tarifé (mêmes garde-fous que la
      // page « Images & Vidéos ») — jamais un nom libre qui contournerait le verrou.
      const mm = mediaModel(b.route.provider, b.route.model);
      const kind = b.route.task === "video_generation" ? "video" : "image";
      if (!mm || mm.kind !== kind) throw new HttpError(400, L(`Le Studio ne connaît pas ce modèle ${kind === "video" ? "vidéo" : "d'image"} : ${b.route.provider}:${b.route.model}.`, `The Studio doesn't know this ${kind === "video" ? "video" : "image"} model: ${b.route.provider}:${b.route.model}.`));
      const st = mediaStatus(mm);
      if (!st.usable) throw new HttpError(400, L(`${mm.label} n'est pas utilisable : ${st.reasons.join(", ")}.`, `${mm.label} isn't usable: ${st.reasons.join(", ")}.`));
    }
    const routes = getJsonSetting<Record<string, unknown>>("ai.routes", {});
    routes[b.route.task as TaskId] = { provider: b.route.provider, model: b.route.model, ...(b.route.effort ? { effort: b.route.effort } : {}) };
    setJsonSetting("ai.routes", routes);
  }
  if (b.price) {
    // Unité de tarif cohérente avec le modèle (sinon coût maximal faux, jusqu'à 0 €).
    if (b.price.value) {
      const [prov, ...rest] = b.price.key.split(":");
      const mm = mediaModel(prov, rest.join(":"));
      if (mm && !priceUnitFits(mm, b.price.value.unit)) throw new HttpError(400, L(`Ce tarif n'est pas du bon type pour ${mm.label} : ${mm.kind === "video" ? "il se compte à la seconde" : mm.provider === "openai" ? "il se compte à la longueur ou à l'image" : "il se compte à l'image"}.`, `This price isn't the right type for ${mm.label}: ${mm.kind === "video" ? "it is counted per second" : mm.provider === "openai" ? "it is counted by length or per image" : "it is counted per image"}.`));
      if (SEARCH_TOOLS.includes(b.price.key) && b.price.value.unit !== "call") throw new HttpError(400, L("La recherche web se paie par appel.", "Web search is priced per call."));
      if (b.price.value.unit === "call" && !SEARCH_TOOLS.includes(b.price.key)) throw new HttpError(400, L("Le tarif à l'appel est réservé à la recherche web (openai:web_search, anthropic:web_search).", "Per-call pricing is reserved for web search (openai:web_search, anthropic:web_search)."));
      if (!mm && textModel(prov, rest.join(":")) && b.price.value.unit !== "tokens") throw new HttpError(400, L("Un modèle de texte se paie à la longueur des textes.", "A text model is paid by text length."));
    }
    const prices = currentAstraSettings(getJsonSetting<Record<string, unknown>>("ai.prices", {}));
    if (b.price.value === null) delete prices[b.price.key];
    else prices[b.price.key] = b.price.value;
    setJsonSetting("ai.prices", prices);
  }
  if (b.routingMode) setSetting("ai.routing.mode", b.routingMode);
  if (b.sinaOpenAIAgents !== undefined) setJsonSetting(SINA_AGENT_SETTING, b.sinaOpenAIAgents);
  if (b.plafondDeCreation !== undefined) setJsonSetting(REGLAGE_PLAFOND_DE_CREATION, b.plafondDeCreation);
  if (b.effortParMessage !== undefined) setJsonSetting("sina.effortParMessage", b.effortParMessage);
  if (b.pinTask) {
    if (!(b.pinTask.task in DEFAULT_ROUTES)) throw new HttpError(400, L("Tâche inconnue.", "Unknown task."));
    const pinned = new Set(getJsonSetting<string[]>("ai.routing.pinned", []));
    if (b.pinTask.pinned) pinned.add(b.pinTask.task);
    else pinned.delete(b.pinTask.task);
    setJsonSetting("ai.routing.pinned", [...pinned]);
  }
  if (b.textModel) {
    const [provider, ...rest] = b.textModel.key.split(":");
    const m = textModel(provider, rest.join(":"));
    if (!m) throw new HttpError(400, L("Modèle inconnu du catalogue.", "Model not in the catalog."));
    const all = currentAstraSettings(getJsonSetting<Record<string, { enabled?: boolean; confirmedAt?: number }>>("ai.textModels", {}));
    const cur = { ...(all[b.textModel.key] ?? {}) };
    if (b.textModel.enabled !== undefined) cur.enabled = b.textModel.enabled;
    if (b.textModel.confirm === true) {
      // Confirmation possible seulement avec un tarif valide : sans tarif, le coût maximal ne serait pas borné.
      const p = priceFor(m.provider, m.model);
      if (!p || !priceValid(p) || p.unit !== "tokens") throw new HttpError(400, L(`Enregistrez d'abord le tarif officiel de ${m.label}.`, `First save the official price of ${m.label}.`));
      cur.confirmedAt = Date.now();
    } else if (b.textModel.confirm === false) delete cur.confirmedAt;
    all[b.textModel.key] = cur;
    setJsonSetting("ai.textModels", all);
  }
  const mediaOf = (key: string, kind?: string) => {
    const [provider, ...rest] = key.split(":");
    const m = mediaModel(provider, rest.join(":"));
    if (m?.shutdown && Date.parse(m.shutdown) <= Date.now()) throw new HttpError(400, L("Ce modèle n'existe plus chez son service d'IA.", "This model no longer exists at its AI service."));
    if (!m || (kind && m.kind !== kind)) throw new HttpError(400, L("Modèle image ou vidéo inconnu du catalogue.", "Image or video model not in the catalog."));
    return m;
  };
  /** Un modèle qui servira vraiment : une image choisie ailleurs que chez OpenAI ne serait jamais suivie (`routeMedia`). */
  const servira = (m: ReturnType<typeof mediaOf>) => { if (m.kind === "image" && m.provider !== REQUIRED_SOCIAL_IMAGE_PROVIDER) throw new HttpError(400, L(`Toutes les images de SINA sont faites par OpenAI : ${m.label} n'y servirait jamais. Rien n'a changé.`, `All of SINA's images are made by OpenAI: ${m.label} would never be used. Nothing changed.`)); return m; };
  if (b.mediaMode) {
    const modes = getJsonSetting<Record<string, string>>("ai.media.mode", {});
    modes[b.mediaMode.kind] = b.mediaMode.mode;
    setJsonSetting("ai.media.mode", modes);
  }
  if (b.mediaPrimary) {
    const m = servira(mediaOf(b.mediaPrimary.key, b.mediaPrimary.kind));
    // Un principal doit être appelable : adaptateur réel, tarif connu et informations confirmées (coût borné).
    const st = mediaStatus(m);
    if (!m.adapter || !st.confirmed || st.reasons.some((r) => /tarif|price/i.test(r))) throw new HttpError(400, L(`${m.label} ne peut pas être principal : ${st.reasons.join(", ")}.`, `${m.label} can't be primary: ${st.reasons.join(", ")}.`));
    const routes = getJsonSetting<Record<string, unknown>>("ai.routes", {});
    routes[b.mediaPrimary.kind === "image" ? "image_generation" : "video_generation"] = { provider: m.provider, model: m.model };
    setJsonSetting("ai.routes", routes);
  }
  if (b.mediaBackup) {
    const backups = getJsonSetting<Record<string, string | null>>("ai.media.backup", {});
    if (b.mediaBackup.key === null) delete backups[b.mediaBackup.kind];
    else {
      const m = servira(mediaOf(b.mediaBackup.key, b.mediaBackup.kind));
      const st = mediaStatus(m);
      const p = mediaPrimary(b.mediaBackup.kind);
      if (`${p.provider}:${p.model}` === b.mediaBackup.key) throw new HttpError(400, L("Le secours doit être différent du principal.", "The backup must differ from the primary."));
      // Secours couvert : tarif connu et confirmé (sa propre réservation borne son coût avant l'envoi).
      if (!m.adapter || !st.confirmed || st.reasons.some((r) => /tarif|price/i.test(r))) throw new HttpError(400, L(`${m.label} ne peut pas servir de secours : ${st.reasons.join(", ")}.`, `${m.label} can't be a backup: ${st.reasons.join(", ")}.`));
      backups[b.mediaBackup.kind] = b.mediaBackup.key;
    }
    setJsonSetting("ai.media.backup", backups);
  }
  if (b.mediaUsage) {
    const u = b.mediaUsage.usage;
    if (u === "logo" && ((b.mediaUsage.primary && b.mediaUsage.primary !== `${REQUIRED_LOGO_PROVIDER}:${REQUIRED_LOGO_MODEL}`) || b.mediaUsage.backup || b.mediaUsage.mode === "auto")) throw new HttpError(400, L("Le dessin des logos utilise exclusivement le modèle imposé, sans secours ni sélection automatique.", "Logo drawing only uses the required model, with no backup and no automatic choice."));
    // Ce que ces usages ne suivent jamais se refuse : « enregistré » était dit, et la liste revenait à l'ancienne valeur.
    if (u === "logo" && (b.mediaUsage.primary === null || b.mediaUsage.inheritBackup)) throw new HttpError(400, L("Le modèle des logos est imposé : il ne suit pas le réglage général. Rien n'a changé.", "The logo model is required: it doesn't follow the general setting. Nothing changed."));
    if (u === "social_image" && b.mediaUsage.mode === "auto") throw new HttpError(400, L("Les images des publications sont toujours faites par OpenAI, sans choix automatique. Rien n'a changé.", "Post images are always made by OpenAI, with no automatic choice. Nothing changed."));
    const info = USAGE_INFO[u];
    const settings = usageSettings();
    const cur: UsageSetting = { ...(settings[u] ?? {}) };
    // Modèle appelable pour CET usage : adaptateur réel, tarif connu et confirmé, capacités suffisantes.
    const callable = (key: string, role: string) => {
      const m = servira(mediaOf(key, info.kind));
      const st = mediaStatus(m);
      if (!m.adapter || !st.confirmed || st.reasons.some((r) => /tarif|price/i.test(r))) throw new HttpError(400, L(`${m.label} ne peut pas être ${role} : ${st.reasons.join(", ")}.`, `${m.label} can't be ${role}: ${st.reasons.join(", ")}.`));
      const why = incompatibility(m, usageNeed(u));
      if (why) throw new HttpError(400, L(`${m.label} ne convient pas à « ${info.label.fr} » : ${why}.`, `${m.label} doesn't fit "${info.label.en}": ${why}.`));
      return m;
    };
    if (b.mediaUsage.reset) delete settings[u];
    else {
      if (b.mediaUsage.mode) cur.mode = b.mediaUsage.mode;
      if (b.mediaUsage.primary !== undefined) {
        if (b.mediaUsage.primary === null) delete cur.primary;
        else {
          callable(b.mediaUsage.primary, L("principal", "primary"));
          cur.primary = b.mediaUsage.primary;
        }
      }
      if (b.mediaUsage.inheritBackup) delete cur.backup;
      else if (b.mediaUsage.backup !== undefined) {
        if (b.mediaUsage.backup === null) cur.backup = null;
        else {
          const m = callable(b.mediaUsage.backup, L("secours", "backup"));
          // Secours couvert : utilisable (clé active, tarif valide), distinct du principal de l'usage.
          if (!mediaStatus(m).usable) throw new HttpError(400, L(`${m.label} ne peut pas servir de secours : ${mediaStatus(m).reasons.join(", ")}.`, `${m.label} can't be a backup: ${mediaStatus(m).reasons.join(", ")}.`));
          const p = cur.primary ?? (() => { const x = usagePrimary(u); return `${x.provider}:${x.model}`; })();
          if (p === b.mediaUsage.backup) throw new HttpError(400, L("Le secours doit être différent du principal.", "The backup must differ from the primary."));
          cur.backup = b.mediaUsage.backup;
        }
      }
      if (b.mediaUsage.off !== undefined) {
        if (b.mediaUsage.off && !info.canBeOff) throw new HttpError(400, L("Cet usage ne peut pas être coupé.", "This usage can't be turned off."));
        if (b.mediaUsage.off) cur.off = true;
        else delete cur.off;
      }
      settings[u] = cur;
    }
    setJsonSetting("ai.media.usage", settings);
  }
  if (b.mediaModel) {
    const m = mediaOf(b.mediaModel.key);
    // En manuel, une image appelle son modèle même désactivé : le dire, au lieu d'annoncer « désactivé » pour rien.
    const encore = b.mediaModel.enabled === false ? imagesQuiLAppellent(b.mediaModel.key) : [];
    if (encore.length) throw new HttpError(409, L(`${m.label} sert encore à : ${encore.map((x) => USAGE_INFO[x].label.fr).join(", ")}. Choisissez-y d'abord un autre modèle, puis désactivez-le. Rien n'a changé.`, `${m.label} is still used for: ${encore.map((x) => USAGE_INFO[x].label.en).join(", ")}. First choose another model there, then disable it. Nothing changed.`));
    const all = getJsonSetting<Record<string, { enabled?: boolean; confirmedAt?: number }>>("ai.media.models", {});
    const cur = { ...(all[b.mediaModel.key] ?? {}) };
    if (b.mediaModel.enabled !== undefined) cur.enabled = b.mediaModel.enabled;
    if (b.mediaModel.confirm === true) {
      const p = priceFor(m.provider, m.model);
      if (!p || !priceValid(p)) throw new HttpError(400, L(`Enregistrez d'abord le tarif officiel de ${m.label} (« Tarifs des fournisseurs »).`, `First enter the official price of ${m.label} ("Provider prices").`));
      cur.confirmedAt = Date.now();
    } else if (b.mediaModel.confirm === false) delete cur.confirmedAt;
    all[b.mediaModel.key] = cur;
    setJsonSetting("ai.media.models", all);
  }
  if (b.pricesChecked) setSetting("ai.prices.checkedAt", String(Date.now()));
  if (b.usdToEur) setJsonSetting("billing.usdToEur", b.usdToEur);
  if (b.markup) setJsonSetting("billing.markup", b.markup);
  return ok();
});
