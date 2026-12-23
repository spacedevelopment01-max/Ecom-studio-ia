/** Un site de services complet, monté comme SINA le livre : ses sections, ses textes écrits, une photo à lui. Client inventé, aucun appel réseau. */
import { one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { assetUrl, saveAsset } from "@/lib/library";
import { loadProject, saveServices } from "@/lib/projects";
import * as S from "@/lib/syna-agent/custom-theme/theme";
import { FICHE_COMPLETE } from "./fiche-entreprise-essai";
import { pieceEcrite } from "./pieces-ecrites";
import { payingUser, servicesSite } from "./sites-fixtures";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
export async function siteDeSina(o: { photo?: { data: Buffer; mime: string; name: string }; menu?: boolean } = {}) {
  const u = await payingUser("site-sina"), { pid } = await fr(() => servicesSite(u.id, "aplat"));
  run("UPDATE projects SET settings_json=? WHERE id=?", JSON.stringify({ ...JSON.parse(one<{ s: string }>("SELECT settings_json s FROM projects WHERE id=?", pid)!.s), company: { ...FICHE_COMPLETE } }), pid);
  saveServices(pid, { ...loadProject(pid).services, phone: "04 65 71 00 12", email: "bonjour@essai.test", address: "12 rue des Essais, 69003 Lyon", area: "Lyon", hours: "Du lundi au vendredi, de 9 h à 18 h", contactMode: "quote", contactModes: ["quote"], services: [{ name: "Recherche de fuite", description: "Sans casser", price: "90 €", duration: "1 h" }] } as never);
  const { default: sharp } = await import("sharp"), f = o.photo ?? { data: await sharp({ create: { width: 900, height: 600, channels: 3, background: "#557799" } }).jpeg().toBuffer(), mime: "image/jpeg", name: "atelier.jpg" };
  const photo = (await saveAsset({ projectId: pid, userId: u.id, ...f, role: "original", kind: "image", origin: "upload" } as never)).id;
  let t: any = { version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() };
  t = S.applyStructure(t, [
    { op: "page", key: "home", label: "Accueil" }, { op: "add", page: "home", section: "tn-ouverture-metier", construction: "appel" }, { op: "add", page: "home", section: "tn-prestations", construction: "liste" },
    { op: "page", key: "prestations", label: "Prestations" }, { op: "add", page: "prestations", section: "tn-presentation", construction: "gauche" }, { op: "add", page: "prestations", section: "tn-prestations", construction: "liste" },
    { op: "page", key: "about", label: "Notre histoire" }, { op: "add", page: "about", section: "tn-presentation", construction: "gauche" },
    { op: "page", key: "contact", label: "Contact" }, { op: "add", page: "contact", section: "tn-acces", construction: "horaires" },
    { op: "shell", slot: "header", section: "tn-entete" }, { op: "shell", slot: "footer", section: "tn-pied" },
  ] as never);
  t.menu = [{ label: "Prestations", to: "prestations" }, { label: "Notre histoire", to: "about" }, { label: "Contact", to: "contact" }]; t.chosen = true;
  // Un site écrit pour lui : une pièce restée avec les textes de la bibliothèque ne part pas (tests/site-tel-qu-il-est.test.ts).
  for (const { s } of S.allSections(t)) s.clientTexts = true, s.html = pieceEcrite(S.sectionHtml(s)).replace(/\[À compléter[^\]]*\]/g, "Un texte écrit").replace(/photos\/[\w-]+\.\w+/g, assetUrl({ id: photo })).replace(/__[A-Z_]+__/g, "");
  return { u, pid, rev: S.saveCustomTheme(pid, t).rev };
}
