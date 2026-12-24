"use client";
/** Mon compte › Mes informations : son nom, et l'adresse e-mail qui sert à se connecter (voir `lib/adresse-du-compte.ts`). */
import Link from "next/link";
import { useState } from "react";
import { useT } from "./i18n";
import { api, Button, Card, Field, Input, Logo, useApi, useToast } from "./ui";

type Moi = { user: { email: string; name: string; emailEnAttente: string | null } };

export function MesInformations() {
  const t = useT(), toast = useToast(), { data, error, reload } = useApi<Moi>("/api/me"), moi = data?.user;
  // Tant qu'il n'a rien touché, la case suit ce que le Studio sait ; ensuite elle garde ce qu'il écrit.
  const [nom, setNom] = useState<string | null>(null), [email, setEmail] = useState(""), [secret, setSecret] = useState(""), [occupe, setOccupe] = useState(""), [refus, setRefus] = useState({ ou: "", dit: "" });
  const faire = async (ou: string, geste: () => Promise<unknown>, dit: string) => {
    setOccupe(ou); setRefus({ ou: "", dit: "" });
    try { await geste(); await reload(); toast("ok", dit); return true; }
    catch (e) { setRefus({ ou, dit: (e as Error).message }); return false; }
    finally { setOccupe(""); }
  };
  const dire = (ou: string) => refus.ou === ou && <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">{refus.dit}</p>;
  if (!moi) return error ? <Card className="grid gap-3 p-6 sm:p-7"><p role="alert" className="text-sm text-bad">{error}</p><Button className="justify-self-start" variant="secondary" onClick={() => void reload()}>{t("Réessayer", "Try again")}</Button></Card> : <div className="skeleton h-40 rounded-3xl" />;
  return (
    <Card className="p-6 sm:p-7" data-mes-informations>
      <h2 className="font-display text-2xl font-semibold">{t("Mes informations", "My details")}</h2>
      <div className="mt-4 grid items-start gap-8 lg:grid-cols-2">
        <form className="grid gap-3" onSubmit={async (e) => { e.preventDefault(); if (await faire("nom", () => api("/api/me", { method: "PATCH", body: { name: nom ?? moi.name } }), t("Votre nom est enregistré.", "Your name is saved."))) setNom(null); }}>
          <Field label={t("Votre prénom et votre nom", "Your first and last name")} htmlFor="moi-nom" hint={t("SINA vous appelle par ce prénom.", "SINA calls you by this first name.")}>
            <Input id="moi-nom" autoComplete="name" maxLength={120} value={nom ?? moi.name} onChange={(e) => setNom(e.target.value)} />
          </Field>
          {dire("nom")}
          <div><Button type="submit" variant="secondary" loading={occupe === "nom"} disabled={nom === null || !nom.trim() || nom.trim() === moi.name}>{t("Enregistrer mon nom", "Save my name")}</Button></div>
        </form>
        <form className="grid gap-3" onSubmit={async (e) => { e.preventDefault(); if (await faire("email", () => api("/api/me/email", { body: { email, password: secret } }), t("Un message vient de partir à cette adresse.", "A message has just been sent to this address."))) { setEmail(""); setSecret(""); } }}>
          <p className="break-words text-sm">{t("Votre adresse de connexion :", "Your sign-in address:")} <strong>{moi.email}</strong></p>
          {moi.emailEnAttente && <div className="grid gap-2 rounded-2xl bg-paper-2 p-4 text-sm" role="status">
            <p className="break-words">{t(`Ouvrez le lien reçu à ${moi.emailEnAttente}, puis confirmez. Jusque-là, rien ne change.`, `Open the link sent to ${moi.emailEnAttente}, then confirm. Until then, nothing changes.`)}</p>
            <button type="button" className="justify-self-start underline underline-offset-4" disabled={!!occupe} onClick={() => void faire("annuler", () => api("/api/me/email", { method: "DELETE" }), t("Demande annulée. Votre adresse reste la même.", "Request cancelled. Your address stays the same."))}>{t("Annuler cette demande", "Cancel this request")}</button>
          </div>}
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <Field label={t("Nouvelle adresse e-mail", "New email address")} htmlFor="moi-email"><Input id="moi-email" type="email" autoComplete="email" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Field label={t("Votre mot de passe actuel", "Your current password")} htmlFor="moi-secret"><Input id="moi-secret" type="password" autoComplete="current-password" required maxLength={200} value={secret} onChange={(e) => setSecret(e.target.value)} /></Field>
          </div>
          {dire("email")}{dire("annuler")}
          <div><Button type="submit" variant="secondary" loading={occupe === "email"} disabled={!email.trim() || !secret}>{t("Changer mon adresse", "Change my address")}</Button></div>
        </form>
      </div>
    </Card>
  );
}

export function ConfirmerAdresse({ jeton, valable }: { jeton: string; valable: boolean }) {
  const t = useT(), [occupe, setOccupe] = useState(false), [refus, setRefus] = useState(""), [faite, setFaite] = useState("");
  const confirmer = async () => {
    setOccupe(true); setRefus("");
    try { setFaite((await api<{ email: string }>("/api/me/email", { method: "PUT", body: { token: jeton } })).email); }
    catch (e) { setRefus((e as Error).message); }
    finally { setOccupe(false); }
  };
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-12"><div className="w-full max-w-md">
      <Link href="/"><Logo /></Link>
      <h1 className="mt-10 font-display text-3xl">{faite ? t("Votre adresse a changé", "Your address has changed") : t("Confirmer votre nouvelle adresse", "Confirm your new address")}</h1>
      <p className="mt-4 break-words text-muted">{faite ? t(`Connectez-vous désormais avec ${faite}. Votre mot de passe reste le même.`, `Sign in with ${faite} from now on. Your password stays the same.`) : valable ? t("Votre compte se connectera avec cette adresse dès que vous appuyez sur « Confirmer ».", "Your account will sign in with this address as soon as you press “Confirm”.") : t("Ce lien est expiré ou a déjà servi. Refaites la demande dans « Mon compte ».", "This link has expired or was already used. Ask again in “My account”.")}</p>
      {refus && <p role="alert" className="mt-4 rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">{refus}</p>}
      <div className="mt-6">{faite || !valable ? <Link className="font-semibold underline underline-offset-4" href="/studio/compte">{t("Aller à « Mon compte »", "Go to “My account”")}</Link> : <Button loading={occupe} onClick={confirmer}>{t("Confirmer", "Confirm")}</Button>}</div>
    </div></main>
  );
}
