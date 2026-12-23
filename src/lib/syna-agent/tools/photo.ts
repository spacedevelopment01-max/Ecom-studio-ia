/**
 * « ENVOIE UNE PHOTO, SINA FAIT LE RESTE » (engagement 2), dans la bouche de SINA : la fiche, une publication par réseau et la story, prêtes
 * d'un coup, à partir de la photo et de la phrase qu'il vient d'envoyer. Elle écrit les mots, le code compose et range ; tout reste en
 * brouillon, et une seule carte lui montre le tout avec un seul bouton. Gratuit, se refait autant qu'on veut (même dossier).
 */
import { z } from "zod";
import { HttpError } from "../../auth";
import { L } from "../../i18n-server";
import { PLATFORMS } from "../../social-v2/platforms";
import { choixDAngleAttendu, genreDuMetier, preparerPhoto, voirLaPhoto, type GenreDeFiche } from "../../suivi/photo-prete";
import { gestesQuiSuivent } from "../cerveau/gestes";
import type { AgentTool } from "../types";
import { project } from "./common";

const cle = z.string().trim().min(1).max(100), mot = (n: number) => z.string().trim().min(1).max(n);
const FICHES = { produit: "produit", plat: "plats", bien: "biens", chantier: "realisations" } as const;
const args = z.object({
  dossier: cle.optional(), photos: z.array(cle).min(1).max(8).optional(), visuel: cle.optional(), nom: mot(120).optional(),
  fiche: z.enum(["produit", "plat", "bien", "chantier", "aucune"]).optional(), existante: cle.optional(),
  texte: mot(3000).optional(), prix: z.number().min(0).max(100_000_000).optional(), rubrique: mot(60).optional(), champs: z.record(z.string().max(40), z.unknown()).optional(),
  reseaux: z.array(z.enum(PLATFORMS)).min(1).max(6).optional(), legende: mot(2200).optional(), motsDiese: mot(300).optional(), titre: mot(60).optional(), phrase: mot(140).optional(),
}).strict();

export const photoTool: AgentTool<z.infer<typeof args>> = {
  name: "photo.preparer", module: "publications", kind: "write", needsProject: true, natif: true,
  description: "D'une photo et d'une phrase du client : sa fiche (produit, plat, bien ou chantier), une publication par réseau et la story, en brouillon, sur une seule carte avec un seul bouton. Gratuit. dossier : reprendre celui déjà montré.",
  args,
  run: async (ctx, { fiche, photos, visuel, ...a }) => {
    const p = project(ctx), asset = (x: string) => ctx.attachment(x)?.assetId ?? x;
    if (!a.dossier && (!photos?.length || !a.nom || !a.legende)) return { ok: false, internal: true, summary: "Pour un nouveau dossier, il faut photos, nom et legende (le texte de la publication, écrit par toi)." };
    const genre: GenreDeFiche | "aucune" | undefined = fiche === "aucune" ? "aucune" : fiche ? FICHES[fiche] : undefined;
    try {
      const { id } = await preparerPhoto(p, ctx.user.id, { ...a, genre, photos: photos?.map(asset), visuel: visuel ? asset(visuel) : undefined }), v = voirLaPhoto(project(ctx), id)!, f = v.fiche;
      const manque = [...(f?.manque ?? []), ...(f?.demandePrix && !f.manque.length ? [L("son prix", "its price")] : [])], sansChoix = choixDAngleAttendu(p.id), retenues = v.publications.filter((x) => x.raison);
      return {
        ok: true,
        summary: L(`« ${v.nom} » est prêt : ${[f ? (f.nouvelle ? "la fiche" : "la mise à jour de sa fiche") : "", `${v.publications.length} publication${v.publications.length > 1 ? "s" : ""}`].filter(Boolean).join(" et ")}, en brouillon.`, `“${v.nom}” is ready: ${f ? "the page and " : ""}${v.publications.length} post(s), as drafts.`),
        data: {
          photoPrete: { id }, dossier: id, ...(f ? { fiche: { genre: f.genre, nouvelle: f.nouvelle, prix: f.prix, ...(manque.length ? { manque } : {}), ...(f.avantDeVendre.length ? { laLoiDemande: f.avantDeVendre } : {}), ...(f.fabricant ? { fabricantRepris: f.fabricant } : {}) } } : {}),
          publications: v.publications.map((x) => ({ id: x.id, reseau: x.networkLabel, image: x.files[0]?.assetId, ...(x.raison ? { retenue: x.raison } : {}) })), ...(v.conseil ? { conseilPhoto: v.conseil } : {}),
        },
        changes: [{ module: "publications", object: v.nom, summary: L("préparé à partir de sa photo", "prepared from the photo"), after: id, verified: true }],
        ...(f?.avantDeVendre.length || sansChoix ? gestesQuiSuivent(ctx, [...(f?.avantDeVendre.length ? ["catalogue.infos"] : []), ...(sansChoix ? ["angles.expliquer", "angles.passer"] : [])]) : {}),
        hint: `Une carte montre tout sous ta réponse, avec un seul bouton : ne recopie rien. Regarde une des images avant de répondre. ${manque.length ? `Demande-lui ce qui manque (${manque.join(", ")}), en une question ; le prix, il peut aussi l'écrire sur la carte. Tu ne le devines jamais.` : "Dis-lui en une phrase ce que fera son clic."}${sansChoix ? " Ses publications ne se valident qu'une fois ce choix fait : veut-il un angle marketing, ou s'en passe-t-il ? Demande-le-lui." : retenues.length ? " Une règle retient une publication : corrige la phrase toi-même (dossier, legende)." : ""}${f?.fabricant ? ` Le fabricant est repris de ses autres produits (${f.fabricant}) : s'il vient d'ailleurs, catalogue.infos le change.` : ""}${v.conseil ? " Sa photo peut être meilleure : dis-lui comment la refaire, gentiment, sans bloquer." : ""}`,
      };
    } catch (e) {
      if (e instanceof z.ZodError) { const i = e.issues[0]; return { ok: false, internal: true, summary: `champs : ${i?.path.join(".") ?? ""} ${i?.message ?? "refusé"}.`, hint: `contenus.lire donne les champs possibles${genreDuMetier(p) === "plats" ? " d'un plat" : ""}.` }; }
      if (e instanceof HttpError && e.code === "prix_ailleurs") return { ok: false, internal: true, summary: "Cette fiche a déjà un prix, et il est écrit ailleurs aussi (publications, publicités, site).", hint: "Prépare la photo sans « prix », puis change-le partout : partout.chercher, et studio.apply sur une seule carte.", ...gestesQuiSuivent(ctx, ["partout.chercher", "studio.apply"]) };
      if (e instanceof HttpError) return { ok: false, internal: true, summary: e.message };
      throw e;
    }
  },
};
