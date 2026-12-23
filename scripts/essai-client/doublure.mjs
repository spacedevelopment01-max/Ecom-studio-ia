/**
 * LA DOUBLURE DES FOURNISSEURS D'IA (23 décembre 2026). Un client abonné voit des boutons payants, leur prix, puis leur résultat : pour les
 * essayer tous sans dépenser un centime, ce module prend la place des services d'IA dans le Studio d'essai. Chargé avant tout le reste
 * (`NODE_OPTIONS=--import=…/doublure.mjs`), il répond lui-même aux adresses des fournisseurs : une réponse conforme à la forme demandée, une
 * image d'essai à la bonne taille. Toute autre adresse extérieure est refusée. Il ne juge pas la qualité de SINA : il montre que tout s'enchaîne.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const requis = createRequire(path.join(process.cwd(), "package.json"));
const vrai = globalThis.fetch;
const journal = (l) => { try { fs.appendFileSync(path.join(process.env.DATA_DIR ?? "/tmp", "doublure.log"), `${new Date().toISOString().slice(11, 19)} ${l}\n`); } catch { /* le journal n'arrête rien */ } };
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "x-request-id": `doublure-${Date.now().toString(36)}`, "request-id": "doublure", ...h } });
const flux = (evenements) => new Response(evenements.map(([e, d]) => `${e ? `event: ${e}\n` : ""}data: ${JSON.stringify(d)}\n\n`).join(""), { status: 200, headers: { "content-type": "text/event-stream", "x-request-id": "doublure" } });

// ---------------------------------------------------------------- une réponse à la forme demandée
const PHRASES = ["Un moment simple, à la maison.", "La lumière du matin passe par la fenêtre.", "On s'installe, on souffle, on reste un peu.", "Chaque détail a sa raison d'être.", "Tout est prêt, il ne manque que vous."];
let tour = 0, aLire = [], scenes = 0;
/** « …contains exactly these texts… : "A", "B". » : ce que l'image doit porter. */
const textesAttendus = (p) => { const t = JSON.stringify(p.messages ?? p.input ?? ""), m = t.match(/is allowed\): (.*?)\.\\+n/); return m ? [...m[1].replace(/\\+"/g, "¦").matchAll(/¦([^¦]+)¦/g)].map((x) => x[1]).filter((x) => x.trim() && x.trim() !== ",") : []; };
const phrase = () => PHRASES[tour++ % PHRASES.length];
const BON = /^(FINAL|ok|oui|yes|pass|passed|approved|valide|validee|bon|bonne|conforme|garder|keep|accept|good|aucun|none|fr)$/i;
const NEGATIF = /foreign|defaut|probl|erreur|error|coup[ée]|invent|faux|fausse|manque|interdit|refus|reject|bloqu|personne|people|person|artifact|deform|illisible|unreadable|wrong|missing|suspect|risque|trop/i;
/** Ce qu'un relecteur coche quand quelque chose ne va pas : la doublure ne le coche jamais. */
const DEFAUT_COCHE = /offtopic|textinimage|illegible|watermark|cliche|amateur|resembles|altered|extratext|silhouette|simplified|fonce|dupli|morceau|taken|redo|retry|refaire|relancer|rewrite|skip|later|cach[ée]e|claim|unsafe|violat|flag/i;
/** Une valeur plausible pour un schéma : la première réponse favorable, un texte court en français, un nombre dans ses bornes. */
/** Les bornes que le service ne garantit pas sont écrites en commentaire (« {maxLength: 40} ») : la doublure les suit, comme un modèle. */
const bornesEcrites = (d) => { const o = {}; for (const m of String(d ?? "").matchAll(/(minLength|maxLength|minimum|maximum|minItems|maxItems|pattern): ("(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?)/g)) { try { o[m[1]] = JSON.parse(m[2]); } catch { /* illisible : ignoré */ } } return o; };
function selon(s, nom = "", racine = s, n = 0) {
  if (!s || n > 14) return null;
  if (typeof s.description === "string" && /\{[^{}]*(?:Length|Items|imum|pattern): /.test(s.description)) s = { ...bornesEcrites(s.description), ...s };
  if (s.$ref) { const c = String(s.$ref).replace(/^#\//, "").split("/").reduce((o, k) => o?.[k], racine); return selon(c, nom, racine, n + 1); }
  if (s.const !== undefined) return s.const;
  if (Array.isArray(s.enum)) return s.enum.find((x) => BON.test(String(x))) ?? s.enum.find((x) => x !== null) ?? null;
  const choix = s.anyOf ?? s.oneOf;
  if (choix) return selon(choix.find((x) => x.type !== "null") ?? choix[0], nom, racine, n + 1);
  if (s.allOf) return Object.assign({}, ...s.allOf.map((x) => selon(x, nom, racine, n + 1)));
  const type = Array.isArray(s.type) ? s.type.find((t) => t !== "null") : s.type;
  if (type === "object" || s.properties) { const o = {}, grille = /criteria|scores|grille|notes/i.test(nom); for (const [k, v] of Object.entries(s.properties ?? {})) o[k] = selon(v, grille ? `note_${k}` : k, racine, n + 1); return o; }
  // Le relecteur d'une publication recopie les textes lus dans l'image : la doublure recopie ceux que la consigne attend.
  if (nom === "transcribed" && aLire.length) return [...aLire];
  if (type === "array") { const c = nom === "scenes" && scenes ? scenes : Math.min(s.maxItems ?? 9, Math.max(s.minItems ?? 0, NEGATIF.test(nom) || /issues|gaps|notes|warnings|fatal|retire/i.test(nom) ? 0 : 2)); return Array.from({ length: c }, () => selon(s.items ?? { type: "string" }, nom.replace(/s$/, ""), racine, n + 1)); }
  if (type === "boolean") return !NEGATIF.test(nom) && !DEFAUT_COCHE.test(nom);
  if (type === "number" || type === "integer") { const min = s.minimum ?? s.exclusiveMinimum ?? 0, max = s.maximum ?? s.exclusiveMaximum ?? Math.max(min + 9, 9); const v = max === 10 && min === 0 ? 9 : /score|note|mark|rating|qualit|fidel/i.test(nom) ? Math.min(max, 100) : min + (max - min) / 3; return type === "integer" ? Math.max(Math.ceil(min), Math.floor(v)) : v; }
  // Un texte.
  if (/colou?r|couleur|hex|accent|background|encre|fond/i.test(nom) && (s.maxLength ?? 99) <= 12 || /\^#|#\[0-9/.test(s.pattern ?? "")) return "#7A4B2E";
  if (s.format === "date" || /^\\d\{4\}-|\^\\d\{4\}/.test(s.pattern ?? "")) return new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  if (s.format === "uri" || /url|lien|href/i.test(nom)) return "https://exemple.fr";
  let t = /title|titre|headline|accroche|name|nom|label|cta|bouton/i.test(nom) ? ["À la maison, tout simplement", "Le plaisir de rentrer chez soi", "Découvrir"][tour++ % 3] : phrase();
  while (t.length < (s.minLength ?? 0)) t += ` ${phrase()}`;
  if (s.maxLength && t.length > s.maxLength) t = t.slice(0, s.maxLength).replace(/\s+\S*$/, "") || t.slice(0, s.maxLength);
  return t;
}
const lire = async (init, input) => { const b = init?.body ?? (input instanceof Request ? await input.clone().text() : ""); if (b instanceof FormData) return Object.fromEntries([...b.entries()].map(([k, v]) => [k, typeof v === "string" ? v : `<fichier ${v.size}>`])); try { return JSON.parse(typeof b === "string" ? b : Buffer.from(b).toString("utf8")); } catch { return {}; } };
/** Les jetons d'une demande, comme les compte un fournisseur : un pour quatre signes, et une photo pour ce qu'elle est (environ 1 600 au plus), jamais les signes de son codage. */

// ---------------------------------------------------------------- le site dessiné, du premier dessin au vrai site
/** Ses spécialistes et la SINA de ce chemin-là (`atelier-du-site.mts`), chargés par la tâche de fond seulement. DOUBLURE_SITE les appelle. */
let atelierDuSite = null;
const duSite = async () => (process.env.DOUBLURE_SITE ? (atelierDuSite ??= import(pathToFileURL(path.join(process.cwd(), "scripts/essai-client/atelier-du-site.mts")).href).catch((e) => { journal(`atelier du site illisible : ${String(e?.stack ?? e).slice(0, 600)}`); return null; })) : null);
/** Ce que le service compterait en entrée : les mots, et chaque image à son prix, jamais ses octets. */
const jetonsLus = (p) => { let images = 0; const texte = JSON.stringify(p, (_k, v) => (typeof v === "string" && v.length > 4000 && !/\s/.test(v.slice(0, 3000)) ? (images++, "") : v)); return Math.ceil(texte.length / 3.6) + 1500 * images; };
/** DOUBLURE_DEPENSE=reelle : les jetons ressemblent à ceux d'un vrai spécialiste qui réfléchit (`petits-travaux.mts` mesure ainsi ce qui s'arrêterait en route). */
const REELLE = process.env.DOUBLURE_DEPENSE === "reelle";
const jetonsRendus = (maxi) => (REELLE ? Math.max(300, Math.min(3500, Math.round((maxi ?? 4000) * 0.25))) : 240);
const motsDe = (c) => (typeof c === "string" ? c : Array.isArray(c) ? c.map((b) => b.text ?? "").join("\n") : "");
const clesDe = (s) => Object.keys((s?.$ref ? String(s.$ref).replace(/^#\//, "").split("/").reduce((o, k) => o?.[k], s) : s)?.properties ?? {});

// ---------------------------------------------------------------- textes
const TEXTE = process.env.DOUBLURE_TEXTE ?? "Je m'en occupe. (Réponse d'essai : aucune IA n'a été appelée.)";
async function messageAnthropic(p) {
  aLire = textesAttendus(p);
  // Un scénario rend le nombre de scènes demandé par la consigne.
  scenes = Number(JSON.stringify(p.messages ?? "").match(/Write (\d) different scenes/)?.[1] ?? 0);
  const schema = p.output_config?.format?.schema ?? p.output_format?.schema;
  const force = (p.tools ?? []).find((t) => p.tool_choice?.name === t.name), site = await duSite();
  const ecrit = schema && site?.reponse(clesDe(schema), (p.messages ?? []).map((m) => motsDe(m.content)).join("\n")), dit = !schema && !force && p.tools?.length ? site?.conversation(p.messages, p.tools.map((t) => t.name)) : null;
  if (ecrit !== undefined && ecrit !== false && ecrit !== null) journal(`   site dessiné : ${clesDe(schema).join(", ")}`);
  const content = ecrit ? [{ type: "text", text: JSON.stringify(ecrit) }] : dit ? [...(dit.texte ? [{ type: "text", text: dit.texte }] : []), ...dit.gestes.map((g, i) => ({ type: "tool_use", id: `toolu_${Date.now().toString(36)}${i}`, ...g }))] : force ? [{ type: "tool_use", id: `toolu_${Date.now().toString(36)}`, name: force.name, input: selon(force.input_schema) }]
    : [{ type: "text", text: schema ? JSON.stringify(selon(schema)) : (p.tools?.length ? TEXTE : /json/i.test(JSON.stringify(p.messages?.at(-1) ?? "").slice(-900)) ? "{}" : phrase()) }];
  return { id: `msg_${Date.now().toString(36)}`, type: "message", role: "assistant", model: p.model, content, stop_reason: content.some((x) => x.type === "tool_use") ? "tool_use" : "end_turn", stop_sequence: null, usage: { input_tokens: ecrit || REELLE ? jetonsLus(p) : 1200, output_tokens: ecrit ? site.jetons(clesDe(schema)) : jetonsRendus(p.max_tokens), cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } };
}
function fluxAnthropic(m) {
  const ev = [["message_start", { type: "message_start", message: { ...m, content: [], stop_reason: null, usage: { ...m.usage, output_tokens: 1 } } }]];
  m.content.forEach((b, index) => {
    ev.push(["content_block_start", { type: "content_block_start", index, content_block: b.type === "text" ? { type: "text", text: "" } : { ...b, input: {} } }]);
    const brut = b.type === "text" ? b.text : JSON.stringify(b.input);
    for (let i = 0; i < brut.length; i += 120) ev.push(["content_block_delta", { type: "content_block_delta", index, delta: b.type === "text" ? { type: "text_delta", text: brut.slice(i, i + 120) } : { type: "input_json_delta", partial_json: brut.slice(i, i + 120) } }]);
    ev.push(["content_block_stop", { type: "content_block_stop", index }]);
  });
  ev.push(["message_delta", { type: "message_delta", delta: { stop_reason: m.stop_reason, stop_sequence: null }, usage: { output_tokens: m.usage.output_tokens } }], ["message_stop", { type: "message_stop" }]);
  return flux(ev);
}
const lots = new Map();
async function anthropic(url, methode, corps) {
  if (url.pathname.endsWith("/count_tokens")) return json({ input_tokens: Math.max(10, jetonsLus(corps)) });
  if (/\/batches/.test(url.pathname)) {
    const id = url.pathname.split("/")[4];
    if (!id) { const n = `msgbatch_${Date.now().toString(36)}`; lots.set(n, corps.requests); return json({ id: n, type: "message_batch", processing_status: "ended", results_url: `https://api.anthropic.com/v1/messages/batches/${n}/results`, request_counts: {} }); }
    if (url.pathname.endsWith("/results")) return new Response((await Promise.all((lots.get(id) ?? []).map(async (r) => JSON.stringify({ custom_id: r.custom_id, result: { type: "succeeded", message: await messageAnthropic(r.params) } })))).join("\n"), { headers: { "content-type": "application/x-jsonl" } });
    return json({ id, type: "message_batch", processing_status: "ended", results_url: `https://api.anthropic.com/v1/messages/batches/${id}/results`, request_counts: {} });
  }
  if (url.pathname.endsWith("/messages") && methode === "POST") { const m = await messageAnthropic(corps); return corps.stream ? fluxAnthropic(m) : json(m); }
  if (url.pathname.endsWith("/models")) return json({ data: modelesConnus("anthropic"), has_more: false });
  return json({ type: "error", error: { type: "not_found_error", message: "doublure : adresse inconnue" } }, 404);
}

// ---------------------------------------------------------------- images
async function image(taille) {
  const sharp = requis("sharp"), [w, h] = /^\d+x\d+$/.test(taille ?? "") ? taille.split("x").map(Number) : [1024, 1024];
  const teintes = [["#efe4d6", "#b8754c"], ["#dfe6e1", "#4e6b5c"], ["#e9e3ef", "#6b5a86"], ["#f3e2dc", "#a8503c"]][tour++ % 4], r = Math.min(w, h) * 0.24;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${teintes[0]}"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><rect y="${h * 0.72}" width="100%" height="${h * 0.28}" fill="${teintes[1]}" opacity=".18"/><ellipse cx="${w / 2}" cy="${h * 0.76}" rx="${r * 1.2}" ry="${r * 0.18}" fill="#000" opacity=".12"/><rect x="${w / 2 - r}" y="${h * 0.76 - r * 1.5}" width="${r * 2}" height="${r * 1.5}" rx="${r * 0.35}" fill="${teintes[1]}"/></svg>`;
  return (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64");
}
const reponses = new Map();
async function reponseOpenAI(p) {
  const schema = p.text?.format?.schema, ecrit = schema && (await duSite())?.reponse(clesDe(schema), Array.isArray(p.input) ? p.input.map((m) => motsDe(m.content)).join("\n") : String(p.input ?? ""));
  if (ecrit) journal(`   site dessiné : ${clesDe(schema).join(", ")}`);
  const texte = ecrit ? JSON.stringify(ecrit) : schema ? JSON.stringify(selon(schema)) : p.tools?.length ? TEXTE : phrase();
  return { id: `resp_${Date.now().toString(36)}${tour++}`, object: "response", status: "completed", model: p.model, output: [{ type: "message", id: "msg_1", role: "assistant", status: "completed", content: [{ type: "output_text", text: texte, annotations: [] }] }], usage: { input_tokens: ecrit || REELLE ? jetonsLus(p) : 1200, output_tokens: ecrit ? (await duSite()).jetons(clesDe(schema)) : jetonsRendus(p.max_output_tokens), input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } };
}
/** La liste gratuite des modèles d'un fournisseur : ceux du catalogue des prix, comme un compte qui a tout. */
const modelesConnus = (id) => { const c = fs.readFileSync("src/lib/ai/price-catalogue.ts", "utf8"); return [...new Set([...c.matchAll(new RegExp(`"${id}:([\\w.-]+)"`, "g"))].map((m) => m[1]).concat(id === "openai" ? ["omni-moderation-latest", fs.readFileSync("src/lib/ai/astra.ts", "utf8").match(/ASTRA_MODEL = "([^"]+)"/)[1]] : []))].map((x) => ({ id: x, object: "model" })); };
async function openai(url, methode, corps) {
  if (url.pathname.endsWith("/models")) return json({ object: "list", data: modelesConnus("openai"), has_more: false });
  if (url.pathname.endsWith("/input_tokens")) return json({ object: "response.input_tokens", input_tokens: Math.max(10, jetonsLus(corps)) });
  const une = url.pathname.match(/\/responses\/([^/]+)$/)?.[1];
  if (une) return methode === "DELETE" ? json({ id: une, deleted: true }) : json(reponses.get(une) ?? { id: une, status: "failed", error: { message: "inconnue" } });
  // La voix des vidéos : le texte reçu, dit tel quel, avec sa transcription (la voix d'une phrase est vérifiée mot pour mot).
  if (url.pathname.endsWith("/chat/completions") && corps.modalities?.includes("audio")) {
    const texte = String(corps.messages?.at(-1)?.content ?? ""), son = voix(texte), jetons = Math.ceil((son.length - 44) / 48000 * 20), ecrits = Math.ceil(texte.length / 3);
    return json({ id: `chatcmpl_${Date.now().toString(36)}`, object: "chat.completion", created: Math.floor(Date.now() / 1000), model: corps.model, choices: [{ index: 0, finish_reason: "stop", logprobs: null, message: { role: "assistant", content: null, refusal: null, audio: { id: "audio_doublure", data: son.toString("base64"), expires_at: Math.floor(Date.now() / 1000) + 3600, transcript: texte } } }], usage: { prompt_tokens: 160, completion_tokens: jetons + ecrits, total_tokens: 160 + jetons + ecrits, prompt_tokens_details: { text_tokens: 160, audio_tokens: 0, cached_tokens: 0 }, completion_tokens_details: { audio_tokens: jetons, text_tokens: ecrits, reasoning_tokens: 0 } } });
  }
  if (url.pathname.endsWith("/moderations")) return json({ id: "modr_doublure", model: corps.model, results: [{ flagged: false, categories: {}, category_scores: {}, category_applied_input_types: {} }] });
  if (url.pathname.endsWith("/responses")) { const r = await reponseOpenAI(corps); reponses.set(r.id, r); return corps.stream ? flux([["response.completed", { type: "response.completed", response: r }]]) : json(r); }
  if (/\/images\/(generations|edits)$/.test(url.pathname)) {
    const n = Number(corps.n ?? 1), site = await duSite(), b64 = await Promise.all(Array.from({ length: n }, async () => (await site?.image(String(corps.prompt ?? ""), corps.size)) ?? image(corps.size))), usage = { input_tokens: 400, output_tokens: 1500, total_tokens: 1900, input_tokens_details: { text_tokens: 200, image_tokens: 200 } }, dit = { quality: corps.quality ?? "high", size: corps.size ?? "1024x1024", background: corps.background ?? "opaque", output_format: "png" };
    await new Promise((r) => setTimeout(r, Number(process.env.DOUBLURE_IMAGE_MS ?? 700)));
    if (String(corps.stream) === "true") { const type = `${url.pathname.endsWith("edits") ? "image_edit" : "image_generation"}.completed`; return flux([[type, { type, b64_json: b64[0], usage, ...dit }]]); }
    return json({ created: Math.floor(Date.now() / 1000), data: b64.map((b64_json) => ({ b64_json })), usage, ...dit });
  }
  return json({ error: { message: "doublure : adresse inconnue", type: "invalid_request_error" } }, 404);
}

// ---------------------------------------------------------------- vidéos et voix
/** Un plan d'essai : sa photo de départ, avancée doucement par la caméra, à la durée et au format demandés. */
const films = new Map();
async function film(corps) {
  const i = corps.instances?.[0] ?? {}, a = corps.parameters ?? {}, [w, h] = a.aspectRatio === "9:16" ? [720, 1280] : [1280, 720], s = Number(a.durationSeconds ?? 4);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "doublure-")), photo = path.join(d, "a.png"), sortie = path.join(d, "a.mp4");
  fs.writeFileSync(photo, Buffer.from(i.image?.bytesBase64Encoded ?? await image(`${w}x${h}`), "base64"));
  await new Promise((ok, non) => execFile("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", photo, "-vf", `scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase,crop=${w * 2}:${h * 2},zoompan=z='1+0.0008*on':d=${s * 24}:s=${w}x${h}:fps=24`, "-t", String(s), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", sortie], (e) => (e ? non(e) : ok())));
  const v = fs.readFileSync(sortie).toString("base64");
  fs.rmSync(d, { recursive: true, force: true });
  return v;
}
async function vertex(url, corps) {
  if (url.pathname.endsWith(":predictLongRunning")) { const name = `operations/doublure-${Date.now().toString(36)}${tour++}`; films.set(name, { corps, tours: 0 }); return json({ name }); }
  // Le Studio et sa tâche de fond sont deux programmes : une opération inconnue ici est rendue avec une image d'essai, jamais refusée.
  if (url.pathname.endsWith(":fetchPredictOperation")) { const f = films.get(corps.operationName) ?? { corps: {}, tours: 1 }; if (!f.tours++) return json({ name: corps.operationName, done: false }); return json({ name: corps.operationName, done: true, response: { videos: [{ bytesBase64Encoded: await film(f.corps), mimeType: "video/mp4" }] } }); }
  return json({ models: [] });
}
/** Une voix d'essai : un son doux, long comme la lecture du texte. */
function voix(texte) {
  const hz = 24000, n = Math.round(hz * Math.max(1, texte.split(/\s+/).length / 2.6)), b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let k = 0; k < n; k++) b.writeInt16LE(Math.round(2600 * Math.sin((2 * Math.PI * 180 * k) / hz) * (0.5 + 0.5 * Math.sin((2 * Math.PI * 2.4 * k) / hz))), 44 + k * 2);
  return b;
}

globalThis.fetch = async function doublure(input, init) {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (["localhost", "127.0.0.1", "0.0.0.0", "[::1]"].includes(url.hostname)) return vrai(input, init);
  const methode = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase(), corps = methode === "GET" || methode === "DELETE" ? {} : await lire(init, input);
  journal(`${methode} ${url.hostname}${url.pathname} ${corps.model ?? ""}${corps.size ? ` ${corps.size}` : ""}`);
  // Un vrai service prend son temps : les appels partis ensemble se croisent, avec leurs réserves d'argent ouvertes en même temps.
  if (methode === "POST" && /\/(messages|responses)$/.test(url.pathname)) await new Promise((r) => setTimeout(r, Number(process.env.DOUBLURE_TEXTE_MS ?? 0)));
  if (url.hostname === "api.anthropic.com") return anthropic(url, methode, corps);
  if (url.hostname === "api.openai.com") return openai(url, methode, corps);
  if (url.hostname.endsWith("aiplatform.googleapis.com")) return vertex(url, corps);
  throw Object.assign(new TypeError("fetch failed"), { cause: new Error(`doublure : ${url.hostname} n'est pas joignable dans le Studio d'essai`) });
};
