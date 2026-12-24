"use client";
import { studioFetch } from "@/lib/studio-fetch";
/**
 * « Publier votre site » (#232, prototype) : adresse du site, vérification et publication de la version actuelle,
 * pages légales, historique et restauration, demandes reçues, domaine personnalisé. Les refus du serveur sont montrés
 * tels quels (points bloquants listés), jamais masqués.
 */
import { useEffect, useRef, useState } from "react";
import { api, Badge, Button, Modal, formatDate, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { fieldLabel, fieldLabelEn } from "@/lib/sites/field-label";
import { appareilDe, liensEnvoiBruts, TROU, trousDe } from "@/lib/suivi/liens-envoi";
import type { Canal, MessagePret } from "@/lib/suivi/messages";
import { AssistanteDuSite } from "./assistante-du-site";
import { MessagePretCarte } from "./message-pret";
import { copier as copierLeTexte } from "./publications-commun";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { useConfirmation } from "./gestion/champs";
import { insecables } from "@/lib/typographie";

type Overview = {
  configured: boolean;
  /** Une boutique : ses messages arrivent dans l'e-mail de Shopify ou de WooCommerce, jamais ici. */
  boutique?: boolean;
  sitesDomain: string | null;
  customDomainsServed: boolean;
  live: { id: string; number: number; origin: string; createdAt: number; pages: number } | null;
  freshness: { live: boolean; upToDate: boolean; themeChanged: boolean; changedBiens: number; changedCarte: number; changedRealisations?: number };
  publications: { id: string; number: number; createdAt: number; pages: number; bytes: number; live: boolean; purged: boolean }[];
  storage: { used: number; limit: number; keep: number };
  domains: { hostname: string; state: "pending_dns" | "pointing" | "active" | "not_served" | "disabled" | "reverify" | "lost"; checkedAt: number | null; checkError: string | null; lastOkAt: number | null; dns: { txt: { name: string; value: string | null }; apex: boolean; pointing: { type: "CNAME" | "A/AAAA"; name: string; values: string[]; note: string | null } } }[];
  diagnostics?: { ok: boolean; checkedAt: number; checks: { key: string; ok: boolean; detail: string }[] };
  history: { id: string; publication_id: string | null; action: string; at: number }[];
  addresses: { hostname: string; kind: "studio" | "custom"; status: string; checkedAt: number | null; checkError: string | null; dns: { txt: { name: string; value: string | null }; cname: { name: string; value: string } | null } | null }[];
  requests: { id: string; hostname: string; page: string; fields: Record<string, string>; email: string | null; created_at: number; read_at: number | null; handled_at: number | null; kind: "contact" | "devis"; notification: NotificationState; notification_error: string | null; tri?: { case: CaseDemande; raison: string }; resume?: { qui: string; quoi: string; ou: string; quand: string; coordonnees: string }; reponse?: { objet: string; texte: string }; message?: MessagePret | null }[];
  /** Les liens SMS et WhatsApp (réglage « suivi.envoiGeste »). */
  envoiGeste?: boolean;
  /** L'assistante IA du site : les échanges du jour (réglage « suivi.assistante », éteinte par défaut). */
  assistante?: { plafond: number; aujourdhui: { question: string; reponse: string; transmis: number; created_at: number }[] } | null;
  notifications: { smtp: boolean; recipients: { id: string; email: string; source: "account" | "manual"; status: "verified" | "pending" }[] };
  policies: { handle: string; title: string; text: string; duStudio?: boolean }[];
  reasons?: string[];
};

type CaseDemande = "devis" | "rendez-vous" | "question" | "urgence" | "a-regarder";
type NotificationState = "sent" | "pending" | "retrying" | "smtp_not_configured" | "failed" | "partial" | "no_recipient" | "before_email";
const NAME_KEYS = ["name", "nom", "full_name"];
const requestName = (f: Record<string, string>) => NAME_KEYS.map((k) => f[k]).find(Boolean) || [f.first_name || f.firstName, f.last_name || f.lastName].filter(Boolean).join(" ") || f.email || "";

/**
 * La demande triée et résumée par le code (recherche 08, points 4 et 5), avec sa réponse prête : ce que la personne a demandé, ce que le Studio
 * sait déjà répondre, et ce qui reste à compléter, montré un par un. Elle part d'un geste par e-mail, SMS ou WhatsApp, jamais avec un trou. SINA en
 * a déjà écrit une, ou elle est déjà partie : c'est celle-là qui se montre. Rien ne part sans l'appui du client.
 */
function DemandeTriee({ r, projectId, envoiGeste, onChange }: { r: Overview["requests"][number]; projectId: string; envoiGeste: boolean; onChange: () => void }) {
  const t = useT(), toast = useToast(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  const [texte, setTexte] = useState(insecables(r.reponse?.texte ?? "")), [essai, setEssai] = useState<Canal | null>(null), [busy, setBusy] = useState(false);
  const champ = useRef<HTMLTextAreaElement>(null);
  // La zone suit la longueur de la réponse : elle se lit en entier, sans barre à l'intérieur.
  useEffect(() => { const c = champ.current; if (c) { c.style.height = "auto"; c.style.height = `${c.scrollHeight + 2}px`; } }, [texte]);
  if (!r.tri || !r.resume) return null;
  const cases: Record<CaseDemande, string> = { devis: t("Devis", "Quote"), "rendez-vous": t("Rendez-vous", "Appointment"), question: t("Question", "Question"), urgence: t("Urgence", "Urgent"), "a-regarder": t("À regarder", "To look at") };
  const tel = Object.entries(r.fields).find(([k, v]) => /^(phone|telephone|tel|portable|mobile)$/i.test(k) && v.trim())?.[1] ?? null;
  const objet = r.reponse?.objet ?? t("Votre demande", "Your request");
  const appareil = appareilDe(typeof navigator === "undefined" ? "" : navigator.userAgent), liens = liensEnvoiBruts(texte, { email: r.email ?? r.fields.email ?? null, telephone: tel, sujet: objet, appareil });
  const trous = trousDe(texte);
  /** Le trou est sélectionné dans le texte : il n'a plus qu'à écrire à la place. */
  const versLeTrou = (i = 0) => { const c = champ.current, m = [...texte.matchAll(new RegExp(TROU.source, "gi"))][i]; if (!c || !m) return; c.focus(); c.setSelectionRange(m.index, m.index + m[0].length); };
  const partir = (e: React.MouseEvent, canal: Canal) => {
    if (trous.length) { e.preventDefault(); versLeTrou(); return toast("bad", t(`Complétez d'abord : ${trous[0]}.`, `Fill this in first: ${trous[0]}.`)); }
    setEssai(canal);
    // Le texte est aussi copié : si le téléphone ouvre un message vide, il n'y a qu'à le coller.
    if (canal !== "email") void copierLeTexte(liens.copier).then((ok) => { if (ok) toast("ok", t("Réponse copiée aussi : si elle n'apparaît pas, collez-la.", "Reply copied too: if it doesn't show, paste it.")); });
  };
  const copier = async () => {
    if (await copierLeTexte(liens.copier)) toast("ok", trous.length ? t("Réponse copiée : elle reste à compléter.", "Reply copied: it still needs filling in.") : t("Réponse copiée.", "Reply copied."));
    else { champ.current?.select(); toast("bad", t("Copie impossible : sélectionnez le texte à la main.", "Copy failed: select the text by hand.")); }
    // Copiée à la main, elle part aussi : il doit pouvoir dire « Oui, c'est envoyé ».
    if (!trous.length) setEssai("copie");
  };
  const envoyee = async () => {
    setBusy(true);
    try { await api(`/api/projects/${projectId}/messages`, { body: { action: "repondre", demande: r.id, objet, texte, canal: essai } }); toast("ok", t("C'est noté : la demande est traitée.", "Noted: the request is handled.")); setEssai(null); onChange(); }
    catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  };
  const champs: [string, string][] = [[t("Qui", "Who"), r.resume.qui], [t("Quoi", "What"), r.resume.quoi], [t("Où", "Where"), r.resume.ou], [t("Quand", "When"), r.resume.quand], [t("Coordonnées", "Contact"), r.resume.coordonnees]];
  const lien = "inline-flex min-h-9 items-center rounded-full border border-line px-3.5 text-[13px] font-medium hover:border-ink";
  return (
    <div className="grid gap-3 rounded-xl bg-card p-3" data-demande-triee data-case={r.tri.case}>
      <p className="text-sm"><Badge tone={r.tri.case === "urgence" ? "bad" : r.tri.case === "a-regarder" ? "warn" : "info"}>{cases[r.tri.case]}</Badge> <span className="text-xs text-muted">{r.tri.raison}</span></p>
      <dl className="grid gap-0.5 text-sm" data-demande-resume>{champs.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-24 shrink-0 text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>
      {r.message ? <MessagePretCarte projectId={projectId} message={r.message} envoiGeste={envoiGeste} onChange={onChange} /> : <>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">{t("Votre réponse, prête à relire", "Your reply, ready to review")}</span>
          <textarea ref={champ} rows={5} className="w-full resize-none overflow-hidden rounded-xl border border-line bg-card p-3 text-[15px] leading-relaxed outline-none focus:border-ink" value={texte} onChange={(e) => setTexte(e.target.value)} data-reponse-texte />
        </label>
        {trous.length > 0 && <div className="grid gap-1.5 text-sm" data-reponse-trous>
          <p className="text-warn">{t("À compléter avant de l'envoyer :", "To fill in before sending:")}</p>
          <ul className="grid gap-1.5">{trous.map((x, i) => <li key={i}><button type="button" className="w-full rounded-xl bg-warn-soft px-3 py-2 text-left text-warn underline-offset-4 hover:underline" onClick={() => versLeTrou(i)}>{x}</button></li>)}</ul>
        </div>}
        {liens.trop_long && <p className="text-xs text-warn">{t("Réponse longue : certaines applications peuvent la couper. Préférez l'e-mail ou « Copier ».", "Long reply: some apps may cut it. Prefer email or “Copy”.")}</p>}
        <div className="flex flex-wrap items-center gap-2" data-reponse-gestes>
          {essai ? <>
            <span className="mr-auto text-sm">{t("Elle est partie ?", "Did it go?")}</span>
            <Button size="sm" loading={busy} onClick={() => void envoyee()} data-reponse-envoyee>{t("Oui, c'est envoyé", "Yes, it's sent")}</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEssai(null)}>{t("Pas encore", "Not yet")}</Button>
          </> : <>
            {/* Sur son téléphone, une urgence se rappelle : c'est le premier geste. */}
            {tel && appareil !== "ordinateur" && <a className={r.tri.case === "urgence" ? `${lien} border-ink bg-ink text-paper` : lien} href={`tel:${tel.replace(/[^\d+]/g, "")}`} data-geste="appeler">{t("Appeler", "Call")}</a>}
            {liens.email && <a className={lien} href={liens.email} onClick={(e) => partir(e, "email")} data-geste="email">{t("Envoyer par e-mail", "Send by email")}</a>}
            {envoiGeste && liens.sms && <a className={lien} href={liens.sms} onClick={(e) => partir(e, "sms")} data-geste="sms">{t("Envoyer par SMS", "Send by text")}</a>}
            {envoiGeste && liens.whatsapp && <a className={lien} href={liens.whatsapp} target="_blank" rel="noreferrer" onClick={(e) => partir(e, "whatsapp")} data-geste="whatsapp">WhatsApp</a>}
            <button type="button" className={lien} data-geste="copier" onClick={() => void copier()}>{t("Copier", "Copy")}</button>
            {agentUi && <button type="button" className={`${lien} border-transparent text-muted hover:text-ink`} onClick={() => offer({ projectId, text: t(`Écris-moi la réponse à la demande de ${r.resume!.qui}, reçue par mon site.`, `Write my answer to the request from ${r.resume!.qui}, received by my site.`) })} data-reponse-sina>{t("L'écrire avec SINA", "Write it with SINA")}</button>}
          </>}
        </div>
      </>}
    </div>
  );
}

export function SitePublication({ open, onClose, projectId, focusRequest, requestsOnly = false, inline = false, geste, occupe = false, onPage }: {
  /** Ouvre dans l'aperçu la page où il manque un texte. */
  onPage?: (path: string) => void;
  open: boolean; onClose: () => void; projectId: string; focusRequest?: string | null; requestsOnly?: boolean;
  /** Dans l'onglet Gestion : la liste est posée dans la page, avec les gestes « fiche client » et « devis ». */
  inline?: boolean; geste?: (id: string, devis: boolean) => void; occupe?: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const url = `/api/projects/${projectId}/site-publication`;
  const { data, reload, error } = useApi<Overview>(open ? url : null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reasons, setReasons] = useState<string[] | null>(null);
  const [slug, setSlug] = useState("");
  const [domain, setDomain] = useState("");
  const [policy, setPolicy] = useState<{ handle: string; title: string; text: string } | null>(null);
  const [recipient, setRecipient] = useState("");
  const [diag, setDiag] = useState<Overview["diagnostics"] | null>(null);
  const [showHandled, setShowHandled] = useState(!!focusRequest);
  const [openRequest, setOpenRequest] = useState<string | null>(focusRequest ?? null);
  // Une demande à laquelle il vient de répondre reste sous ses yeux, avec « Pas encore envoyé » s'il s'est trompé.
  const [repondues, garder] = useState<string[]>([]);
  const { demander, fenetre } = useConfirmation();
  async function effacer(id: string) {
    const oui = await demander({
      titre: t("Effacer cette demande ?", "Delete this request?"),
      texte: t("Le message et la réponse préparée disparaissent pour toujours. Si cette personne n'a rien fait d'autre, sa fiche quitte aussi vos clients.", "The message and the prepared reply are gone for good. If this person did nothing else, they leave your customers too."),
      bouton: t("Effacer", "Delete"), danger: true,
    });
    if (oui) void act("request-delete", { id }, t("Demande effacée.", "Request deleted."));
  }

  async function act(action: string, extra: Record<string, unknown> = {}, done?: string) {
    // Ouvrir une demande la note comme lue : ses gestes, juste dessous, se touchent aussitôt.
    const discret = action === "request-read";
    if (!discret) setBusy(action);
    try {
      const r = await studioFetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (body.reasons) setReasons(body.reasons);
        else toast("bad", body.error ?? t("Action impossible.", "Action failed."));
        return false;
      }
      if (action === "check") setReasons(body.reasons ?? []);
      if (action === "diagnose") setDiag(body.diagnostics ?? null);
      if (action === "publish") setReasons(null);
      if (done) toast("ok", done);
      await reload();
      // Une demande traitée ou effacée change aussi le carnet et l'histoire de la personne, ouverts à côté dans Gestion.
      window.dispatchEvent(new CustomEvent("studio:ecrit", { detail: url }));
      return true;
    } catch { toast("bad", t("La connexion a été coupée. Vérifiez votre réseau, puis réessayez.", "The connection dropped. Check your network, then try again.")); return false; }
    finally { if (!discret) setBusy(null); }
  }

  const studio = data?.addresses.find((a) => a.kind === "studio");
  const fresh = data?.requests.filter((r) => !r.handled_at) ?? [];
  const visible = (showHandled ? data?.requests : data?.requests.filter((r) => !r.handled_at || repondues.includes(r.id))) ?? [];
  // La demande qu'un lien ouvre d'abord, puis les urgences qui attendent, puis les plus récentes.
  const urgente = (r: Overview["requests"][number]) => !r.handled_at && r.tri?.case === "urgence";
  const shown = [...visible].sort((a, b) => Number(b.id === focusRequest) - Number(a.id === focusRequest) || Number(urgente(b)) - Number(urgente(a)));
  const notifLabel = (n: NotificationState) => ({
    sent: t("E-mail envoyé", "Email sent"),
    pending: t("E-mail en cours d'envoi", "Email being sent"),
    retrying: t("E-mail retardé : nouvel essai automatique", "Email delayed: automatic retry"),
    before_email: t("Reçue avant l'envoi par e-mail", "Received before email sending"),
    smtp_not_configured: t("Visible ici, e-mail en attente", "Shown here, email waiting"),
    failed: t("E-mail non envoyé", "Email not sent"),
    partial: t("E-mail envoyé à une partie des adresses", "Email sent to some addresses"),
    no_recipient: t("Visible ici seulement, sans e-mail", "Shown here only, no email"),
  })[n];
  const notifTone = (n: NotificationState) => (n === "sent" ? "ok" : n === "before_email" || n === "no_recipient" ? "neutral" : n === "failed" || n === "partial" ? "bad" : "warn") as "ok" | "bad" | "warn" | "neutral";
  const inbox = data && (
    <section className="grid gap-2">
      {fenetre}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{t("Demandes reçues", "Requests received")} {fresh.length > 0 && <Badge tone="info">{t(`${fresh.length} nouvelle(s)`, `${fresh.length} new`)}</Badge>}</h3>
        {data.requests.length > fresh.length && <Button size="sm" variant="ghost" onClick={() => setShowHandled(!showHandled)}>{showHandled ? t("Masquer les traitées", "Hide handled") : t("Afficher aussi les traitées", "Show handled too")}</Button>}
      </div>
      {!shown.length ? <p className="text-sm text-muted">{data.requests.length ? t("Aucune nouvelle demande.", "No new request.") : data.boutique ? t("Les messages écrits depuis votre boutique arrivent dans l'e-mail de votre boutique, pas ici. Collez-en un dans la conversation : SINA vous prépare la réponse.", "Messages written from your store arrive in your store's email, not here. Paste one into the conversation: SINA prepares your answer.") : !data.live ? t("Les demandes de vos visiteurs arriveront ici dès que votre site sera en ligne.", "Your visitors' requests will arrive here as soon as your site is online.") : t("Aucune demande reçue pour l'instant.", "No requests received yet.")}</p> : (
        <ul className="grid gap-2" data-site-requests>
          {shown.map((r) => (
            <li key={r.id} className={`rounded-xl border p-3 text-sm ${r.id === focusRequest ? "border-signal" : "border-line"}`} data-site-request={r.id} data-request-kind={r.kind} data-notification={r.notification}>
              <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => { setOpenRequest(openRequest === r.id ? null : r.id); if (!r.read_at) act("request-read", { id: r.id }); }} aria-expanded={openRequest === r.id}>
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"><span><span className="font-medium">{requestName(r.fields) || t("Visiteur", "Visitor")}</span> <span className="text-muted">· {r.kind === "devis" ? t("Devis", "Quote") : t("Contact", "Contact")} · {formatDate(r.created_at)}</span></span>{urgente(r) && <Badge tone="bad">{t("Urgence", "Urgent")}</Badge>}{!r.read_at && <Badge tone="info">{t("Non lue", "Unread")}</Badge>}{r.handled_at && <Badge>{t("Traitée", "Handled")}</Badge>}</span>
                <Badge tone={notifTone(r.notification)}>{notifLabel(r.notification)}</Badge>
              </button>
              {openRequest === r.id && (
                <div className="mt-2 grid gap-2" data-request-detail>
                  <p className="text-xs text-muted">{r.hostname}{r.page}{r.notification_error && <> · {t("motif\u00a0:", "reason:")} <code>{r.notification_error}</code></>}</p>
                  <DemandeTriee key={r.message?.id ?? "prete"} r={r} projectId={projectId} envoiGeste={!!data.envoiGeste} onChange={() => { garder([...repondues, r.id]); void reload(); }} />
                  {/* Résumée au-dessus, elle ne se lit pas deux fois : le message tel qu'il est arrivé s'ouvre d'un geste. */}
                  <details open={!r.tri} data-demande-recue>
                    {r.tri && <summary className="cursor-pointer text-muted">{t("Le message tel qu'il est arrivé", "The message as it arrived")}</summary>}
                    <dl className={`grid gap-0.5 ${r.tri ? "mt-2" : ""}`}>{Object.entries(r.fields).map(([k, v]) => <div key={k} className="flex gap-2"><dt className="shrink-0 text-muted">{t(fieldLabel(k), fieldLabelEn(k))}</dt><dd className="min-w-0 whitespace-pre-wrap break-words">{v}</dd></div>)}</dl>
                  </details>
                  <div className="flex flex-wrap gap-2">
                    {geste && <>
                      <Button size="sm" disabled={occupe} onClick={() => geste(r.id, true)}>{t("Préparer un devis", "Prepare a quote")}</Button>
                      <Button size="sm" variant="secondary" disabled={occupe} onClick={() => geste(r.id, false)}>{t("Voir sa fiche client", "See the customer")}</Button>
                    </>}
                    {r.email && !r.tri && <a className="inline-flex h-8 items-center rounded-full border border-line px-3 text-[13px]" href={`mailto:${encodeURIComponent(r.email)}`}>{t("Répondre par e-mail", "Reply by email")}</a>}
                    <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => act("request-handled", { id: r.id, handled: !r.handled_at })}>{r.handled_at ? t("Remettre en nouvelle", "Mark as new") : t("Marquer comme traitée", "Mark as handled")}</Button>
                    {(r.notification === "failed" || r.notification === "partial") && <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act("request-retry", { id: r.id }, t("Nouvel envoi lancé.", "New sending started."))}>{t("Renvoyer l'e-mail", "Send the email again")}</Button>}
                    <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void effacer(r.id)}>{t("Effacer", "Delete")}</Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">{t("Les demandes sont conservées 12 mois, puis effacées automatiquement. « Effacer » les supprime tout de suite (droit à l'effacement du visiteur).", "Requests are kept 12 months, then deleted automatically. “Delete” removes them right away (the visitor's right to erasure).")}</p>
    </section>
  );
  const loading = error ? (
    <div role="alert" className="grid gap-2">
      <p>{error}</p>
      <Button onClick={() => reload()}>{t("Réessayer", "Retry")}</Button>
    </div>
  ) : <p className="text-sm text-muted">{t("Chargement…", "Loading…")}</p>;
  if (requestsOnly && inline) return <div className="rounded-3xl border border-line bg-card p-4 sm:p-5" data-request-inbox>{inbox || loading}</div>;
  if (requestsOnly) return (
    <Modal open={open} onClose={onClose} title={t("Les demandes", "Requests")} wide>
      <div className="max-h-[72dvh] overflow-y-auto pr-1" data-request-inbox>
        {inbox ?? loading}
      </div>
    </Modal>
  );
  return (
    <Modal open={open} onClose={onClose} title={t("Publier votre site", "Publish your site")} wide>
      {!data ? loading : (
        <div className="grid max-h-[72dvh] gap-6 overflow-y-auto pr-1" data-site-publication>
          <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn" data-prototype-notice>
            {data.configured ? t("Votre site se publie pour l'instant sur une adresse d'essai. L'adresse publique définitive n'est pas encore ouverte.", "Your site is published to a test address for now. The final public address isn't open yet.") : t("La mise en ligne depuis le Studio n'est pas encore ouverte. Vous pouvez déjà tout préparer ici, ou télécharger votre site avec le bouton « Exporter ».", "Going live from the Studio isn't open yet. You can prepare everything here, or download your site with the “Export” button.")}
          </p>

          <section className="grid gap-2">
            <h3 className="font-semibold">{t("Votre site en ligne", "Your live site")}</h3>
            {data.live ? (
              <p className="text-sm" data-site-live>
                <Badge tone="ok">{t(`En ligne · publication ${data.live.number}`, `Live · publication ${data.live.number}`)}</Badge>{" "}
                <a className="underline" href={studio ? data.live.origin.replace(/\/\/[^:/]+/, `//${studio.hostname}`) : data.live.origin} target="_blank" rel="noreferrer">{studio?.hostname ?? data.live.origin}</a>
                <span className="text-muted"> · {formatDate(data.live.createdAt)} · {data.live.pages} {t("pages", "pages")}</span>
              </p>
            ) : <p className="text-sm text-muted">{t("Votre site n'est pas encore en ligne.", "Your site isn't live yet.")}</p>}
            {data.live && !data.freshness.upToDate && (
              <p className="rounded-xl bg-warn-soft p-3 text-xs text-warn" data-site-pending>
                {t("Modifications non publiées : le site en ligne n'affiche pas encore vos derniers changements", "Unpublished changes: the live site doesn't show your latest changes yet")}
                {(() => { const parts = [data.freshness.changedBiens ? t(`${data.freshness.changedBiens} bien(s) modifié(s)`, `${data.freshness.changedBiens} propert(y|ies) changed`) : "", data.freshness.changedCarte ? t(`${data.freshness.changedCarte} élément(s) de la carte modifié(s)`, `${data.freshness.changedCarte} menu item(s) changed`) : "", data.freshness.changedRealisations ? t(`${data.freshness.changedRealisations} réalisation(s) modifiée(s)`, `${data.freshness.changedRealisations} project(s) changed`) : "", data.freshness.themeChanged ? t("site modifié", "site changed") : ""].filter(Boolean); return parts.length ? <> ({parts.join(", ")})</> : null; })()}
                . {t("Ils sont visibles dans l'aperçu ; « Publier la version actuelle » les met en ligne.", "They're visible in the preview; “Publish the current version” puts them online.")}
              </p>
            )}
            {studio && <p className="text-xs text-muted">{t("Adresse :", "Address:")} <span className="font-medium text-ink" data-site-address>{studio.hostname}</span></p>}
            {data.configured && (
              <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (slug.trim()) act("address", { slug }, t("Adresse enregistrée.", "Address saved.")); }}>
                <input className="h-9 min-w-0 flex-1 rounded-full border border-line bg-card px-3 text-sm" placeholder={t("mon-entreprise", "my-business")} value={slug} onChange={(e) => setSlug(e.target.value)} aria-label={t("Adresse du site", "Site address")} />
                <span className="text-xs text-muted">.{data.sitesDomain}</span>
                <Button size="sm" variant="secondary" disabled={!!busy || !slug.trim()} type="submit">{t("Changer l'adresse", "Change address")}</Button>
              </form>
            )}
            {data.live && <p className="text-xs text-muted">{t("Après un changement d'adresse, republiez pour mettre à jour les liens de référencement du site.", "After changing the address, publish again to update the site's search links.")}</p>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" disabled={!!busy || !data.configured} loading={busy === "check"} onClick={() => act("check")}>{t("Vérifier avant de publier", "Check before publishing")}</Button>
              <Button size="sm" disabled={!!busy || !data.configured} loading={busy === "publish"} onClick={() => act("publish", {}, t("Site publié.", "Site published."))} data-site-publish>{t("Publier la version actuelle", "Publish the current version")}</Button>
              {data.live && <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act("unpublish", {}, t("Site retiré de la ligne.", "Site taken offline."))}>{t("Retirer le site", "Take offline")}</Button>}
            </div>
            {reasons && (reasons.length ? (
              <div className="rounded-xl border border-warn/40 p-3 text-sm" data-publish-reasons>
                <p className="font-medium text-warn">{t("À corriger avant de publier :", "To fix before publishing:")}</p>
                <ul className="mt-1 list-disc pl-5">{reasons.map((r, i) => { const chemin = /\((\/[^)\s]*)\)/.exec(r)?.[1]; return <li key={i}>{chemin ? r.replace(` (${chemin})`, "") : r}{chemin && onPage && <> <button type="button" className="font-medium underline" onClick={() => onPage(chemin)} data-publish-aller={chemin}>{t("Y aller", "Go there")}</button></>}</li>; })}</ul>
                <p className="mt-2 text-xs text-muted">{t("Une coordonnée ou une mention légale se remplit dans la fiche de votre entreprise ; un autre texte, en cliquant dessus dans l'aperçu.", "A contact detail or legal notice is filled in your business details; any other text, by clicking it in the preview.")}</p>
                <Button size="sm" variant="secondary" className="mt-2" onClick={() => window.dispatchEvent(new CustomEvent("studio:entreprise"))}>{t("Compléter votre fiche", "Complete your details")}</Button>
              </div>
            ) : <p className="text-sm text-ok" data-publish-ready>{t("Rien ne bloque la publication.", "Nothing blocks publishing.")}</p>)}
          </section>

          <section className="grid gap-2">
            <h3 className="font-semibold">{t("Pages légales", "Legal pages")}</h3>
            <p className="text-sm text-muted">{t("Le Studio les écrit avec les informations de votre entreprise. Faites-les relire si votre activité a des règles particulières.", "The Studio writes them from your business details. Have them reviewed if your activity has specific rules.")} <button type="button" className="font-medium text-ink underline" onClick={() => window.dispatchEvent(new CustomEvent("studio:entreprise"))}>{t("Compléter votre fiche", "Complete your details")}</button></p>
            <ul className="grid gap-2">
              {data.policies.map((p) => (
                <li key={p.handle} className="rounded-xl border border-line p-3 text-sm" data-policy={p.handle}>
                  {policy?.handle === p.handle ? (
                    <form className="grid gap-2" onSubmit={async (e) => { e.preventDefault(); if (await act("policy", policy, t("Page légale enregistrée.", "Legal page saved."))) setPolicy(null); }}>
                      <input className="h-9 rounded-lg border border-line bg-card px-3" value={policy.title} onChange={(e) => setPolicy({ ...policy, title: e.target.value })} aria-label={t("Titre", "Title")} />
                      <textarea className="min-h-48 rounded-lg border border-line bg-card p-3" value={policy.text} onChange={(e) => setPolicy({ ...policy, text: e.target.value })} aria-label={p.title} />
                      <div className="flex gap-2"><Button size="sm" type="submit" disabled={!!busy}>{t("Enregistrer", "Save")}</Button><Button size="sm" variant="ghost" type="button" onClick={() => setPolicy(null)}>{t("Annuler", "Cancel")}</Button></div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>{p.title}{/\[(À|A) compléter/.test(p.text) ? <Badge tone="warn" className="ml-2">{t("Il manque une information", "Something is missing")}</Badge> : p.duStudio ? <Badge tone="ok" className="ml-2">{t("Remplie avec votre fiche", "Filled from your details")}</Badge> : null}</span>
                      <Button size="sm" variant="ghost" onClick={() => setPolicy(p)}>{t("Lire et modifier", "Read and edit")}</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="grid gap-2">
            <h3 className="font-semibold">{t("Publications", "Publications")}</h3>
            {!data.publications.length ? <p className="text-sm text-muted">{t("Aucune publication.", "No publication yet.")}</p> : (
              <ul className="grid gap-2" data-publications>
                {data.publications.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm" data-publication={p.number}>
                    <span>{t(`Publication ${p.number}`, `Publication ${p.number}`)} · {formatDate(p.createdAt)} · {p.pages} {t("pages", "pages")} · {Math.max(1, Math.round(p.bytes / 1024))} Ko {p.live && <Badge tone="ok">{t("En ligne", "Live")}</Badge>}</span>
                    {p.purged ? <Badge>{t("Ancienne version : fichiers purgés", "Old version: files purged")}</Badge> : !p.live && <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => act("restore", { publicationId: p.id }, t(`Publication ${p.number} remise en ligne.`, `Publication ${p.number} back online.`))}>{t("Remettre en ligne", "Put back online")}</Button>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="-mt-4 text-xs text-muted" data-site-storage>{t(`Espace utilisé : ${Math.round(data.storage.used / 1048576)} Mo sur ${Math.round(data.storage.limit / 1048576)} Mo inclus. Les ${data.storage.keep} versions les plus récentes restent restaurables ; les plus anciennes sont purgées automatiquement (jamais la version en ligne).`, `Space used: ${Math.round(data.storage.used / 1048576)} MB of ${Math.round(data.storage.limit / 1048576)} MB included. The ${data.storage.keep} most recent versions stay restorable; older ones are purged automatically (never the live one).`)}</p>

          <section className="grid gap-2" data-site-diagnostics>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{t("Diagnostic du site", "Site diagnostics")}</h3>
              <Button size="sm" variant="secondary" disabled={!!busy} loading={busy === "diagnose"} onClick={() => act("diagnose")}>{t("Vérifier le site en ligne", "Check the live site")}</Button>
            </div>
            {diag && (
              <ul className="grid gap-1 rounded-xl border border-line p-3 text-sm" data-diagnostics-result={diag.ok ? "ok" : "problems"}>
                {diag.checks.map((c) => <li key={c.key} className="flex gap-2"><Badge tone={c.ok ? "ok" : "warn"}>{c.ok ? t("OK", "OK") : t("À voir", "Check")}</Badge><span>{c.detail}</span></li>)}
              </ul>
            )}
          </section>

          <section className="grid gap-2" data-site-notifications>
            <h3 className="font-semibold">{t("Recevoir les demandes par e-mail", "Receive requests by email")}</h3>
            <p className="text-xs text-muted">{t("Chaque demande de devis ou de contact vous est envoyée par e-mail ; vous répondez au visiteur directement depuis votre boîte. Une copie reste ici.", "Each quote or contact request is emailed to you; you reply to the visitor straight from your inbox. A copy stays here.")}</p>
            {!data.notifications.smtp && <p className="rounded-xl bg-warn-soft p-3 text-xs text-warn" data-smtp-missing>{t("L'envoi d'e-mails n'est pas encore configuré sur le studio : les demandes sont bien enregistrées ici, et leurs e-mails partiront dès que l'envoi sera configuré (dans les 7 jours).", "Email sending isn't configured on the studio yet: requests are saved here, and their emails will go out as soon as sending is configured (within 7 days).")}</p>}
            <ul className="grid gap-2">
              {data.notifications.recipients.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm" data-recipient={r.email}>
                  <span className="min-w-0 break-all">{r.email} {r.status === "verified" ? <Badge tone="ok">{r.source === "account" ? t("Adresse du compte", "Account address") : t("Confirmée", "Confirmed")}</Badge> : <Badge tone="warn">{t("En attente de confirmation", "Awaiting confirmation")}</Badge>}</span>
                  <span className="flex gap-2">
                    {r.status === "pending" && <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act("recipient-resend", { email: r.email }, t("Nouveau lien envoyé.", "New link sent."))}>{t("Renvoyer le lien", "Resend link")}</Button>}
                    <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act("recipient-remove", { id: r.id }, t("Adresse retirée.", "Address removed."))}>{t("Retirer", "Remove")}</Button>
                  </span>
                </li>
              ))}
            </ul>
            {!data.notifications.recipients.some((r) => r.status === "verified") && <p className="text-sm text-bad" data-no-recipient>{t("Aucune adresse confirmée : les demandes restent seulement ici.", "No confirmed address: requests stay only here.")}</p>}
            {data.notifications.recipients.length < 3 && (
              <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (recipient.trim()) act("recipient-add", { email: recipient }, t("Adresse ajoutée. Si ce n'est pas celle de votre compte, un lien de confirmation lui a été envoyé.", "Address added. If it isn't your account address, a confirmation link was sent to it.")).then((x) => x && setRecipient("")); }}>
                <input type="email" className="h-9 min-w-0 flex-1 rounded-full border border-line bg-card px-3 text-sm" placeholder="contact@mon-entreprise.fr" value={recipient} onChange={(e) => setRecipient(e.target.value)} aria-label={t("Adresse qui recevra les demandes", "Address that will receive requests")} />
                <Button size="sm" variant="secondary" type="submit" disabled={!!busy || !recipient.trim()}>{t("Ajouter l'adresse", "Add address")}</Button>
              </form>
            )}
            <p className="text-xs text-muted">{t("3 adresses au plus. Une nouvelle adresse ne reçoit rien avant d'avoir confirmé le lien qui lui est envoyé.", "3 addresses at most. A new address receives nothing until it confirms the link sent to it.")}</p>
          </section>

          {inbox}

          {data.assistante && (
            <section className="grid gap-2" data-assistante-studio>
              <h3 className="font-semibold">{t("L'assistante IA de votre site", "Your site's AI assistant")}</h3>
              <p className="text-xs text-muted">{t("Une bulle « Assistante IA » sur votre site, pour que vos visiteurs aient leur réponse tout de suite, même la nuit.", "An “AI assistant” bubble on your site, so your visitors get their answer straight away, even at night.")}</p>
              <AssistanteDuSite projectId={projectId} />
              {data.assistante.aujourdhui.length > 0 && (
                <ul className="grid gap-2" data-assistante-echanges>
                  {data.assistante.aujourdhui.map((e, i) => (
                    <li key={i} className="rounded-xl border border-line p-3 text-sm">
                      <p><span className="text-muted">{t("Visiteur\u00a0:", "Visitor:")}</span> {e.question}</p>
                      <p><span className="text-muted">{t("Assistante\u00a0:", "Assistant:")}</span> {e.reponse} {e.transmis ? <Badge tone="warn">{t("À vous de répondre", "Passed on to you")}</Badge> : null}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="grid gap-2">
            <h3 className="font-semibold">{t("Votre propre nom de domaine", "Your own domain name")}</h3>
            <p className="text-xs text-muted">{data.customDomainsServed ? t("Reliez un domaine que vous possédez déjà.", "Connect a domain you already own.") : t("Vous pouvez le préparer ; le Studio ne met pas encore en ligne les sites sous leur propre nom de domaine.", "You can prepare it; the Studio doesn't put sites online under their own domain name yet.")}</p>
            <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (domain.trim()) act("domain-add", { hostname: domain }, t("Domaine ajouté : suivez les instructions DNS.", "Domain added: follow the DNS instructions.")).then((x) => x && setDomain("")); }}>
              <input className="h-9 min-w-0 flex-1 rounded-full border border-line bg-card px-3 text-sm" placeholder="www.mon-entreprise.fr" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label={t("Nom de domaine", "Domain name")} />
              <Button size="sm" variant="secondary" type="submit" disabled={!!busy || !domain.trim() || !data.configured}>{t("Ajouter", "Add")}</Button>
            </form>
            {data.domains.map((d) => {
              const proofOk = !["pending_dns", "lost"].includes(d.state);
              const pointOk = ["active", "not_served"].includes(d.state);
              const label = {
                pending_dns: t("Étape 1 : preuve de propriété à ajouter", "Step 1: proof of ownership to add"),
                pointing: t("Propriété prouvée · étape 2 : pointage à faire", "Ownership proven · step 2: pointing to do"),
                active: t("Actif", "Active"),
                not_served: t("Prêt · le Studio ne met pas encore en ligne ce nom de domaine", "Ready · the Studio doesn't put this domain name online yet"),
                disabled: t("Désactivé", "Disabled"),
                reverify: t("À revérifier (le site a changé de propriétaire)", "To verify again (the site changed owner)"),
                lost: t("Perdu : preuve DNS disparue", "Lost: DNS proof gone"),
              }[d.state];
              const tone = d.state === "active" ? "ok" : d.state === "lost" || d.state === "reverify" ? "bad" : d.state === "disabled" ? "neutral" : "warn";
              return (
                <div key={d.hostname} className="grid gap-2 rounded-xl border border-line p-3 text-sm" data-custom-domain={d.hostname} data-domain-state={d.state}>
                  <p className="font-medium">{d.hostname} <Badge tone={tone as "ok" | "bad" | "warn" | "neutral"}>{label}</Badge></p>
                  <ol className="grid gap-1.5 text-xs">
                    <li className="flex gap-2"><Badge tone={proofOk ? "ok" : "warn"}>1</Badge><span>{t("Montrez que ce nom est à vous : là où vous l'avez acheté, ajoutez cette ligne", "Show that this name is yours: where you bought it, add this line")} <code className="break-all">TXT {d.dns.txt.name} = {d.dns.txt.value}</code>. {t("Laissez-le en place : il est revérifié chaque jour.", "Leave it in place: it's checked again every day.")}</span></li>
                    <li className="flex gap-2"><Badge tone={pointOk ? "ok" : "warn"}>2</Badge><span>{t("Pointage —", "Pointing —")} {d.dns.pointing.values.length ? <code className="break-all">{d.dns.pointing.type === "CNAME" ? `CNAME ${d.dns.pointing.name} → ${d.dns.pointing.values[0]}` : `A/AAAA ${d.dns.pointing.name} → ${d.dns.pointing.values.join(", ")}`}</code> : null} {d.dns.pointing.note}{d.dns.apex && <> {t("Conseil : reliez aussi « www ».", "Tip: also connect “www”.")}</>}</span></li>
                    <li className="flex gap-2"><Badge tone={d.state === "active" ? "ok" : "neutral"}>3</Badge><span>{d.state === "active" ? t("La connexion protégée (https) se met en place toute seule à la première visite.", "The secure connection (https) sets itself up on the first visit.") : t("La connexion protégée (https) se met en place toute seule, une fois les étapes 1 et 2 faites et les noms de domaine ouverts par le Studio.", "The secure connection (https) sets itself up, once steps 1 and 2 are done and domain names are opened by the Studio.")}</span></li>
                  </ol>
                  {d.checkError && <p className="text-xs text-warn" data-domain-error>{d.checkError}</p>}
                  {d.checkedAt && <p className="text-xs text-muted">{t("Dernière vérification :", "Last check:")} {formatDate(d.checkedAt)}</p>}
                  <div className="flex flex-wrap gap-2">
                    {d.state !== "disabled" && <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => act("domain-verify", { hostname: d.hostname })}>{t("Vérifier", "Verify")}</Button>}
                    {d.state === "disabled"
                      ? <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => act("domain-enable", { hostname: d.hostname, enabled: true }, t("Domaine revérifié.", "Domain verified again."))}>{t("Réactiver", "Re-enable")}</Button>
                      : proofOk && <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act("domain-enable", { hostname: d.hostname, enabled: false }, t("Domaine désactivé : il n'est plus servi.", "Domain disabled: it's no longer served."))}>{t("Désactiver", "Disable")}</Button>}
                    <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act("domain-remove", { hostname: d.hostname }, t("Domaine retiré.", "Domain removed."))}>{t("Retirer", "Remove")}</Button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}
    </Modal>
  );
}
