import { L } from "@/lib/i18n-server";
import { canonicalJSON } from "../brain/hash";
import { assertContentAlignment } from "../marketing-strategy";
import { HttpError } from "../auth";
import { contentStrategy, withCommunicationStrategy, strategyContent, strategySelection } from "../strategy-consumption";
/**
 * NIVEAU 1 — PLANIFICATION (gratuite, aucune génération payante) : dates de publication (début, fin, jours de la
 * semaine, jours exclus, fuseau), 1 à 5 créneaux par jour, réseaux, répartition des piliers (thèmes prioritaires
 * renforcés, jamais le même pilier deux fois de suite quand c'est possible), formats natifs (répartition demandée),
 * texte local proposé pour chaque publication. Les publications sont enregistrées dans la table `posts` existante
 * (statut « planned » : aucun média encore), avec une clé stable (aucun doublon si la planification est relancée).
 */
import crypto from "node:crypto";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { all, id, now, one, run, tx } from "../db";
import type { Project } from "../projects";
import { verifiedFacts } from "../seo-v2/facts";
import { researchKeywords } from "../seo-v2/keywords";
import { sitePages } from "../seo-v2/pages";
import { adaptForPlatform, frequencyWarnings, nativeFormatFor, PLATFORM_SPECS, type Platform, type PostFormat } from "./platforms";
import { socialStrategy, type Pillar, type SocialStrategy } from "./strategy";
import { DU_SUJET, atomsFor, writeLocal, type Atom } from "./copy";
import { contentHash } from "./approval";
import { BANKS, roleAsPillar, rolesFor, weekdayOf, weekIndex, type Goal, type Role } from "./editorial";
import { remember as rememberUse, usedHooks, usesOf } from "./memory";
import { fold } from "../seo-v2/lang";
import { planOfProject } from "../plan-gates";
import { PLANS } from "../plans";
import { commercialCta } from "./creative-contract";

export type FormatKind = "image" | "carousel" | "video" | "text";
export type PlanRequest = {
  angleId?: import("../marketing-strategy").AngleId;
  startDate: string;
  endDate?: string | null;
  days?: number;
  perDay: number;
  weekdays?: number[];
  slots?: string[];
  timezone: string;
  platforms: { platform: Platform; connectionId?: string | null }[];
  /** « rotate » : chaque créneau sur un réseau, à tour de rôle ; « all » : chaque créneau sur tous les réseaux (adapté). */
  distribution?: "rotate" | "all";
  formatMix?: Partial<Record<FormatKind, number>>;
  priority?: string[];
  exclude?: string[];
  link?: string | null;
  approval?: "each" | "week" | "plan";
  lang?: "fr" | "en";
  /** « weekly » : structure éditoriale par jour de la semaine (Autopilot V2) ; sinon piliers en rotation (historique). */
  structure?: "weekly" | "pillars";
  goal?: Goal;
  /** Niveau de contenu commercial : 0 discret, 1 équilibré, 2 soutenu. */
  commercial?: 0 | 1 | 2;
  /** Produits ou prestations à mettre en avant en priorité (clés du catalogue ou noms). */
  focus?: string[];
  /** Une seule publication sur UN sujet choisi : le texte ne parle que de lui (posé par le serveur, `single.ts`). */
  matiere?: Atom[];
  /** Le sujet qui sert quand le thème choisi n'a pas de matière : mieux qu'un texte à compléter. */
  repli?: Atom[];
  /** Une seule publication dont le client a choisi le thème : c'est le sien, pas celui qui pèse le plus (posé par le serveur, `single.ts`). */
  theme?: string;
  /** Le ton voulu (« chaleureux, direct ») : gardé avec chaque publication, pour tout ce que l'IA écrira dessus. */
  ton?: string;
};

export const DEFAULT_SLOTS = ["11:30", "18:30", "08:30", "13:00", "21:00"];
const DAY = 86_400_000;

/** Dates de publication (AAAA-MM-JJ) : période, jours de la semaine retenus, jours exclus. */
export function publishingDates(r: Pick<PlanRequest, "startDate" | "endDate" | "days" | "weekdays" | "exclude">): string[] {
  const [y, m, d] = r.startDate.split("-").map(Number);
  const start = Date.UTC(y, m - 1, d);
  let end: number;
  if (r.endDate) {
    const [y2, m2, d2] = r.endDate.split("-").map(Number);
    end = Date.UTC(y2, m2 - 1, d2);
  } else end = start + (Math.max(1, r.days ?? 30) - 1) * DAY;
  if (end < start) throw new Error(L("la date de fin précède la date de début", "the end date is before the start date"));
  if ((end - start) / DAY > 366) throw new Error(L("période limitée à un an", "the period is limited to one year"));
  const week = new Set(r.weekdays?.length ? r.weekdays : [0, 1, 2, 3, 4, 5, 6]);
  const excluded = new Set(r.exclude ?? []);
  const out: string[] = [];
  for (let t = start; t <= end; t += DAY) {
    const ymd = new Date(t).toISOString().slice(0, 10);
    if (week.has(new Date(t).getUTCDay()) && !excluded.has(ymd)) out.push(ymd);
  }
  return out;
}

/** Instant (UTC, ms) d'une date et d'une heure dans le fuseau du client (heure d'été comprise). */
export const atZoned = (ymd: string, hhmm: string, tz: string) => fromZonedTime(`${ymd}T${hhmm}:00`, tz).getTime();

/** Suite pondérée (« smooth weighted round-robin ») : respecte les parts sans répétition inutile. */
export function weightedSequence<T>(items: { item: T; weight: number }[], n: number, avoidRepeat = true): T[] {
  const cur = items.map(() => 0);
  const total = items.reduce((s, x) => s + x.weight, 0);
  const out: T[] = [];
  for (let k = 0; k < n; k++) {
    items.forEach((x, i) => (cur[i] += x.weight));
    const order = items.map((_, i) => i).sort((a, b) => cur[b] - cur[a]);
    let pick = order[0];
    if (avoidRepeat && out.length && items.length > 1 && items[pick].item === out[out.length - 1]) pick = order[1];
    cur[pick] -= total;
    out.push(items[pick].item);
  }
  return out;
}

export type PlannedSlot = { ymd: string; time: string; at: number; slot: number; platform: Platform; connectionId: string | null; pillar: Pillar; format: PostFormat; groupId: string | null; role?: Role };

/** Grille du calendrier (sans texte) : dates × créneaux × réseaux, pilier et format de chaque publication. */
export function planSlots(req: PlanRequest, strategy: SocialStrategy): { slots: PlannedSlot[]; warnings: string[] } {
  const perDay = Math.max(1, Math.min(5, Math.round(req.perDay)));
  const times = (req.slots?.length ? req.slots : DEFAULT_SLOTS).slice(0, perDay);
  while (times.length < perDay) times.push(DEFAULT_SLOTS[times.length]);
  times.sort();
  const dates = publishingDates(req);
  const platforms = req.platforms.length ? req.platforms : [{ platform: "instagram" as Platform, connectionId: null }];
  const all = req.distribution === "all";
  const count = dates.length * perDay;
  const prio = new Set(req.priority ?? []), choisi = strategy.pillars.filter((p) => p.id === req.theme);
  const pillars = weightedSequence((choisi.length ? choisi : strategy.pillars).map((p) => ({ item: p, weight: p.share * (prio.has(p.id) ? 1.6 : 1) })), count);
  const mix = req.formatMix && Object.values(req.formatMix).some((v) => (v ?? 0) > 0) ? weightedSequence(Object.entries(req.formatMix).filter(([, v]) => (v ?? 0) > 0).map(([k, v]) => ({ item: k as FormatKind, weight: v! })), count, false) : null;
  const slots: PlannedSlot[] = [];
  let k = 0;
  const weekly = req.structure === "weekly";
  const lang = req.lang ?? "fr";
  for (const ymd of dates) {
    // Structure hebdomadaire : rôles du jour (principale + complémentaires), selon le rythme et l'objectif du client.
    const roles = weekly ? rolesFor(weekdayOf(ymd), perDay, req.goal ?? "balanced", req.commercial ?? 1) : [];
    for (const [s, time] of times.entries()) {
      const role = weekly ? roles[s] : undefined;
      const pillar = role ? roleAsPillar(role, lang) : pillars[k];
      const wanted: PostFormat = mix ? (mix[k] === "video" ? "video" : mix[k]) : pillar.formats[(role ? weekIndex(ymd) : k) % pillar.formats.length];
      const targets = all ? platforms : [platforms[k % platforms.length]];
      const groupId = all && targets.length > 1 ? crypto.createHash("sha1").update(`${ymd}|${time}`).digest("hex").slice(0, 12) : null;
      for (const t of targets) slots.push({ ymd, time, at: atZoned(ymd, time, req.timezone), slot: s, platform: t.platform, connectionId: t.connectionId ?? null, pillar, format: nativeFormatFor(t.platform, wanted), groupId, role });
      k++;
    }
  }
  const perPlatform: Partial<Record<Platform, number>> = {};
  for (const p of platforms) perPlatform[p.platform] = all ? perDay : Math.ceil(perDay / platforms.length);
  return { slots, warnings: frequencyWarnings(perPlatform) };
}

export type PlanResult = { planId: string; created: number; existing: number; dates: number; warnings: string[]; strategy: SocialStrategy };

/**
 * Crée (ou complète) un calendrier V2 : une ligne `posts` par publication, statut « planned », texte local proposé
 * (gratuit), aucun média. Relancer avec le même plan ne crée aucun doublon.
 * `completer` (demandes du client) : on ne remplit que ce qui est libre. Un second clic, ou une seconde demande sur les mêmes
 * jours, ne double rien et ne dépasse jamais le nombre de publications par jour du forfait (22 décembre 2026). `parJour` : un jour
 * qui en a déjà autant reste comme il est.
 */
export function createPlanV2(p: Project, req: PlanRequest, o: { planId?: string; appendFuture?:boolean; completer?:boolean; parJour?:number } = {}): PlanResult {
  const original=p.business==='services'&&o.planId&&one('SELECT 1 FROM content_plans WHERE project_id=? AND id=?',p.id,o.planId)?contentStrategy(p.id,"calendar",o.planId):null;
  if(original&&req.angleId&&original.angleId!==req.angleId)throw new HttpError(409,L("Ce calendrier a été fait pour un autre angle. Il en faut un nouveau ; les publications déjà faites restent comme elles sont.", "This calendar was made for another angle. A new one is needed; the posts already made stay as they are."),"strategy_calendar_old_angle");
  return withCommunicationStrategy(p.id,()=>createPlanInScope(p,req,o),original?{strategyId:original.id}:{angleId:req.angleId});
}
function createPlanInScope(p:Project,req:PlanRequest,o:{planId?:string;appendFuture?:boolean;completer?:boolean;parJour?:number}):PlanResult {
  const lang = req.lang ?? "fr";
  // Dernier rempart : quel que soit le chemin (route, demande écrite, automatisation), jamais plus de publications par
  // jour que le forfait du projet (Découverte : brouillons de démonstration, rien ne peut être programmé).
  const forfait = planOfProject(p.id);
  const capped = forfait && req.perDay > PLANS[forfait].postsPerDay ? PLANS[forfait].postsPerDay : null;
  if (capped) req = { ...req, perDay: capped };
  if(forfait){
    const span=publishingDates(req).length;
    if(span>PLANS[forfait].calendarDays)throw new Error(L(`Votre forfait permet ${PLANS[forfait].calendarDays} jours de programmation IA. Réduisez la période.`, `Your plan prepares ${PLANS[forfait].calendarDays} days at most. Choose a shorter period.`));
  }
  const facts = verifiedFacts(p);
  const days = publishingDates(req).length;
  const strategy = socialStrategy(p, { lang, platforms: req.platforms.map((x) => x.platform), startDate: req.startDate, days, perDay: req.perDay, facts });
  const { slots, warnings } = planSlots(req, strategy);
  if(forfait&&slots.some(s=>s.at>now()+PLANS[forfait].calendarDays*86400000+3600000))throw new Error(L(`Votre forfait programme jusqu’à ${PLANS[forfait].calendarDays} jours à l’avance.`, `Your plan prepares up to ${PLANS[forfait].calendarDays} days ahead.`));
  if (capped) warnings.unshift(L(`limité à ${capped} publication(s) par jour par votre forfait`, `limited to ${capped} post(s) per day by your plan`));
  if (slots.length > 1000) throw new Error(L("plus de 1000 publications : raccourcissez la période", "more than 1000 posts: choose a shorter period"));
  // Questions des clients (recherche SEO V2, hypothèses) : matière des piliers « questions » et « pédagogie ».
  const questions = researchKeywords(p, lang, sitePages(p)).clusters.flatMap((c) => c.questions);
  const planId = o.planId ?? id();
  const existingPlan=one<{project_id:string;params:string}>("SELECT project_id,params FROM content_plans WHERE id=?",planId);
  if(existingPlan){
    if(existingPlan.project_id!==p.id)throw new HttpError(404,L("Ce calendrier n'est plus là.", "This calendar is gone."));
    if(!o.appendFuture&&canonicalJSON(JSON.parse(existingPlan.params))!==canonicalJSON(req))throw new HttpError(409,L("Ce calendrier a été préparé avec d'autres réglages. Préparez-en un nouveau : vos publications restent là.", "This calendar was prepared with other settings. Prepare a new one: your posts stay."),'strategy_calendar_parameters_changed');
    const selection=strategySelection(p.id);const original=one<{angle_id:string;input_digest:string}>("SELECT angle_id,input_digest FROM marketing_strategy_contents WHERE project_id=? AND module='calendar' AND content_id=?",p.id,planId);
    if(selection&&(original?.angle_id!==selection.angleId||original.input_digest!==selection.inputDigest)){
      if(selection.id.startsWith('draft-'))throw new HttpError(409,L("Ce calendrier parle encore de l'ancien angle. Il en faut un nouveau d'abord.", "This calendar still uses the old angle. A new one is needed first."),'strategy_calendar_old_angle');
      assertContentAlignment(p.id,'calendar',planId);
    }
  }
  if (!existingPlan)
    run("INSERT INTO content_plans (id, project_id, params, strategy, status, created_at, engine, updated_at) VALUES (?,?,?,?,?,?,?,?)", planId, p.id, JSON.stringify(req), JSON.stringify(strategy), "ready", now(), "v2", now());
  if(!existingPlan)strategyContent(p.id, "calendar", planId);
  // Accroches déjà publiées ou refusées (normalisées sans accents : « Découvrez » = « decouvrez ») : jamais reprises.
  const used = usedHooks(p.id);
  const nth = new Map<string, number>();
  // Structure hebdomadaire : la mémoire fait avancer chaque rôle (matière et tournure) d'une semaine à l'autre.
  const roleUses = usesOf(p.id, "role");
  const items = offerItems(p, facts, req.focus);
  const factsOfItem = new Map<string, typeof facts>();
  const itemFacts = (it: Atom | null) => {
    if (!it || p.business === "services" || !p.catalog.length) return facts;
    const cat = p.catalog.find((c) => c.key === it.key);
    if (!cat) return facts;
    if (!factsOfItem.has(cat.key)) factsOfItem.set(cat.key, verifiedFacts(p, cat));
    return factsOfItem.get(cat.key)!;
  };
  const cta = (pl: Pillar, i: number) => {
    const choices=pl.objective==="convert"?strategy.ctas:strategy.ctas.filter(x=>!commercialCta(x));
    return choices.length?choices[i%choices.length]:"";
  };
  let created = 0;
  let existing = 0;
  // Un même créneau publié sur plusieurs réseaux partage la matière (même idée), adaptée à chaque réseau.
  const groupDraft = new Map<string, ReturnType<typeof writeLocal>>();
  const aboutOf = new Map<string, { key: string; name: string; price: number | null }[]>();
  const jourDe = (at: number) => formatInTimeZone(at, req.timezone, "yyyy-MM-dd");
  const parJour = new Map<string, Set<number>>(), prises = new Set<string>();
  if (o.completer && slots.length) {
    const temps = slots.map((s) => s.at);
    for (const x of all<{ network: string; scheduled_at: number }>("SELECT network, scheduled_at FROM posts WHERE project_id=? AND status!='cancelled' AND scheduled_at BETWEEN ? AND ?", p.id, Math.min(...temps) - 86_400_000, Math.max(...temps) + 86_400_000)) {
      prises.add(`${x.scheduled_at}:${x.network}`);
      parJour.set(jourDe(x.scheduled_at), (parJour.get(jourDe(x.scheduled_at)) ?? new Set()).add(x.scheduled_at));
    }
  }
  // Le rythme automatique repasse sur les mêmes jours : un jour déjà préparé garde ses publications, même si ses heures ont changé depuis.
  const prepares = new Map<string, Set<string>>();
  if (o.appendFuture) for (const x of all<{ publish_key: string }>("SELECT publish_key FROM posts WHERE plan_id = ? AND publish_key LIKE 'v2:%'", planId)) {
    const [ymd, h, m] = x.publish_key.slice(`v2:${planId}:`.length).split(":");
    prepares.set(ymd, (prepares.get(ymd) ?? new Set()).add(`${h}:${m}`));
  }
  tx(() => {
    for (const [i, s] of slots.entries()) {
      if (o.completer) {
        const heures = parJour.get(s.ymd) ?? new Set<number>();
        if (prises.has(`${s.at}:${s.platform}`) || (!heures.has(s.at) && heures.size >= (o.parJour ?? (forfait ? PLANS[forfait].postsPerDay : req.perDay)))) { existing++; continue; }
        parJour.set(s.ymd, heures.add(s.at));
      }
      if (o.appendFuture) {
        const heures = prepares.get(s.ymd) ?? new Set<string>();
        if (!heures.has(s.time) && heures.size >= req.perDay) { existing++; continue; }
        prepares.set(s.ymd, heures.add(s.time));
      }
      const key = `v2:${planId}:${s.ymd}:${s.time}:${s.platform}`;
      if (one("SELECT 1 FROM posts WHERE publish_key = ?", key)) {
        existing++;
        continue;
      }
      let d = s.groupId ? groupDraft.get(s.groupId) : undefined;
      if (!d) {
        if (s.role) {
          const r = s.role;
          const n = (nth.get(r.id) ?? roleUses.get(r.id) ?? 0);
          nth.set(r.id, n + 1);
          const w = weekIndex(s.ymd);
          const item = items.length ? items[(w + (r.item ?? 0)) % items.length] : null;
          const f = itemFacts(items.length ? items[w % items.length] : null);
          const single = items.length < 2;
          // Matière du rôle : le produit (ou la prestation) de la semaine, le suivant, deux au choix (sondage), ou la
          // matière vérifiée du pilier technique. Un seul produit : on change d'angle (caractéristique), sans inventer.
          let atoms: Atom[] | undefined;
          let tpls = r.tpls;
          if (r.pillarId === "item") {
            if (r.item === 1 && single) {
              atoms = atomsFor({ ...s.pillar, id: "specs" }, strategy.archetype, f, questions);
              tpls = BANKS.zoom;
            } else atoms = item ? [item] : [];
          } else if (r.pillarId === "items") {
            const a = items[w % Math.max(1, items.length)];
            const b = items[(w + 1) % Math.max(1, items.length)];
            atoms = a && b && a.key !== b.key ? [{ key: `${a.key}|${b.key}`, a: a.a, b: b.a, kind: "item" }] : atomsFor({ ...s.pillar, id: "community" }, strategy.archetype, f, questions);
            if (!(a && b && a.key !== b.key)) tpls = BANKS.community;
          } else atoms = atomsFor({ ...s.pillar, id: r.pillarId }, strategy.archetype, f, questions);
          d = writeLocal({ pillar: s.pillar, archetype: strategy.archetype, f, questions, n, lang, cta: cta(s.pillar, n), used, tpls, atoms });
          rememberUse(p.id, "role", r.id);
          rememberUse(p.id, "material", `${r.id}:${d.material}`);
          if (r.pillarId === "item" && item) rememberUse(p.id, "item", item.key);
          // Produits dont parle la publication (et leur prix ce jour-là) : suivi des changements du catalogue.
          const about = r.pillarId === "item" ? [item] : r.pillarId === "items" ? [items[w % Math.max(1, items.length)], items[(w + 1) % Math.max(1, items.length)]] : [items.length ? items[w % items.length] : null];
          aboutOf.set(s.groupId ?? key, [...new Set(about.filter((x): x is Atom => !!x).map((x) => x.key))].map((k) => (k === "offer" && p.product.name ? { key: k, name: p.product.name, price: p.product.price.amount } : { key: k, name: p.catalog.find((c) => c.key === k)?.name ?? k, price: p.catalog.find((c) => c.key === k)?.price ?? null })));
          rememberUse(p.id, "hook", fold(d.caption.split("\n")[0] ?? ""));
        } else {
          const n = nth.get(s.pillar.id) ?? 0;
          nth.set(s.pillar.id, n + 1);
          const mots = { pillar: s.pillar, archetype: strategy.archetype, f: facts, questions, n, lang, cta: cta(s.pillar, n) };
          const duSujet = (atoms: Atom[], deja: Set<string>) => writeLocal({ ...mots, used: deja, atoms, tpls: DU_SUJET }), sien = req.matiere?.length ? req.matiere : null;
          d = sien ? duSujet(sien, used) : writeLocal({ ...mots, used });
          // Le thème choisi n'a pas de matière : le sujet le sert.
          const atoms = sien ?? (d.material === "missing" && req.repli?.length ? req.repli : null);
          if (atoms && !sien) d = duSujet(atoms, used);
          // Déjà plusieurs publications sur ce sujet : la tournure revient, le texte ne se vide jamais.
          if (atoms && d.material === "missing") d = duSujet(atoms, new Set());
        }
        if (s.groupId) groupDraft.set(s.groupId, d);
      }
      const a = adaptForPlatform(s.platform, { caption: d.caption, title: d.title, hashtags: d.hashtags, link: req.link ?? null, format: s.format, mediaCount: 0 }, lang);
      const pid = id();
      const brief = { kind: d.visual, headline: d.headline, subline: "", layout: "editorial", material: d.material, fullCaption:d.caption, verifiedFacts:itemFacts(null), editorialObjective:s.pillar.objective, adapt: a.notes, ...(aboutOf.get(s.groupId ?? key)?.length ? { items: aboutOf.get(s.groupId ?? key) } : {}), ...(req.ton ? { request: lang === "en" ? `Tone of voice wanted: ${req.ton}.` : `Ton voulu : ${req.ton}.` } : {}), ...(s.role ? { role: s.role.id, roleKind: s.role.kind, roleTitle: s.role.title[lang],roleIdea:s.role.idea[lang] } : {}) };
      const row = { network: s.platform, format: a.format, title: a.title, caption: a.caption, hashtags: a.hashtags.join(" "), link: a.link, media: "[]" };
      run(
        `INSERT INTO posts (id, project_id, plan_id, connection_id, network, format, status, scheduled_at, timezone, title, caption, hashtags, link, angle, media, brief, publish_key, created_at, updated_at, engine, pillar, objective, content_hash, group_id)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        pid, p.id, planId, s.connectionId, s.platform, a.format, "planned", s.at, req.timezone, a.title, a.caption, row.hashtags, a.link, s.pillar.title, "[]", JSON.stringify(brief), key, now() + i, now() + i, "v2", s.pillar.id, s.pillar.objective, contentHash(row), s.groupId,
      );
      strategyContent(p.id, "post", pid);
      created++;
    }
  });
  if (o.completer && existing) warnings.unshift(created
    ? (lang === "en" ? "Days that already had their posts were left as they are." : "Les jours qui avaient déjà leurs publications sont restés comme ils étaient.")
    : (lang === "en" ? "These days already have their posts: nothing was added. Choose other dates, or free up some room in the calendar." : "Ces jours ont déjà leurs publications : rien n'a été ajouté. Il faut d'autres dates, ou de la place dans le calendrier."));
  const unsupported = req.platforms.filter((x) => PLATFORM_SPECS[x.platform].level !== "ready_to_connect").map((x) => `${PLATFORM_SPECS[x.platform].label} : pas de publication directe depuis le studio (export à publier à la main)`);
  return { planId, created, existing, dates: days, warnings: [...warnings, ...unsupported], strategy };
}

/**
 * Offres à faire tourner semaine après semaine : produits du catalogue (avec leur description), prestations
 * déclarées, ou l'offre principale. Les offres « prioritaires » choisies par le client passent en premier.
 */
export function offerItems(p: Project, f: ReturnType<typeof verifiedFacts>, focus?: string[]): Atom[] {
  const first = (s: string) => (s.split(/(?<=[.!?])\s/)[0] ?? "").trim();
  let list: Atom[] = p.business === "services"
    ? f.services.map((s, i) => ({ key: `svc:${fold(s.name).slice(0, 40) || i}`, a: s.name, b: s.description ? first(s.description) : undefined, kind: "item" as const }))
    : p.catalog.length
      // Le produit principal tourne avec les autres quand il a sa fiche au catalogue, à côté d'eux.
      ? [...(p.principalAuCatalogue ? [{ key: "offer", a: p.product.name, b: p.product.summary ? first(p.product.summary) : undefined, kind: "item" as const }] : []), ...p.catalog.map((c) => ({ key: c.key, a: c.name, b: c.description ? first(c.description) : c.features[0], kind: "item" as const }))]
      : [{ key: "offer", a: f.offerName, b: f.facts[0] ? `${f.facts[0].label ? `${f.facts[0].label} : ` : ""}${f.facts[0].value}` : undefined, kind: "item" as const }];
  list = list.filter((x) => x.a?.trim());
  if (focus?.length) {
    const want = new Set(focus.map((x) => fold(x)));
    list = [...list.filter((x) => want.has(fold(x.key)) || want.has(fold(x.a))), ...list.filter((x) => !(want.has(fold(x.key)) || want.has(fold(x.a))))];
  }
  return list;
}
