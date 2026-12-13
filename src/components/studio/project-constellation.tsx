"use client";
import { useId, useState } from "react";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { CompanyPanel, Evidence, evidenceAt } from "./company-memory";
import { useT } from "../i18n";

// Positions fixes pour ne pas déplacer les repères pendant qu'un projet se construit.
const points = [[57, 57], [133, 34], [225, 47], [317, 31], [365, 99], [303, 159], [201, 185], [110, 150], [40, 123]];
const links = [[1,2], [1,4], [2,3], [3,4], [3,7], [3,8], [4,5], [5,6], [5,7], [6,7], [7,8], [7,9], [8,9]];

export function ProjectConstellation({ data }: { data: DashboardData }) {
  const t = useT(), uid = useId();
  const [picked, pick] = useState<number | null>(null);
  const selected = picked ?? data.current;
  const step = data.steps.find((s) => s.n === selected) ?? data.steps[0];
  if (!data.network || !step) return null;
  const { counts, reviews } = data.network;
  const accent = data.brand?.colors.find((v) => /^#[0-9a-f]{6}$/i.test(v)) ?? "#5B83FF";
  const evidence = [data.fiche.length + data.notes.length, Math.max(counts.marque, Number(!!data.brand)),
    Math.max(counts.angles, Number(!!data.angle)), counts.offre, counts.site, 0,
    counts.publications + counts.videos + counts.calendrier, counts.publicites, counts.fichiers];
  const exists = (n: number) => evidence[n - 1] > 0 || data.steps[n - 1]?.status === "done";
  const state = (n:number) => {
    const {alerts,opportunity} = evidenceAt(data.company,n);
    if (alerts.some((a) => a.linked)) return "conflict";
    if (alerts.length || reviews.some((r) => r.phase === n) || data.steps[n-1].status === "review") return "review";
    if (opportunity) return "idea";
    if (data.steps[n-1].status === "done") return "done";
    if (data.steps[n-1].status === "doing" || exists(n)) return "active";
    return "later";
  };
  const colors = { conflict:"#ff9a9e",review:"#ffd690",idea:"#d3afff",done:"#9cf4d5",active:"#98beff",later:"#64748b" };
  const label = (n: number) => {
    const s = data.steps[n - 1];
    if (state(n) === "conflict") return t("Ancien tarif repéré","Previous price found");
    if (state(n) === "idea") return t("Piste à tester","Idea to test");
    if (state(n) === "review") return t("À vérifier", "Check");
    if (s.status === "done") return t("Validé", "Approved");
    if (s.status === "review") return t("À relire", "Review");
    if (s.status === "skipped") return t("Passé", "Skipped");
    if (s.status === "doing") return t("En cours", "In progress");
    if (exists(n)) return t("Contenu présent", "Content available");
    return s.ready ? t("À venir", "Upcoming") : t("Indisponible", "Unavailable");
  };
  return (<>
    <section className="mt-5 overflow-hidden rounded-2xl bg-[#0b1329] text-white" data-constellation aria-label={t("Constellation du projet", "Project constellation")}>
      <div className="flex items-center justify-between gap-2 px-4 pt-4 text-sm">
        <h2 className="font-semibold">{t("Ta constellation", "Your constellation")}</h2>
        <span className="text-xs text-[#b8c8ed]">{t("Explore les étapes", "Explore the steps")}</span>
      </div>
      <div className="relative mx-auto w-full max-w-[500px]" style={{ aspectRatio: "410 / 220" }}>
        <svg className="absolute inset-0 size-full" viewBox="0 0 410 220" aria-hidden="true">
          <defs>
            <radialGradient id={uid}><stop stopColor={accent} stopOpacity=".42"/><stop offset="1" stopColor={accent} stopOpacity="0"/></radialGradient>
          </defs>
          <ellipse cx="198" cy="106" rx="162" ry="104" fill={`url(#${uid})`}/>
          {Array.from({ length: 68 }, (_, i) => <circle key={i} cx={(i*89+13)%409} cy={(i*i*11+23)%216} r={i%4 === 1 ? 1 : .6} fill="#b5cbff" opacity={.13 + (i%5)*.09} />)}
          {links.map(([a, b]) => {
            const lit = exists(a) && exists(b);
            return <line key={a+"-"+b} x1={points[a-1][0]} y1={points[a-1][1]} x2={points[b-1][0]} y2={points[b-1][1]} stroke={lit ? "#89B6FF" : "#374668"} strokeWidth={lit ? 1.6 : 1} strokeDasharray={lit ? undefined : "3 5"} />;
          })}
          {points.map(([x,y], i) => <line key={i} x1="195" y1="106" x2={x} y2={y} stroke="#b3ceff" opacity={selected === i+1 ? .9 : exists(i+1) ? .44 : .07}/>)}
          <circle cx="195" cy="106" r="32" fill="#132449" stroke="#688cef"/>
          <circle cx="195" cy="106" r="27" fill="#23499c"/>
          <text x="195" y="110" textAnchor="middle" fill="white" fontWeight="700" fontSize="12" letterSpacing="1.25">SINA</text>
        </svg>
        {data.steps.map((s, i) => {
          const [x,y] = points[i], active = selected === s.n, status = state(s.n);
          return <button key={s.n} type="button" data-memory-state={status} className="absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
            style={{ left: (x/410*100)+"%", top: (y/220*100)+"%" }} aria-pressed={active} onClick={() => pick(s.n)}
            title={t(s.fr, s.en)} aria-label={s.n+" · "+t(s.fr, s.en)+" · "+label(s.n)}>
            <span className="grid size-7 place-items-center rounded-full border text-xs font-semibold motion-safe:transition-all" style={{
              backgroundColor: colors[status],
              borderColor: active ? "#ffffff" : "#7f99c8", color: status === "later" ? "#ffffff" : "#0B1329",
              boxShadow: active ? "0 0 0 3px #0b1329,0 0 0 5px #b1caff,0 0 20px #6099ff" : exists(s.n) ? "0 0 14px #4980e580" : undefined,
            }}>{s.n}</span>
          </button>;
        })}
      </div>
      <div className="mb-3 flex flex-wrap justify-center gap-x-3 gap-y-1 px-3 text-[11px] text-[#d3ddf2]">
        {([["later",t("À venir","Upcoming")],["active",t("En cours","Active")],["done",t("Validé","Approved")],["review",t("À vérifier","Check")],["conflict",t("Ancien tarif","Old price")],["idea",t("Piste","Idea")]] as const).map(([key,title]) =>
          <span key={key} className="flex items-center gap-1"><span className="size-2 rounded-full" style={{backgroundColor:colors[key]}}/>{title}</span>)}
      </div>
      <div aria-live="polite" className="border-t border-white/15 px-4 py-3 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <a href={"#sina-phase-"+step.n} className="font-semibold underline underline-offset-4">{step.n} · {t(step.fr, step.en)}</a>
          <span className="text-xs text-[#b8c8ed]">{label(step.n)}</span>
        </div>
        <p className="mt-1 text-xs leading-5 text-[#d3ddf2]">{t(step.promise.fr, step.promise.en)}</p>
        <Evidence memory={data.company} phase={step.n} pid={data.projectId} building={data.building}/>
      </div>
      {reviews.length > 0 && <p className="border-t border-white/15 px-4 py-3 text-xs leading-5 text-[#ffdb9d]">
        {t("À vérifier après tes changements", "Check after your changes")} · {reviews.map((v) => t(v.fr, v.en)).join(" · ")}
      </p>}
    </section>
    <CompanyPanel key={step.n} phase={step.n} data={data}/>
  </>);
}
