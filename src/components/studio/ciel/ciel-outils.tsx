"use client";
/**
 * Sous la constellation du projet : ce qu'on fait avec elle. Rejouer sa naissance, la partager (image ou courte vidéo),
 * la mettre en fond d'écran, imprimer l'affiche de son anniversaire, allumer le son du ciel, ouvrir son projet aux
 * visites, et fêter sa première vente si on le veut. Le moment de l'année en cours est écrit en clair.
 *
 * Tout est fait par le navigateur : aucun appel à l'IA, rien n'est envoyé. Le son ne démarre jamais tout seul.
 */
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Clapperboard, Download, Eye, EyeOff, Image as ImageIcon, PartyPopper, Play, ScrollText, Smartphone, Square, Volume2, VolumeX, Printer } from "lucide-react";
import { useLang, useT } from "../../i18n";
import { api, useToast } from "../../ui";
import { MOMENTS, type Moment } from "@/lib/ciel/moments";
import { afficheAnniversaire, enImage, fondDEcran, imageAPartager, nomDeFichier, telecharger, videoAPartager, videoPossible, type Dessin } from "./partage";
import { endormir, musique } from "./son";
import { BilanDeLAnnee } from "./bilan-annee";

export const CLE_VENTE = "ecs-ciel-vente";
export const CLE_SON = "ecs-ciel-son";

type Props = {
  projectId: string;
  dessin: Dessin;
  moments: Moment[];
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
  onFeteVente: (oui: boolean) => void;
  son: boolean;
  onSon: (oui: boolean) => void;
};

/** L'annonce de l'anniversaire mène droit au bilan (?bilan=1), même quand le tableau de bord est déjà ouvert. */
function BilanDemande({ ouvrir }: { ouvrir: () => void }) {
  const demande = useSearchParams().get("bilan");
  useEffect(() => { if (demande) ouvrir(); }, [demande]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function CielOutils(p: Props) {
  const t = useT(), { lang } = useLang(), toast = useToast(), router = useRouter();
  const [video, setVideo] = useState(false), [videoOk, setVideoOk] = useState(false), [ouvrant, setOuvrant] = useState(false), [explique, setExplique] = useState(false);
  useEffect(() => setVideoOk(videoPossible()), []);
  const [bilan, setBilan] = useState(false);
  // Refermé, il quitte aussi l'adresse : l'annonce de l'anniversaire peut le rouvrir.
  const fermerLeBilan = () => { setBilan(false); if (new URLSearchParams(window.location.search).has("bilan")) window.history.replaceState(null, "", window.location.pathname); };
  const date = (at: number) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(at);
  const image = async (c: HTMLCanvasElement, quoi: string) => telecharger(await enImage(c), nomDeFichier(p.dessin.nom, quoi, "png"));
  const filmer = async () => {
    setVideo(true);
    try { const v = await videoAPartager(p.dessin); telecharger(v.blob, nomDeFichier(p.dessin.nom, t("video", "video"), v.ext)); }
    catch { toast("bad", t("La vidéo n'a pas pu se faire dans ce navigateur : l'image reste possible.", "The video could not be made in this browser: the image still works.")); }
    finally { setVideo(false); }
  };
  const visites = async (ouvert: boolean) => {
    setOuvrant(true);
    try { await api("/api/ciel/ouvrir", { body: { projectId: p.projectId, ouvert } }); setExplique(false); router.refresh(); }
    catch (e) { toast("bad", (e as Error).message); }
    finally { setOuvrant(false); }
  };
  const son = async () => {
    const oui = !p.son;
    if (oui) { const ok = await musique(true); p.onSon(ok); if (!ok) toast("bad", t("Ce navigateur ne sait pas jouer le son du ciel.", "This browser can't play the sky's sound.")); }
    else { await endormir(); p.onSon(false); }
  };
  const bouton = "inline-flex min-h-10 items-center gap-2 rounded-full border border-[#9db4ff55] bg-[#0b1636] px-3.5 text-sm text-[#e9edff] hover:border-[#9db4ff] disabled:opacity-50";
  return (
    <div className="cs-outils mt-3 grid gap-3" data-ciel-outils>
      {p.moments.length > 0 && (
        <p className="text-sm text-ink-2" data-moment={p.moments.join(" ")}>
          <span aria-hidden>✦ </span>{t("En ce moment dans ton ciel : ", "In your sky right now: ")}{p.moments.map((m) => t(MOMENTS[m].fr, MOMENTS[m].en)).join(" · ")}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={bouton} onClick={p.onRejouer} disabled={!p.peutRejouer} aria-pressed={p.rejoue} title={p.peutRejouer ? undefined : t("Elle se rejoue dès qu'une première étape est finie.", "It can be replayed once a first step is done.")}>
          {p.rejoue ? <Square className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}{p.rejoue ? t("Arrêter le film", "Stop the film") : t("Rejouer la naissance", "Replay its birth")}
        </button>
        <button type="button" className={bouton} onClick={() => void image(imageAPartager(p.dessin), t("constellation", "constellation"))}><ImageIcon className="size-4" aria-hidden />{t("Partager en image", "Share as an image")}</button>
        {videoOk && <button type="button" className={bouton} onClick={() => void filmer()} disabled={video}><Clapperboard className="size-4" aria-hidden />{video ? t("La vidéo se fait…", "Making the video…") : t("Partager en vidéo", "Share as a video")}</button>}
        <button type="button" className={bouton} onClick={() => void image(fondDEcran(p.dessin), t("fond-d-ecran", "wallpaper"))}><Smartphone className="size-4" aria-hidden />{t("Fond d'écran", "Phone wallpaper")}</button>
        {p.annees >= 1 && <button type="button" className={bouton} onClick={() => setBilan(true)} aria-haspopup="dialog" data-bilan-ouvrir><ScrollText className="size-4" aria-hidden />{p.annees > 1 ? t("Tes bilans de l'année", "Your years in review") : t("Ton bilan de l'année", "Your year in review")}</button>}
        {p.annees >= 1 ? (
          <button type="button" className={bouton} onClick={() => void image(afficheAnniversaire(p.dessin, p.annees, date(p.creeLe), lang === "en" ? "en" : "fr"), t("affiche", "poster"))}><Printer className="size-4" aria-hidden />{t("L'affiche de ton anniversaire", "Your anniversary poster")}</button>
        ) : (
          <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-dashed border-line px-3.5 text-sm text-muted"><Printer className="size-4" aria-hidden />{t(`Ton premier bilan de l'année et son affiche : le ${date(p.prochain)}`, `Your first year in review and its poster: on ${date(p.prochain)}`)}</span>
        )}
        <button type="button" className={bouton} onClick={() => void son()} aria-pressed={p.son}>{p.son ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}{p.son ? t("Couper le son du ciel", "Mute the sky") : t("Musique du ciel", "Sky music")}</button>
        {p.premiereVente && (
          <button type="button" className={bouton} onClick={() => p.onFeteVente(!p.feteVente)} aria-pressed={p.feteVente}><PartyPopper className="size-4" aria-hidden />{p.feteVente ? t("Ne plus fêter ma première vente", "Stop celebrating my first sale") : t("Fêter ma première vente", "Celebrate my first sale")}</button>
        )}
        <button type="button" className={bouton} onClick={() => setExplique(!explique)} aria-expanded={explique}>{p.ouvert ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}{p.ouvert ? t("Ouvert aux visites", "Open to visits") : t("Fermé aux visites", "Closed to visits")}</button>
      </div>
      {p.annees >= 1 && <BilanDemande ouvrir={() => setBilan(true)} />}
      {bilan && <BilanDeLAnnee projectId={p.projectId} dessin={p.dessin} annees={p.annees} fermer={fermerLeBilan} />}
      {explique && (
        <div className="rounded-2xl border border-line bg-card p-4 text-sm" role="region" aria-label={t("Ouvrir ton projet aux visites", "Open your project to visits")}>
          <p>{p.ouvert
            ? t("Ton projet est ouvert : les autres clients du Studio voient son nom, ses couleurs, l'état de ses étoiles, ta marque et l'adresse de ton site. Ils regardent, ils ne modifient rien. Ce que tu as dit à SINA, tes chiffres et tes fichiers ne sont jamais montrés.", "Your project is open: other Studio customers see its name, colours, the state of its stars, your brand and your site's address. They look, they change nothing. What you told SINA, your figures and your files are never shown.")
            : t("Ton projet est fermé : dans le ciel commun, les autres ne voient qu'une constellation sans nom, sans couleurs et sans avancement. Si tu l'ouvres, ils verront son nom, ses couleurs, l'état de ses étoiles, ta marque et l'adresse de ton site, sans rien pouvoir modifier. Ce que tu as dit à SINA, tes chiffres et tes fichiers ne sont jamais montrés.", "Your project is closed: in the shared sky, others only see a constellation without a name, colours or progress. If you open it, they will see its name, colours, the state of its stars, your brand and your site's address, without being able to change anything. What you told SINA, your figures and your files are never shown.")}</p>
          <button type="button" disabled={ouvrant} onClick={() => void visites(!p.ouvert)} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-paper disabled:opacity-50">
            {p.ouvert ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}{p.ouvert ? t("Fermer mon projet aux visites", "Close my project to visits") : t("Ouvrir mon projet aux visites", "Open my project to visits")}
          </button>
        </div>
      )}
      <p className="text-xs text-muted"><Download className="mr-1 inline size-3.5" aria-hidden />{t("Les images et la vidéo sont faites par ton navigateur : rien n'est envoyé, le fichier arrive dans tes téléchargements.", "Images and the video are made by your browser: nothing is sent, the file lands in your downloads.")}</p>
    </div>
  );
}
