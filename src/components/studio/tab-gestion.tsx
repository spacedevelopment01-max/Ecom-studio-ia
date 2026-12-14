"use client";
import { useRef, useState } from "react";
import { Calculator, UsersRound, Files, Building2, RefreshCw } from "lucide-react";
import { Button, Spinner, useApi, api, useToast, cx } from "../ui";
import { useProject } from "./project-context";
import { useT } from "../i18n";
import type { Action, Gestion } from "@/lib/gestion/modele";
import Marges from "./gestion/marges";
import Contacts from "./gestion/contacts";
import Documents from "./gestion/documents";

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
  const [onglet, choisir] = useState("marges");
  const [visites, ouvrir] = useState(["marges"]);
  const [erreur, alerte] = useState("");
  const tabs = [
    { id: "marges", nom: t("Marges", "Margins"), icone: Calculator },
    { id: "clients", nom: t("Clients", "Customers"), icone: UsersRound },
    { id: "documents", nom: t("Devis et factures", "Quotes & invoices"), icone: Files },
    { id: "entreprise", nom: t("Entreprise", "Business details"), icone: Building2 },
  ];
  async function enregistrer(a: Action) {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    alerte("");
    try {
      const r = await api<{ id: string }>(url, { method: "POST", body: a });
      await reload();
      toast("ok", t("Enregistré dans ton projet.", "Saved in your project."));
      return r.id;
    } catch (e) {
      const msg = (e as Error).message;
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
    if (!visites.includes(x)) ouvrir([...visites, x]);
    choisir(x);
  }
  const props = g ? { g, enregistrer, busy } : null;
  return (
    <div className="mx-auto grid w-full min-w-0 max-w-6xl gap-5 pb-12 text-ink [overflow-wrap:anywhere]">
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
          onClick={() => {
            alerte("");
            void reload();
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
              key={v === "entreprise" ? v + props.g.entreprise.version : v}
              hidden={v !== onglet}
              className="min-w-0"
              data-gestion={v}
            >
              {v === "marges" ? (
                <Marges {...props} />
              ) : v === "documents" ? (
                <Documents {...props} url={url} voir={voir} />
              ) : (
                <Contacts {...props} entreprise={v === "entreprise"} />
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
