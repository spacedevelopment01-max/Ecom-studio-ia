"use client";
/**
 * Barre de commande SINA (mission #282, lot 1 bis).
 *
 * Les commandes d'affichage (« Passe en grand écran », « SINA à côté », « Agrandis l'aperçu »…) sont reconnues ici,
 * sur place, avant tout envoi : aucune IA, aucun coût, aucune fausse réponse de SINA, et on peut annuler. Une demande
 * ambiguë reçoit une question. Toute autre demande part à la conversation SINA, qui s'ouvre et l'envoie. Si SINA n'est pas
 * ouverte sur l'installation, on le dit, sans rien envoyer.
 *
 * 22 décembre 2026 : la conversation reconnaît elle-même ces commandes (`useCommandeDAffichage`). La « commande rapide »
 * posée au-dessus d'elle, une deuxième zone où écrire, a disparu : on parle à SINA à un seul endroit.
 */
import { useCallback, useId, useRef, type FormEvent } from "react";
import { ArrowRight, Undo2 } from "lucide-react";
import { useLang } from "../i18n";
import { parseSynaUiCommand, nextConvoWidth, type SynaUiCommand } from "@/lib/syna-ui/ui-commands";
import type { SynaUiPrefs } from "@/lib/syna-ui/preferences";
import { useAgentPanel } from "./agent-ui-context";
import { useOptionalSynaPrefs } from "./syna-prefs";

export type SynaCommandFeedback = { text: string; undo?: () => void; options?: { label: string; command: string }[] } | null;
type Feedback = SynaCommandFeedback;

/**
 * Comprend et applique une commande d'affichage. Rend ce qu'il faut dire (et comment l'annuler), ou null : ce n'est pas une
 * commande d'affichage, c'est à SINA d'y répondre. Hors du Studio (brouillon, tests), aucun réglage : toujours null.
 */
export function useCommandeDAffichage(): (texte: string) => SynaCommandFeedback {
  const { lang } = useLang(), prefs = useOptionalSynaPrefs();
  return useCallback((texte: string): SynaCommandFeedback => {
    const cmd: SynaUiCommand | null = prefs ? parseSynaUiCommand(texte) : null;
    if (!prefs || !cmd) return null;
    const say = (s: [string, string]) => (lang === "en" ? s[1] : s[0]);
    if (cmd.kind === "ask") return { text: say(cmd.question), options: cmd.options.map((o) => ({ label: say(o.label), command: o.command })) };
    const r = prefs.resolved;
    if (cmd.kind === "reset") {
      const before = { ...prefs.stored.account };
      prefs.resetAccount();
      return { text: say(cmd.say), undo: () => prefs.update(before, "account") };
    }
    const patch: Partial<SynaUiPrefs> = cmd.kind === "width" ? { convoWidth: nextConvoWidth(r.convoWidth, cmd.delta) } : cmd.patch;
    const keys = Object.keys(patch) as (keyof SynaUiPrefs)[];
    const before = Object.fromEntries(keys.map((k) => [k, r[k]])) as Partial<SynaUiPrefs>;
    prefs.update(patch);
    const atLimit = cmd.kind === "width" && patch.convoWidth === r.convoWidth;
    return { text: atLimit ? say(["C'est déjà au maximum.", "Already at the limit."]) : say(cmd.say), undo: atLimit ? undefined : () => prefs.update(before) };
  }, [prefs, lang]);
}

export function SynaCommandBar({ projectId, agentUi, onOpenSyna, working, workingText, value, onValue, expanded, feedback, onFeedback }: {
  projectId: string;
  agentUi: boolean;
  onOpenSyna: () => void;
  working?: boolean;
  workingText?: string;
  /** Texte gardé par la coquille : rien n'est perdu en changeant de mode. */
  value: string;
  onValue: (v: string) => void;
  /** État de la conversation SINA (ouverte / repliée), annoncé par le bouton. */
  expanded?: boolean;
  /** Confirmation partagée aussi : une commande qui change de mode reste confirmée (et annulable) à la nouvelle place. */
  feedback: Feedback;
  onFeedback: (f: Feedback) => void;
}) {
  const { lang } = useLang();
  const T = (fr: string, en: string) => (lang === "en" ? en : fr);
  const commande = useCommandeDAffichage(), { demander } = useAgentPanel();
  const setValue = onValue;
  const setFeedback = onFeedback;
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  const submit = (e?: FormEvent, forced?: string) => {
    e?.preventDefault();
    const text = (forced ?? value).trim();
    if (!text) { if (agentUi) onOpenSyna(); return; }
    const fait = commande(text);
    if (fait) { setFeedback(fait); if (!fait.options) setValue(""); return; }
    if (!agentUi) {
      setFeedback({ text: T("Ce n'est pas une commande d'affichage, et SINA n'est pas ouverte sur cette installation : rien n'a été envoyé.", "This is not a display command, and SINA is not enabled on this installation: nothing was sent.") });
      return;
    }
    // Il l'a écrite et validée : elle part. La conversation s'ouvre et la montre.
    demander({ projectId, text });
    setValue(""); setFeedback(null);
  };

  const placeholder = !agentUi
    ? T("Commande d'affichage, ex. « SINA à côté »", "Display command, e.g. “SINA alongside”")
    : T("Demande à SINA…", "Ask SINA…");
  return (
    <div className="ss-cmd" data-variant="bar" data-working={working ? "" : undefined}>
      <form className="ss-cmd-form" onSubmit={submit} role="search" aria-label={T("Commande SINA", "SINA command")}>
        <span className="ss-cmd-dot" aria-hidden="true" />
        <label htmlFor={`${id}-c`} className="sy-sr">{T("Commande SINA ou commande d'affichage", "SINA command or display command")}</label>
        <input
          ref={input}
          id={`${id}-c`}
          className="ss-cmd-input"
          value={value}
          onChange={(e) => { setValue(e.target.value); if (feedback && !feedback.options) setFeedback(null); }}
          onKeyDown={(e) => { if (e.key === "Escape") { if (value || feedback) { e.stopPropagation(); setValue(""); setFeedback(null); } } }}
          placeholder={working && workingText ? workingText : placeholder}
          autoComplete="off"
          enterKeyHint="send"
          title={T("Commandes d'affichage reconnues sur place, sans IA : « SINA à côté », « Grand écran », « Agrandis l'aperçu », « Mode sombre »…", "Display commands handled locally, no AI: “SINA alongside”, “Full screen”, “Enlarge the preview”, “Dark mode”…")}
          data-syna-command
        />
        <button type="submit" className="ss-cmd-go" aria-expanded={!value.trim() ? expanded : undefined} aria-controls={!value.trim() && expanded !== undefined ? "syna-panel" : undefined} aria-label={value.trim() ? T("Valider", "Submit") : agentUi ? T("Ouvrir Sina", "Open Sina") : T("Valider", "Submit")}><ArrowRight className="size-4" aria-hidden /></button>
      </form>
      <div className="ss-cmd-feedback" role="status" aria-live="polite">
        {feedback && (
          <>
            <span>{feedback.text}</span>
            {feedback.undo && <button type="button" className="ss-cmd-undo" onClick={() => { feedback.undo!(); setFeedback({ text: T("Annulé", "Undone") }); }}><Undo2 className="size-3.5" aria-hidden /> {T("Annuler", "Undo")}</button>}
            {feedback.options?.map((o) => <button key={o.command} type="button" className="ss-cmd-undo" onClick={() => submit(undefined, o.command)}>{o.label}</button>)}
          </>
        )}
      </div>
    </div>
  );
}
