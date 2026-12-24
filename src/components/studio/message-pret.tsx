"use client";
/**
 * UN MESSAGE PRÊT À ENVOYER (22 décembre 2026). SINA l'a écrit ; il le relit, le retouche ici même et l'envoie d'un geste depuis
 * son e-mail, son téléphone ou WhatsApp. Le Studio n'envoie rien. « C'est envoyé » le note, et la demande passe en traitée.
 */
import { useEffect, useRef, useState } from "react";
import { Check, Copy, Mail, MessageCircle, Smartphone } from "lucide-react";
import type { Canal, MessagePret } from "@/lib/suivi/messages";
import { appareilDe, liensEnvoiBruts, numeroDit } from "@/lib/suivi/liens-envoi";
import { api, Button, useToast } from "../ui";
import { copier as copierLeTexte } from "./publications-commun";
import { useLang, useT } from "../i18n";
import { premierDuMois } from "@/lib/i18n";
import { insecables } from "@/lib/typographie";
import { useBrouillon } from "./garde";

const GESTE = "inline-flex min-h-9 items-center gap-2 rounded-full border border-line bg-card px-3.5 text-sm font-medium transition hover:border-ink";
const PREMIER = "inline-flex min-h-9 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-paper transition hover:opacity-90";

/** `onChange` : noté envoyé, ou repris ; l'écran autour peut se relire. */
export function MessagePretCarte({ projectId, message, envoiGeste, onChange }: { projectId: string; message: MessagePret; envoiGeste: boolean; onChange?: () => void }) {
  const t = useT(), { lang } = useLang(), toast = useToast();
  const [m, setM] = useState(message), [texte, setTexte] = useState(insecables(message.texte)), [essai, setEssai] = useState<Canal | null>(null), [busy, setBusy] = useState(false);
  const [appareil, setAppareil] = useState<ReturnType<typeof appareilDe>>("ordinateur");
  const champ = useRef<HTMLTextAreaElement>(null);
  // Relue à l'identique, la carte garde sa retouche : seul un message qui a vraiment changé (repris par SINA, noté envoyé) la remplace.
  useEffect(() => { setM(message); setTexte(insecables(message.texte)); }, [message.id, message.texte, message.envoyeLe]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setAppareil(appareilDe(navigator.userAgent)); }, []);
  // La zone suit la longueur du message : il le lit en entier, sans barre dans la carte.
  useEffect(() => { const c = champ.current; if (c) { c.style.height = "auto"; c.style.height = `${c.scrollHeight + 2}px`; } }, [texte, m.envoyeLe]);
  const liens = liensEnvoiBruts(texte, { email: m.email, telephone: m.telephone, sujet: m.objet, appareil });
  const par = (k: Exclude<Canal, "copie">) => m.moyens.includes(k);
  // Sa retouche l'attend : un détour par un autre onglet remettait le message tel que SINA l'avait écrit.
  useBrouillon(`message:${message.id}`, { depart: message.texte, valeur: texte, modifie: !m.envoyeLe && texte !== insecables(message.texte), remettre: setTexte });
  // Le texte est aussi copié : si le téléphone ouvre un message vide, il n'a qu'à le coller.
  const partir = (k: Canal) => { setEssai(k); if (k !== "email") void copierLeTexte(texte.trim()).then((ok) => { if (ok) toast("ok", t("Message copié aussi : s'il n'apparaît pas, collez-le.", "Message copied too: if it doesn't show, paste it.")); }); };
  const jour = (at: number) => premierDuMois(new Date(at).toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long" }));

  async function noter(body: object, dit: string) {
    setBusy(true);
    try { const r = await api<{ message: MessagePret }>(`/api/projects/${projectId}/messages`, { body }); setM(r.message); setEssai(null); toast("ok", dit); onChange?.(); } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  }
  const envoye = (canal: Canal) => noter({ action: "envoye", id: m.id, canal, texte }, t("C'est noté.", "Noted."));
  async function copier() {
    if (await copierLeTexte(texte.trim())) toast("ok", t("Message copié.", "Message copied."));
    else { champ.current?.select(); toast("bad", t("Copie impossible : le texte est sélectionné, copiez-le à la main.", "Copy failed: the text is selected, copy it by hand.")); }
    // Copié à la main, il part aussi : « Oui, c'est envoyé » se propose dans les deux cas.
    setEssai("copie");
  }
  if (m.envoyeLe) return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-card px-4 py-3 text-sm" data-message-pret={m.id} data-envoye="1">
      <span className="flex min-w-0 items-center gap-2"><Check className="size-4 shrink-0 text-ok" aria-hidden /><span className="[overflow-wrap:anywhere]">{m.nom ? t(`Envoyé à ${m.nom} le ${jour(m.envoyeLe)}.`, `Sent to ${m.nom} on ${jour(m.envoyeLe)}.`) : t(`Envoyé le ${jour(m.envoyeLe)}.`, `Sent on ${jour(m.envoyeLe)}.`)}</span></span>
      <Button size="sm" variant="ghost" loading={busy} onClick={() => noter({ action: "pas-envoye", id: m.id }, t("Le message est de nouveau à envoyer.", "The message is ready to send again."))}>{t("Pas encore envoyé", "Not sent yet")}</Button>
    </div>
  );
  return (
    <section className="mt-2 overflow-hidden rounded-2xl border border-line bg-card" data-message-pret={m.id} aria-label={t("Message prêt à envoyer", "Message ready to send")}>
      <header className="grid gap-0.5 border-b border-line px-4 py-3 text-sm">
        <p className="font-medium [overflow-wrap:anywhere]">{m.nom ? t(`Pour ${m.nom}`, `To ${m.nom}`) : t("Message prêt", "Message ready")}{(m.email || m.telephone) && <span className="font-normal text-muted"> · {[m.email, m.telephone && numeroDit(m.telephone)].filter(Boolean).join(" · ")}</span>}</p>
        <p className="text-muted [overflow-wrap:anywhere]">{insecables(m.objet)}</p>
      </header>
      <textarea ref={champ} rows={3} className="block w-full resize-none bg-transparent px-4 py-3 text-[15px] leading-relaxed outline-none focus-visible:bg-paper-2" value={texte} onChange={(e) => setTexte(e.target.value)} aria-label={t("Le message, à retoucher si besoin", "The message, edit if needed")} data-message-texte />
      <footer className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3" data-message-gestes>
        {essai
          ? <>
              <span className="mr-auto text-sm">{t("Il est parti ?", "Did it go?")}</span>
              <Button size="sm" loading={busy} onClick={() => envoye(essai)} data-message-envoye>{t("Oui, c'est envoyé", "Yes, it's sent")}</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEssai(null)}>{t("Pas encore", "Not yet")}</Button>
            </>
          : <>
              {liens.email && par("email") && <a className={PREMIER} href={liens.email} onClick={() => partir("email")} data-geste="email"><Mail className="size-4" aria-hidden />{t("Ouvrir dans mon e-mail", "Open in my email")}</a>}
              {envoiGeste && liens.sms && par("sms") && <a className={GESTE} href={liens.sms} onClick={() => partir("sms")} data-geste="sms"><Smartphone className="size-4" aria-hidden />{t("Par SMS", "By text")}</a>}
              {envoiGeste && liens.whatsapp && par("whatsapp") && <a className={GESTE} href={liens.whatsapp} target="_blank" rel="noreferrer" onClick={() => partir("whatsapp")} data-geste="whatsapp"><MessageCircle className="size-4" aria-hidden />WhatsApp</a>}
              <button type="button" className={liens.email && par("email") ? GESTE : PREMIER} onClick={copier} data-geste="copier"><Copy className="size-4" aria-hidden />{t("Copier", "Copy")}</button>
            </>}
      </footer>
    </section>
  );
}
