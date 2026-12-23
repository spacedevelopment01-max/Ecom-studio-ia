/**
 * ADMINISTRATION › RÉGLAGES DE SINA (23 décembre 2026). Sept réglages changeaient le modèle ou le niveau de réflexion de SINA sans qu'aucun
 * écran ne les montre : seule la base les connaissait. Ici, chaque choix de l'écran est relu par les fonctions du code qui s'en servent, et
 * « Revenir au réglage du Studio » remet la valeur d'origine. Aucune valeur d'origine ne change. Aucun appel, aucune clé.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { reglagesDeSina } from "@/lib/reglages-sina";
import { all } from "@/lib/db";
import { getSetting, setJsonSetting, setSetting } from "@/lib/settings";
import { cerveauDeSina } from "@/lib/syna-agent/cerveau/reglage";
import { sinaModels } from "@/lib/syna-agent/models";
import { chainSettings } from "@/lib/syna-agent/brand-chain";
import { siteCopyModel } from "@/lib/syna-agent/custom-theme/brand";
import { codeModel } from "@/lib/syna-agent/dessin/job";
import { anglesV2Allume } from "@/lib/syna-agent/angles-v2/reglage";
import { routeDesImagesDeSina } from "@/lib/ai/media-routing";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin", useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: () => {}, refresh: () => {} }) }));
const session = vi.hoisted(() => ({ admin: true, cle: true }));
vi.mock("@/lib/auth", async (orig) => { const m = await orig<typeof import("@/lib/auth")>(); return { ...m, requireAdmin: async () => { if (!session.admin) throw new m.HttpError(403, "Interdit"); return { id: "a", role: "admin" } as never; } }; });
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: () => (session.cle ? "clé d'essai" : null) }));

const { GET, POST } = await import("@/app/api/admin/reglages-sina/route");
const CLES = ["sina.cerveau", "sina.brand_chain", "sina.angles.v2", "site.copy_model", "site.code_model", "site.code_effort", "syna.mockup.image_route"];
const envoyer = async (b: object) => { const r = await POST(new Request("http://localhost/api/admin/reglages-sina", { method: "POST", headers: { "content-type": "application/json", "accept-language": "fr" }, body: JSON.stringify(b) })); return { statut: r.status, ...(await r.json()) }; };
const ligne = (id: string) => reglagesDeSina().find((r) => r.id === id)!;
const champ = (id: string, c: string) => ligne(id).champs.find((x) => x.champ === c)!;
afterEach(() => { for (const k of CLES) setSetting(k, null); session.admin = true; session.cle = true; });

/** Ce que les fonctions du code prennent, telles que les créations les appellent. */
const servis = () => ({
  conversation: [cerveauDeSina().model, cerveauDeSina().effort], "marque-fort": [sinaModels().strong.model, sinaModels().strong.effort], "marque-metier": [sinaModels().craft.model, sinaModels().craft.effort],
  angles: [anglesV2Allume()], "textes-site": [siteCopyModel().provider, siteCopyModel().model], "code-site": [codeModel().provider, codeModel().model, codeModel().effort], images: [routeDesImagesDeSina().provider, routeDesImagesDeSina().model],
});
const D_ORIGINE = {
  conversation: ["claude-opus-5-6", "medium"], "marque-fort": ["claude-opus-5-5", "medium"], "marque-metier": ["claude-sonnet-5-5", "medium"],
  angles: [true], "textes-site": ["anthropic", "claude-opus-5-5"], "code-site": ["openai", "gpt-6.2-sol", "high"], images: ["openai", "gpt-image-2.6-flare"],
};

describe("les réglages de SINA", () => {
  it("rien n'a changé au départ, lire n'écrit rien, et chaque ligne montre ce qui sert", async () => {
    const avant = all("SELECT * FROM settings");
    expect(servis()).toEqual(D_ORIGINE);
    const { reglages } = await (await GET()).json();
    expect(reglages.map((x: { id: string }) => x.id)).toEqual(Object.keys(D_ORIGINE));
    // La valeur du Studio écrite à l'écran est celle que le code prend quand rien n'est réglé.
    for (const x of reglagesDeSina()) { expect(x.ecrit, x.id).toBe(false); expect(x.souci, x.id).toBeNull(); for (const c of x.champs) { expect(c.valeur, `${x.id} ${c.champ}`).toBe(c.depart); expect(c.options.map((o) => o.valeur), x.id).toContain(c.valeur); } }
    expect(all("SELECT * FROM settings")).toEqual(avant);
  });

  it("chaque choix proposé est vraiment suivi par le code, pour tous les champs, puis tout revient", async () => {
    for (const r of reglagesDeSina()) for (const c of r.champs) for (const o of c.options.filter((x) => x.valeur !== c.depart)) {
      const nom = `${r.id} ${c.champ} ${o.valeur}`, e = await envoyer({ id: r.id, champ: c.champ, valeur: o.valeur });
      expect(e.statut, `${nom} : ${e.error}`).toBe(200);
      const v = servis()[r.id as keyof typeof D_ORIGINE] as unknown[];
      expect(v, nom).toContain(c.champ === "methode" ? false : c.champ === "modele" ? o.valeur.split(":")[1] : o.valeur);
      expect(champ(r.id, c.champ).valeur, nom).toBe(o.valeur);
      expect(ligne(r.id).souci, nom).toBeNull();
      expect((await envoyer({ id: r.id, revenir: true })).statut).toBe(200);
      expect(servis(), nom).toEqual(D_ORIGINE); expect(ligne(r.id).ecrit).toBe(false);
    }
  });

  it("un champ changé laisse les autres : le niveau garde le modèle, la marque garde ses équipes et son autre moitié", async () => {
    setJsonSetting("sina.brand_chain", { teams: 5, craft: { effort: "low" } });
    await envoyer({ id: "marque-fort", champ: "reflexion", valeur: "high" });
    expect(chainSettings()).toMatchObject({ teams: 5, strong: { model: "claude-opus-5-5", effort: "high" }, craft: { model: "claude-sonnet-5-5", effort: "low" } });
    await envoyer({ id: "marque-fort", revenir: true });
    expect(chainSettings()).toMatchObject({ teams: 5, strong: { effort: "medium" }, craft: { effort: "low" } });
    await envoyer({ id: "conversation", champ: "reflexion", valeur: "high" }); await envoyer({ id: "conversation", champ: "modele", valeur: "anthropic:claude-opus-5-5" });
    expect(cerveauDeSina()).toMatchObject({ mode: "natif", model: "claude-opus-5-5", effort: "high" });
  });

  it("jamais un choix qui ne marcherait pas : inconnu, sans sa clé, ou demandé par quelqu'un d'autre", async () => {
    for (const b of [{ id: "images", champ: "modele", valeur: "alibaba:qwen-image-3.0-pro" }, { id: "images", champ: "modele", valeur: "openai:gpt-image-2.5-sunburst" }, { id: "marque-fort", champ: "modele", valeur: "anthropic:claude-opus-5-6" }, { id: "angles", champ: "modele", valeur: "x" }, { id: "autre", revenir: true }]) expect((await envoyer(b)).statut, JSON.stringify(b)).toBe(400);
    session.cle = false;
    expect(await envoyer({ id: "code-site", champ: "modele", valeur: "openai:gpt-6.3-astra" })).toMatchObject({ statut: 409, error: expect.stringMatching(/clé absente.* rien n'a changé/) });
    session.admin = false;
    expect((await envoyer({ id: "angles", champ: "methode", valeur: "ancienne" })).statut).toBe(403);
    expect((await GET()).status).toBe(403);
    expect(CLES.map((k) => getSetting(k)).every((v) => v == null)).toBe(true);
  });

  it("un réglage écrit à la main qui ne sert pas est dit, avec ce qui sert à la place", () => {
    setSetting("site.copy_model", "openai:modele-disparu"); setJsonSetting("syna.mockup.image_route", "alibaba:qwen-image-3.0-pro"); setJsonSetting("sina.brand_chain", { strong: { model: "claude-opus-5-6" } });
    expect(ligne("textes-site").souci![0]).toMatch(/« openai:modele-disparu » est écrit, mais ne sert pas/);
    expect(ligne("images").souci![0]).toMatch(/« Qwen-Image 3\.0 Pro \(Alibaba\) » est écrit, mais ne sert pas.*le Studio prend OpenAI GPT Image 2\.6 Flare/);
    expect(champ("images", "modele").valeur).toBe("openai:gpt-image-2.6-flare");
    expect(ligne("marque-fort").souci![0]).toMatch(/ne sert pas/);
    setJsonSetting("sina.cerveau", { mode: "formulaire" });
    expect(ligne("conversation").souci![0]).toMatch(/L'ancienne conversation est remise en secours/);
  });

  it("l'écran : la valeur d'aujourd'hui, ce qu'elle fait, celle du Studio et le retour, en français et en anglais", async () => {
    const { ReglagesDeSina } = await import("@/components/admin-reglages-sina"), { LangProvider } = await import("@/components/i18n");
    await envoyer({ id: "marque-fort", champ: "reflexion", valeur: "high" });
    const page = (lang: "fr" | "en") => renderToStaticMarkup(h(LangProvider, { initial: lang, children: h(ReglagesDeSina, { reglages: reglagesDeSina(), busy: "", onChoisir: () => {}, onRevenir: () => {} }) })), texte = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
    const fr = page("fr"), en = texte(page("en"));
    expect(fr.match(/data-reglage-sina=/g)).toHaveLength(7);
    // Le retour n'est proposé que là où quelque chose est écrit, et la valeur du Studio reste lisible à côté.
    expect(fr.match(/data-reglage-revenir="[^"]+"/g)).toEqual(['data-reglage-revenir="marque-fort"']);
    expect(texte(fr)).toContain("Réglage du Studio : Moyen");
    for (const x of ["Claude Opus 5.6", "GPT-6.2 Sol", "OpenAI GPT Image 2.6 Flare", "La méthode retenue", "Niveau de réflexion", "vaut pour tous les clients"]) expect(texte(fr)).toContain(x);
    for (const x of ["SINA's conversation", "Reasoning level", "Back to the Studio setting", "Studio setting : Medium"]) expect(en).toContain(x);
    expect(en).not.toMatch(/Réglage|réflexion|clients/);
    // Sans clé, le réglage du Studio n'est pas « écrit » par quelqu'un : il attend sa clé. Le nom du modèle se lit en entier dans son champ, la raison dessous.
    await envoyer({ id: "marque-fort", revenir: true }); session.cle = false;
    const code = reglagesDeSina().find((x) => x.id === "code-site")!, sansCle = page("fr");
    expect(code.souci![0]).toBe("GPT-6.2 Sol ne peut pas servir aujourd'hui (sa clé ou son tarif manque) : le Studio prend le modèle le plus fort d'Anthropic.");
    expect(sansCle).toMatch(/<option value="openai:gpt-6\.2-sol" selected="">GPT-6\.2 Sol<\/option>/);
    expect(texte(sansCle)).toContain("Clé absente ou service désactivé.");
  });
});
