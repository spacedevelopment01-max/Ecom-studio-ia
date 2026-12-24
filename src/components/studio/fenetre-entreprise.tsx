"use client";
/** « Votre entreprise » : la fiche que lisent les mentions légales, les conditions de vente et les coordonnées du site. S'ouvre avec l'événement « studio:entreprise », ou par un lien. */
import { useEffect, useState } from "react";
import { FUSEAUX, fuseauDit } from "@/lib/fuseaux";
import { api, Badge, Button, Field, Input, Ligne, Modal, Select, Spinner, Textarea, useToast } from "../ui";
import { useAdresse } from "./adresse";
import { useLang, useT } from "../i18n";

type Fiche = { champs: string[]; hebergeurDe?: "client" | "studio" | "shopify" | null; valeurs: Record<string, string>; adresseDiscrete: boolean; fuseau: string; services: boolean };
const LONGS = ["shipping", "returns", "mediateur", "hebergeur"];

export function FenetreEntreprise({ projectId, onSaved }: { projectId: string; onSaved?: () => void }) {
  const t = useT(), { lang } = useLang(), toast = useToast();
  const [open, setOpen] = useState(false), [f, setF] = useState<Fiche | null>(null), [v, setV] = useState<Record<string, string>>({}), [discrete, setDiscrete] = useState(false), [fuseau, setFuseau] = useState("");
  const [erreur, setErreur] = useState<string | null>(null), [occupe, setOccupe] = useState(false);
  const poser = (r: Fiche) => { setF(r); setV(r.valeurs); setDiscrete(r.adresseDiscrete); setFuseau(r.fuseau); };
  const lire = () => { setErreur(null); setF(null); api<Fiche>(`/api/projects/${projectId}/entreprise`).then(poser).catch((e) => setErreur((e as Error).message)); };
  useEffect(() => { const ouvrir = () => { setOpen(true); lire(); }; window.addEventListener("studio:entreprise", ouvrir); return () => window.removeEventListener("studio:entreprise", ouvrir); }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  // « Dans tes informations légales, il manque… » : le lien du tableau de bord l'ouvre directement (`boutique?entreprise=1`).
  useAdresse((u) => { if (!u.has("entreprise")) return; setOpen(true); lire(); return ["entreprise"]; });
  const individuel = /individuel|\bei\b|micro|auto-?entrepreneur/i.test(v.forme ?? ""), societe = /\b(sarl|eurl|sasu?|sa|snc|sca|scs|selarl|selas)\b/i.test((v.forme ?? "").replace(/\./g, ""));
  const LIB: Record<string, { nom: string; aide?: string; ex?: string; facultatif?: boolean }> = {
    legalName: { nom: t("Nom officiel de l'entreprise", "Official business name"), aide: t("La raison sociale, ou votre prénom et votre nom si vous êtes entrepreneur individuel.", "The company name, or your own name if you are a sole trader.") },
    forme: { nom: t("Forme de l'entreprise", "Business type"), ex: t("Entreprise individuelle, SARL, SAS…", "Sole trader, limited company…") },
    capital: { nom: t("Capital de la société", "Share capital"), ex: "1 000 €", facultatif: !societe || /capital/i.test(v.forme ?? "") },
    siret: { nom: t("Numéro SIRET", "SIRET number"), aide: t("14 chiffres, écrits sur votre avis de situation.", "14 digits, on your registration notice.") },
    registre: { nom: t("Registre et ville", "Register and city"), ex: "RCS Lyon", facultatif: true },
    tva: { nom: t("Numéro de TVA", "VAT number"), facultatif: true },
    directeur: { nom: t("Responsable de ce qui est publié sur le site", "Person responsible for what the site publishes"), aide: t("Prénom et nom. Pour un entrepreneur individuel, c'est vous.", "First and last name. For a sole trader, that's you."), facultatif: individuel },
    email: { nom: t("Adresse e-mail pour vos clients", "Email for your customers") }, phone: { nom: t("Téléphone pour vos clients", "Phone for your customers") }, address: { nom: t("Adresse", "Address") },
    shipping: { nom: t("Livraison", "Delivery"), aide: t("Transporteur, délai et prix.", "Carrier, time and price.") },
    returns: { nom: t("Retours", "Returns"), aide: t("La loi donne 14 jours au moins à vos clients. Dites le délai et qui paie le renvoi.", "The law gives your customers at least 14 days. Say how long and who pays the return.") },
    mediateur: { nom: t("Médiateur de la consommation", "Consumer mediator"), aide: t("Son nom, son adresse et son site. Obligatoire dès que vous vendez à des particuliers.", "Name, address and website. Required as soon as you sell to consumers.") },
    hebergeur: { nom: t("Hébergeur du site", "Site host"), aide: f?.hebergeurDe === "studio" ? t("Rempli pour vous : le Studio héberge votre site.", "Filled in for you: the Studio hosts your site.") : f?.hebergeurDe === "shopify" ? t("Rempli pour vous : Shopify héberge votre boutique.", "Filled in for you: Shopify hosts your store.") : t("Son nom, son adresse et son téléphone.", "Name, address and phone.") },
    identifiantUnique: { nom: t("Identifiant unique d'éco-organisme", "Eco-organisation ID"), aide: t("Si vous en avez un (emballages, textiles, meubles…).", "If you have one (packaging, textiles, furniture…)."), facultatif: true },
  };
  const groupes: [string, string[]][] = [[t("L'entreprise", "The business"), ["legalName", "forme", "capital", "siret", "registre", "tva", "directeur"]], [t("Pour vous joindre", "How to reach you"), ["email", "phone", "address"]], [t("Vos ventes", "Your sales"), ["shipping", "returns", "mediateur", "identifiantUnique"]], [t("Le site", "The site"), ["hebergeur"]]];
  const manque = (k: string) => !LIB[k].facultatif && !(v[k] ?? "").trim(), manques = f ? f.champs.filter((k) => LIB[k] && manque(k)) : [];
  const change = !!f && (discrete !== f.adresseDiscrete || fuseau !== f.fuseau || f.champs.some((k) => (v[k] ?? "") !== (f.valeurs[k] ?? "")));
  const fermer = () => { if (change && !occupe) { setErreur(t("Vos changements ne sont pas enregistrés. Enregistrez-les, ou abandonnez-les.", "Your changes aren't saved. Save them, or discard them.")); return; } setOpen(false); };
  async function enregistrer(e: React.FormEvent) {
    e.preventDefault(); if (occupe || !f) return;
    setOccupe(true); setErreur(null);
    try {
      const modifies = Object.fromEntries(f.champs.filter((k) => (v[k] ?? "") !== (f.valeurs[k] ?? "")).map((k) => [k, v[k] ?? ""]));
      const r = await api<Fiche>(`/api/projects/${projectId}/entreprise`, { method: "POST", body: { valeurs: modifies, adresseDiscrete: discrete, ...(fuseau !== f.fuseau ? { fuseau } : {}) } });
      poser(r); toast("ok", t("C'est enregistré. Votre site et ses pages légales sont à jour.", "Saved. Your site and its legal pages are up to date.")); onSaved?.(); window.dispatchEvent(new CustomEvent("studio:entreprise-a-jour")); setOpen(false);
    } catch (x) { setErreur((x as Error).message); } finally { setOccupe(false); }
  }
  return (
    <Modal open={open} onClose={fermer} title={t("Votre entreprise", "Your business")} wide>
      {!f ? erreur ? <div className="grid gap-3"><p role="alert" className="text-sm text-bad">{erreur}</p><Button className="justify-self-start" variant="secondary" onClick={lire}>{t("Réessayer", "Try again")}</Button></div> : <div className="grid place-items-center py-10"><Spinner /></div>
        : <form onSubmit={enregistrer} className="grid gap-6" data-fenetre-entreprise>
          <p className="text-sm text-muted">{t("Ces informations s'écrivent dans vos mentions légales, vos conditions de vente et vos coordonnées. Vous les donnez une seule fois : le site suit.", "This goes into your legal notice, sales terms and contact details. You give it once: the site follows.")}</p>
          {manques.length > 0 && <p className="rounded-xl bg-paper-2 px-3 py-2 text-sm" data-entreprise-manques>{t(manques.length > 1 ? `Il manque ${manques.length} informations avant de mettre votre site en ligne.` : "Il manque 1 information avant de mettre votre site en ligne.", `${manques.length} item(s) missing before your site can go live.`)}</p>}
          {groupes.map(([titre, ks]) => { const vus = ks.filter((k) => f.champs.includes(k) && LIB[k]); return vus.length > 0 && <fieldset key={titre} className="grid gap-4"><legend className="mb-3 font-display text-lg">{titre}</legend>
            <div className="grid gap-4 sm:grid-cols-2">{vus.map((k) => <div key={k} className={LONGS.includes(k) || k === "address" || k === "legalName" ? "sm:col-span-2" : ""}>
              <Field label={LIB[k].facultatif ? `${LIB[k].nom} (${t("si vous en avez", "if any")})` : LIB[k].nom} htmlFor={`fe-${k}`} hint={<>{manque(k) && <Badge tone="warn" className="mr-2">{t("à remplir", "to fill in")}</Badge>}{LIB[k].aide}</>}>
                {LONGS.includes(k) ? <Textarea id={`fe-${k}`} rows={2} maxLength={600} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : k === "email" || k === "phone" ? <Input id={`fe-${k}`} type={k === "email" ? "email" : "tel"} placeholder={LIB[k].ex} maxLength={600} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : <Ligne id={`fe-${k}`} placeholder={LIB[k].ex} maxLength={600} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
              </Field>
              {k === "address" && <label className="mt-2 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={discrete} onChange={(e) => setDiscrete(e.target.checked)} /><span>{t("Ne montrer cette adresse que dans les mentions légales (vous travaillez chez vous).", "Show this address only in the legal notice (you work from home).")}</span></label>}
            </div>)}</div></fieldset>; })}
          <Field label={t("L'heure de chez vous", "Your local time")} htmlFor="fe-fuseau" hint={t("Vos publications, vos rendez-vous et vos rappels suivent cette heure. Ce qui est déjà prévu garde la sienne : 11 h 30 reste 11 h 30.", "Your posts, appointments and reminders follow this time. What's already planned keeps its own: 11:30 stays 11:30.")}>
            <Select id="fe-fuseau" value={fuseau} onChange={(e) => setFuseau(e.target.value)}>{(FUSEAUX.some((x) => x.id === fuseau) ? FUSEAUX.map((x) => x.id) : [fuseau, ...FUSEAUX.map((x) => x.id)]).map((id) => <option key={id} value={id}>{fuseauDit(id, lang)}</option>)}</Select>
          </Field>
          {erreur && <p role="alert" className="text-sm text-bad">{erreur}</p>}
          {/* Collée au bord même de la fenêtre : un bout de la dernière carte dépassait dessous. */}
          <div className="sticky -bottom-5 z-10 -mx-5 -mb-5 flex flex-wrap gap-2 border-t border-line bg-card px-5 py-3 sm:-bottom-7 sm:-mx-7 sm:-mb-7 sm:px-7">
            <Button type="submit" loading={occupe} disabled={!change}>{t("Enregistrer", "Save")}</Button>
            <Button type="button" variant="ghost" onClick={() => { poser(f); setErreur(null); setOpen(false); }}>{change ? t("Abandonner mes changements", "Discard my changes") : t("Fermer", "Close")}</Button>
          </div>
        </form>}
    </Modal>
  );
}
