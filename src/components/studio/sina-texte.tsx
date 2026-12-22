"use client";
/**
 * CE QUE SINA ÉCRIT (22 décembre 2026) : paragraphes, titres courts, listes à puces et numérotées (avec un niveau dessous),
 * gras, italique, liens et tableaux, comme dans une vraie conversation. Seuls du texte et ces balises sont produits : aucun
 * HTML du message n'est jamais interprété, et un lien ne mène qu'à une adresse web, un e-mail ou un numéro.
 */
import { Fragment, type ReactNode } from "react";

const LIEN_SUR = /^(https?:\/\/[^\s"<>]+|mailto:[^\s"<>]+|tel:[+\d ().-]+|\/studio\/[\w/-]*)$/i;
const MORCEAUX = /(\*\*[^*\n]+\*\*|\[[^\]\n]{1,200}\]\([^)\s]{1,600}\)|https?:\/\/[^\s<>"')\]]+|(?<![\w*])\*[^*\s][^*\n]*\*(?![\w*])|`[^`\n]+`)/g;

function Lien({ href, children }: { href: string; children: ReactNode }) {
  const dehors = !href.startsWith("/");
  return <a href={href} className="underline decoration-line underline-offset-2 transition hover:decoration-current [overflow-wrap:anywhere]" {...(dehors ? { target: "_blank", rel: "noreferrer nofollow" } : {})}>{children}</a>;
}

/** La ponctuation française reste collée à son mot : jamais un « ; » ou un « ? » seul au début d'une ligne. */
export const insecables = (texte: string) => texte.replace(/ (?=[;:!?»%€])/g, "\u00a0").replace(/« /g, "«\u00a0");

/** Une ligne : gras, italique, liens. Un code entre accents graves se lit comme un mot : le client n'a pas à voir de code. */
export function enLigne(texte: string, cle: string): ReactNode[] {
  return texte.split(MORCEAUX).filter((x) => x !== undefined && x !== "").map((brut, i) => {
    const m = /https?:\/\//.test(brut) ? brut : insecables(brut), k = `${cle}-${i}`, lien = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(m);
    if (/^\*\*[^*]+\*\*$/.test(m)) return <strong key={k} className="font-semibold">{m.slice(2, -2)}</strong>;
    if (lien) return LIEN_SUR.test(lien[2]) ? <Lien key={k} href={lien[2]}>{lien[1]}</Lien> : <Fragment key={k}>{lien[1]}</Fragment>;
    if (/^https?:\/\//.test(m)) { const net = m.replace(/[.,;:!?]+$/, ""); return <Fragment key={k}><Lien href={net}>{net.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</Lien>{m.slice(net.length)}</Fragment>; }
    if (/^\*[^*]+\*$/.test(m)) return <em key={k}>{m.slice(1, -1)}</em>;
    if (/^`[^`]+`$/.test(m)) return <Fragment key={k}>{m.slice(1, -1)}</Fragment>;
    return <Fragment key={k}>{m}</Fragment>;
  });
}

type Point = { texte: string; sous: string[] };
type Bloc = { t: "p"; lignes: string[] } | { t: "titre"; texte: string } | { t: "liste"; ordre: boolean; debut: number; points: Point[] } | { t: "table"; tete: string[]; rangs: string[][] } | { t: "trait" };
const cases = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/** Le message découpé en blocs. Une ligne simple qui suit un point de liste le continue. */
export function blocsDuTexte(texte: string): Bloc[] {
  const lignes = String(texte ?? "").split("\n"), out: Bloc[] = [];
  let p: string[] = [];
  const finir = () => { if (p.length) out.push({ t: "p", lignes: p }); p = []; };
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i].trimEnd(), der = out.at(-1);
    if (!l.trim()) { finir(); continue; }
    const titre = /^\s*#{1,4}\s+(.*)$/.exec(l), puce = /^(\s*)[-•*]\s+(.*)$/.exec(l), num = /^(\s*)(\d{1,2})[.)]\s+(.*)$/.exec(l);
    if (titre) { finir(); out.push({ t: "titre", texte: titre[1].replace(/\*\*/g, "") }); continue; }
    if (/^\s*([-*_])\1{2,}\s*$/.test(l)) { finir(); out.push({ t: "trait" }); continue; }
    if (/^\s*\|.+\|\s*$/.test(l) && /^\s*\|?[\s:|-]+\|?\s*$/.test(lignes[i + 1] ?? "") && (lignes[i + 1] ?? "").includes("-")) {
      finir();
      const tete = cases(l), rangs: string[][] = [];
      for (i += 2; i < lignes.length && /^\s*\|.+\|\s*$/.test(lignes[i].trimEnd()); i++) rangs.push(cases(lignes[i]));
      i--; out.push({ t: "table", tete, rangs }); continue;
    }
    if (puce || num) {
      const retrait = (puce ?? num)![1].length, contenu = puce ? puce[2] : num![3], liste = !p.length && der?.t === "liste" ? der : null;
      if (liste && retrait >= 2 && liste.points.length) { liste.points.at(-1)!.sous.push(contenu); continue; }
      finir();
      if (liste && liste.ordre === !!num) { liste.points.push({ texte: contenu, sous: [] }); continue; }
      out.push({ t: "liste", ordre: !!num, debut: num ? Number(num[2]) : 1, points: [{ texte: contenu, sous: [] }] });
      continue;
    }
    if (!p.length && der?.t === "liste" && der.points.length && /^\s{2,}\S/.test(lignes[i])) { der.points.at(-1)!.texte += ` ${l.trim()}`; continue; }
    p.push(l);
  }
  finir();
  return out;
}

export function RichText({ text }: { text: string }) {
  return (
    <div className="space-y-2.5 [overflow-wrap:anywhere]" data-syna-text>
      {blocsDuTexte(text).map((b, i) => {
        const k = `b${i}`;
        if (b.t === "titre") return <p key={k} className="pt-1 font-semibold">{enLigne(b.texte, k)}</p>;
        if (b.t === "trait") return <hr key={k} className="border-line" />;
        if (b.t === "p") return <p key={k}>{b.lignes.map((l, n) => <Fragment key={n}>{n > 0 && <br />}{enLigne(l, `${k}-${n}`)}</Fragment>)}</p>;
        if (b.t === "table") return (
          <div key={k} className="-mx-1 overflow-x-auto px-1" data-defile>
            <table className="w-full min-w-max border-collapse text-left text-[.93em]">
              <thead><tr>{b.tete.map((c, n) => <th key={n} className="border-b border-ink/25 py-1.5 pr-4 font-semibold">{enLigne(c, `${k}-t${n}`)}</th>)}</tr></thead>
              <tbody>{b.rangs.map((r, y) => <tr key={y}>{b.tete.map((_, n) => <td key={n} className="border-b border-line py-1.5 pr-4 align-top">{enLigne(r[n] ?? "", `${k}-${y}-${n}`)}</td>)}</tr>)}</tbody>
            </table>
          </div>);
        const points = b.points.map((x, n) => <li key={n} className="pl-0.5">{enLigne(x.texte, `${k}-${n}`)}{x.sous.length > 0 && <ul className="mt-1 list-[circle] space-y-0.5 pl-5">{x.sous.map((s, y) => <li key={y}>{enLigne(s, `${k}-${n}-${y}`)}</li>)}</ul>}</li>);
        return b.ordre ? <ol key={k} start={b.debut} className="list-decimal space-y-1 pl-5">{points}</ol> : <ul key={k} className="list-disc space-y-1 pl-5">{points}</ul>;
      })}
    </div>
  );
}
