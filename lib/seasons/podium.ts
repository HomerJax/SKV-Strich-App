export type PodiumPlace = 1 | 2 | 3;

export function podiumPlace(rank: number | null): PodiumPlace | null {
  return rank === 1 || rank === 2 || rank === 3 ? rank : null;
}

/** Consume the existing competition ranks; never renumber ties into medals. */
export function podiumResult(rows: { player_id: number; rank: number }[], playerId: number) {
  const rank = rows.find(row => row.player_id === playerId)?.rank ?? null;
  return { rank, place: podiumPlace(rank), shared: rank !== null && rows.filter(row => row.rank === rank).length > 1 };
}

export const podiumStyles = {
  1: { label: "Gold", color: "#fcd34d", glow: "#b8860b", title: "DU BIST SAISONMEISTER.", line: "Dein Pokal. Deine Saison. Dein Titel." },
  2: { label: "Silber", color: "#dbe4ef", glow: "#64748b", title: "DEINE SAISON. DEIN SILBER.", line: "Ganz vorne dabei. Dein verdienter Moment." },
  3: { label: "Bronze", color: "#e8ad7b", glow: "#9a552d", title: "DEINE SAISON. DEIN BRONZE.", line: "Auf dem Podest. Mit deinem Namen." },
} as const;
