import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { rdvSource } from "@/lib/rendez-vous";
import { aDesRendezVous, salonOf } from "@/lib/salon/booking";
import { loadProject } from "@/lib/projects";
import { Reserver } from "@/components/rdv/reserver";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ projectId: string }> };
/** L'agenda du Studio de ce projet, tant qu'il est actif : ouvert au public, ou fermé avec des rendez-vous déjà pris (leurs clients les retrouvent ici). */
function lire(pid: string) {
  if (!/^[\w-]{1,64}$/.test(pid) || !one("SELECT 1 FROM projects WHERE id=? AND archived=0", pid)) return null;
  const s = rdvSource(pid);
  if (s?.origine !== "studio") return null;
  const ferme = s.section.settings?.booking_mode !== "live";
  return ferme && !aDesRendezVous(pid) ? null : { salon: salonOf(pid), projet: loadProject(pid), ferme };
}
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const r = lire((await params).projectId);
  const en = r?.projet.settings.language === "en";
  return { title: r ? (en ? `Book an appointment, ${r.salon.name}` : `Prendre rendez-vous, ${r.salon.name}`) : "Rendez-vous", robots: { index: false } };
}
/** La page où le client de l'entreprise réserve, déplace ou annule son rendez-vous. Elle porte la marque de l'entreprise. */
export default async function Page({ params }: P) {
  const { projectId } = await params, r = lire(projectId);
  if (!r) notFound();
  const { config, name, address } = r.salon, s = r.projet.services;
  return (
    <Reserver
      ferme={r.ferme} pid={projectId} langue={r.projet.settings.language === "en" ? "en" : "fr"} nom={name} adresse={address} telephone={s?.phone ?? ""} delai={config.cancelHours} horizon={config.horizonDays} fuseau={config.timezone}
      prestations={config.services.filter((x) => x.duration).map((x) => ({ id: x.id, nom: x.name, detail: x.short, duree: x.duration!, prix: x.price, des: x.priceFrom }))}
      equipe={config.staff.map((x) => ({ id: x.id, nom: x.name, titre: x.title }))}
    />
  );
}
