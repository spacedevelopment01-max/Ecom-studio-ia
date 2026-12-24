"use client";
/**
 * Rubrique « Rendez-vous » (mission #190, point 7) : planning du professionnel (réservations à venir, annulées), ajout
 * d'une réservation prise par téléphone, déplacement, annulation ; prestations, durées, horaires, fermetures et
 * intervenants (source unique : la section de réglages du thème, ouverte ici dans son éditeur) ; liaison des boutons du
 * site au service réel du studio. Tout est vérifié côté serveur (créneau libre, aucune double réservation).
 */
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarDays, Copy, ExternalLink, Link2, UserPlus, Plus, Settings2, XCircle, MoveRight } from "lucide-react";
import { api, Badge, Button, Card, Field, Input, Select, useApi, useToast, Empty, Modal } from "../ui";
import { useProject } from "./project-context";
import { useFicheGardee } from "./saisie";
import { SiteAJour } from "./site-a-jour";
import { useLang, useT } from "../i18n";
import { SectionSettingsPanel } from "./section-settings";
import { PrestationsEditor } from "./prestations-editor";
import { fermetureDite, fermetures, heureDite } from "@/lib/contenus/horaires-dits";
import { useConfirmation } from "./gestion/champs";
import { copier } from "./publications-commun";
import { premierDuMois } from "@/lib/i18n";
import { ferieDit, type JourFerie } from "@/lib/jours-feries";

type Booking = { number: string; status: "confirmed" | "canceled"; date: string; start: string; end: string | null; service: string; staff: string | null; party: number | null; modality: string | null; client: { name: string; email: string; phone: string | null }; note: string | null };
type Rules = { timezone: string; hours: Record<string, [number, number][]>; closures: string[]; step: number | null; horizonDays: number; leadMinutes: number; cancelHours: number | null; services: { id: string; name: string; duration: number | null; price: number | null; slots?: string[] }[]; staff: { id: string; name: string; days: number[] | null }[]; capacity: number | null; workshops: { id: string; title: string; date: string; time: string; capacity: number | null }[] };
type View =
  | { kind: null; reason: string }
  | { kind: "salon" | "cabinet" | "restaurant"; origine: "site" | "studio"; page: string | null; courriel: boolean; rappels: { rdv: string; date: string; etat: string }[]; ferie?: (JourFerie & { reserves: number }) | null; section: { template: string; id: string; type: string }; mode: "demo" | "live"; serviceUrl: string; expectedServiceUrl: string | null; linked: boolean; publicStudio: boolean; notifyEmail: string; rules: Rules; bookings: Booking[] };

const DAYS_FR = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const jourLong = (d: string, lang: string) => premierDuMois(new Date(`${d}T12:00:00`).toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
const iso = (d: Date) => d.toISOString().slice(0, 10);
const majuscule = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export default function TabRendezVous() {
  const { id, data: projet, reload: relireLeProjet } = useProject(), router = useRouter();
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 7 * 86400000)));
  const [to, setTo] = useState(() => iso(new Date(Date.now() + 60 * 86400000)));
  const { data, reload, error } = useApi<View>(`/api/projects/${id}/rendez-vous?du=${from}&au=${to}`);
  const [editing, setEditing] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState<Booking | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { demander, fenetre } = useConfirmation();
  const [showCanceled, setShowCanceled] = useState(false);
  type Reponse = { prevenu?: "envoye" | "sans-email" | "non-regle" | "echec" };
  /** Ce qui s'est vraiment passé, dit après coup : un e-mail qui n'est pas parti ne s'annonce pas parti. */
  const prevenu = (r: Reponse) => (r.prevenu === "envoye" ? t("Un e-mail prévient votre client.", "An email tells your customer.") : r.prevenu === "echec" ? t("L'e-mail n'est pas parti : prévenez votre client vous-même.", "The email wasn't sent: let your customer know yourself.") : t("Prévenez votre client : aucun e-mail ne lui est envoyé.", "Tell your customer: no email is sent."));
  /** Un rendez-vous posé hors de la période affichée se voit quand même : elle s'étend jusqu'à lui. */
  const montrer = (date: unknown) => { if (typeof date !== "string" || !date) return; if (from && date < from) setFrom(date); if (to && date > to) setTo(date); };
  const act = async (key: string, body: Record<string, unknown>, ok: string | ((r: Reponse) => string)) => {
    setBusy(key);
    try {
      const r = await api<Reponse>(`/api/projects/${id}/rendez-vous`, { method: "POST", body });
      toast("ok", typeof ok === "string" ? ok : ok(r));
      montrer(body.action === "move" || body.action === "create" ? body.date : "");
      // Ouvrir ou fermer change aussi la façon de le contacter, dans Activité.
      if (body.action === "live") void relireLeProjet();
      await reload();
      return true;
    } catch (e) {
      toast("bad", (e as Error).message);
      return false;
    } finally {
      setBusy(null);
    }
  };
  /** Sa fiche dans la Gestion, prête pour un devis ou une facture. Elle s'y est rangée en réservant : la créer encore était refusé à chaque fois. */
  async function fiche(b: Booking) {
    setBusy(`fiche-${b.number}`);
    try {
      const r = await api<{ client: string }>(`/api/projects/${id}/rendez-vous`, { method: "POST", body: { action: "fiche", number: b.number } });
      router.push(`/studio/${id}/gestion?vue=clients&client=${r.client}`);
    } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(null); }
  }
  const list = useMemo(() => (data && data.kind ? data.bookings.filter((b) => showCanceled || b.status === "confirmed") : []), [data, showCanceled]);
  if (!data) return error ? <Empty title={t("Vos rendez-vous ne se sont pas chargés", "Your appointments didn't load")} action={<Button onClick={() => void reload()}>{t("Réessayer", "Try again")}</Button>}>{error}</Empty> : <div className="skeleton h-72 rounded-3xl" />;
  if (!data.kind)
    return (
      <Card className="p-6" data-rdv-empty>
        {projet?.business === "services" ? (
          <Empty icon={<CalendarDays className="size-6" />} title={t("Vos clients peuvent réserver en ligne", "Let customers book online")} action={
            <Button loading={busy === "ouvrir"} onClick={async () => { if (await act("ouvrir", { action: "ouvrir" }, t("Votre agenda est prêt à régler.", "Your schedule is ready to set up."))) setEditing(true); }}>{t("Préparer mon agenda", "Set up my schedule")}</Button>
          }>
            {t("Vous indiquez vos prestations et vos horaires. Vos clients choisissent un moment libre sur votre page de réservation, et vous retrouvez tout ici. Rien n'est visible avant que vous l'ouvriez.", "Set your services and hours. Customers pick a free time on your booking page, and you find everything here. Nothing is visible until you open it.")}
          </Empty>
        ) : (
          <Empty icon={<CalendarDays className="size-6" />} title={t("Pas de rendez-vous pour une boutique", "No bookings for a store")}>
            {t("Cette rubrique sert aux entreprises qui reçoivent sur rendez-vous.", "This space is for businesses that see customers by appointment.")}
          </Empty>
        )}
      </Card>
    );
  const studio = data.origine === "studio";
  /** Le client reçoit un e-mail quand on change son rendez-vous : seulement si l'envoi est réglé et s'il a donné son adresse. */
  const previent = (b: Booking) => data.courriel && !!b.client.email;
  const parJour = [...new Set(list.map((b) => b.date))].map((d) => ({ d, liste: list.filter((b) => b.date === d) }));
  const days = lang === "en" ? DAYS_EN : DAYS_FR;
  const r = data.rules;
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5" data-rdv={data.kind}>
      <SiteAJour suit={data} />
      {fenetre}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">{t("Rendez-vous", "Bookings")}</h2>
            <p className="mt-1 text-sm text-ink-2">{studio ? t("Vos prestations, vos horaires et les rendez-vous pris par vos clients.", "Your services, hours and the appointments customers book.") : data.kind === "salon" ? t("Salon : prestations, durées, intervenants et rendez-vous.", "Salon: services, durations, staff and appointments.") : data.kind === "cabinet" ? t("Cabinet : séances, ateliers à places, cabinet ou visio.", "Practice: sessions, workshops with seats, in person or video.") : t("Restaurant : services, couverts et réservations de table.", "Restaurant: services, covers and table bookings.")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data.mode === "live" ? <Badge tone="ok">{t("Réservations ouvertes", "Bookings open")}</Badge> : <Badge tone="warn">{studio ? t("Réservations fermées", "Bookings closed") : t("Démonstration : aucune réservation réelle", "Demonstration: no real booking")}</Badge>}
            {data.linked && !studio && <Badge tone="ok"><Link2 className="mr-1 inline size-3" />{t("Boutons du site reliés", "Site buttons linked")}</Badge>}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {studio ? (
            <Button variant={data.mode === "live" ? "ghost" : "primary"} loading={busy === "live"} onClick={() => act("live", { action: "live", live: data.mode !== "live" }, data.mode === "live" ? t("Réservations fermées. Les rendez-vous déjà pris sont gardés.", "Bookings closed. Existing appointments are kept.") : t("Réservations ouvertes : votre page est en ligne.", "Bookings open: your page is live."))}>{data.mode === "live" ? t("Fermer les réservations", "Close bookings") : t("Ouvrir les réservations", "Open bookings")}</Button>
          ) : data.mode === "live" ? (
            <Button variant="ghost" loading={busy === "demo"} onClick={() => act("demo", { action: "live", live: false }, t("Le site repasse en démonstration.", "The site is back in demonstration."))}>{t("Revenir en démonstration", "Back to demonstration")}</Button>
          ) : (
            <Button loading={busy === "live"} disabled={!data.publicStudio} onClick={() => act("live", { action: "live", live: true }, t("Réservations réelles activées : les boutons du site enregistrent maintenant dans le studio.", "Real bookings enabled: the site's buttons now record into the studio."))}>{t("Activer les réservations réelles", "Enable real bookings")}</Button>
          )}
          <Button variant="secondary" icon={<Settings2 className="size-4" />} onClick={() => setEditing(true)}>{t("Régler prestations et horaires", "Set services and hours")}</Button>
          {data.mode === "live" && <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{t("Ajouter un rendez-vous", "Add an appointment")}</Button>}
        </div>
        {!data.publicStudio && <p className="mt-3 text-sm text-warn">{t("Ce Studio n'est pas encore en ligne : vos clients ne peuvent pas ouvrir la page de réservation depuis chez eux.", "This Studio has no public address yet: customers can't open the booking page from home.")}</p>}
        {studio && data.page && data.mode === "live" && (
          <div className="mt-4 grid gap-2 rounded-2xl bg-paper-2 p-4 text-sm">
            <p className="font-medium">{t("Votre page de réservation", "Your booking page")}</p>
            <p className="break-all text-ink-2">{data.page}</p>
            <div className="flex flex-wrap gap-2">
              <a className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-card px-4 text-[13px] font-medium" href={data.page} target="_blank" rel="noreferrer"><ExternalLink className="size-4" />{t("Ouvrir la page", "Open the page")}</a>
              <Button size="sm" variant="secondary" icon={<Copy className="size-4" />} onClick={async () => ((await copier(data.page!)) ? toast("ok", t("Lien copié.", "Link copied.")) : toast("bad", t("Copie impossible : sélectionnez le lien à la main.", "Copy failed: select the link by hand.")))}>{t("Copier le lien", "Copy link")}</Button>
            </div>
            <p className="text-xs text-muted">{t("Le bouton « Prendre rendez-vous » est ajouté dans le bas de votre site monté par SINA. Publiez votre site pour qu'il apparaisse en ligne. Vous pouvez aussi envoyer ce lien par message.", "A “Book an appointment” button is added at the bottom of the site SINA built. Publish your site for it to appear online. You can also send this link by message.")}</p>
          </div>
        )}
        {data.mode === "live" && <p className="mt-3 text-sm text-muted">{data.courriel ? t("La confirmation part par e-mail tout de suite, et un rappel la veille.", "Confirmation is emailed right away, with a reminder the day before.") : t("L'envoi d'e-mails n'est pas réglé sur ce Studio : ni confirmation ni rappel ne partent. Prévenez vos clients vous-même.", "Email sending isn't set up on this Studio: no confirmation or reminder is sent. Let your customers know yourself.")}</p>}
        {data.mode === "live" && !data.notifyEmail && <p className="mt-2 text-sm text-muted">{t("Aucune adresse e-mail de notification n'est réglée : les nouvelles réservations restent visibles ici.", "No notification e-mail is set: new bookings remain visible here.")}</p>}
      </Card>

      {data.ferie && (
        <div className="rounded-2xl bg-warn-soft p-4 text-sm" data-rdv-ferie={data.ferie.ymd}>
          <p className="font-semibold">{t(`${majuscule(ferieDit(data.ferie, "fr"))} est férié, et vos clients peuvent réserver ce jour-là.`, `${ferieDit(data.ferie, "en")} is a public holiday, and customers can still book that day.`)}</p>
          {data.ferie.reserves > 0 && <p className="mt-1">{t(data.ferie.reserves > 1 ? `${data.ferie.reserves} rendez-vous sont déjà pris ce jour-là. Si vous fermez, ils restent : prévenez ces clients ou déplacez-les.` : "Un rendez-vous est déjà pris ce jour-là. Si vous fermez, il reste : prévenez ce client ou déplacez-le.", `${data.ferie.reserves} already booked that day. If you close, they stay: tell those customers or move them.`)}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" loading={busy === "ferie-non"} onClick={() => act("ferie-non", { action: "ferie", date: data.ferie!.ymd, travaille: false }, t("C'est fermé ce jour-là : plus personne ne peut réserver.", "Closed that day: nobody can book anymore."))}>{t("Fermer ce jour-là", "Close that day")}</Button>
            <Button size="sm" variant="secondary" loading={busy === "ferie-oui"} onClick={() => act("ferie-oui", { action: "ferie", date: data.ferie!.ymd, travaille: true }, t("C'est noté : les réservations restent ouvertes.", "Noted: bookings stay open."))}>{t("Je travaille ce jour-là", "I'm working that day")}</Button>
          </div>
        </div>
      )}

      <Card className="p-5" data-rdv-rules>
        <h3 className="font-semibold">{t("Ce qui est réglé", "Current settings")}</h3>
        <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="font-medium">{data.kind === "restaurant" ? t("Services", "Services") : t("Prestations et durées", "Services and durations")}</p>
            <ul className="mt-1 grid gap-1 text-ink-2">
              {r.services.map((s) => <li key={s.id}>{s.name}{s.duration ? ` · ${s.duration} min` : ""}{s.price != null ? ` · ${(s.price).toLocaleString(lang === "en" ? "en-GB" : "fr-FR", { style: "currency", currency: "EUR" })}` : ""}{s.slots?.length ? ` · ${s.slots.map((h) => heureDite(h, lang)).join(", ")}` : ""}</li>)}
              {!r.services.length && <li className="text-muted">{t("[À compléter : aucune prestation réglée]", "[To complete: no service set]")}</li>}
            </ul>
          </div>
          <div>
            <p className="font-medium">{t("Horaires", "Hours")}</p>
            <ul className="mt-1 grid gap-1 text-ink-2">
              {Object.entries(r.hours).sort(([a], [b]) => ((Number(a) + 6) % 7) - ((Number(b) + 6) % 7)).map(([d, ranges]) => <li key={d}>{days[Number(d)]} <span className="text-muted">·</span> {ranges.length ? ranges.map(([a, b]) => t(`${heureDite(a)} à ${heureDite(b)}`, `${heureDite(a, "en")} to ${heureDite(b, "en")}`)).join(", ") : data.kind === "restaurant" ? t("ouvert", "open") : t("fermé", "closed")}</li>)}
            </ul>
            <p className="mt-2 font-medium">{t("Fermetures", "Closures")}</p>
            <p className="text-ink-2">{r.closures.length ? fermetures(r.closures).map((x) => fermetureDite(x, lang)).join(", ") : t("Aucune", "None")}</p>
            {r.capacity != null && <p className="mt-2 text-ink-2">{t(`Capacité : ${r.capacity} couvert${r.capacity > 1 ? "s" : ""} par horaire`, `Capacity: ${r.capacity} cover${r.capacity === 1 ? "" : "s"} per time`)}</p>}
          </div>
          {r.staff.length > 0 && (
            <div>
              <p className="font-medium">{studio ? t("Qui reçoit", "Who takes appointments") : t("Intervenants", "Staff")}</p>
              <ul className="mt-1 grid gap-1 text-ink-2">{r.staff.map((s) => <li key={s.id}>{s.name}{s.days ? ` · ${s.days.map((d) => days[d].slice(0, 3)).join(" ")}` : ""}</li>)}</ul>
            </div>
          )}
          {r.workshops.length > 0 && (
            <div>
              <p className="font-medium">{t("Ateliers à places", "Workshops with seats")}</p>
              <ul className="mt-1 grid gap-1 text-ink-2">{r.workshops.map((w) => <li key={w.id}>{w.title} · {w.date} {w.time}{w.capacity ? ` · ${w.capacity} ${t("places", "seats")}` : ""}</li>)}</ul>
            </div>
          )}
        </div>
      </Card>

      <Card className="p-5" data-rdv-bookings>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-semibold">{data.kind === "restaurant" ? t("Réservations", "Bookings") : t("Les rendez-vous", "Appointments")}</h3>
          <div className="flex flex-wrap items-end gap-2">
            <Field label={t("Du", "From")}><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
            <Field label={t("Au", "To")}><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showCanceled} onChange={(e) => setShowCanceled(e.target.checked)} /> {t("Afficher les annulées", "Show canceled")}</label>
          </div>
        </div>
        {data.mode !== "live" && <p className="mt-3 text-sm text-muted">{t("En démonstration, les réservations faites sur le site restent dans le navigateur du visiteur : aucune n'arrive ici.", "In demonstration, bookings made on the site stay in the visitor's browser: none arrive here.")}</p>}
        <div className="mt-3 grid gap-5">
          {parJour.map(({ d, liste }) => (
            <section key={d} className="@container grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
              <h4 className="text-sm font-semibold first-letter:uppercase">{jourLong(d, lang)}</h4>
              <ul className="grid divide-y divide-line rounded-2xl border border-line px-4">
                {liste.map((b) => {
                  const rappel = data.rappels.find((x) => x.rdv.endsWith(`:${b.number}`) && x.date === b.date && x.etat === "envoye");
                  return (
                    <li key={b.number} className="grid gap-2 py-3 @md:grid-cols-[7rem_minmax(0,1fr)] @md:items-baseline @3xl:grid-cols-[7rem_minmax(0,1fr)_auto] @3xl:items-center" data-rdv-booking={b.number}>
                      <p className="font-semibold tabular-nums">{b.start}{b.end ? ` – ${b.end}` : ""}</p>
                      <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                        <p><strong>{b.client.name}</strong> · {data.kind === "restaurant" ? t(`${b.party} couvert(s)`, `${b.party} cover(s)`) : b.service}{b.staff && r.staff.length > 1 ? ` · ${b.staff}` : ""}{b.modality ? ` · ${b.modality}` : ""} {b.status === "canceled" && <Badge tone="bad">{t("Annulé", "Canceled")}</Badge>} {rappel && <Badge tone="ok">{t("Rappel envoyé", "Reminder sent")}</Badge>}</p>
                        <p className="text-xs text-muted">{[b.client.phone, b.client.email, b.number].filter(Boolean).join(" · ")}</p>
                        {b.note && <p className="mt-1 text-xs">«&nbsp;{b.note}&nbsp;»</p>}
                      </div>
                      {/* SINA ouverte à côté, les gestes passent dessous : à droite, ils écrasaient le nom et la prestation. */}
                      <div className="-ml-3 flex flex-wrap gap-1 @md:col-start-2 @3xl:col-start-auto @3xl:ml-0 @3xl:justify-end">
                        {b.status === "confirmed" && <>
                          <Button size="sm" variant="ghost" icon={<MoveRight className="size-4" />} onClick={() => setMoving(b)}>{t("Déplacer", "Move")}</Button>
                          <Button size="sm" variant="ghost" icon={<XCircle className="size-4" />} loading={busy === `cancel-${b.number}`} onClick={async () => {
                            const oui = await demander({ titre: t("Annuler ce rendez-vous ?", "Cancel this appointment?"), texte: t(`${b.client.name}, ${jourLong(b.date, lang)} à ${b.start}. Le moment redevient libre. ${previent(b) ? "Un e-mail prévient votre client." : "Le Studio ne peut pas prévenir ce client : appelez-le ou écrivez-lui."}`, `${b.client.name}, ${jourLong(b.date, lang)} at ${b.start}. The time becomes free again. ${previent(b) ? "An email tells your customer." : "The Studio can't tell this customer: call or write to them."}`), bouton: t("Annuler le rendez-vous", "Cancel the appointment"), danger: true });
                            if (oui) void act(`cancel-${b.number}`, { action: "cancel", number: b.number }, (r) => `${t("Rendez-vous annulé : le moment est libre.", "Appointment canceled: the time is free.")} ${prevenu(r)}`);
                          }}>{t("Annuler", "Cancel")}</Button>
                        </>}
                        <Button size="sm" variant="ghost" icon={<UserPlus className="size-4" />} loading={busy === `fiche-${b.number}`} onClick={() => fiche(b)}>{t("Fiche client", "Customer")}</Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {!list.length && <p className="py-4 text-sm text-muted">{data.mode === "live" ? t("Aucun rendez-vous sur cette période.", "No appointment in this period.") : t("Les rendez-vous de vos clients apparaîtront ici une fois les réservations ouvertes.", "Your customers' appointments will appear here once bookings are open.")}</p>}
        </div>
      </Card>

      {editing && (
        <Modal open onClose={() => { setEditing(false); reload(); }} title={t("Régler prestations et horaires", "Set services and hours")} wide>
          {advanced ? (
            <>
              <p className="mb-3 text-sm text-ink-2">{t("Réglages avancés de la section du thème (adresse, délais, textes, cookies…). Les prestations et horaires se règlent plus simplement dans le formulaire.", "Advanced settings of the theme section (address, delays, texts, cookies…). Services and hours are simpler to set in the form.")}</p>
              <SectionSettingsPanel projectId={id} target={{ template: data.section.template, section: data.section.id }} onClose={() => { setEditing(false); reload(); }} onChanged={reload} />
            </>
          ) : <PrestationsEditor projectId={id} onSaved={() => { void reload(); void relireLeProjet(); }} />}
          {!studio && <button type="button" className="mt-4 text-xs underline" onClick={() => setAdvanced(!advanced)}>{advanced ? t("Revenir au formulaire", "Back to the form") : t("Réglages avancés (délais, adresse, textes)", "Advanced settings (delays, address, texts)")}</button>}
        </Modal>
      )}
      {moving && <MoveModal kind={data.kind} booking={moving} staff={r.staff} busy={busy === "move"} onClose={() => setMoving(null)} onSave={async (c) => { if (await act("move", { action: "move", number: moving.number, ...c }, (r) => `${t("Rendez-vous déplacé.", "Appointment moved.")} ${prevenu(r)}`)) setMoving(null); }} />}
      {adding && <AddModal kind={data.kind} rules={r} busy={busy === "add"} onClose={() => setAdding(false)} onSave={async (c) => { const garde = !!(await act("add", { action: "create", ...c }, t("Réservation enregistrée. Aucune confirmation ne part par e-mail quand vous l'ajoutez vous-même : prévenez votre client.", "Booking saved. No confirmation email is sent when you add it yourself: let your customer know."))); if (garde) setAdding(false); return garde; }} />}
    </div>
  );
}

function MoveModal({ kind, booking, staff, busy, onClose, onSave }: { kind: string; booking: Booking; staff: { id: string; name: string }[]; busy: boolean; onClose: () => void; onSave: (c: Record<string, unknown>) => void }) {
  const t = useT();
  const [date, setDate] = useState(booking.date);
  const [time, setTime] = useState(booking.start);
  const [who, setWho] = useState("");
  const [party, setParty] = useState(String(booking.party ?? 2));
  return (
    <Modal open onClose={onClose} title={t(`Déplacer le rendez-vous de ${booking.client.name}`, `Move ${booking.client.name}'s appointment`)}>
      <div className="grid gap-3">
        <Field label={t("Nouvelle date", "New date")}><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={t("Nouvelle heure", "New time")}><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        {kind === "salon" && staff.length > 0 && <Field label={t("Intervenant", "Staff")}><Select value={who} onChange={(e) => setWho(e.target.value)}><option value="">{t("Le même", "Same")}</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
        {kind === "restaurant" && <Field label={t("Couverts", "Covers")}><Input type="number" min={1} value={party} onChange={(e) => setParty(e.target.value)} /></Field>}
        <p className="text-xs text-muted">{t("Le créneau est vérifié de nouveau : s'il est pris ou hors des horaires, le déplacement est refusé et la réservation reste inchangée.", "The slot is checked again: if it's taken or outside opening hours, the move is refused and the booking stays unchanged.")}</p>
        <Button loading={busy} onClick={() => onSave({ date, time, ...(who ? { staff: who } : {}), ...(kind === "restaurant" ? { party: Number(party) } : {}) })}>{t("Déplacer", "Move")}</Button>
      </div>
    </Modal>
  );
}

function AddModal({ kind, rules, busy, onClose, onSave }: { kind: string; rules: Rules; busy: boolean; onClose: () => void; /** Vrai : c'est enregistré. */ onSave: (c: Record<string, unknown>) => Promise<boolean> }) {
  const t = useT();
  const [f, setF] = useState({ service: rules.services[0]?.id ?? "", staff: "", date: "", time: "", party: "2", firstName: "", lastName: "", email: "", phone: "", note: "" });
  const { id } = useProject(), oublier = useFicheGardee(`rendez-vous:${id}`, f, setF), fermer = () => { oublier(); onClose(); };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open onClose={fermer} title={t("Ajouter un rendez-vous", "Add an appointment")}>
      <div className="grid gap-3">
        {kind !== "restaurant" && <Field label={t("Prestation", "Service")}><Select value={f.service} onChange={set("service")}>{rules.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
        {kind === "salon" && rules.staff.length > 0 && <Field label={t("Intervenant", "Staff")}><Select value={f.staff} onChange={set("staff")}><option value="">{t("Le premier disponible", "First available")}</option>{rules.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
        {kind === "restaurant" && <Field label={t("Couverts", "Covers")}><Input type="number" min={1} value={f.party} onChange={set("party")} /></Field>}
        <div className="grid grid-cols-2 gap-2"><Field label={t("Date", "Date")}><Input type="date" value={f.date} onChange={set("date")} /></Field><Field label={t("Heure", "Time")}><Input type="time" value={f.time} onChange={set("time")} /></Field></div>
        <div className="grid grid-cols-2 gap-2"><Field label={t("Prénom", "First name")}><Input value={f.firstName} onChange={set("firstName")} /></Field><Field label={t("Nom", "Last name")}><Input value={f.lastName} onChange={set("lastName")} /></Field></div>
        <Field label={kind === "salon" ? t("E-mail (facultatif s'il y a un téléphone)", "Email (optional with a phone number)") : t("E-mail", "Email")}><Input type="email" value={f.email} onChange={set("email")} /></Field>
        <Field label={t("Téléphone", "Phone")}><Input value={f.phone} onChange={set("phone")} /></Field>
        <Button loading={busy} onClick={async () => { if (await onSave({ ...f, party: Number(f.party), staff: f.staff || undefined })) oublier(); }}>{t("Enregistrer", "Save")}</Button>
      </div>
    </Modal>
  );
}
