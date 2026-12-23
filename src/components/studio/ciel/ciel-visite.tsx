"use client";
/**
 * La visite d'un projet qu'un autre client a ouvert aux visites : sa constellation, le nom et l'état de ses étoiles, sa
 * marque (nom, phrase, couleurs) et l'adresse de son site. On regarde, on ne modifie rien : aucune étoile n'ouvre
 * d'espace du Studio. Ce que ce client a dit à SINA ne vient jamais jusqu'ici (le serveur ne l'envoie pas).
 */
import "./ciel.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { useT } from "../../i18n";
import type { Visite } from "@/lib/ciel/ciel-commun";
import { ETAT_LIBELLE } from "@/lib/ciel/vue";
import { ETOILES } from "@/lib/ciel/visite";
import { monterCiel, type Ciel, type DonneesCiel } from "./moteur";
import { useAmbiance } from "./ambiance";
import { useHauteurCiel } from "./hauteur";

export function CielVisite({ visite, dehors = false }: { visite: Visite; /** Arrivé du site du client par son badge, sans compte : la suite est l'accueil du Studio, pas un ciel qu'il n'a pas. */ dehors?: boolean }) {
  const t = useT(), ambiance = useAmbiance();
  const racine = useRef<HTMLElement>(null), moteur = useRef<Ciel | null>(null);
  const [leger, setLeger] = useState(false);
  useHauteurCiel(racine);
  const donnees: DonneesCiel = useMemo(() => ({ astres: [{ id: visite.cle, type: "moi", x: 0, y: 0, couleurs: visite.couleurs, forme: visite.forme, etats: visite.etats }], sina: null }), [visite]);
  const amb = useRef(ambiance);
  amb.current = ambiance;
  useEffect(() => {
    if (!racine.current) return;
    const c = monterCiel(racine.current, donnees, { surLeger: setLeger, ambiance: amb.current });
    moteur.current = c;
    return () => { c.detruire(); moteur.current = null; };
  }, [donnees]);
  useEffect(() => { moteur.current?.ambiance(ambiance); }, [ambiance]);
  return (
    <section ref={racine} className="ciel" data-ciel data-leger={leger ? "" : undefined} data-visite-projet aria-label={t("En visite", "Visiting")}>
      <canvas aria-hidden="true" />
      <header className="ciel-titre">
        <p>{visite.exemple ? t("Exemple du Studio · on regarde, on ne modifie rien", "Studio example · look, don't change") : t("En visite · on regarde, on ne modifie rien", "Visiting · look, don't change")}</p>
        <h2>{visite.nom}</h2>
      </header>
      <ol className="ciel-etoiles" aria-label={t("Les neuf étoiles de ce projet", "The nine stars of this project")}>
        {ETOILES.map(([fr, en], i) => {
          const e = visite.etats[i] ?? "avenir";
          return (
            <li key={fr}>
              <span className="ciel-etoile" data-etoile={i + 1} data-etat={e} role="img" aria-label={`${t(fr, en)} · ${t(ETAT_LIBELLE[e].fr, ETAT_LIBELLE[e].en)}`}>
                <span><b>{t(fr, en)}</b><small>{t(ETAT_LIBELLE[e].fr, ETAT_LIBELLE[e].en)}</small></span>
              </span>
            </li>
          );
        })}
      </ol>
      <aside className="ciel-visite-carte">
        {visite.marque?.nom && <p className="ciel-mot">{visite.marque.nom}</p>}
        {visite.marque?.phrase && <p>{visite.marque.phrase}</p>}
        {visite.exemple && <p data-phrase-exemple>{visite.exemple}</p>}
        {!!visite.marque?.couleurs.length && <div className="ciel-nuancier" role="img" aria-label={t("Ses couleurs", "Its colours")}>{visite.marque.couleurs.map((c, i) => <i key={i} style={{ background: c }} />)}</div>}
        <div className="ciel-visite-actions">
          {visite.site && <a className="ciel-bouton" href={visite.site} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />{t("Voir son site", "See its site")}</a>}
          {dehors ? <Link className="ciel-fermer" href="/">{t("Découvrir le Studio", "Discover the Studio")}</Link> : <Link className="ciel-fermer" href="/studio"><ArrowLeft aria-hidden />{t("Retour à mon ciel", "Back to my sky")}</Link>}
        </div>
      </aside>
    </section>
  );
}
