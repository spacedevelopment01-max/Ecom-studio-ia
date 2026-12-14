/** TVA arrondie une fois par taux, après addition des montants nets des lignes. */
export function totaux(lignes: { tva: number; totalHT: number }[]) {
  const parTaux = new Map<number, number>();
  for (const l of lignes) parTaux.set(l.tva, (parTaux.get(l.tva) ?? 0) + l.totalHT);
  const tva = [...parTaux]
    .sort((a, b) => a[0] - b[0])
    .map(([taux, base]) => ({
      taux,
      montant: Math.round((base * Math.round(taux * 100)) / 10_000),
    }));
  const ht = lignes.reduce((s, l) => s + l.totalHT, 0);
  return { ht, tva, ttc: ht + tva.reduce((s, v) => s + v.montant, 0) };
}
