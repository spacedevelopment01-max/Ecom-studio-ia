"use client";
/**
 * La réservation en ligne d'une entreprise de services : une question à la fois, sur le service réel du Studio (mêmes
 * créneaux, même protection contre deux réservations au même moment que les thèmes). L'accès au rendez-vous est dans le
 * fragment de l'adresse, jamais envoyé au serveur avec la page.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarCheck, ChevronLeft, ChevronRight, Download, MapPin, Phone } from "lucide-react";
import { premierDuMois } from "@/lib/i18n";

type Prestation = { id: string; nom: string; detail: string; duree: number; prix: number | null; des: boolean };
type Rdv = { number: string; status: string; service: string; serviceName: string; staff: string; date: string; time: string; duration: number; price: number | null };
type Langue = "fr" | "en";
type Props = { pid: string; /** Plus aucune réservation en ligne : un rendez-vous déjà pris se retrouve et s'annule, rien d'autre. */ ferme?: boolean; /** La langue du projet : celle dans laquelle l'entreprise parle à ses clients. */ langue?: Langue; nom: string; adresse: string; telephone: string; delai: number; horizon: number; fuseau: string; prestations: Prestation[]; equipe: { id: string; nom: string; titre: string }[] };

const duree = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`);
const ERREURS: Record<string, [string, string]> = {
  unavailable: ["Ce moment vient d'être pris. Choisissez-en un autre, vos informations sont gardées.", "That time was just taken. Pick another one, your details are kept."],
  duplicate: ["Vous avez déjà un rendez-vous à ce moment-là.", "You already have an appointment at that time."],
  too_late: ["Il est trop tard pour changer ce rendez-vous en ligne. Appelez l'entreprise.", "It's too late to change this appointment online. Please call the business."],
  rate: ["Trop d'essais en peu de temps. Réessayez dans quelques minutes.", "Too many attempts in a short time. Try again in a few minutes."],
  not_live: ["Les réservations en ligne sont fermées pour le moment.", "Online booking is closed for now."],
  expired: ["Ce lien n'est plus valable.", "This link is no longer valid."],
  not_found: ["Ce rendez-vous est introuvable.", "This appointment can't be found."],
  invalid: ["Vérifiez votre nom, votre e-mail et votre téléphone.", "Check your name, email and phone number."],
};
/** Les mots, les dates et les heures de la page, dans la langue de l'entreprise. */
export function motsDeLaPage(langue: Langue) {
  const en = langue === "en", t = (fr: string, anglais: string) => (en ? anglais : fr), region = en ? "en-GB" : "fr-FR";
  return {
    t,
    euros: (n: number) => n.toLocaleString(region, { style: "currency", currency: "EUR", minimumFractionDigits: n % 1 ? 2 : 0 }),
    jour: (d: string) => premierDuMois(new Date(`${d}T12:00:00`).toLocaleDateString(region, { weekday: "long", day: "numeric", month: "long", year: "numeric" })),
    mois: (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString(region, { month: "long", year: "numeric" }),
    heure: (h: string) => (en ? h : h.replace(":", " h ").replace(/ 00$/, "")),
    semaine: en ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"],
    phrase: (code: string) => (ERREURS[code] ?? ["La réservation n'a pas pu se faire. Réessayez dans un instant.", "The booking didn't go through. Try again in a moment."])[en ? 1 : 0],
  };
}
/** Les minutes d'ici au rendez-vous, à l'heure de l'entreprise : le téléphone du client peut être réglé sur un autre fuseau. */
export function minutesAvant(rdv: { date: string; time: string }, fuseau: string, maintenant = Date.now()) {
  const [jour, heure] = new Intl.DateTimeFormat("sv-SE", { timeZone: fuseau, dateStyle: "short", timeStyle: "short" }).format(maintenant).split(" ");
  return (Date.parse(`${rdv.date}T${rdv.time}:00Z`) - Date.parse(`${jour}T${heure}:00Z`)) / 60_000;
}
const champ = "h-12 w-full rounded-xl border border-black/20 bg-white px-4 text-base text-black";
const bouton = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-black px-6 text-base font-medium text-white disabled:opacity-40";
const discret = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-black/20 px-5 text-sm font-medium disabled:opacity-40";

export function Reserver(p: Props) {
  const { t, euros, jour, heure, phrase } = motsDeLaPage(p.langue ?? "fr");
  const base = `/api/public/salon/${p.pid}`;
  const [jeton, setJeton] = useState("");
  const [mien, setMien] = useState<Rdv | null>(null);
  const [courriel, setCourriel] = useState("");
  const [deplace, setDeplace] = useState(false);
  const [prestation, setPrestation] = useState(p.prestations.length === 1 ? p.prestations[0].id : "");
  const [qui, setQui] = useState("any");
  const [moment, setMoment] = useState<{ date: string; time: string } | null>(null);
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", phone: "", note: "", terms: false });
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [sur, setSur] = useState(false);
  const [essai, setEssai] = useState(0);
  const cle = useRef("");

  const appeler = useCallback(async (chemin: string, o: { corps?: unknown; jeton?: string } = {}) => {
    const r = await fetch(`${base}/${chemin}`, { method: o.corps === undefined ? "GET" : "POST", headers: { ...(o.corps === undefined ? {} : { "Content-Type": "application/json" }), ...(o.jeton ? { "X-Client-Token": o.jeton } : {}) }, ...(o.corps === undefined ? {} : { body: JSON.stringify(o.corps) }) });
    const b = await r.json().catch(() => ({ error: "server" }));
    if (!r.ok) throw new Error(b.error ?? "server");
    return b;
  }, [base]);

  useEffect(() => {
    const c = new URLSearchParams(window.location.hash.slice(1)).get("c");
    if (!c) return;
    setJeton(c);
    appeler("me", { jeton: c }).then((m) => { const r = m.upcoming[0] ?? m.past[0]; if (r) setMien(r); }).catch((e) => setErreur(motsDeLaPage(p.langue ?? "fr").phrase((e as Error).message)));
  }, [appeler, p.langue]);

  async function faire(action: () => Promise<void>) {
    if (envoi) return;
    setEnvoi(true); setErreur("");
    try { await action(); } catch (e) {
      const code = (e as Error).message;
      setErreur(phrase(code));
      if (code === "unavailable") { setMoment(null); setEssai((n) => n + 1); }
    } finally { setEnvoi(false); }
  }
  const reserver = () => faire(async () => {
    cle.current ||= crypto.randomUUID();
    const r = await appeler("appointments", { corps: { ...f, service: prestation, staff: qui, ...moment, idem: cle.current } });
    setMien(r.appointment); setCourriel(r.email);
    if (r.clientToken) { setJeton(r.clientToken); window.history.replaceState(null, "", `#c=${encodeURIComponent(r.clientToken)}`); }
  });
  const changer = () => faire(async () => { const r = await appeler(`appointments/${mien!.number}/move`, { corps: moment, jeton }); setMien(r.appointment); setDeplace(false); setMoment(null); setCourriel(""); });
  const annuler = () => faire(async () => { const r = await appeler(`appointments/${mien!.number}/cancel`, { corps: {}, jeton }); setMien(r.appointment); setSur(false); });
  function agenda() {
    if (!mien) return;
    const [h, m] = mien.time.split(":").map(Number), fin = h * 60 + m + mien.duration, d = mien.date.replace(/-/g, "");
    const net = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n"), hm = (x: number) => `${String(Math.floor(x / 60) % 24).padStart(2, "0")}${String(x % 60).padStart(2, "0")}00`;
    const t = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Rendez-vous//FR", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:${mien.number}@rendez-vous`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART;TZID=${p.fuseau}:${d}T${hm(h * 60 + m)}`, `DTEND;TZID=${p.fuseau}:${d}T${hm(Math.min(fin, 1439))}`, `SUMMARY:${net(`${mien.serviceName}, ${p.nom}`)}`, ...(p.adresse ? [`LOCATION:${net(p.adresse)}`] : []), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "text/calendar" })); a.download = "rendez-vous.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const s = p.prestations.find((x) => x.id === (deplace ? mien?.service : prestation));
  const choix = !p.ferme && !!s && (!mien || deplace);
  const joindre = p.telephone ? t(`appelez le ${p.telephone}`, `call ${p.telephone}`) : t("contactez directement l'entreprise", "contact the business directly");
  const reste = mien ? minutesAvant(mien, p.fuseau) : 0, passe = !!mien && reste < 0;
  /** Trop près du rendez-vous : on le dit d'emblée au lieu de laisser essayer (la même règle que le serveur). */
  const fige = !!mien && reste <= p.delai * 60;
  return (
    <div lang={p.langue ?? "fr"} className="min-h-dvh bg-[#f7f6f3] text-black" style={{ colorScheme: "light" }}>
      <main className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8 sm:py-14 [overflow-wrap:anywhere]">
        <header className="grid gap-2">
          <p className="text-sm text-black/60">{p.nom}</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{mien && !deplace ? (mien.status === "canceled" ? t("Votre rendez-vous est annulé", "Your appointment is cancelled") : t("Votre rendez-vous", "Your appointment")) : deplace ? t("Choisir un autre moment", "Pick another time") : t("Prendre rendez-vous", "Book an appointment")}</h1>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-black/70">
            {p.adresse && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4 shrink-0" />{p.adresse}</span>}
            {p.telephone && <a className="inline-flex items-center gap-1.5 underline" href={`tel:${p.telephone.replace(/[^\d+]/g, "")}`}><Phone className="size-4" />{p.telephone}</a>}
          </p>
        </header>
        {erreur && <p role="alert" className="rounded-xl bg-[#fbe9e7] p-4 text-sm text-[#8a1c0f]">{erreur}</p>}

        {mien && !deplace && (
          <section className="grid gap-5 rounded-3xl bg-white p-6 shadow-sm" data-rdv-confirme={mien.number}>
            <div className="flex items-start gap-4">
              <CalendarCheck className="mt-1 size-7 shrink-0" />
              <div className="grid gap-1">
                <p className="text-lg font-semibold first-letter:uppercase">{jour(mien.date)} {t("à", "at")} {heure(mien.time)}</p>
                <p>{mien.serviceName} · {duree(mien.duration)}{mien.price != null ? ` · ${euros(mien.price)}` : ""}</p>
                <p className="text-sm text-black/60">{t("Référence", "Reference")} {mien.number}</p>
              </div>
            </div>
            {mien.status === "confirmed" && courriel && <p className="text-sm text-black/70">{courriel === "sent" ? t("La confirmation vient de partir à votre adresse e-mail.", "The confirmation was just sent to your email address.") : t("Gardez cette page ou ajoutez le rendez-vous à votre agenda : aucun e-mail de confirmation n'est parti.", "Keep this page or add the appointment to your calendar: no confirmation email was sent.")}</p>}
            {mien.status === "confirmed" && !passe && (
              <>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={bouton} onClick={agenda}><Download className="size-4" />{t("Ajouter à mon agenda", "Add to my calendar")}</button>
                  {!fige && !p.ferme && <button type="button" className={discret} onClick={() => { setDeplace(true); setMoment(null); setErreur(""); }}>{t("Déplacer", "Move")}</button>}
                  {!fige && <button type="button" className={discret} onClick={() => setSur(true)}>{t("Annuler", "Cancel")}</button>}
                </div>
                {sur && <div className="grid gap-3 rounded-2xl bg-[#f7f6f3] p-4 text-sm"><p>{t("Voulez-vous vraiment annuler ce rendez-vous ?", "Do you really want to cancel this appointment?")}</p><div className="flex flex-wrap gap-2"><button type="button" className={bouton} disabled={envoi} onClick={annuler}>{t("Oui, annuler", "Yes, cancel it")}</button><button type="button" className={discret} onClick={() => setSur(false)}>{t("Non, le garder", "No, keep it")}</button></div></div>}
                {fige ? <p className="text-sm text-black/70">{t(`Il a lieu dans moins de ${p.delai} heure${p.delai > 1 ? "s" : ""}. Pour le changer, ${p.telephone ? `appelez le ${p.telephone}` : "contactez directement l'entreprise"}.`, `It takes place in less than ${p.delai} hour${p.delai === 1 ? "" : "s"}. To change it, ${p.telephone ? `call ${p.telephone}` : "contact the business directly"}.`)}</p> : p.delai > 0 && <p className="text-xs text-black/60">{t(`Vous pouvez le changer ici jusqu'à ${p.delai} heure${p.delai > 1 ? "s" : ""} avant.`, `You can change it here up to ${p.delai} hour${p.delai === 1 ? "" : "s"} before.`)}</p>}
              </>
            )}
            {p.ferme && mien.status === "confirmed" && !passe && !fige && <p className="text-sm text-black/70">{t(`Pour changer de moment, ${joindre} : les réservations en ligne sont fermées.`, `To change the time, ${joindre}: online booking is closed.`)}</p>}
            {mien.status === "canceled" && !p.ferme && <button type="button" className={`${bouton} justify-self-start`} onClick={() => { setMien(null); setJeton(""); setMoment(null); cle.current = ""; window.history.replaceState(null, "", window.location.pathname); }}>{t("Prendre un autre rendez-vous", "Book another appointment")}</button>}
          </section>
        )}

        {!mien && p.ferme && <p className="rounded-2xl bg-white p-5 shadow-sm" data-rdv-ferme>{t(`Les réservations en ligne sont fermées pour le moment. Pour un rendez-vous, ${joindre}.`, `Online booking is closed for now. For an appointment, ${joindre}.`)}</p>}
        {!mien && !p.ferme && (
          <section className="grid gap-3">
            <h2 className="text-lg font-semibold">{t("De quoi avez-vous besoin ?", "What do you need?")}</h2>
            {!p.prestations.length && <p className="text-sm">{t("Aucune prestation n'est ouverte à la réservation pour le moment.", "No service is open for booking right now.")}</p>}
            {p.prestations.map((x) => (
              <button key={x.id} type="button" aria-pressed={prestation === x.id} onClick={() => { setPrestation(x.id); setQui("any"); setMoment(null); setErreur(""); }} className="grid gap-1 rounded-2xl border border-black/10 bg-white p-4 text-left aria-pressed:border-black aria-pressed:ring-1 aria-pressed:ring-black">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4"><strong>{x.nom}</strong><span className="text-sm text-black/70">{duree(x.duree)}{x.prix != null ? ` · ${x.des ? t("dès ", "from ") : ""}${euros(x.prix)}` : ""}</span></span>
                {x.detail && <span className="text-sm text-black/60">{x.detail}</span>}
              </button>
            ))}
          </section>
        )}
        {choix && !deplace && p.equipe.length > 1 && (
          <section className="grid gap-3">
            <h2 className="text-lg font-semibold">{t("Avec qui ?", "With whom?")}</h2>
            <div className="flex flex-wrap gap-2">{[{ id: "any", nom: t("Peu importe", "No preference") }, ...p.equipe].map((x) => <button key={x.id} type="button" aria-pressed={qui === x.id} onClick={() => { setQui(x.id); setMoment(null); }} className={`${discret} bg-white aria-pressed:bg-black aria-pressed:text-white`}>{x.nom}</button>)}</div>
          </section>
        )}
        {deplace && !s && <p className="rounded-2xl bg-white p-4 text-sm shadow-sm">{t(`« ${mien!.serviceName} » ne se réserve plus en ligne. Pour changer de moment, ${p.telephone ? `appelez le ${p.telephone}` : "contactez directement l'entreprise"}.`, `“${mien!.serviceName}” can no longer be booked online. To change the time, ${p.telephone ? `call ${p.telephone}` : "contact the business directly"}.`)}</p>}
        {choix && <Moments langue={p.langue ?? "fr"} key={`${s!.id}-${qui}-${essai}`} appeler={appeler} service={s!.id} qui={deplace ? mien!.staff : qui} sauf={deplace ? mien!.number : ""} jeton={jeton} fuseau={p.fuseau} horizon={p.horizon} moment={moment} choisir={(m) => { setMoment(m); setErreur(""); }} />}

        {choix && moment && (deplace ? (
          <div className="flex flex-wrap gap-2"><button type="button" className={bouton} disabled={envoi} onClick={changer}>{t(`Déplacer au ${jour(moment.date)} à ${heure(moment.time)}`, `Move to ${jour(moment.date)} at ${heure(moment.time)}`)}</button></div>
        ) : (
          <form className="grid gap-4 rounded-3xl bg-white p-5 shadow-sm sm:p-6" onSubmit={(e) => { e.preventDefault(); void reserver(); }}>
            <h2 className="text-lg font-semibold">{t("Vos coordonnées", "Your details")}</h2>
            <p className="text-sm text-black/70"><span className="first-letter:uppercase">{s!.nom}</span>, {jour(moment.date)} {t("à", "at")} {heure(moment.time)}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm">{t("Prénom", "First name")}<input className={champ} required maxLength={80} autoComplete="given-name" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></label>
              <label className="grid gap-1.5 text-sm">{t("Nom", "Last name")}<input className={champ} required maxLength={80} autoComplete="family-name" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></label>
              <label className="grid gap-1.5 text-sm">{t("E-mail", "Email")}<input className={champ} type="email" required maxLength={160} autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label className="grid gap-1.5 text-sm">{t("Téléphone", "Phone")}<input className={champ} type="tel" required maxLength={24} autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
            </div>
            <label className="grid gap-1.5 text-sm">{t("Un mot pour nous (facultatif)", "A note for us (optional)")}<textarea className={`${champ} h-24 py-3`} maxLength={600} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
            <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" required checked={f.terms} onChange={(e) => setF({ ...f, terms: e.target.checked })} /><span>{t(`Je confirme ma demande. ${p.nom} utilise ces informations seulement pour ce rendez-vous.`, `I confirm my request. ${p.nom} uses these details for this appointment only.`)}</span></label>
            <button className={bouton} disabled={envoi}>{envoi ? t("Un instant…", "One moment…") : t("Confirmer le rendez-vous", "Confirm the appointment")}</button>
          </form>
        ))}
        {deplace && <button type="button" className={`${discret} justify-self-start`} onClick={() => { setDeplace(false); setMoment(null); setErreur(""); }}>{t("Garder mon rendez-vous comme il est", "Keep my appointment as it is")}</button>}
      </main>
    </div>
  );
}

function Moments({ langue, appeler, service, qui, sauf, jeton, fuseau, horizon, moment, choisir }: { langue: Langue; appeler: (c: string, o?: { jeton?: string }) => Promise<any>; service: string; qui: string; sauf: string; jeton: string; fuseau: string; horizon: number; moment: { date: string; time: string } | null; choisir: (m: { date: string; time: string } | null) => void }) {
  const { t, jour, mois: nomDuMois, semaine } = motsDeLaPage(langue);
  const auj = new Intl.DateTimeFormat("en-CA", { timeZone: fuseau }).format(new Date());
  const [mois, setMois] = useState(auj.slice(0, 7));
  const [jours, setJours] = useState<Record<string, string> | null>(null);
  // Chaque clic sur un jour relit ses heures : un jour qui n'a pas répondu se redemande d'un second clic.
  const [{ date, clic }, setDate] = useState({ date: "", clic: 0 });
  const [heures, setHeures] = useState<string[] | "ratees" | null>(null);
  const [rate, setRate] = useState(false);
  const recule = useRef(false);
  const q = `service=${encodeURIComponent(service)}&staff=${encodeURIComponent(qui)}${sauf ? `&except=${encodeURIComponent(sauf)}` : ""}`;
  const dernier = new Date(Date.parse(`${auj}T12:00:00Z`) + horizon * 86400000).toISOString().slice(0, 7);
  const voisin = (n: number) => { const [a, m] = mois.split("-").map(Number); return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7); };
  useEffect(() => {
    let vif = true; setJours(null); setRate(false);
    appeler(`month?month=${mois}&${q}`, { jeton }).then((r) => {
      if (!vif) return;
      setJours(r.days);
      // Un mois sans aucun moment libre : on avance tout seul au suivant, jusqu'au dernier mois ouvert. Jamais quand le client vient de revenir en arrière.
      if (!recule.current && !Object.values(r.days).includes("open") && mois < dernier) setMois(voisin(1));
    }).catch(() => vif && setRate(true));
    return () => { vif = false; };
  }, [mois, q, jeton, appeler]);
  useEffect(() => {
    if (!date) return;
    let vif = true; setHeures(null);
    appeler(`availability?date=${date}&${q}`, { jeton }).then((r) => vif && setHeures(r.slots.filter((x: { available: boolean }) => x.available).map((x: { time: string }) => x.time))).catch(() => vif && setHeures("ratees"));
    return () => { vif = false; };
  }, [date, clic, q, jeton, appeler]);
  const [a, m] = mois.split("-").map(Number), vides = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7, nb = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return (
    <section className="grid gap-4 rounded-3xl bg-white p-4 shadow-sm sm:p-6" data-moments>
      <div className="flex items-center justify-between">
        <button type="button" className="grid size-11 place-items-center rounded-full disabled:opacity-25" aria-label={t("Mois précédent", "Previous month")} disabled={mois <= auj.slice(0, 7)} onClick={() => { recule.current = true; setMois(voisin(-1)); }}><ChevronLeft /></button>
        <h2 className="text-lg font-semibold first-letter:uppercase">{nomDuMois(mois)}</h2>
        <button type="button" className="grid size-11 place-items-center rounded-full disabled:opacity-25" aria-label={t("Mois suivant", "Next month")} disabled={mois >= dernier} onClick={() => { recule.current = false; setMois(voisin(1)); }}><ChevronRight /></button>
      </div>
      {rate && <p role="alert" className="text-sm text-[#8a1c0f]">{t("Le calendrier ne répond pas. Rechargez la page.", "The calendar isn't responding. Reload the page.")}</p>}
      <div className="grid grid-cols-7 gap-1 text-center" aria-busy={!jours}>
        {semaine.map((x) => <span key={x} className="py-1 text-xs text-black/60">{x}</span>)}
        {Array.from({ length: vides }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: nb }, (_, i) => { const d = `${mois}-${String(i + 1).padStart(2, "0")}`, ouvert = jours?.[d] === "open"; return <button key={d} type="button" disabled={!ouvert} aria-pressed={date === d} aria-label={`${jour(d)}${ouvert ? "" : t(", indisponible", ", unavailable")}`} data-jour={d} onClick={() => { setDate((x) => ({ date: d, clic: x.clic + 1 })); choisir(null); }} className="aspect-square min-h-10 rounded-full text-sm font-medium enabled:bg-[#f0eee8] enabled:hover:bg-black/15 disabled:font-normal disabled:text-black/30 aria-pressed:!bg-black aria-pressed:text-white">{i + 1}</button>; })}
      </div>
      {jours && !Object.values(jours).includes("open") && <p className="text-sm text-black/70">{t("Aucun moment libre ce mois-ci.", "No free time this month.")}</p>}
      {date && (
        <div className="grid gap-3 border-t border-black/10 pt-4">
          <p className="font-medium first-letter:uppercase">{jour(date)}</p>
          {heures === "ratees" ? <p role="alert" className="text-sm text-[#8a1c0f]">{t("Les heures de ce jour n'ont pas répondu. Touchez le jour à nouveau.", "This day's times didn't load. Tap the day again.")}</p> : !heures ? <p className="text-sm text-black/60">{t("Un instant…", "One moment…")}</p> : !heures.length ? <p className="text-sm">{t("Plus aucun moment libre ce jour-là.", "No free time left that day.")}</p> : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{heures.map((h) => <button key={h} type="button" data-heure={h} aria-pressed={moment?.date === date && moment.time === h} onClick={() => choisir({ date, time: h })} className="min-h-11 rounded-xl border border-black/20 text-sm font-medium tabular-nums hover:border-black aria-pressed:border-black aria-pressed:bg-black aria-pressed:text-white">{h}</button>)}</div>
          )}
        </div>
      )}
    </section>
  );
}
