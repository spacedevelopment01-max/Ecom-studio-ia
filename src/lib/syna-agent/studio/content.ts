import { z } from "zod";
import { parseDocument } from "htmlparser2";
import { now, one, run } from "../../db";
import { L, uiLang } from "../../i18n-server";
import { nomMontre } from "../../nom-de-fichier";
import { changeFileMetadata, fileMetadataFingerprint } from "../../library-local-change";
import type { Project } from "../../projects";
import { strategyContentVisible } from "../../marketing-strategy/visibility";
import { applyPost, draft, postFields, postVersion } from "../revisions";
import { readCalendar, moveEntry, networkLabel } from "../calendar";
import { allSections, findSection, loadCustomTheme, sectionHtml } from "../custom-theme/theme";
import { saved } from "../custom-theme/tools";
import { fitLength, META_TITLE_MAX, META_DESCRIPTION_MAX, sanitizeBlogHtml } from "../../engine/blog";
import type { ToolContext } from "../types";
import { quandDit } from "./dire";
import { change, key, media, usable, requireThat, rows, hash, type Restore, type Target } from "./core";
const literal = z
  .string()
  .min(1)
  .max(1500)
  .regex(/^[^<>\u0000]+$/);
export const contentEdits = [
  z
    .object({
      kind: z.literal("site"),
      uid: key,
      edits: z
        .array(z.object({ find: literal, replace: literal }).strict())
        .min(1)
        .max(12),
    })
    .strict(),
  z
    .object({
      kind: z.literal("post"),
      postId: key,
      title: z.string().max(200).optional(),
      caption: z.string().max(12000).optional(),
      hashtags: z.string().max(500).optional(),
      media: z.array(key).max(10).optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("file"),
      assetId: key,
      name: z.string().trim().min(1).max(200).optional(),
      folderId: key.nullable().optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("calendar"),
      entryId: key,
      ymd: z.iso.date(),
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    })
    .strict(),
  z
    .object({
      kind: z.literal("article"),
      articleId: key,
      title: z.string().trim().min(1).max(200).optional(),
      excerpt: z.string().trim().max(1000).optional(),
      bodyHtml: z.string().max(30000).optional(),
      metaTitle: z.string().max(200).optional(),
      metaDescription: z.string().max(400).optional(),
    })
    .strict(),
] as const;
const content = z.discriminatedUnion("kind", contentEdits);
// Les offsets proviennent du parseur. Aucun remplacement dans les attributs, le CSS, le JS, les commentaires ou les balises.
function substitute(html: string, find: string, replacement: string) {
  const tree = parseDocument(html, { withStartIndices: true, withEndIndices: true, decodeEntities: false });
  const positions: number[] = [];
  const todo = [...tree.children];
  while (todo.length) {
    const n = todo.pop()!;
    if (n.type === "text" && n.startIndex != null) {
      const occurrence = n.data.indexOf(find);
      if (occurrence !== -1) {
        requireThat(
          n.data.lastIndexOf(find) === occurrence,
          L("Précise un passage unique de la section.", "Choose a unique passage."),
        );
        positions.push(n.startIndex + occurrence);
      }
    } else if (n.type === "tag" && !["style", "script", "template", "noscript", "svg", "iframe"].includes(n.name))
      todo.push(...n.children);
  }
  requireThat(
    positions.length === 1,
    L("Recopie un passage visible et unique avec custom.section.", "Choose a unique visible passage using custom.section."),
  );
  const i = positions[0];
  requireThat(html.slice(i, i + find.length) === find);
  return html.slice(0, i) + replacement + html.slice(i + find.length);
}
type Article = {
  title: string;
  excerpt: string;
  body_html: string;
  meta_title: string;
  meta_description: string;
  updated_at: number;
  status: string;
};
export function contentTarget(ctx: ToolContext, p: Project, e: z.infer<typeof content>, restore?: Restore): Target {
  switch (e.kind) {
    case "site": {
      const section = () => {
        const theme = loadCustomTheme(p.id);
        const x = theme && findSection(theme, e.uid);
        requireThat(
          x && theme && allSections(theme).filter((item) => item.s.uid === e.uid).length === 1,
          L("Section introuvable.", "Section not found."),
        );
        return { theme, ...x };
      };
      const { s, place, page, theme } = section();
      const read = () => {
        const cur = section();
        return { value: sectionHtml(cur.s), guard: [cur.place, cur.page?.key, cur.s] };
      };
      const before = sectionHtml(s);
      return change({
        key: "site:" + e.uid,
        source: "custom.edit",
        module: "site",
        label: page?.label || place,
        before,
        restore,
        read,
        dependencies: theme.rev,
        next: () => e.edits.reduce((h, t) => substitute(h, t.find, t.replace), before),
        describe: () =>
          e.edits
            .map((t) => (restore ? [t.replace, t.find] : [t.find, t.replace]))
            .map((x) => x.join(" → "))
            .join("\n"),
        write(html) {
          const cur = section();
          cur.s.html = html;
          const result = saved(ctx, cur.theme, L("modifié avec les autres contenus", "updated with the other items"), {
            retouche: true,
          });
          requireThat(result.ok, result.summary);
        },
      });
    }
    case "post": {
      const { kind, postId, ...fields } = e;
      const read = () => {
        const r = draft(p, postId);
        requireThat(strategyContentVisible(p.id, "post", postId));
        return { value: postFields(r), guard: postVersion(r) };
      };
      const r = draft(p, postId),
        before = read().value;
      const ids = restore ? (restore.previous as typeof before).media : (fields.media ?? before.media);
      const names = (list: string[]) => list.map((id) => nomMontre(media(p, id), uiLang())).join(", ");
      return change({
        key: "post:" + postId,
        source: "posts.edit",
        module: "publications",
        label: [networkLabel(r.network), r.title || (r.caption ?? "").split("\n")[0].slice(0, 80)].filter(Boolean).join(" · "),
        before,
        restore,
        read,
        dependencies: [...before.media, ...ids].map((id) =>
          fileMetadataFingerprint(ids.includes(id) ? usable(p, id) : media(p, id)),
        ),
        next: () => ({ ...before, ...fields }),
        describe: (a, b) =>
          rows([
            ["Titre", a.title, b.title],
            ["Texte", a.caption, b.caption],
            ["Hashtags", a.hashtags, b.hashtags],
            ["Médias", names(a.media), names(b.media)],
          ]),
        write(v) {
          const patch = Object.fromEntries(
            Object.entries(v).filter(([k, val]) => hash(val) !== hash(before[k as keyof typeof before])),
          ) as Partial<typeof before>;
          applyPost(p, r, patch);
        },
      });
    }
    case "file": {
      const { kind, assetId, ...fields } = e;
      const read = () => {
        const a = media(p, assetId);
        return { value: { name: a.name, folderId: a.folder_id }, guard: fileMetadataFingerprint(a) };
      };
      const { value: before, guard } = read();
      function folder(id: string | null) {
        if (!id) return L("Racine", "Root");
        const f = one<{ name: string }>("SELECT name FROM folders WHERE id=? AND project_id=?", id, p.id);
        requireThat(f, L("Dossier introuvable.", "Folder unavailable."));
        return f.name;
      }
      return change({
        key: "file:" + assetId,
        source: "files.edit",
        module: "fichiers",
        label: before.name,
        before,
        restore,
        read,
        dependencies: [before.folderId, fields.folderId].map((id) => (id ? folder(id) : null)),
        next: () => ({ ...before, ...fields }),
        show: (v) => folder(v.folderId) + " / " + v.name,
        write(v) {
          changeFileMetadata({ assetId, projectId: p.id, userId: p.userId }, v, guard);
        },
      });
    }
    case "calendar": {
      const calendar = readCalendar(p.id);
      const item = calendar?.entries.find((x) => x.id === e.entryId);
      requireThat(calendar && item);
      const read = () => {
        const cal = readCalendar(p.id),
          i = cal?.entries.find((x) => x.id === e.entryId);
        requireThat(cal && i && i.status === "a_publier" && i.mode === "manuel");
        const link =
          i.kind === "publication"
            ? one<{ scheduled_at: number }>(
                "SELECT * FROM posts WHERE project_id=? AND id=? AND engine='v2' AND status IN ('draft','planned','review','approved') AND lock_token IS NULL AND remote_id IS NULL AND publish_job_id IS NULL",
                p.id,
                i.ref,
              )
            : null;
        requireThat(
          i.kind !== "publication" || (link && link.scheduled_at === i.at && strategyContentVisible(p.id, "post", i.ref)),
          L("Le calendrier et le brouillon doivent correspondre.", "The calendar and the post must match."),
        );
        return { value: { ymd: i.ymd, time: i.time }, guard: [i, cal.settings, link] };
      };
      return change({
        key: "calendar:" + e.entryId,
        source: "calendar.move",
        module: "calendrier",
        label: [networkLabel(item.network), one<{ title: string }>("SELECT title FROM posts WHERE id=? AND project_id=?", item.ref, p.id)?.title].filter(Boolean).join(" · "),
        before: read().value,
        restore,
        read,
        dependencies: hash(calendar),
        next: () => ({ ymd: e.ymd, time: e.time }),
        show: (x) => quandDit(x.ymd, x.time),
        write(v) {
          moveEntry(p, e.entryId, v.ymd, { time: v.time, wholeUnit: false });
        },
      });
    }
    case "article": {
      const read = () => {
        const a = one<Article>(
          "SELECT * FROM blog_articles WHERE id=? AND project_id=? AND status IN ('draft','ready') AND deleted_at IS NULL",
          e.articleId,
          p.id,
        );
        requireThat(
          a && strategyContentVisible(p.id, "seo", e.articleId),
          L("Choisis un article non publié.", "Choose an unpublished article."),
        );
        return {
          value: {
            title: a.title,
            excerpt: a.excerpt,
            bodyHtml: a.body_html,
            metaTitle: a.meta_title,
            metaDescription: a.meta_description,
          },
          guard: a,
        };
      };
      const before = read().value;
      return change({
        key: "article:" + e.articleId,
        source: "blog.edit",
        module: "blog",
        label: before.title,
        restore,
        before,
        read,
        next: () => ({
          title: e.title ?? before.title,
          excerpt: e.excerpt ?? before.excerpt,
          bodyHtml: e.bodyHtml === undefined ? before.bodyHtml : sanitizeBlogHtml(e.bodyHtml),
          metaTitle: e.metaTitle === undefined ? before.metaTitle : fitLength(e.metaTitle, META_TITLE_MAX),
          metaDescription:
            e.metaDescription === undefined ? before.metaDescription : fitLength(e.metaDescription, META_DESCRIPTION_MAX),
        }),
        describe: (a, b) =>
          rows([
            ["Titre", a.title, b.title],
            ["Extrait", a.excerpt, b.excerpt],
            ["Article", a.bodyHtml, b.bodyHtml],
            ["Titre SEO", a.metaTitle, b.metaTitle],
            ["Description SEO", a.metaDescription, b.metaDescription],
          ]),
        write(v) {
          requireThat(
            run(
              "UPDATE blog_articles SET title=?,excerpt=?,body_html=?,meta_title=?,meta_description=?,updated_at=? WHERE project_id=? AND id=? AND status IN ('draft','ready') AND deleted_at IS NULL",
              v.title,
              v.excerpt,
              v.bodyHtml,
              v.metaTitle,
              v.metaDescription,
              now(),
              p.id,
              e.articleId,
            ).changes === 1,
          );
        },
      });
    }
  }
}
