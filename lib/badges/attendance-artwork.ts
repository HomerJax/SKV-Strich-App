/** Approved artwork from the December 3 attendance series. No generated fallback for these six keys. */
const ATTENDANCE_KEYS = new Set([
  "season_kickoff",
  "attendance_streak_3",
  "attendance_streak_5",
  "attendance_streak_10",
  "attendance_streak_15",
  "attendance_streak_20",
]);

export function getAttendanceBadgeArtwork(badgeKey: string) {
  if (!ATTENDANCE_KEYS.has(badgeKey)) return null;
  const root = `/badges/attendance/${badgeKey}`;
  return { compact: `${root}-compact.webp`, poster: `${root}.webp` };
}
