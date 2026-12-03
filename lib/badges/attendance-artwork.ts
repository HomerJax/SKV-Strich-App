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
  if (!ATTENDANCE_KEYS.has(badgeKey)) return null;
  const poster = `/badges/attendance/${badgeKey}.png`;
  return { compact: poster, poster };
}
