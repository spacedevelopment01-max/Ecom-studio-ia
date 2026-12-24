"use client";
/**
 * « Personnaliser l'interface » (mission #282, lot 1 bis) : réglages réels de la coquille SINA, enregistrés sur le
 * compte (ou seulement pour ce projet) et retrouvés sur les autres appareils. Aucun réglage ne peut masquer une
 * confirmation, un coût ou la navigation ; les trois bleus sont tous contrôlés AA ; les largeurs sont bornées.
 */
import { useId, useRef, type ReactNode } from "react";
import { Check, Monitor, Moon, RotateCcw, Sun, X } from "lucide-react";
import { useLang } from "../i18n";
import { SYNA_ACCENT_SETS, type SynaAccent } from "@/lib/syna-ui/tokens";
import { convoMax, SYNA_CONVO_WIDTH } from "@/lib/syna-ui/preferences";
import { useAfficher, useSynaPrefs } from "./syna-prefs";
import { useAgentPanel } from "./agent-ui-context";
import { useClavierMac } from "../appareil";

function Seg<T extends string>({ label, value, options, onChange, overridden, aide }: { label: string; value: T; options: { id: T; label: ReactNode; aria?: string }[]; onChange: (v: T) => void; overridden?: boolean; /** Ce réglage ne se voit pas ici, maintenant : où il se verra. */ aide?: string | false }) {
  const { lang } = useLang();
  return (
    <div className="ss-field" role="group" aria-label={label}>
      <span className="ss-field-l">{label}{overridden && <em className="ss-own">{lang === "en" ? "this project" : "ce projet"}</em>}</span>
      <div className="ss-seg">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} aria-label={o.aria} onClick={() => onChange(o.id)}>{o.label}</button>
        ))}
      </div>
      {aide && <p className="sy-small" data-aide>{aide}</p>}
    </div>
  );
}

/**
 * `ordinateur` : un écran où elle peut se tenir à côté du travail. Ailleurs (téléphone, tablette debout), les deux affichages ne changent que le bas de l'écran : ils
 * portent le nom de ce qu'on y voit, et ce qui ne servirait que sur un ordinateur n'est pas montré.
 */
export function SynaCustomize({ onClose, ordinateur, creation = false, aCote = ordinateur }: { onClose: () => void; ordinateur: boolean; /** SINA construit le projet, en grand sur le tableau de bord. */ creation?: boolean; /** La conversation est ouverte à côté du travail. */ aCote?: boolean }) {
  const { lang } = useLang();
  const T = (fr: string, en: string) => (lang === "en" ? en : fr);
  const p = useSynaPrefs(), { setOpen } = useAgentPanel(), afficher = useAfficher();
  const r = p.resolved;
  const own = (k: keyof typeof r) => !!p.stored.project && k in p.stored.project;
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const isMac = useClavierMac();
  // Au-delà, sur cet écran, élargir la conversation ne changerait rien : le travail garde sa place.
  const largeurMax = aCote ? convoMax(window.innerWidth) : SYNA_CONVO_WIDTH.max, largeur = Math.min(r.convoWidth, largeurMax);
  const affichages = ordinateur ? ([
    ["encre", T("SINA à côté", "SINA alongside"), T("La conversation à côté de votre travail", "The conversation next to your work")],
    ["plein", T("Grand écran", "Full screen"), T("Votre travail prend toute la place, SINA en barre en bas", "Your work takes all the room, SINA in a bar at the bottom")],
  ] as const) : ([
    ["encre", T("Quatre boutons", "Four buttons"), T("SINA, la page ouverte, vos espaces et le suivi", "SINA, the open page, your spaces and the tasks")],
    ["plein", T("La barre de SINA", "SINA's bar"), T("Pour lui écrire depuis n'importe quelle page", "To write to her from any page")],
  ] as const);
  const accents: { id: SynaAccent; name: string }[] = [
    { id: "encre", name: T("Bleu d'encre", "Ink blue") },
    { id: "cobalt", name: "Cobalt" },
    { id: "prusse", name: T("Bleu de Prusse", "Prussian blue") },
  ];
  const status = {
    saved: p.scope === "project" ? T("Enregistré pour ce projet · retrouvé sur vos autres appareils", "Saved for this project · available on your other devices") : T("Enregistré sur votre compte · retrouvé sur vos autres appareils", "Saved to your account · available on your other devices"),
    saving: T("Enregistrement…", "Saving…"),
    offline: T("Hors ligne : gardé sur cet appareil, envoyé au retour du réseau", "Offline: kept on this device, sent when back online"),
    error: T("L'enregistrement a échoué : le réglage reste appliqué sur cet écran", "Saving failed: the setting stays applied on this screen"),
  }[p.status];

  return (
    <div className="ss-custom" ref={box} role="dialog" aria-modal={ordinateur ? undefined : true} aria-labelledby={`${id}-t`} id="ss-customize">
      <div className="ss-custom-h">
        <div>
          <p className="sy-eyebrow">{T("Studio · affichage", "Studio · display")}</p>
          <h2 id={`${id}-t`} className="sy-title ss-custom-t">{T("Personnaliser l'interface", "Customise the interface")}</h2>
        </div>
        <button type="button" className="ss-icon-btn" onClick={onClose} aria-label={T("Fermer", "Close")}><X className="size-4" /></button>
      </div>

      <div className="ss-custom-b">
        <div className="ss-field" role="group" aria-label={ordinateur ? T("Affichage", "Layout") : T("En bas de l'écran", "At the bottom of the screen")}>
          <span className="ss-field-l">{ordinateur ? T("Affichage", "Layout") : T("En bas de l'écran", "At the bottom of the screen")}{own("mode") && <em className="ss-own">{T("ce projet", "this project")}</em>}</span>
          <div className="ss-modes" data-bas={ordinateur ? undefined : ""}>
            {affichages.map(([m, name, hint]) => (
              <button key={m} type="button" className="ss-mode" data-mode={m} aria-pressed={r.mode === m} onClick={() => afficher(m)}>
                <span className="ss-mode-art" aria-hidden="true"><i /><b /></span>
                <span className="ss-mode-n">{name}{r.mode === m && <Check className="size-4" aria-hidden />}</span>
                <span className="ss-mode-h">{hint}</span>
              </button>
            ))}
          </div>
          {creation && <p className="sy-small" data-aide>{T("Pendant la création, SINA garde la grande place sur le tableau de bord : ce choix se voit dans les autres espaces.", "During the creation, SINA keeps the main place on the dashboard: this choice shows in the other spaces.")}</p>}
          {ordinateur && <p className="sy-small">{isMac ? T("Raccourci : ⌘ Maj M", "Shortcut: ⌘ Shift M") : T("Raccourci : Ctrl Maj M", "Shortcut: Ctrl Shift M")} · {T("ou écrivez « Grand écran » à SINA", "or type “Full screen” to SINA")}</p>}
        </div>

        <Seg label={T("Apparence", "Appearance")} value={p.appearance} overridden={own("appearance")} onChange={(v) => p.update({ appearance: v })} options={[
          { id: "auto", label: <><Monitor className="size-4" aria-hidden /> {T("Appareil", "Device")}</> },
          { id: "light", label: <><Sun className="size-4" aria-hidden /> {T("Clair", "Light")}</> },
          { id: "dark", label: <><Moon className="size-4" aria-hidden /> {T("Sombre", "Dark")}</> },
        ]} />

        <div className="ss-field" role="radiogroup" aria-label={T("Bleu d'accent", "Accent blue")}>
          <span className="ss-field-l">{T("Bleu d'accent", "Accent blue")}{own("accent") && <em className="ss-own">{T("ce projet", "this project")}</em>}</span>
          <div className="ss-swatches">
            {accents.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={r.accent === a.id} className="ss-swatch" onClick={() => p.update({ accent: a.id })}>
                <span className="ss-swatch-dot" style={{ background: `linear-gradient(135deg, ${SYNA_ACCENT_SETS[a.id].light.accent} 50%, ${SYNA_ACCENT_SETS[a.id].dark.accent} 50%)` }} aria-hidden />
                <span>{a.name}</span>
              </button>
            ))}
          </div>
          <p className="sy-small">{T("Chaque bleu reste bien lisible, en clair comme en sombre.", "Each blue stays easy to read, in light and dark.")}</p>
        </div>

        {ordinateur && <div className="ss-field">
          <label className="ss-field-l" htmlFor={`${id}-w`}>{T("Largeur de la conversation", "Conversation width")}{own("convoWidth") && <em className="ss-own">{T("ce projet", "this project")}</em>}</label>
          <div className="ss-range">
            <input id={`${id}-w`} type="range" min={SYNA_CONVO_WIDTH.min} max={largeurMax} step={SYNA_CONVO_WIDTH.step} value={largeur} disabled={largeurMax === SYNA_CONVO_WIDTH.min}
              aria-valuetext={T(`${largeur} pixels ; l'aperçu prend le reste`, `${largeur} pixels; the preview takes the rest`)}
              onChange={(e) => p.update({ convoWidth: Number(e.target.value) })} />
            <span className="sy-num">{largeur} px</span>
          </div>
          <p className="sy-small">{largeurMax === SYNA_CONVO_WIDTH.min ? T("Sur cet écran, elle a déjà sa plus petite largeur : votre travail garde sa place.", "On this screen it already has its smallest width: your work keeps its room.")
            : <>{T("Plus étroite = aperçu plus grand. Aussi en glissant le bord de la conversation.", "Narrower = larger preview. Also by dragging the conversation edge.")}{!aCote && ` ${T("Se voit quand la conversation est ouverte à côté de votre travail.", "Shows when the conversation is open next to your work.")}`}</>}</p>
        </div>}

        {ordinateur && <Seg label={T("Conversation SINA", "SINA conversation")} value={r.panel} overridden={own("panel")} onChange={(v) => { p.update({ panel: v }); if (r.mode !== "plein") setOpen(v === "pinned"); }}
          aide={r.mode === "plein" && T("Se voit avec « SINA à côté » : en Grand écran, SINA attend dans la barre du bas.", "Shows with “SINA alongside”: in Full screen, SINA waits in the bar at the bottom.")} options={[{ id: "pinned", label: T("Ouverte à l'arrivée", "Open on arrival") }, { id: "collapsed", label: T("Repliée", "Collapsed") }]} />}
        <Seg label={T("Densité", "Density")} value={r.density} overridden={own("density")} onChange={(v) => p.update({ density: v })} options={[{ id: "comfortable", label: T("Confortable", "Comfortable") }, { id: "compact", label: T("Compacte", "Compact") }]}
          aide={T("Le menu, les barres et la conversation avec SINA.", "The menu, the bars and the conversation with SINA.")} />
        <Seg label={T("Taille du texte", "Text size")} value={r.textSize} overridden={own("textSize")} onChange={(v) => p.update({ textSize: v })} options={[{ id: "normal", label: T("Normale", "Normal") }, { id: "large", label: T("Grande", "Large") }]}
          aide={T("Dans tout le Studio. Les aperçus de votre site et de vos créations gardent leur vraie taille.", "Across the Studio. Previews of your site and creations keep their real size.")} />

        <div className="ss-field ss-scope" role="group" aria-label={T("Portée des réglages", "Settings scope")}>
          <span className="ss-field-l">{T("Ces réglages valent pour", "These settings apply to")}</span>
          <div className="ss-seg">
            <button type="button" aria-pressed={p.scope === "account"} onClick={() => p.setScope("account")}>{T("Tout mon compte", "My whole account")}</button>
            <button type="button" aria-pressed={p.scope === "project"} onClick={() => p.setScope("project")}>{T("Ce projet seulement", "This project only")}</button>
          </div>
          {p.stored.project ? (
            <p className="sy-small">{T("Ce projet a ses propres réglages (marqués « ce projet »).", "This project has its own settings (marked “this project”).")} <button type="button" className="ss-link-btn" onClick={p.clearProject}>{T("Suivre de nouveau le compte", "Follow the account again")}</button></p>
          ) : <p className="sy-small">{T("Ce projet suit les réglages de votre compte. « Ce projet seulement » : ce que vous changez ensuite ne vaut que pour lui.", "This project follows your account's settings. “This project only”: what you change next applies to it alone.")}</p>}
        </div>
      </div>

      <div className="ss-custom-f">
        <p className="sy-small ss-status" role="status" aria-live="polite" data-status={p.status}>{status}</p>
        <button type="button" className="sy-btn" data-size="sm" data-variant="ghost" onClick={() => { p.reset(); if (ordinateur) setOpen(true); }}><RotateCcw className="size-4" aria-hidden /> {T("Réglages par défaut", "Default settings")}</button>
      </div>
    </div>
  );
}
