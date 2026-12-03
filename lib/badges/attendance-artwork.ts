/** Final approved attendance artwork, 3 December 2026.
 * The original full-resolution PNG is also the source of the optimized thumbnail.
 * Legacy WebP artwork is retained in history, but is no longer rendered.
 */
const ATTENDANCE_KEYS = new Set([
  "season_kickoff",
  "attendance_streak_3",
  "attendance_streak_5",
  "attendance_streak_10",
  "attendance_streak_15",
  "attendance_streak_20",
]);

export function getAttendanceBadgeArtwork(badgeKey: string) {
  const approvedWins: Record<string, string> = {
    season_wins_1: "ChatGPT-Bild 3. Dez. 2026, 13_41_14.png",
    season_wins_3: "ChatGPT-Bild 3. Dez. 2026, 13_41_21.png",
    season_wins_5: "ChatGPT-Bild 3. Dez. 2026, 13_41_28.png",
    season_wins_10: "Goldener Auf-Siegkurs-Saisonbadge-1.png",
    season_wins_15: "Neoner Punktejäger-Badge 2026-2.png",
    season_wins_20: "Legendärer Rainbow-Siegmacher-3.png",
  };
  if (approvedWins[badgeKey]) {
    const poster = "/badges/attendance/" + encodeURIComponent(approvedWins[badgeKey]);
    return { compact: poster, poster };
  }
  if (!ATTENDANCE_KEYS.has(badgeKey)) return null;
  const poster = `/badges/attendance/${badgeKey}.png`;
  return { compact: poster, poster };
}
