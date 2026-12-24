"use client";
/**
 * Le scénario d'une vidéo, relu et corrigé avant d'être filmé (23 décembre 2026) : ce qu'on voit, comment la caméra bouge, ce qui s'écrit
 * et ce qui se dit. Les champs étaient collés les uns aux autres, nommés « Voix finale » ou « Conclusion / action », et le mouvement s'y
 * lisait en anglais.
 */
import { useState, type ReactNode } from "react";
import { Button, Field, Ligne, Select, Textarea } from "../ui";
import { useT } from "../i18n";
import { GESTES_CAMERA } from "@/lib/atelier/modeles-videos";

export type ScenarioLu = { scenes: { title: string; voice?: string; intent?: string; still: string; motion: string }[]; line?: string; voiceEnd?: string; cta: string };
type Fin = "line" | "cta" | "voiceEnd";

export function ScenarioVideo({ scenario, ambiance, onChange, corriger, photo }: {
  scenario: ScenarioLu; /** Vidéo d'ambiance du site : ni titre, ni voix, ni conclusion. */ ambiance: boolean;
  onChange: (s: ScenarioLu) => void; /** Une correction dite en une phrase, appliquée gratuitement. */ corriger: (demande: string) => Promise<void>;
  /** La photo de départ d'une scène, quand il peut en donner une. */ photo?: (k: number) => ReactNode;
}) {
  // Le tour complet n'est pas proposé : il montrerait un dos que personne n'a photographié.
  const t = useT(), gestes = GESTES_CAMERA.filter((g) => g.id !== "tour").map((g) => t(g.nom[0], g.nom[1]));
  const [demande, setDemande] = useState(""), [occupe, setOccupe] = useState(false);
  const scene = (k: number, v: Partial<ScenarioLu["scenes"][number]>) => onChange({ ...scenario, scenes: scenario.scenes.map((s, i) => (i === k ? { ...s, ...v } : s)) });
  const envoyer = async () => { setOccupe(true); try { await corriger(demande); setDemande(""); } catch { /* la raison est déjà dite */ } finally { setOccupe(false); } };
  // Les longueurs sont celles que le serveur accepte (scene-contract.ts) : au-delà, le scénario entier était refusé au moment de le valider.
  const fin: [Fin, string, string | undefined, number][] = [
    ["line", t("Phrase de la marque", "Brand line"), undefined, 70],
    ["cta", t("Ce que vous proposez de faire", "What you invite people to do"), t("Facultatif : « Appelez-nous », « Voir la boutique »…", "Optional: “Call us”, “See the shop”…"), 80],
    ["voiceEnd", t("Phrase dite", "Spoken line"), undefined, 160],
  ];
  return (
    <div data-video-scenario className="grid gap-4 rounded-2xl border border-line p-4">
      <div>
        <p className="font-medium">{t("Scénario à vérifier avant lancement", "Review the scenario before starting")}</p>
        <p className="mt-1 text-xs text-muted">{t("Changez ce que vous voulez : rien n'est filmé tant que vous n'avez pas validé.", "Change anything you like: nothing is filmed until you approve.")}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <Field label={t("Une correction simple ?", "A simple correction?")}>
          <Ligne data-video-correction value={demande} onChange={(e) => setDemande(e.target.value)} placeholder={t("Ex. plus dynamique", "E.g. more dynamic")} />
        </Field>
        <Button variant="secondary" className="h-11 justify-self-start" loading={occupe} disabled={!demande.trim()} onClick={() => void envoyer()}>{t("Appliquer (gratuit)", "Apply (free)")}</Button>
      </div>
      <ol className="grid gap-3">
        {scenario.scenes.map((s, k) => (
          <li key={k} className="grid gap-3 rounded-2xl bg-paper-2 p-3 sm:p-4" data-video-scene={k}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">{scenario.scenes.length > 1 ? t(`Scène ${k + 1}`, `Scene ${k + 1}`) : t("La scène", "The scene")}</p>
              {photo?.(k)}
            </div>
            {s.intent && <p className="text-sm text-ink-2">{s.intent}</p>}
            <Field label={t("Ce qu'on voit", "What we see")}><Textarea autoGrow rows={2} value={s.still} onChange={(e) => scene(k, { still: e.target.value })} /></Field>
            <div className="grid gap-2">
              <Field label={t("Mouvement de la caméra", "Camera movement")}><Ligne maxLength={400} value={s.motion} onChange={(e) => scene(k, { motion: e.target.value })} data-video-scene-motion={k} /></Field>
              <Select value="" aria-label={t("Choisir un mouvement tout fait", "Pick a ready-made movement")} onChange={(e) => { if (e.target.value) scene(k, { motion: e.target.value }); }}>
                <option value="">{t("Choisir un mouvement tout fait…", "Pick a ready-made movement…")}</option>
                {gestes.map((g) => <option key={g} value={g}>{g}</option>)}
              </Select>
            </div>
            {!ambiance && <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("Titre à l'écran", "On-screen title")}><Ligne data-video-scene-title={k} maxLength={40} value={s.title} onChange={(e) => scene(k, { title: e.target.value })} /></Field>
              <Field label={t("Phrase dite, et son sous-titre", "Spoken line and its caption")}><Ligne data-video-scene-voice={k} maxLength={200} value={s.voice ?? ""} onChange={(e) => scene(k, { voice: e.target.value })} /></Field>
            </div>}
          </li>
        ))}
      </ol>
      {!ambiance && <div className="grid gap-3 rounded-2xl bg-paper-2 p-3 sm:p-4">
        <p className="text-sm font-medium">{t("À la fin", "At the end")}</p>
        {fin.map(([champ, nom, aide, max]) => <Field key={champ} label={nom} hint={aide}><Ligne data-video-plan-field={champ} maxLength={max} value={scenario[champ] ?? ""} onChange={(e) => onChange({ ...scenario, [champ]: e.target.value })} /></Field>)}
      </div>}
    </div>
  );
}
