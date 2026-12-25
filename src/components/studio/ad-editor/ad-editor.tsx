"use client";
/**
 * Éditeur visuel des publicités (plein écran) : canevas central rendu par le moteur de l'export, outils, calques,
 * propriétés, zoom, repères, annuler / rétablir, enregistrement versionné, restauration, formats, exports et
 * retouches en langage naturel. Toute modification manuelle est gratuite (aucun appel d'IA) ; une demande qui exige
 * une génération est annoncée avec son coût (forfait) et attend l'accord du client.
 *
 * Ordinateur : barre d'outils, calques à gauche, propriétés à droite. Téléphone et tablette étroite : interface
 * tactile dédiée — canevas plein écran, barre d'outils en bas, panneaux en tiroirs, poignées agrandies, double-tap
 * pour modifier un texte au clavier.
 */
import { useALEcran } from "../a-l-ecran";
import { coutProbableVous as coutProbableTexte } from "@/lib/budget-pct";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, Circle, Download, Hand, History as HistoryIcon, ImagePlus, Layers, Maximize2, Minus, MoreHorizontal, Plus, Redo2, Save, Send, SlidersHorizontal, Square, Type, Undo2, X, Copy, Ratio, PenLine, Play, Sparkles } from "lucide-react";
import { api, Button, cx, formatDate, Ligne, Modal, Portail, Spinner, useQuestion, useToast } from "../../ui";
import { hauteurDuRang, prendreRang } from "../../fenetres";
import { useLang, useT } from "../../i18n";
import { JobProgress, MediaPicker } from "../common";
import { AiWait } from "../../wait-time";
import { useCostConfirm } from "../cost-confirm";
import { useProject } from "../project-context";
import { History, type DocOp } from "@/lib/ad-doc/ops";
import { localAdEdit } from "@/lib/ad-doc/local-edit";
import { noteDeVersion } from "@/lib/note-de-version";
import {requestCreativeVersion,type CreativeVersionOperation} from "@/lib/ad-doc/new-version-client";
import { ANIM_DURATION_S } from "@/lib/ad-doc/animate";
import { newLayerId } from "@/lib/ad-doc/geometry";
import type { AdDocument, Layer } from "@/lib/ad-doc/types";
import {readEditorDraft,writeEditorDraft,clearEditorDraft,editorDraftForHead,sameEditorDraft} from "@/lib/ad-doc/client-drafts";
import type { RenderEnv } from "@/lib/ad-doc/render";
import { browserEnv, docImages, ensureDocFonts, useFontCatalog } from "./resources";
import { EditorCanvas, InlineText } from "./canvas";
import { IconBtn, LayersPanel, PropertiesPanel } from "./panels";

type Version = { id: string; docKey: string; version: number; source: string; note: string; renderedAssetId: string | null; createdAt: number };
type View = { docKey: string; doc: AdDocument; version: Version; versions: Version[]; metrics: { minFontPx: number; textContrast: number; textShare: number }; problems: { layerId: string; code: string; message: string }[]; edit?: { local: boolean; reason?: string; summary?: string; paid?: { kind: "image" | "creative"; reason: string; imageRequest?: { kind: string; topic: string } } | null } };

const FORMATS: { platform: string; aspect: string; label: string }[] = [
  { platform: "meta_feed", aspect: "1:1", label: "1:1 · Meta" },
  { platform: "meta_feed", aspect: "4:5", label: "4:5 · Meta" },
  { platform: "meta_story", aspect: "9:16", label: "9:16 · Stories / Reels" },
  { platform: "google_display", aspect: "16:9", label: "16:9 · Google" },
  { platform: "linkedin", aspect: "1:1", label: "1:1 · LinkedIn" },
  { platform: "pinterest", aspect: "2:3", label: "2:3 · Pinterest" },
];

function useIsMobile() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 767px), (pointer: coarse) and (max-width: 1023px)");
    const on = () => setM(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return m;
}


export function AdEditor({ projectId, docKey: initialKey, onClose }: { projectId: string; docKey: string; onClose: () => void }) {
  const demander = useQuestion();
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const cost = useCostConfirm();
  const { data: project } = useProject();
  const mobile = useIsMobile();
  const catalog = useFontCatalog();
  const [docKey, setDocKey] = useState(initialKey);
  // SINA voit la création ouverte : après une copie, la copie.
  useALEcran("publicite", docKey);
  // L'éditeur prend son rang comme une fenêtre (fenetres.ts) : les versions, l'export ou une carte d'accord s'ouvraient derrière lui.
  const [rang, setRang] = useState(1);
  useLayoutEffect(() => { const place = prendreRang(); setRang(place.rang); return place.fermer; }, []);
  const fenetre = { role: "dialog", "aria-modal": true, "aria-label": t("Éditeur de publicité", "Ad editor"), "data-rang": rang, style: { zIndex: hauteurDuRang(rang) } } as const;
  const [echec, setEchec] = useState<string | null>(null);
  const [view, setView] = useState<View | null>(null);
  const hist = useRef<History | null>(null);
  const [doc, setDoc] = useState<AdDocument | null>(null);
  const [env, setEnv] = useState<RenderEnv | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const currentDraft=useRef<{projectId:string;docKey:string;doc:AdDocument|null;base:number;dirty:boolean}>({projectId,docKey,doc:null,base:0,dirty:false});
  const activeDraftContext=useRef({projectId,docKey});
  activeDraftContext.current={projectId,docKey};
  const [saving, setSaving] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [stage, setStage] = useState({ w: 800, h: 600 });
  const [sheet, setSheet] = useState<null | "add" | "props" | "layers" | "more">(null);
  const [panel, setPanel] = useState<null | "versions" | "formats" | "export" | "problems">(null);
  const [picker, setPicker] = useState<null | "replace" | "add">(null);
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const editSending=useRef(false),editOperation=useRef<{intent:string;id:string}|null>(null);
  const backgroundSending=useRef(false),backgroundOperation=useRef<{intent:string;id:string}|null>(null);
  const duplicateOperation=useRef<{intent:string;id:string}|null>(null);
  const creativeOperation=useRef<CreativeVersionOperation["current"]>(null);
  const [photoChoice, setPhotoChoice] = useState<View["edit"] | null>(null);
  const [draft, setDraft] = useState<{ doc: AdDocument } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [fmtPreview, setFmtPreview] = useState<{ f: { platform: string; aspect: string; label: string }; image: string;version:number;operationId:string } | null>(null);
  // Aperçu animé (gratuit, dans le navigateur) : même calcul que la vidéo exportée, joué une fois (7 s).
  const [playT, setPlayT] = useState<number | null>(null);
  const playing = useRef<number | null>(null);
  const stopPlay = () => {
    if (playing.current) cancelAnimationFrame(playing.current);
    playing.current = null;
    setPlayT(null);
  };
  const togglePlay = () => {
    if (playing.current) return stopPlay();
    setSelected(null);
    setEditing(null);
    const t0 = performance.now();
    const tick = (now: number) => {
      const s = (now - t0) / 1000;
      if (s >= ANIM_DURATION_S) return stopPlay();
      setPlayT(s);
      playing.current = requestAnimationFrame(tick);
    };
    playing.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => {
    if (playing.current) cancelAnimationFrame(playing.current);
  }, []);
  const base = `/api/projects/${projectId}/ads/docs/${docKey}`;

  const load = useCallback(
    async (key = docKey) => {
      const v = await api<View>(`/api/projects/${projectId}/ads/docs/${key}`);
      setView(v);
      hist.current = new History(v.doc);
      setDoc(v.doc);
      currentDraft.current={projectId,docKey:key,doc:v.doc,base:v.version.version,dirty:false};
      setDirty(false);
      setSelected(null);
      const d=editorDraftForHead(readEditorDraft(projectId,key),{doc:v.doc,base:v.version.version});
      // Même version native uniquement : aucun remplacement automatique ni reprise d’un brouillon périmé.
      setDraft(d?{doc:d.doc}:null);
    },
    [docKey, projectId],
  );
  // Une ouverture ratée se dit, avec de quoi recommencer ou fermer : l'écran tournait sans fin, sans bouton.
  const ouvrir = useCallback(() => { setEchec(null); load().catch((e) => (currentDraft.current.doc ? toast("bad", (e as Error).message) : setEchec((e as Error).message))); }, [load, toast]);
  useEffect(ouvrir, [ouvrir]);

  // Polices et images chargées avant le rendu (aperçu identique à l'export).
  useEffect(() => {
    if (!doc || !catalog) return;
    let live = true;
    (async () => {
      await ensureDocFonts(catalog, doc).catch(() => undefined);
      const imgs = await docImages(doc);
      if (live) setEnv(browserEnv(catalog, imgs));
    })();
    return () => {
      live = false;
    };
  }, [doc, catalog]);

  // Taille disponible pour le canevas (ajustement automatique du zoom).
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStage({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);
  const fit = doc ? Math.min((stage.w - (mobile ? 24 : 64)) / doc.width, (stage.h - (mobile ? 24 : 64)) / doc.height) : 1;
  const scale = Math.max(0.05, fit * zoom);

  const commit = useCallback(
    (next: AdDocument) => {
      setDoc(next);
      setDirty(true);
      currentDraft.current={projectId,docKey,doc:next,base:view?.version.version??0,dirty:true};
      writeEditorDraft(projectId,docKey,{doc:next,base:view?.version.version??0});
    },
    [projectId,docKey, view],
  );
  const refus = useCallback((e: unknown) => toast("bad", (e as Error).message.includes("verrouillé") ? t("Cet élément est verrouillé : déverrouillez-le dans les calques.", "This element is locked: unlock it in the layers.") : (e as Error).message), [toast, t]);
  const apply = useCallback(
    (op: DocOp, merge?: string) => {
      if (!hist.current) return;
      try {
        commit(hist.current.apply(op, merge));
      } catch (e) {
        refus(e);
      }
    },
    [commit, refus],
  );
  /** Plusieurs changements en un pas ; vrai quand ils sont faits. */
  const applyMany = useCallback((ops: DocOp[]): boolean => {
    if (!hist.current || !ops.length) return false;
    try {
      commit(hist.current.applyAll(ops));
      return true;
    } catch (e) {
      refus(e);
      return false;
    }
  }, [commit, refus]);
  const undo = () => hist.current?.canUndo && commit(hist.current.undo());
  const redo = () => hist.current?.canRedo && commit(hist.current.redo());

  const save = useCallback(async () => {
    if (!doc) return null;
    setSaving(true);
    try {
      const v = await api<View>(base, { body: { action: "save", expectedVersion:view?.version.version,doc, note: "modification manuelle" } });
      const saved={doc,base:view?.version.version??0},live=currentDraft.current;
      const sameContext=activeDraftContext.current.projectId===projectId&&activeDraftContext.current.docKey===docKey&&live.projectId===projectId&&live.docKey===docKey;
      if(!sameContext||live.base!==saved.base){
        toast("ok",t("La création précédente a été enregistrée. La création ouverte n'a pas été modifiée.","The previous creative was saved. The open creative was not changed."));
        return v;
      }
      setView(v);
      const savedCurrent=!!live.doc&&sameEditorDraft({doc:live.doc,base:live.base},saved);
      if(savedCurrent){currentDraft.current={projectId,docKey,doc,base:v.version.version,dirty:false};setDirty(false);}
      else if(live.dirty&&live.doc){
        // Notre propre sauvegarde est confirmée : même brouillon, nouvelle base native ; aucun mélange de calques.
        currentDraft.current={...live,base:v.version.version};
        writeEditorDraft(projectId,docKey,{doc:live.doc,base:v.version.version});
      }
      clearEditorDraft(projectId,docKey,saved);
      toast("ok", savedCurrent?t(`Enregistré (version ${v.version.version}).`, `Saved (version ${v.version.version}).`):t(`Version ${v.version.version} enregistrée ; vos modifications plus récentes restent non enregistrées. Copiez-les avant d'actualiser.`, `Version ${v.version.version} saved; your newer changes are still unsaved. Copy them before refreshing.`));
      return v;
    } catch (e) {
      // Flush the current dirty state before reporting a failed save, including edits made while awaiting HTTP.
      const live=currentDraft.current;
      const warnUnsaved=live.dirty&&live.doc&&activeDraftContext.current.projectId===projectId&&activeDraftContext.current.docKey===docKey&&live.projectId===projectId&&live.docKey===docKey;
      if(warnUnsaved)writeEditorDraft(projectId,docKey,{doc:live.doc!,base:live.base});
      toast("bad", `${(e as Error).message}${warnUnsaved?` ${t("Copiez vos modifications non enregistrées avant d'actualiser ou de fermer cet éditeur.", "Copy your unsaved changes before refreshing or closing this editor.")}`:""}`);
      return null;
    } finally {
      setSaving(false);
    }
  }, [base, doc, docKey,projectId, t, toast,view?.version.version]);

  // Un texte en train de s'écrire sur la création est validé d'abord (il l'est en quittant le champ), puis enregistré avec le reste.
  const dernierSave = useRef(save);
  dernierSave.current = save;
  const enregistrer = () => {
    if (editing) (document.activeElement as HTMLElement | null)?.blur();
    setTimeout(() => currentDraft.current.dirty && dernierSave.current(), 0);
  };

  // Raccourcis clavier (ordinateur) : annuler, rétablir, enregistrer, supprimer, dupliquer, déplacer au clavier.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null, tag = el?.tagName, k = e.key.toLowerCase();
      const mod = e.metaKey || e.ctrlKey;
      if (mod && k === "s") e.preventDefault();
      // Une fenêtre ouverte par-dessus (versions, export, accord) : les raccourcis de l'éditeur l'attendent.
      if ([...document.querySelectorAll<HTMLElement>("[role=dialog][data-rang]")].some((x) => Number(x.dataset.rang) > rang)) return;
      if (mod && k === "s") return enregistrer();
      // Où l'on écrit, les touches restent au texte ; une liste, un curseur ou une case ne gardent que leurs flèches.
      if (editing || tag === "TEXTAREA" || (tag === "INPUT" && !["range", "checkbox", "color", "file"].includes((el as HTMLInputElement).type))) return;
      if (mod && k === "z") (e.preventDefault(), e.shiftKey ? redo() : undo());
      else if (mod && k === "y") (e.preventDefault(), redo());
      else if (selected && mod && k === "d") (e.preventDefault(), duplicate());
      else if (tag === "SELECT" || tag === "INPUT") return;
      else if (selected && (e.key === "Delete" || e.key === "Backspace")) (e.preventDefault(), remove());
      else if (selected && e.key.startsWith("Arrow")) {
        const l = doc?.layers.find((x) => x.id === selected);
        if (!l) return;
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        apply({ op: "move", id: l.id, x: l.x + (e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0), y: l.y + (e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0) }, `${l.id}:nudge`);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  if (!view || !doc) {
    return (
      <Portail><div {...fenetre} className="fixed inset-0 grid place-items-center bg-paper">
        {echec ? (
          <div className="grid justify-items-center gap-4 p-6 text-center text-sm" role="alert">
            <p>{echec}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={ouvrir}>{t("Réessayer", "Try again")}</Button>
              <Button size="sm" variant="secondary" onClick={onClose}>{t("Fermer", "Close")}</Button>
            </div>
          </div>
        ) : <Spinner />}
      </div></Portail>
    );
  }
  const layer = selected ? doc.layers.find((l) => l.id === selected) ?? null : null;

  // ---------------------------------------------------------------- actions
  const addText = () => {
    const id = newLayerId(doc, "texte");
    const w = doc.width * 0.6;
    applyMany([{ op: "add", layer: { id, name: t("Texte", "Text"), role: "body", kind: "text", text: t("Votre texte", "Your text"), font: { family: doc.brand.fonts.body, weight: 600, size: Math.round(doc.width * 0.05), italic: false }, color: doc.brand.palette.dark ?? "#111111", align: "center", lineHeight: 1.15, letterSpacing: 0, uppercase: false, autoFit: null, shadow: null, x: (doc.width - w) / 2, y: doc.height * 0.42, w, h: doc.width * 0.08, rotation: 0, opacity: 1, visible: true, locked: false, anchor: { h: "center", v: "middle" } } }]);
    setSelected(id);
    setSheet(null);
  };
  const addShape = (shape: "rect" | "ellipse" | "line") => {
    const id = newLayerId(doc, shape === "rect" ? "rectangle" : shape === "ellipse" ? "cercle" : "ligne");
    const s = doc.width * 0.22;
    applyMany([{ op: "add", layer: { id, name: shape === "rect" ? t("Rectangle", "Rectangle") : shape === "ellipse" ? t("Cercle", "Circle") : t("Ligne", "Line"), role: "shape", kind: "shape", shape, fill: shape === "line" ? null : (doc.brand.palette.accent ?? "#7C3AED"), stroke: shape === "line" ? { color: doc.brand.palette.dark ?? "#111111", width: 6 } : null, radius: shape === "rect" ? 16 : 0, shadow: null, x: (doc.width - s) / 2, y: (doc.height - (shape === "line" ? 12 : s)) / 2, w: s, h: shape === "line" ? 12 : s, rotation: 0, opacity: 1, visible: true, locked: false, anchor: { h: "center", v: "middle" } } }]);
    setSelected(id);
    setSheet(null);
  };
  const addImageLayer = (assetId: string) => {
    const id = newLayerId(doc, "image");
    const w = doc.width * 0.4;
    applyMany([{ op: "add", layer: { id, name: t("Image", "Image"), role: "image", kind: "image", assetId, fit: "cover", crop: null, radius: 12, shadow: null, x: (doc.width - w) / 2, y: (doc.height - w) / 2, w, h: w, rotation: 0, opacity: 1, visible: true, locked: false, anchor: { h: "center", v: "middle" } } }]);
    setSelected(id);
  };
  /** La copie devient l'élément choisi : c'est elle qu'on déplace, et une seconde copie se décale de la première au lieu de la recouvrir. */
  const duplicate = () => {
    if (!layer || layer.locked) return;
    const newId = newLayerId(doc, layer.id.replace(/-\d+$/, ""));
    if (applyMany([{ op: "duplicate", id: layer.id, newId }])) setSelected(newId);
  };
  const remove = () => {
    if (!layer || layer.locked) return;
    apply({ op: "remove", id: layer.id });
    setSelected(null);
  };
  const upload = async (f: File) => {
    const form = new FormData();
    form.append("files", f);
    form.append("role", "ad-source");
    try {
      const r = await api<{ assets: { id: string }[] }>(`/api/projects/${projectId}/files`, { form });
      const a = r.assets?.[0];
      if (!a) return;
      if (layer?.kind === "image") apply({ op: "image", id: layer.id, assetId: a.id });
      else addImageLayer(a.id);
      toast("ok", t("Photo importée dans la bibliothèque.", "Photo uploaded to the library."));
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  const photoLayer = () => doc.layers.find((l) => l.kind === "image" && (l.role === "background" || l.role === "image"))?.id ?? null;

  /** Génération d'image payante, seulement après accord (forfait affiché), puis pose sur la photo de la création. */
  const generateBackground = async (topic: string) => {
    if(backgroundSending.current)return;
    backgroundSending.current=true;
    setBusy(t("Image en préparation (IA)…", "Image being prepared (AI)…"));
    try {
      const request={kind:'ambiance',topic,aspect:doc.width>doc.height*1.3?'16:9':doc.height>doc.width*1.3?'9:16':doc.height>doc.width*1.1?'4:5':'1:1',count:1,allowGenerate:true},intent=JSON.stringify({projectId,docKey,request});
      if(backgroundOperation.current?.intent!==intent)backgroundOperation.current={intent,id:crypto.randomUUID()};
      const operationId=backgroundOperation.current.id,quote=await api<{jobId?:string;approvalToken:string;maximumMicro:number;estimatePct:number;maximumPct:number;maximumCalls:number}>(`/api/projects/${projectId}/images/v2`,{body:{action:'quote',operationId,request}});
      if(!quote.jobId&&quote.maximumMicro>0&&!(await cost.confirm('images',{quote})))return;
      const r = quote.jobId?{jobId:quote.jobId}:await api<{ jobId: string }>(`/api/projects/${projectId}/images/v2`, { body: { action:'generate',operationId,request,approvalToken:quote.approvalToken,confirmation:true } });
      // Sa demande n'est effacée qu'une fois acceptée et partie.
      setAsk("");
      for (let i = 0; i < 300; i++) {
        await new Promise((res) => setTimeout(res, 2000));
        const jobs = await api<{ jobs: { id: string; status: string; result: any; error: string | null; message?: string | null }[] }>(`/api/projects/${projectId}/jobs?type=image.v2`);
        const j = jobs.jobs.find((x) => x.id === r.jobId);
        if (!j || j.status === "queued" || j.status === "running") continue;
        // Arrêtée avant de dépasser le double du coût annoncé : la phrase de SINA, et « Reprendre » dans le suivi des tâches.
        if (j.status === "paused") { toast("ok", `${j.message ?? ""} ${t("Pour continuer : « Reprendre » dans le suivi des tâches.", "To continue: \"Resume\" in task tracking.")}`.trim()); return; }
        const asset = j.result?.outcomes?.find((o: { assetId: string | null }) => o.assetId)?.assetId;
        if (j.status !== "done" || !asset) throw new Error(j.error || t("Aucune image retenue par le contrôle de qualité.", "No image passed the quality check."));
        const target = photoLayer();
        if (target) apply({ op: "image", id: target, assetId: asset });
        else addImageLayer(asset);
        toast("ok", t("Nouvelle image posée : enregistrez pour la garder.", "New image placed: save to keep it."));
        backgroundOperation.current=null;
        return;
      }
      throw new Error(t("L'image n'est pas encore prête : vous la retrouverez dans l'onglet Images.", "The image isn't ready yet: you will find it in the Images tab."));
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      backgroundSending.current=false;
      setBusy(null);
    }
  };

  /**
   * Retouche de la photo livrée par l'IA : la photo actuelle de la création et la demande du client partent au modèle
   * d'images ; seule la demande change. Coût annoncé et accord demandé avant l'appel ; la nouvelle photo est posée
   * à la place de l'ancienne (« Annuler » la remet), à enregistrer pour la garder.
   */
  const editPhotoAi = async (instruction: string) => {
    const q = instruction.trim();
    const target = layer?.kind === "image" && layer.assetId && layer.role !== "logo" ? layer : (doc.layers.find((l) => l.id === photoLayer()) as Extract<Layer, { kind: "image" }> | undefined);
    if (!q || !target?.assetId) return toast("bad", t("Aucune photo à retoucher dans cette création.", "No photo to edit in this creative."));
    if(editSending.current)return;
    editSending.current=true;
    setBusy(t("Retouche de la photo par l'IA…", "AI is editing the photo…"));
    try {
      const request={assetId:target.assetId,instruction:q},intent=JSON.stringify({projectId,docKey,request});
      if(editOperation.current?.intent!==intent)editOperation.current={intent,id:crypto.randomUUID()};
      const operationId=editOperation.current.id,quote=await api<{jobId?:string;approvalToken:string;maximumMicro:number;estimatePct:number;maximumPct:number;maximumCalls:number}>(`/api/projects/${projectId}/images/v2`,{body:{action:'quote_edit',operationId,...request}});
      if(!quote.jobId&&!(await cost.confirm('images',{quote})))return;
      const r=quote.jobId?{jobId:quote.jobId}:await api<{jobId:string}>(`/api/projects/${projectId}/images/v2`,{body:{action:'edit',operationId,...request,confirmation:true,approvalToken:quote.approvalToken}});
      for (let i = 0; i < 300; i++) {
        await new Promise((res) => setTimeout(res, 2000));
        const jobs = await api<{ jobs: { id: string; status: string; result: any; error: string | null; message?: string | null }[] }>(`/api/projects/${projectId}/jobs?type=image.edit`);
        const j = jobs.jobs.find((x) => x.id === r.jobId);
        if (!j || j.status === "queued" || j.status === "running") continue;
        // Arrêtée avant de dépasser le double du coût annoncé : la phrase de SINA, et « Reprendre » dans le suivi des tâches.
        if (j.status === "paused") { toast("ok", `${j.message ?? ""} ${t("Pour continuer : « Reprendre » dans le suivi des tâches.", "To continue: \"Resume\" in task tracking.")}`.trim()); return; }
        if (j.status !== "done" || !j.result?.assetId) throw new Error(j.error || t("La retouche n'a pas abouti.", "The edit did not complete."));
        apply({ op: "image", id: target.id, assetId: j.result.assetId });
        editOperation.current=null;
        setAsk("");
        toast("ok", t("Photo retouchée par l'IA : enregistrez pour la garder (« Annuler » remet l'ancienne).", "Photo edited by AI: save to keep it (“Undo” brings back the previous one)."));
        return;
      }
      throw new Error(t("La retouche prend trop de temps : réessayez plus tard.", "The edit is taking too long: try again later."));
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      editSending.current=false;
      setBusy(null);
    }
  };

  /** Retouche en langage naturel : locale et gratuite si possible ; sinon annoncée (rien n'est dépensé sans accord). */
  const askEdit = async () => {
    const q = ask.trim();
    if (!q) return;
    let r: ReturnType<typeof localAdEdit>;
    try { r = localAdEdit(doc, q, lang === "en"); } catch (e) { return refus(e); }
    if (r.local) {
      if (!applyMany(r.ops)) return;
      setAsk("");
      toast("ok", t(`Fait sans IA : ${r.summary}.`, `Done without AI: ${r.summary}.`));
      return;
    }
    if (r.paid?.kind === "image") {
      setPhotoChoice({ local: false, paid: r.paid, reason: r.reason });
      return;
    }
    if (r.paid?.kind === "creative") {
      try {
        const result=await requestCreativeVersion(body=>api(`/api/projects/${projectId}/campaigns/v2`,{body}),quote=>{
          // Le coût probable seul (26 novembre 2026 : « Il faut arrêter de montrer des plafond aussi haut ça va faire peur aux
          // clients ») : la borne de la demande reste en coulisses, dans sa réservation.
          return demander({ titre: t("Créer une autre proposition ?", "Create another proposal?"), texte: t(`Elle s’ajoutera sans modifier cette création, avec ${quote.images} ${quote.images > 1 ? "images" : "image"}. Coût probable : ${coutProbableTexte(quote.estimatePct!, "fr")}. Continuer ?`.replace("ton budget", "votre budget"),`It will be added without changing this creative, with ${quote.images} image${quote.images === 1 ? "" : "s"}. Likely cost: ${coutProbableTexte(quote.estimatePct!, "en")}. Continue?`), bouton: t("Créer la proposition", "Create the proposal") }).then(Boolean);
        },creativeOperation);
        if(!result)return;
        toast("ok", t("Nouvelle proposition en préparation : elle apparaîtra dans vos créations.", "New proposal in progress: it will appear in your creatives."));
      } catch (e) {
        toast("bad", (e as Error).message);
      }
      return;
    }
    if (r.verrouille) return toast("bad", r.reason);
    // La retouche libre par l'IA n'a pas encore son prix annoncé (le serveur la refuse) : on dit ce qui marche ici, gratuitement.
    toast("bad", t(`${r.reason} Vous pouvez aussi cliquer sur l'élément et le changer à la main : c'est gratuit.`, `${r.reason} You can also click the element and change it by hand: it's free.`));
  };

  const exportAs = async (format: "png" | "jpeg" | "json") => {
    // L'export suit la version enregistrée : on enregistre d'abord si besoin (ce que l'on voit = ce que l'on exporte).
    if (dirty && !(await save())) return;
    window.location.href = `${base}?export=${format}`;
    setPanel(null);
  };
  const restore = async (version: number) => {
    if (dirty && !(await demander({ titre: t("Abandonner vos modifications ?", "Discard your changes?"), texte: t("Elles ne sont pas enregistrées : revenir à cette version les efface.", "They aren't saved: going back to this version erases them."), bouton: t("Revenir à cette version", "Go back to this version"), danger: true }))) return;
    try {
      await api(base, { body: { action: "restore", version,expectedVersion:view?.version.version } });
      await load();
      toast("ok", t(`Version ${version} restaurée (l'historique est conservé).`, `Version ${version} restored (history kept).`));
      setPanel(null);
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  // Autre format : aperçu d'abord (rien n'est créé), copie créée seulement à la validation du client.
  const previewFormat = async (f: { platform: string; aspect: string; label: string }) => {
    if (dirty && !(await save())) return;
    try {
      const r = await api<{version:number; preview: { image: string } }>(base, { body: { action: "preview_reflow", platform: f.platform, aspect: f.aspect } });
      setFmtPreview({ f, image: r.preview.image,version:r.version,operationId:crypto.randomUUID() });
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  const reformat = async (f: { platform: string; aspect: string }) => {
    const proposed=fmtPreview;if(!proposed)return;
    if (dirty && !(await save())) return;
    try {
      const v = await api<View>(base, { body: { action: "reflow", platform: f.platform, aspect: f.aspect,expectedVersion:proposed.version,operationId:proposed.operationId } });
      setFmtPreview(null);
      setDocKey(v.docKey);
      await load(v.docKey);
      toast("ok", t(`Copie au format ${f.aspect} créée : vos modifications sont conservées.`, `${f.aspect} copy created: your changes are kept.`));
      setPanel(null);
      setSheet(null);
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  const duplicateCreative = async () => {
    try {
    const current=dirty?await save():view;if(!current)return;
    const intent=JSON.stringify({docKey,version:current.version.version});
    if(duplicateOperation.current?.intent!==intent)duplicateOperation.current={intent,id:crypto.randomUUID()};
    const v=await api<View>(base,{body:{action:"duplicate",expectedVersion:current.version.version,operationId:duplicateOperation.current.id}});
    duplicateOperation.current=null;
    setDocKey(v.docKey);
    await load(v.docKey);
    toast("ok", t("Copie créée : vous modifiez maintenant la copie.", "Copy created: you are now editing the copy."));
    } catch (e) {
      toast("bad", `${(e as Error).message} ${t("Vérifiez les créations enregistrées avant de réessayer : la copie peut avoir été créée si la réponse a été perdue.", "Check the saved creatives before retrying: the copy may have been created if the response was lost.")}`);
    }
  };
  const close = async () => {
    if (dirty && !(await demander({ titre: t("Fermer sans enregistrer ?", "Close without saving?"), texte: t("Vos dernières modifications ne sont pas enregistrées, et rien ne garantit de les retrouver.", "Your latest changes aren't saved, and there's no guarantee you'll find them again."), bouton: t("Fermer quand même", "Close anyway"), danger: true }))) return;
    onClose();
  };

  const problems = view.problems;
  const textLayer = layer && (layer.kind === "text" || layer.kind === "button") ? layer : null;
  const editingLayer = editing ? (doc.layers.find((l) => l.id === editing) as Extract<Layer, { kind: "text" | "button" }> | undefined) : undefined;

  const canvasEl = (
    <div className="relative">
      <EditorCanvas doc={doc} env={env} scale={scale} selectedId={selected} touch={mobile} editingId={editing} onSelect={(id) => (setSelected(id), mobile && id && setSheet(null))} onCommit={(ops) => applyMany(ops)} onEditText={setEditing} playT={playT} />
      {editingLayer && (
        <InlineText
          layer={editingLayer}
          scale={scale}
          onDone={(text) => {
            setEditing(null);
            if (text != null && text !== editingLayer.text) apply({ op: "text", id: editingLayer.id, text });
          }}
        />
      )}
      {!env && <div className="absolute inset-0 grid place-items-center"><Spinner /></div>}
    </div>
  );

  const propsPanel = catalog && <PropertiesPanel key={layer?.id ?? ""} doc={doc} layer={layer} apply={apply} catalog={catalog} onPickImage={() => setPicker("replace")} onUploadImage={upload} onDuplicate={duplicate} onDelete={remove} />;
  const layersPanel = <LayersPanel doc={doc} selectedId={selected} onSelect={(id) => (setSelected(id), setSheet(null))} apply={apply} />;
  const askBox = (
    <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => (e.preventDefault(), askEdit())}>
      <Ligne petite value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={t("Demander une retouche…", "Ask for a change…")} className="min-w-0 flex-1 basis-60 !rounded-[20px]" aria-label={t("Demander une retouche", "Ask for a change")} aria-describedby="ask-exemples" data-testid="ask-input" />
      <Button type="submit" size="sm" icon={<Send className="size-4" />} disabled={!ask.trim()}>{t("Appliquer", "Apply")}</Button>
      {project?.ai.image && photoLayer() && (
        <Button type="button" size="sm" variant="secondary" icon={<Sparkles className="size-4" />} disabled={!ask.trim() || !!busy} onClick={() => editPhotoAi(ask)} data-testid="ai-photo-edit" title={t("Envoie la photo de la publicité à l'IA avec votre demande : seule la demande change (payant, accord demandé).", "Sends the ad's photo to the AI with your request: only what you ask changes (paid, approval asked).")}>{t("Modifier la photo avec l'IA", "Edit the photo with AI")}</Button>
      )}
      <p id="ask-exemples" className="w-full text-xs text-muted">{t("Par exemple : « Agrandis le titre », « Ajoute des pétales sur la table ».", "For example: “Make the title bigger”, “Add petals on the table”.")}</p>
    </form>
  );

  const status = (
    <span className={cx("text-xs", dirty ? "text-warn" : "text-muted")} data-testid="save-status">
      {dirty ? t("Modifications non enregistrées", "Unsaved changes") : t(`Enregistré · version ${view.version.version}`, `Saved · version ${view.version.version}`)}
    </span>
  );

  const versionsList = (
    <div className="grid max-h-[50dvh] gap-2 overflow-y-auto" data-testid="versions">
      {view.versions.map((v) => (
        <div key={v.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm">
          <div className="min-w-0">
            <p className="font-medium">{t("Version", "Version")} {v.version} · {v.source === "engine" ? t("création du studio", "studio creative") : v.source === "user" ? t("vos modifications", "your changes") : t("retouche", "edit")}</p>
            <p className="break-words text-xs text-muted">{formatDate(v.createdAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{noteDeVersion(v.note) ? ` · ${t(...noteDeVersion(v.note)!)}` : ""}</p>
          </div>
          {v.version !== view.version.version ? <Button size="sm" variant="secondary" onClick={() => restore(v.version)}>{t("Restaurer", "Restore")}</Button> : <span className="text-xs text-muted">{t("actuelle", "current")}</span>}
        </div>
      ))}
    </div>
  );
  const formatsList = (
    <div className="grid gap-2 sm:grid-cols-2">
      {FORMATS.map((f) => (
        <Button key={`${f.platform}-${f.aspect}`} variant="secondary" disabled={f.aspect === doc.format.aspect && f.platform === doc.format.platform} onClick={() => previewFormat(f)} data-testid={`editor-format-${f.aspect}`}>{f.label}</Button>
      ))}
      {fmtPreview && (
        <div className="grid gap-2 rounded-xl border border-line p-3 sm:col-span-2" data-testid="editor-format-preview">
          <img src={fmtPreview.image} alt={fmtPreview.f.label} className="mx-auto max-h-[45vh] w-auto rounded-lg object-contain" />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setFmtPreview(null)}>{t("Annuler", "Cancel")}</Button>
            <Button size="sm" onClick={() => reformat(fmtPreview.f)} data-testid="editor-format-validate">{t("Valider ce format", "Confirm this format")}</Button>
          </div>
        </div>
      )}
      <p className="text-xs text-muted sm:col-span-2">{t("Cliquez sur un format pour voir l'aperçu : rien n'est créé tant que vous ne validez pas. À la validation, une copie adaptée est créée : textes, couleurs, images et éléments ajoutés sont conservés ; textes, bouton, logo et produit restent entiers dans la zone visible.", "An adapted copy is created: text, colours, images and added elements are kept; text, button, logo and product stay whole in the visible area.")}</p>
    </div>
  );
  const exportList = (
    <div className="grid gap-2">
      <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => exportAs("png")} data-testid="export-png">PNG</Button>
      <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => exportAs("jpeg")} data-testid="export-jpeg">JPEG</Button>
      <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => exportAs("json")}>{t("Fichier de travail", "Working file")}</Button>
      <p className="text-xs text-muted">{t("L'image exportée est exactement celle que vous voyez ici (la dernière version enregistrée).", "The exported image is exactly the one you see here (the last saved version).")}</p>
    </div>
  );
  const problemsList = (
    <div className="grid gap-2 text-sm" data-testid="problems">
      {problems.length ? problems.map((p, i) => (
        <button key={i} type="button" className="flex items-start gap-2 rounded-xl border border-warn/30 bg-warn-soft p-3 text-left text-warn" onClick={() => (setSelected(p.layerId), setPanel(null))}>
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> <span><strong>{doc.layers.find((l) => l.id === p.layerId)?.name ?? p.layerId}</strong>&nbsp;: {p.message}</span>
        </button>
      )) : <p className="text-muted">{t("Aucun problème relevé sur la version enregistrée.", "No issue found on the saved version.")}</p>}
      <p className="text-xs text-muted">{t("Ces contrôles (lisibilité, zones de sécurité, affirmations) signalent ; vous gardez le dernier mot.", "These checks (legibility, safe areas, claims) only flag; you keep the final say.")}</p>
    </div>
  );

  return (
    <Portail><div {...fenetre} className="fixed inset-0 flex flex-col bg-paper text-ink" data-testid="ad-editor" data-ready={env ? "1" : "0"}>
      {/* Barre supérieure */}
      <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line bg-card px-2 sm:gap-2 sm:px-3">
        <IconBtn label={t("Fermer l'éditeur", "Close the editor")} onClick={close} testId="close-editor"><ChevronLeft className="size-5" /></IconBtn>
        {!mobile && <p className="mr-2 hidden truncate font-display text-lg lg:block">{t("Éditeur de publicité", "Ad editor")} · {doc.format.aspect}</p>}
        <IconBtn label={t("Annuler", "Undo")} onClick={undo} disabled={!hist.current?.canUndo} testId="undo"><Undo2 className="size-4" /></IconBtn>
        <IconBtn label={t("Rétablir", "Redo")} onClick={redo} disabled={!hist.current?.canRedo} testId="redo"><Redo2 className="size-4" /></IconBtn>
        <IconBtn label={playT !== null ? t("Arrêter l'aperçu animé", "Stop the animated preview") : t("Aperçu animé", "Animated preview")} onClick={togglePlay} active={playT !== null} testId="play-anim">{playT !== null ? <Square className="size-4" /> : <Play className="size-4" />}</IconBtn>
        {!mobile && (
          <>
            <span className="mx-1 h-6 w-px bg-line" />
            <IconBtn label={t("Ajouter un texte", "Add text")} onClick={addText} testId="add-text"><Type className="size-4" /></IconBtn>
            <IconBtn label={t("Ajouter un rectangle", "Add a rectangle")} onClick={() => addShape("rect")} testId="add-rect"><Square className="size-4" /></IconBtn>
            <IconBtn label={t("Ajouter un cercle", "Add a circle")} onClick={() => addShape("ellipse")} testId="add-ellipse"><Circle className="size-4" /></IconBtn>
            <IconBtn label={t("Ajouter une ligne", "Add a line")} onClick={() => addShape("line")}><Minus className="size-4" /></IconBtn>
            <IconBtn label={t("Ajouter une image", "Add an image")} onClick={() => setPicker("add")}><ImagePlus className="size-4" /></IconBtn>
            <span className="mx-1 h-6 w-px bg-line" />
            <IconBtn label={t("Zoom arrière", "Zoom out")} onClick={() => setZoom((z) => Math.max(0.25, z / 1.2))}><Minus className="size-4" /></IconBtn>
            <button type="button" className="h-8 rounded-lg px-2 text-xs tabular-nums hover:bg-paper-2" onClick={() => setZoom(1)} title={t("Ajuster à l'écran", "Fit to screen")}>{Math.round(scale * 100)} %</button>
            <IconBtn label={t("Zoom avant", "Zoom in")} onClick={() => setZoom((z) => Math.min(6, z * 1.2))}><Plus className="size-4" /></IconBtn>
            <IconBtn label={t("Ajuster à l'écran", "Fit to screen")} onClick={() => setZoom(1)}><Maximize2 className="size-4" /></IconBtn>
          </>
        )}
        <div className="flex-1" />
        {!mobile && status}
        {!mobile && (
          <>
            <IconBtn label={t("Problèmes relevés", "Flagged issues")} onClick={() => setPanel("problems")} active={problems.length > 0}><span className="relative"><AlertTriangle className="size-4" />{problems.length > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-warn px-1 text-[10px] text-white">{problems.length}</span>}</span></IconBtn>
            <IconBtn label={t("Formats", "Formats")} onClick={() => setPanel("formats")}><Ratio className="size-4" /></IconBtn>
            <IconBtn label={t("Versions", "Versions")} onClick={() => setPanel("versions")} testId="open-versions"><HistoryIcon className="size-4" /></IconBtn>
            <IconBtn label={t("Dupliquer la création", "Duplicate the creative")} onClick={duplicateCreative}><Copy className="size-4" /></IconBtn>
            <Button size="sm" variant="secondary" icon={<Download className="size-4" />} onClick={() => setPanel("export")} data-testid="open-export">{t("Exporter", "Export")}</Button>
          </>
        )}
        <Button size="sm" icon={<Save className="size-4" />} loading={saving} disabled={!dirty && !saving && !editing} onClick={enregistrer} data-testid="save">{t("Enregistrer", "Save")}</Button>
      </header>

      {draft && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-warn-soft px-4 py-2 text-sm text-warn" role="status">
          {t("Des modifications non enregistrées ont été retrouvées sur cet appareil.", "Unsaved changes were found on this device.")}
          <Button size="sm" variant="secondary" onClick={() => {hist.current?.reset(draft.doc);commit(draft.doc);setDraft(null);}}>{t("Les reprendre", "Recover them")}</Button>
          <Button size="sm" variant="ghost" onClick={() => {clearEditorDraft(projectId,docKey,{doc:draft.doc,base:view?.version.version??0});setDraft(null);}}>{t("Ignorer", "Discard")}</Button>
        </div>
      )}
      {busy && <div className="flex items-center gap-2 border-b border-line bg-card px-4 py-2 text-sm"><Spinner /> {busy}</div>}
      {/* Temps de la préparation (image IA en cours, nouvelle version demandée) : écoulé et restant estimé. */}
      {busy && <AiWait busy={!!busy} label={busy} waitKey="ad-editor-image" expectedMs={60000} className="mx-3 my-2" />}
      {(project?.active ?? []).filter((j) => j.type.startsWith("ads.v2")).map((j) => <JobProgress key={j.id} job={j} className="mx-3 my-2" />)}

      {mobile ? (
        <>
          <div ref={stageRef} className="relative grid min-h-0 flex-1 place-items-center overflow-auto bg-paper-2 p-3" onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}>
            {canvasEl}
          </div>
          <div className="flex items-center justify-between border-t border-line bg-card px-3 py-1">{status}{problems.length > 0 && <button type="button" className="text-xs text-warn underline" onClick={() => setPanel("problems")}>{t(`${problems.length} point(s) à vérifier`, `${problems.length} issue(s)`)}</button>}</div>
          {/* Barre d'outils inférieure (tactile) */}
          <nav className="grid shrink-0 grid-cols-5 border-t border-line bg-card pb-[env(safe-area-inset-bottom)]" data-testid="mobile-toolbar">
            {(
              [
                ["add", <Plus key="a" className="size-5" />, t("Ajouter", "Add")],
                ["text", <PenLine key="t" className="size-5" />, t("Texte", "Text")],
                ["props", <SlidersHorizontal key="p" className="size-5" />, t("Réglages", "Settings")],
                ["layers", <Layers key="l" className="size-5" />, t("Calques", "Layers")],
                ["more", <MoreHorizontal key="m" className="size-5" />, t("Plus", "More")],
              ] as const
            ).map(([k, icon, label]) => (
              <button
                key={k}
                type="button"
                data-testid={`m-${k}`}
                disabled={k === "text" && !textLayer}
                onClick={() => (k === "text" ? textLayer && setEditing(textLayer.id) : setSheet(sheet === k ? null : (k as "add")))}
                className={cx("flex h-16 flex-col items-center justify-center gap-1 text-[11px] disabled:opacity-30", sheet === k && "text-violet-600")}
              >
                {icon}
                {label}
              </button>
            ))}
          </nav>
          {sheet && (
            <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-[80] max-h-[55dvh] overflow-y-auto rounded-t-3xl border-t border-line bg-card p-4 shadow-[0_-12px_40px_rgba(0,0,0,0.2)]" data-testid={`sheet-${sheet}`}>
              <div className="mb-3 flex items-center justify-between">
                <p className="font-medium">{sheet === "add" ? t("Ajouter", "Add") : sheet === "props" ? t("Réglages de l'élément", "Element settings") : sheet === "layers" ? t("Calques", "Layers") : t("Plus", "More")}</p>
                <IconBtn label={t("Fermer", "Close")} onClick={() => setSheet(null)}><X className="size-5" /></IconBtn>
              </div>
              {sheet === "add" && (
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      [t("Texte", "Text"), <Type key="t" className="size-6" />, addText],
                      [t("Rectangle", "Rectangle"), <Square key="r" className="size-6" />, () => addShape("rect")],
                      [t("Cercle", "Circle"), <Circle key="c" className="size-6" />, () => addShape("ellipse")],
                      [t("Ligne", "Line"), <Minus key="l" className="size-6" />, () => addShape("line")],
                      [t("Image", "Image"), <ImagePlus key="i" className="size-6" />, () => (setSheet(null), setPicker("add"))],
                    ] as const
                  ).map(([label, icon, fn]) => (
                    <button key={label} type="button" onClick={fn} className="flex h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line text-sm">{icon}{label}</button>
                  ))}
                </div>
              )}
              {sheet === "props" && propsPanel}
              {sheet === "layers" && layersPanel}
              {sheet === "more" && (
                <div className="grid grid-cols-1 gap-4">
                  {askBox}
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" onClick={() => setPanel("export")}>{t("Exporter", "Export")}</Button>
                    <Button variant="secondary" onClick={() => setPanel("versions")}>{t("Versions", "Versions")}</Button>
                    <Button variant="secondary" onClick={() => setPanel("formats")}>{t("Formats", "Formats")}</Button>
                    <Button variant="secondary" onClick={duplicateCreative}>{t("Dupliquer", "Duplicate")}</Button>
                    <Button variant="secondary" onClick={() => setZoom((z) => Math.min(4, z * 1.25))}>{t("Zoom +", "Zoom +")}</Button>
                    <Button variant="secondary" onClick={() => setZoom(1)}>{t("Ajuster", "Fit")}</Button>
                  </div>
                  <p className="flex items-center gap-2 text-xs text-muted"><Hand className="size-4" /> {t("Touchez un élément pour le sélectionner, glissez pour le déplacer, tirez les poignées pour le redimensionner ; touchez deux fois un texte pour l'écrire au clavier.", "Tap an element to select it, drag to move it, pull the handles to resize it; double-tap a text to type it.")}</p>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[260px_1fr_320px]">
          <aside className="min-h-0 overflow-y-auto border-r border-line bg-card p-3">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted">{t("Calques", "Layers")}</p>
            {layersPanel}
          </aside>
          <main className="flex min-h-0 flex-col">
            <div ref={stageRef} className="relative grid min-h-0 flex-1 place-items-center overflow-auto bg-paper-2" onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}>
              {canvasEl}
            </div>
            <div className="border-t border-line bg-card p-3">{askBox}</div>
          </main>
          <aside className="min-h-0 overflow-y-auto border-l border-line bg-card p-4">{propsPanel}</aside>
        </div>
      )}

      <Modal open={panel === "versions"} onClose={() => setPanel(null)} title={t("Versions enregistrées", "Saved versions")}>{versionsList}</Modal>
      <Modal open={panel === "formats"} onClose={() => (setPanel(null), setFmtPreview(null))} title={t("Adapter à un autre format", "Adapt to another format")}>{formatsList}</Modal>
      <Modal open={panel === "export"} onClose={() => setPanel(null)} title={t("Exporter", "Export")}>{exportList}</Modal>
      <Modal open={panel === "problems"} onClose={() => setPanel(null)} title={t("Points à vérifier", "Things to check")}>{problemsList}</Modal>
      <Modal open={!!photoChoice} onClose={() => setPhotoChoice(null)} title={t("Changer la photo", "Change the photo")}>
        <div className="grid gap-3 text-sm">
          {project?.ai.image && photoLayer() && <Button onClick={() => { setPhotoChoice(null); editPhotoAi(ask); }} data-testid="ai-photo-edit-modal">{t("Modifier cette photo avec l'IA (le reste ne bouge pas)…", "Edit this photo with AI (the rest stays)…")}</Button>}
          <Button variant="secondary" onClick={() => (setPhotoChoice(null), setSelected(photoLayer()), setPicker(photoLayer() ? "replace" : "add"))}>{t("Choisir dans la bibliothèque (gratuit)", "Choose from the library (free)")}</Button>
          <Button onClick={() => { const topic = photoChoice?.paid?.imageRequest?.topic ?? ask; setPhotoChoice(null); generateBackground(topic); }}>{t("Créer une nouvelle image avec l'IA…", "Create a new image with AI…")}</Button>
          <p className="text-xs text-muted">{t("La création par l'IA utilise votre forfait : le nombre exact vous est indiqué avant de lancer.", "AI creation uses your plan: the exact amount is shown before starting.")}</p>
        </div>
      </Modal>
      <MediaPicker
        open={!!picker}
        onClose={() => setPicker(null)}
        kinds={["image", "logo"]}
        title={picker === "replace" ? t("Remplacer l'image", "Replace the image") : t("Ajouter une image", "Add an image")}
        onPick={(a) => {
          const id = a[0]?.id;
          if (!id) return;
          const target = picker === "replace" ? (layer?.kind === "image" ? layer.id : photoLayer()) : null;
          if (target) apply({ op: "image", id: target, assetId: id });
          else addImageLayer(id);
        }}
      />
      {cost.dialog}
    </div></Portail>
  );
}
