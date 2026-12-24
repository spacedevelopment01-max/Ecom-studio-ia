"use client";
/**
 * Sous la constellation du projet : ce qu'on fait avec elle. Rejouer sa naissance, la partager (image ou courte vidéo),
 * la mettre en fond d'écran, imprimer l'affiche de son anniversaire, allumer le son du ciel, et fêter sa première vente si
 * on le veut. Ce qui la relie aux autres (visites, badge, partenaires) est dans `ciel-et-les-autres.tsx`. Le moment de
 * l'année en cours est écrit en clair.
 *
 * Tout est fait par le navigateur : aucun appel à l'IA, rien n'est envoyé. Le son ne démarre jamais tout seul.
 */
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Clapperboard, Download, Image as ImageIcon, PartyPopper, Play, ScrollText, Smartphone, Square, Volume2, VolumeX, Printer } from "lucide-react";
import { useLang, useT } from "../../i18n";
import { cx, useToast } from "../../ui";
import { MOMENTS, type Moment } from "@/lib/ciel/moments";
import { afficheAnniversaire, enImage, fondDEcran, imageAPartager, nomDeFichier, telecharger, videoAPartager, videoPossible, type Dessin } from "./partage";
import { endormir, musique, useMusique } from "./son";
import { CielEtLesAutres } from "./ciel-et-les-autres";
import { BilanDeLAnnee } from "./bilan-annee";

type Props = {
  projectId: string;
  dessin: Dessin;
  moments: Moment[];
  /** Où en est sa campagne pendant le décor de ce moment : « Noël : ta campagne est prête ». */
  campagne?: string | null;
  peutRejouer: boolean;
  rejoue: boolean;
  onRejouer: () => void;
  ouvert: boolean;
  /** Années pleines, et la date du prochain anniversaire (l'affiche s'imprime à partir du premier). */
  annees: number;
  prochain: number;
  creeLe: number;
  premiereVente: string | null;
  feteVente: boolean;
  onFeteVente: (oui: boolean) => Promise<void>;
};

/** L'annonce de l'anniversaire mène droit au bilan (?bilan=1), même quand le tableau de bord est déjà ouvert. */
function BilanDemande({ ouvrir }: { ouvrir: () => void }) {
  const demande = useSearchParams().get("bilan");
  useEffect(() => { if (demande) ouvrir(); }, [demande]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function CielOutils(p: Props) {
  const t = useT(), { lang } = useLang(), toast = useToast(), musiqueJoue = useMusique();
  const [video, setVideo] = useState(false), [videoOk, setVideoOk] = useState(false);
  useEffect(() => setVideoOk(videoPossible()), []);
  const [bilan, setBilan] = useState(false), [occupe, setOccupe] = useState(false);
  const feter = () => { setOccupe(true); void p.onFeteVente(!p.feteVente).finally(() => setOccupe(false)); };
  // Refermé, il quitte aussi l'adresse : l'annonce de l'anniversaire peut le rouvrir.
  const fermerLeBilan = () => { setBilan(false); if (new URLSearchParams(window.location.search).has("bilan")) window.history.replaceState(null, "", window.location.pathname); };
  const date = (at: number) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }).format(at);
  const image = async (dessiner: () => HTMLCanvasElement, quoi: string) => {
    try { telecharger(await enImage(dessiner()), nomDeFichier(p.dessin.nom, quoi, "png")); }
    catch { toast("bad", t("L'image n'a pas pu se faire dans ce navigateur. Ferme quelques onglets, puis réessaie.", "The image could not be made in this browser. Close a few tabs, then try again.")); }
  };
  const filmer = async () => {
    setVideo(true);
    try { const v = await videoAPartager(p.dessin); telecharger(v.blob, nomDeFichier(p.dessin.nom, t("video", "video"), v.ext)); }
    catch { toast("bad", t("La vidéo n'a pas pu se faire dans ce navigateur : l'image reste possible.", "The video could not be made in this browser: the image still works.")); }
    finally { setVideo(false); }
  };
  const son = async () => {
    if (musiqueJoue) await endormir();
    else if (!(await musique(true))) toast("bad", t("Ce navigateur ne sait pas jouer le son du ciel.", "This browser can't play the sky's sound."));
  };
  const pasEncore = t("Elle se rejoue dès qu'une première étape est finie.", "It can be replayed once a first step is done.");
  const bouton = "inline-flex min-h-10 items-center gap-2 rounded-full border border-[#9db4ff55] bg-[#0b1636] px-3.5 text-sm text-[#e9edff] hover:border-[#9db4ff] disabled:opacity-50";
  return (
    <div className="cs-outils mt-3 grid gap-3" data-ciel-outils>
      {p.moments.length > 0 && (
        <p className="text-sm text-ink-2" data-moment={p.moments.join(" ")}>
          <span aria-hidden>✦ </span>{t("En ce moment dans ton ciel : ", "In your sky right now: ")}{p.moments.map((m) => t(MOMENTS[m].fr, MOMENTS[m].en)).join(" · ")}
          {p.campagne && <>{". "}<a href="#campagne-de-saison" className="font-medium text-ink underline underline-offset-4" data-moment-campagne>{p.campagne}</a></>}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {/* Pas encore prête, elle reste pâle et dit pourquoi quand on appuie : un doigt n'ouvre pas la bulle d'un bouton éteint. */}
        <button type="button" className={cx(bouton, !p.peutRejouer && "opacity-50")} onClick={p.peutRejouer ? p.onRejouer : () => toast("info", pasEncore)} aria-disabled={!p.peutRejouer || undefined} aria-pressed={p.rejoue} title={p.peutRejouer ? undefined : pasEncore}>
          {p.rejoue ? <Square className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}{p.rejoue ? t("Arrêter le film", "Stop the film") : t("Rejouer la naissance", "Replay its birth")}
        </button>
        <button type="button" className={bouton} onClick={() => void image(() => imageAPartager(p.dessin), t("constellation", "constellation"))}><ImageIcon className="size-4" aria-hidden />{t("Partager en image", "Share as an image")}</button>
        {videoOk && <button type="button" className={bouton} onClick={() => void filmer()} disabled={video}><Clapperboard className="size-4" aria-hidden />{video ? t("La vidéo se fait…", "Making the video…") : t("Partager en vidéo", "Share as a video")}</button>}
        <button type="button" className={bouton} onClick={() => void image(() => fondDEcran(p.dessin), t("fond-d-ecran", "wallpaper"))}><Smartphone className="size-4" aria-hidden />{t("Fond d'écran", "Phone wallpaper")}</button>
        {p.annees >= 1 && <button type="button" className={bouton} onClick={() => setBilan(true)} aria-haspopup="dialog" data-bilan-ouvrir><ScrollText className="size-4" aria-hidden />{p.annees > 1 ? t("Tes bilans de l'année", "Your years in review") : t("Ton bilan de l'année", "Your year in review")}</button>}
        {p.annees >= 1 ? (
          <button type="button" className={bouton} onClick={() => void image(() => afficheAnniversaire(p.dessin, p.annees, date(p.creeLe), lang === "en" ? "en" : "fr"), t("affiche", "poster"))}><Printer className="size-4" aria-hidden />{t("L'affiche de ton anniversaire", "Your anniversary poster")}</button>
        ) : (
          <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-dashed border-line px-3.5 text-sm text-muted"><Printer className="size-4" aria-hidden />{t(`Ton premier bilan de l'année et son affiche : le ${date(p.prochain)}`, `Your first year in review and its poster: on ${date(p.prochain)}`)}</span>
        )}
        <button type="button" className={bouton} onClick={() => void son()} aria-pressed={musiqueJoue}>{musiqueJoue ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}{musiqueJoue ? t("Couper le son du ciel", "Mute the sky") : t("Musique du ciel", "Sky music")}</button>
        {p.premiereVente && (
          <button type="button" className={bouton} onClick={feter} disabled={occupe} aria-pressed={p.feteVente}><PartyPopper className="size-4" aria-hidden />{p.feteVente ? t("Ne plus fêter ma première vente", "Stop celebrating my first sale") : t("Fêter ma première vente", "Celebrate my first sale")}</button>
        )}
      </div>
      {p.annees >= 1 && <BilanDemande ouvrir={() => setBilan(true)} />}
      {bilan && <BilanDeLAnnee projectId={p.projectId} dessin={p.dessin} annees={p.annees} fermer={fermerLeBilan} />}
      <CielEtLesAutres projectId={p.projectId} ouvert={p.ouvert} />
      <p className="text-xs text-muted"><Download className="mr-1 inline size-3.5" aria-hidden />{t("Les images et la vidéo sont faites par ton navigateur : rien n'est envoyé, le fichier arrive dans tes téléchargements.", "Images and the video are made by your browser: nothing is sent, the file lands in your downloads.")}</p>
    </div>
  );
}
