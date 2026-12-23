/**
 * LE STUDIO DIT PARTOUT LA MÊME CHOSE DU PROJET (23 décembre 2026). Vu en jouant le client : deux publicités créées par l'IA, et SINA lisait
 * « 0 visuel pub » ; un site en ligne, et l'étoile « La mise en ligne » disait « Sans objet », l'onglet Site « Prêt à mettre en ligne ».
 */
import { describe, expect, it } from "vitest";

describe("ce que le projet contient vraiment", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, now, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { compteDesCreations } = await import("@/lib/media/compte");
  const { inventory } = await import("@/lib/syna-agent/impact");
  const { emptyJourney, PHASES, setStep } = await import("@/lib/syna-agent/journey");
  const { etoileDe, statutDeLEtoile } = await import("@/lib/syna-agent/etoiles");
  const { siteVuEnLigne } = await import("@/lib/sites/a-jour");
  const { ensureSiteTables } = await import("@/lib/sites/store");
  const fr = <T>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
  let quand = now() - 1_000_000;
  const media = (u: string, pid: string, o: { kind?: string; role: string; name?: string; status?: string; meta?: object; versionOf?: string; version?: number }) => {
    const x = id(); quand += 1000;
    run("INSERT INTO assets(id,user_id,project_id,kind,role,name,status,origin,mime,storage_key,size,meta,version_of,version,created_at) VALUES(?,?,?,?,?,?,?,'generated','image/png',?,1,?,?,?,?)", x, u, pid, o.kind ?? "image", o.role, o.name ?? "visuel.png", o.status ?? "ready", `${u}/${pid}/${x}.png`, JSON.stringify(o.meta ?? {}), o.versionOf ?? null, o.version ?? 1, quand);
    return x;
  };

  it("SINA compte les publicités et les vidéos comme les onglets : celles de l'IA aussi, sans les anciennes versions ni les refusées", async () => {
    const u = await account(), pid = project(u) as string;
    expect(compteDesCreations(pid)).toEqual({ publicites: 0, videos: 0 });
    const premiere = media(u.id, pid, { role: "ad" });
    media(u.id, pid, { role: "ad", versionOf: premiere, version: 2 }); // la même, refaite
    media(u.id, pid, { role: "ad" });
    media(u.id, pid, { role: "ad", status: "rejected" });
    media(u.id, pid, { role: "ad", name: "pub-refusee-1.png" });
    media(u.id, pid, { kind: "video", role: "video", meta: { videoV2: { intent: "video_ad" } } });
    media(u.id, pid, { kind: "video", role: "video", meta: { videoV2: { intent: "social_content" } } });
    media(u.id, pid, { role: "social" }); media(u.id, pid, { kind: "video", role: "clip" });
    expect(compteDesCreations(pid)).toEqual({ publicites: 3, videos: 1 });
    expect(inventory(pid)).toMatchObject({ publicites: 3, videos: 1 });
  });

  it("une étape laissée « à la demande » n'est pas « sans objet » ; en ligne, la mise en ligne est faite", async () => {
    const u = await account(), pid = project(u, "services") as string, j = { ...emptyJourney(), siteFirst: true, delivery: { versionId: "v", runId: "r", at: now(), sorted: 0 } };
    const ph = (n: number) => PHASES.find((x) => x.n === n)!;
    fr(() => { setStep(j, 7, "skipped", "Ton site reste privé."); setStep(j, 10, "skipped", "À la demande"); });
    expect([statutDeLEtoile(pid, j, ph(6)), statutDeLEtoile(pid, j, ph(8))]).toEqual(["todo", "todo"]);
    // Il s'en passe lui-même : c'est bien « sans objet ».
    setStep(j, 10, "skipped", "sans publicités pour l'instant"); setStep(j, 4, "skipped");
    expect([statutDeLEtoile(pid, j, ph(8)), statutDeLEtoile(pid, j, ph(3))]).toEqual(["skipped", "skipped"]);
    ensureSiteTables();
    expect(siteVuEnLigne(pid)).toBeNull();
    run("INSERT INTO site_live(project_id,publication_id,updated_at) VALUES(?,?,?)", pid, "pub", now());
    expect(statutDeLEtoile(pid, j, ph(6))).toBe("done");
    // Mes projets et le ciel partagé : passée et vide, l'étoile reste éteinte ; avec une publicité, elle brille comme au tableau de bord.
    expect([etoileDe(pid, j, ph(8)), etoileDe(pid, j, ph(3))]).toEqual(["sans", "sans"]);
    run("INSERT INTO posts(id,project_id,network,format,title,caption,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)", `p-${pid}`, pid, "instagram", "image", "x", "y", "draft", now(), now());
    setStep(j, 8, "skipped"); setStep(j, 9, "skipped");
    expect(etoileDe(pid, j, ph(7))).not.toBe("sans");
    // Une étape finie ou en cours garde son état.
    setStep(j, 7, "doing"); expect(statutDeLEtoile(pid, j, ph(6))).toBe("doing");
  });

  it("« Dans la durée » ne finit pas le jour où son site est validé : elle est en cours, et ne se compte validée qu'avec toutes les autres", async () => {
    const u = await account(), pid = project(u) as string, j = { ...emptyJourney(), siteFirst: true, delivery: { versionId: "v", runId: "r", at: now(), sorted: 0 } };
    const duree = () => statutDeLEtoile(pid, j, PHASES.find((x) => x.n === 9)!), comptees = () => PHASES.filter((x) => statutDeLEtoile(pid, j, x) === "done").length;
    fr(() => { for (const n of [0, 1, 2, 3, 4, 5, 6, 13]) setStep(j, n, "done"); setStep(j, 7, "skipped", "Ton site reste privé."); setStep(j, 8, "skipped"); for (const n of [9, 10, 11, 12]) setStep(j, n, "skipped", "À la demande"); });
    expect([duree(), comptees()]).toEqual(["doing", 5]);
    // Son site en ligne, ses publications et sa publicité faites : tout brille.
    fr(() => { for (const n of [7, 9, 10, 11, 12]) setStep(j, n, "done"); });
    expect([duree(), comptees()]).toEqual(["done", 9]);
  });
});
