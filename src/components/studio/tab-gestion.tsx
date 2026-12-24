"use client";
import { useAdresse } from "./adresse";
import { useALEcran } from "./a-l-ecran";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Calculator, Inbox, UsersRound, Files, Building2, RefreshCw } from "lucide-react";
import { Button, Spinner, useApi, api, useToast, cx } from "../ui";
import { useProject } from "./project-context";
import { SiteAJour } from "./site-a-jour";
import { useT } from "../i18n";
import type { Action, Brouillon, Fiche, Gestion } from "@/lib/gestion/modele";
import Marges from "./gestion/marges";
import Contacts from "./gestion/contacts";
import { Declarations } from "./gestion/declarations";
import { QuestionsDuSite } from "./assistante-du-site";
import Documents from "./gestion/documents";
import { preparer } from "./gestion/edition";
import FicheEntreprise from "./gestion/entreprise";
import { SitePublication } from "./site-publication";
import { useRelecture } from "./publications-commun";

const RUBRIQUES = ["marges", "demandes", "clients", "documents", "entreprise"];
export default function TabGestion() {
  const { id } = useProject();
  return <GestionProjet key={id} id={id} />;
}
function GestionProjet({ id }: { id: string }) {
  const url = "/api/projects/" + id + "/gestion";
  const t = useT(),
    toast = useToast(),
    { data: g, reload, error } = useApi<Gestion>(url);
  const [busy, setBusy] = useState(false),
    lock = useRef(false);
  // Un avis noté, un « Ne plus contacter », une demande effacée, une relance envoyée depuis un message prêt : la fiche et le document le montrent aussitôt.
  useRelecture(() => void reload(), /\/(?:carnet|messages|site-publication)$/);
  const { data: projet } = useProject();
  // Une entreprise de services commence par ses devis, une boutique par ses marges ; un lien peut ouvrir une rubrique.
  const services = projet?.business === "services";
  const [choisi, choisir] = useState("");
  // Lu après l'affichage : le serveur ne connaît pas la rubrique demandée, et les deux dessins doivent être les mêmes.
  useAdresse((u, rubrique) => {
    const v = u.get("vue"), d = u.get("document"), c = u.get("client");
    if (v && RUBRIQUES.includes(v)) choisir(v); else if (d) choisir("documents"); else if (c) choisir("clients"); else if (RUBRIQUES.includes(rubrique)) choisir(rubrique);
    // Un devis préparé par SINA s'ouvre directement, même quand la Gestion est déjà devant lui. Pas encore dans la liste : elle se relit d'abord.
    const inconnu = !!g && ((!!d && !g.documents.some((x) => x.id === d)) || (!!c && !g.clients.some((x) => x.id === c)));
    if (c || d) void (inconnu ? reload() : Promise.resolve()).then(() => { if (c) choisirPersonne(c); if (d) selectionner(d); });
    return ["vue", "document", "client"].filter((k) => u.has(k));
  });
  // La rubrique ouverte reste dans l'adresse, après « # » : la page rechargée la rouvre au lieu de revenir à la première.
  useEffect(() => { if (choisi && window.location.hash !== `#${choisi}`) history.replaceState(null, "", `#${choisi}`); });
  const onglet = choisi || (services ? "documents" : "marges");
  const [vues, ouvrir] = useState<string[]>([]);
  const visites = vues.includes(onglet) ? vues : [...vues, onglet];
  const [selection, selectionner] = useState(""), [personne, choisirPersonne] = useState("");
  const montre = g?.documents.find((x) => x.id === selection)?.valeur;
  useALEcran("document", montre ? selection : null, montre && `${montre.type} ${montre.numero || t("en brouillon", "draft")}, ${montre.client.nom}`);
  const [edition, modifier] = useState<Fiche<Brouillon> | null>(null);
  const [erreur, alerte] = useState("");
  const marges = { id: "marges", nom: t("Marges", "Margins"), icone: Calculator };
  const tabs = [
    ...(services ? [] : [marges]),
    { id: "demandes", nom: t("Demandes", "Requests"), icone: Inbox },
    { id: "clients", nom: t("Clients", "Customers"), icone: UsersRound },
    { id: "documents", nom: t("Devis et factures", "Quotes & invoices"), icone: Files },
    { id: "entreprise", nom: t("Entreprise", "Business details"), icone: Building2 },
    ...(services ? [marges] : []),
  ];
  async function enregistrer(a: Action) {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    alerte("");
    try {
      const r = await api<{ id: string }>(url, { method: "POST", body: a });
      await reload();
      // Le lien de signature se crée tout seul avec le message : il se voit dedans, rien d'autre à dire.
      if (a.op !== "lien") toast("ok", t("Enregistré.", "Saved."));
      return r.id;
    } catch (e) {
      // Changée ailleurs pendant ce temps (SINA, une autre fenêtre) : la fiche se relit toute seule, et ce qu'il a écrit reste à l'écran.
      const change = (e as { code?: string }).code === "version_conflict";
      if (change) await reload();
      const msg = change ? t("Cette fiche a changé ailleurs entre-temps. La voici à jour, avec ce que vous aviez écrit : vérifiez, puis recommencez.", "This record changed elsewhere in the meantime. Here it is up to date, with what you had written: check it, then try again.") : (e as Error).message;
      alerte(msg);
      toast("bad", msg);
      return null;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function voir(x: string) {
    alerte("");
    ouvrir(visites.includes(x) ? visites : [...visites, x]);
    choisir(x);
  }
  /** D'une demande reçue à une fiche client, et à un devis prêt à compléter, en un geste. */
  async function depuisDemande(demande: string, devis: boolean) {
    const cle = await enregistrer({ op: "demande", id: demande, version: 0, devis });
    if (!cle) return;
    if (devis) selectionner(cle);
    else choisirPersonne(cle);
    voir(devis ? "documents" : "clients");
  }
  const props = g ? { g, enregistrer, busy } : null;
  return (
    <div className="@container mx-auto grid w-full min-w-0 max-w-6xl gap-5 pb-12 text-ink [overflow-wrap:anywhere]">
      <nav aria-label={t("Gestion", "Business")} className="flex flex-wrap items-center gap-1.5">
        {tabs.map(({ id, nom, icone: Icon }) => (
          <button
            type="button"
            key={id}
            disabled={busy}
            onClick={() => voir(id)}
            aria-pressed={onglet === id}
            className={cx(
              "inline-flex min-h-10 items-center gap-2 rounded-full border px-3 py-2 text-[13px] font-medium",
              onglet === id ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink",
            )}
          >
            <Icon size={16} />
            {nom}
          </button>
        ))}
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          aria-label={t("Actualiser", "Refresh")}
          title={t("Actualiser", "Refresh")}
          onClick={async () => {
            alerte("");
            try {
              await api(url);
              await reload();
              toast("ok", t("Tout est à jour.", "Everything is up to date."));
            } catch (e) {
              alerte((e as Error).message);
            }
          }}
          icon={<RefreshCw size={15} />}
        />
      </nav>
      {(error || erreur) && (
        <div role="alert" className="rounded-2xl bg-bad-soft p-3 text-sm text-bad">
          {error || erreur}
        </div>
      )}
      {props ? (
        <>
          {/* Les saisies restent disponibles quand on ouvre une autre rubrique, par exemple pour compléter une adresse. */}
          {visites.map((v) => (
            <div
              key={v}
              hidden={v !== onglet}
              className="min-w-0"
              data-gestion={v}
            >
              {v === "marges" ? (
                <Marges {...props} />
              ) : v === "demandes" ? (
                <>
                  <Declarations projectId={id} />
                  <QuestionsDuSite projectId={id} />
                  <SitePublication open requestsOnly inline projectId={id} onClose={() => {}} geste={depuisDemande} occupe={busy} />
                  {services && (
                    <p className="mt-4 text-sm text-ink-2">
                      {t("Vous recevez ou vous vous déplacez sur rendez-vous ?", "Do you work by appointment?")}{" "}
                      <Link href={`/studio/${id}/rendez-vous`} className="font-medium text-ink underline underline-offset-4">
                        {t("Ouvrir mon agenda", "Open my schedule")}
                      </Link>
                    </p>
                  )}
                </>
              ) : v === "documents" ? (
                <Documents
                  {...props}
                  url={url}
                  voir={voir}
                  selection={selection}
                  ouvrir={selectionner}
                  edition={edition}
                  modifier={modifier}
                />
              ) : v === "entreprise" ? (
                <>
                  <SiteAJour suit={g} />
                  <FicheEntreprise {...props} />
                </>
              ) : (
                <Contacts
                  {...props}
                  choisi={personne}
                  choisir={choisirPersonne}
                  devisPour={(clientId) => {
                    modifier(preparer(props.g, "devis", undefined, false, clientId));
                    voir("documents");
                  }}
                />
              )}
            </div>
          ))}
        </>
      ) : (
        !error && <Spinner />
      )}
    </div>
  );
}
