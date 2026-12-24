"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "./i18n";
import { api, Button, Field, Input } from "./ui";

type Access = { fingerprint: string; approved: boolean };
const route = "/api/auth/premier-acces";

export function PrivateAccess({ idea, next, proof }: { proof: string; idea?: string; next?: string | null }) {
  const t = useT();
  const [access, setAccess] = useState<Access>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  // Vérifié à la demande, et toujours pas autorisé : le bouton le dit au lieu de sembler ne rien faire.
  const [pasEncore, setPasEncore] = useState(false);
  const check = useCallback(async (demandee?: boolean) => {
    setBusy(true);
    setError("");
    setPasEncore(false);
    try {
      const a = await api<Access>(route, { body: { action: "prepare", proof } });
      setAccess(a);
      setPasEncore(!!demandee && !a.approved);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [proof]);
  useEffect(() => { void check(); }, [check]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const clientPassword = String(data.get("clientPassword"));
    const adminPassword = String(data.get("adminPassword"));
    if (clientPassword !== data.get("clientConfirm") || adminPassword !== data.get("adminConfirm")) {
      setError(t("Vérifiez les deux confirmations de mot de passe.", "Check both password confirmations."));
      return;
    }
    if (clientPassword === adminPassword) {
      setError(t("Choisissez un mot de passe différent pour chaque compte.", "Choose a different password for each account."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(route, { body: { action: "create", proof, clientPassword, adminPassword, projectIdea: idea } });
      // Session client uniquement, même si le premier lien ouvert était /admin.
      window.location.replace(next && /^\/studio(?:[/?#]|$)/.test(next) ? next : "/studio");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const alert = error && <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">{error}</p>;
  if (!access?.approved) return (
    <div className="grid gap-5">
      <h1 className="font-display text-4xl font-semibold">{t("Premier accès privé", "First private sign-in")}</h1>
      {access && <>
        <p className="text-sm text-ink-2">{t("La création des comptes est réservée au propriétaire. Si un autre navigateur est déjà autorisé, terminez la création dans celui-ci.", "Only the owner can set up accounts. If another browser is already approved, finish setup there.")}</p>
        <details className="min-w-0 rounded-2xl border border-line p-4 text-sm">
          <summary className="cursor-pointer font-medium">{t("Autoriser ce navigateur", "Authorize this browser")}</summary>
          <p className="mt-3">{t("Dans le terminal de votre espace de travail privé, lancez la commande ci-dessous pour ce navigateur uniquement. Vérifiez que l'accès 3000 est privé.", "In your private workspace's terminal, run the command below for this browser only. Check that port 3000 is private.")}</p>
          <code className="mt-3 block select-all break-all rounded-lg bg-paper-2 p-3 text-xs">npm run acces -- navigateur {access.fingerprint}</code>
          <p className="mt-3">{t("L’autorisation remplace la précédente et dure une heure.", "Approval replaces the previous one and lasts an hour.")}</p>
        </details>
      </>}
      {alert}
      {pasEncore && <p role="status" className="rounded-2xl bg-paper-2 px-4 py-3 text-sm">{t("Ce navigateur n’est pas encore autorisé. Ouvrez « Autoriser ce navigateur », suivez l’étape, puis vérifiez de nouveau.", "This browser isn’t approved yet. Open “Authorize this browser”, follow the step, then check again.")}</p>}
      <Button type="button" size="lg" loading={busy} disabled={busy} onClick={() => check(true)}>
        {busy ? t("Vérification en cours", "Checking access") : t("Vérifier l’autorisation", "Check approval")}
      </Button>
      <button type="button" className="text-sm underline underline-offset-4" onClick={() => window.location.reload()}>
        {t("J’ai déjà créé mes accès", "I already created my accounts")}
      </button>
    </div>
  );

  return (
    <form method="post" onSubmit={submit} className="grid gap-5">
      <div>
        <h1 className="font-display text-4xl font-semibold">{t("Créez vos accès", "Set up your accounts")}</h1>
        <p className="mt-2 text-sm text-ink-2">{t("Choisissez deux mots de passe différents, de 12 caractères au moins chacun. Vous entrerez directement dans votre espace client.", "Choose two different passwords, at least 12 characters each. You’ll go straight to your client area.")}</p>
      </div>
      {(["client", "admin"] as const).map(role => {
        const client = role === "client";
        return (
          <fieldset key={role} className="grid min-w-0 gap-3">
            <legend className="mb-2 w-full border-b border-line pb-2 text-sm font-semibold">
              {client ? t("Client", "Client") : t("Administration", "Admin")}
              <span className="ml-2 font-normal text-muted">{role}@studio.test</span>
            </legend>
            <Field label={client ? t("Mot de passe client", "Client password") : t("Mot de passe administrateur", "Admin password")} htmlFor={role + "Password"}>
              <Input type="password" id={role + "Password"} name={role + "Password"} autoComplete={`section-${role} new-password`} required minLength={12} maxLength={72} />
            </Field>
            <Field label={client ? t("Confirmez le mot de passe client", "Confirm client password") : t("Confirmez le mot de passe administrateur", "Confirm admin password")} htmlFor={role + "Confirm"}>
              <Input type="password" id={role + "Confirm"} name={role + "Confirm"} autoComplete={`section-${role} new-password`} required minLength={12} maxLength={72} />
            </Field>
          </fieldset>
        );
      })}
      <p className="text-xs text-muted">{t("Un projet Dominer est compris pour cet essai, sans paiement. Les services d'IA peuvent vous facturer à part.", "A Dominer project is included for this trial, without payment. AI services may bill you separately.")}</p>
      {alert}
      <Button type="submit" size="lg" loading={busy} disabled={busy}>{t("Créer mes accès et entrer", "Create accounts and enter")}</Button>
    </form>
  );
}
