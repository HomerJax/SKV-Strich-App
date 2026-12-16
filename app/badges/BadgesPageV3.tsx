import { fetchAllPages, fetchAllByIds } from "@/lib/supabase/paginate";
import Image from "next/image";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  ChevronDown,
  LockKeyhole,
  Scale,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";
import PageHero from "@/components/ui/PageHero";
import { requireClub } from "@/lib/auth/guards";
import {
  BADGE_DEFINITIONS,
  getClubBadgeDefinitions,
  getBadgeDefinition,
  getLocalizedBadgeDefinition,
} from "@/lib/badges/catalog";
import { getServerI18n } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/config";
import { syncClubAchievements } from "@/lib/badges/engine";
import { getSeasonBadgeStart } from "@/lib/badges/season-rollout";
import { getFeatureFlagsForClub } from "@/lib/feature-flags";
import { getPlayerDisplayName } from "@/lib/player-display";
import { createAdminClient } from "@/lib/supabase/admin";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { loadSeasonPlacementHistory } from "@/lib/seasons/hall-of-fame";
import { podiumStyles } from "@/lib/seasons/podium";
import { getSeasonYearLabel } from "@/lib/seasons/year-label";

type PageProps = {
  searchParams?: Promise<{
    player?: string;
    compare?: string;
  }>;
};

type ClubRow = {
  display_name: string | null;
  primary_color: string | null;
};

type PlayerRow = {
  id: number;
  name: string | null;
  first_name: string | null;
  last_name: string | null;
  nickname: string | null;
  is_guest: boolean | null;
  selected_badge_key: string | null;
  birth_date: string | null;
  jersey_number: number | null;
  photo_path: string | null;
  photo_position_x: number | null;
  photo_position_y: number | null;
  photo_zoom: number | null;
  preferred_position: string | null;
};

type AchievementRow = {
  player_id: number;
  badge_key: string;
  season_id: number | null;
  season_ref: string;
  earned_at: string;
};

type SessionRow = {
  id: number;
  type: string | null;
};

type SessionPlayerRow = {
  session_id: number | null;
  player_id: number | null;
};

type ResultRow = {
  session_id: number | null;
  team_a_id: number | null;
  team_b_id: number | null;
  goals_team_a: number | null;
  goals_team_b: number | null;
};

type TeamPlayerRow = {
  team_id: number | null;
  player_id: number | null;
};

type CareerStats = {
  appearances: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
};

type BadgeDefinition = (typeof BADGE_DEFINITIONS)[number];

const SECRET_BADGES = new Set([
  "curse_broken",
  "resilient",
  "lucky_charm",
  "comeback",
]);

function parsePlayerId(value?: string) {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function getAchievementMap(rows: AchievementRow[]) {
  const map = new Map<string, AchievementRow[]>();

  for (const row of rows) {
    const list = map.get(row.badge_key) ?? [];
    list.push(row);
    map.set(row.badge_key, list);
  }

  return map;
}

function getEarnedDefinitions(rows: AchievementRow[]) {
  const keys = new Set(rows.map((row) => row.badge_key));
  return BADGE_DEFINITIONS.filter((badge) => keys.has(badge.key));
}

function getOpenDefinitions(rows: AchievementRow[], seasonBadgesEnabled: boolean) {
  const keys = new Set(rows.map((row) => row.badge_key));
  return getClubBadgeDefinitions(seasonBadgesEnabled).filter((badge) => !keys.has(badge.key));
}

function countByScope(
  definitions: readonly BadgeDefinition[],
  scope: "season" | "career",
) {
  return definitions.filter((badge) => badge.scope === scope).length;
}

function emptyCareerStats(): CareerStats {
  return {
    appearances: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winRate: 0,
  };
}

function formatPercent(value: number, locale: AppLocale) {
  if (!Number.isFinite(value)) return locale === "de" ? "0,0%" : "0.0%";
  const formatted = value.toFixed(1);
  return `${locale === "de" ? formatted.replace(".", ",") : formatted}%`;
}

function isTrainingSession(session: SessionRow) {
  return !session.type || session.type === "training";
}

async function loadCareerStatsForPlayers(clubId: string, playerIds: number[]) {
  const stats = new Map<number, CareerStats>(
    playerIds.map((playerId) => [playerId, emptyCareerStats()]),
  );

  if (playerIds.length === 0) return stats;

  const supabase = createAdminClient();
  const { data: sessionsData, error: sessionsError } = await fetchAllPages((from, to) => supabase
    .from("sessions")
    .select("id, type")
    .eq("club_id", clubId)
    .not("completed_at", "is", null)
      .order("id", { ascending: true })
      .range(from, to));

  if (sessionsError) {
    throw new Error(`Sessions konnten für den Vergleich nicht geladen werden: ${sessionsError.message}`);
  }

  const trainingSessionIds = ((sessionsData ?? []) as SessionRow[])
    .filter(isTrainingSession)
    .map((session) => session.id);

  if (trainingSessionIds.length === 0) return stats;

  const [
    { data: attendanceData, error: attendanceError },
    { data: resultData, error: resultError },
  ] = await Promise.all([
    fetchAllByIds(trainingSessionIds, (batchIds, from, to) => supabase
      .from("stats_session_players")
      .select("session_id, player_id")
      .in("session_id", batchIds)
      .in("player_id", playerIds)
      .order("id", { ascending: true })
      .range(from, to)),
    fetchAllByIds(trainingSessionIds, (batchIds, from, to) => supabase
      .from("results")
      .select("session_id, team_a_id, team_b_id, goals_team_a, goals_team_b")
      .eq("club_id", clubId)
      .in("session_id", batchIds)
      .order("id", { ascending: true })
      .range(from, to)),
  ]);

  if (attendanceError) {
    throw new Error(`Teilnahmen konnten für den Vergleich nicht geladen werden: ${attendanceError.message}`);
  }

  if (resultError) {
    throw new Error(`Ergebnisse konnten für den Vergleich nicht geladen werden: ${resultError.message}`);
  }

  const attendanceByPlayer = new Map<number, Set<number>>();
  for (const playerId of playerIds) attendanceByPlayer.set(playerId, new Set<number>());

  for (const row of (attendanceData ?? []) as SessionPlayerRow[]) {
    if (row.player_id == null || row.session_id == null) continue;
    attendanceByPlayer.get(row.player_id)?.add(row.session_id);
  }

  const results = (resultData ?? []) as ResultRow[];
  const teamIds = Array.from(
    new Set(
      results
        .flatMap((result) => [result.team_a_id, result.team_b_id])
        .filter((value): value is number => value != null),
    ),
  );

  const { data: teamPlayersData, error: teamPlayersError } =
    teamIds.length > 0
      ? await fetchAllByIds(teamIds, (batchIds, from, to) => supabase
          .from("team_players")
          .select("team_id, player_id")
          .in("team_id", batchIds)
          .in("player_id", playerIds)
      .order("id", { ascending: true })
      .range(from, to))
      : { data: [] as TeamPlayerRow[], error: null };

  if (teamPlayersError) {
    throw new Error(`Team-Zuordnungen konnten für den Vergleich nicht geladen werden: ${teamPlayersError.message}`);
  }

  const teamIdsByPlayer = new Map<number, Set<number>>();
  for (const playerId of playerIds) teamIdsByPlayer.set(playerId, new Set<number>());

  for (const row of (teamPlayersData ?? []) as TeamPlayerRow[]) {
    if (row.player_id == null || row.team_id == null) continue;
    teamIdsByPlayer.get(row.player_id)?.add(row.team_id);
  }

  for (const playerId of playerIds) {
    const ownTeamIds = teamIdsByPlayer.get(playerId) ?? new Set<number>();
    let wins = 0;
    let losses = 0;
    let draws = 0;

    for (const result of results) {
      const isTeamA = result.team_a_id != null && ownTeamIds.has(result.team_a_id);
      const isTeamB = result.team_b_id != null && ownTeamIds.has(result.team_b_id);
      if (!isTeamA && !isTeamB) continue;
      if (result.goals_team_a == null || result.goals_team_b == null) continue;

      if (result.goals_team_a === result.goals_team_b) {
        draws += 1;
      } else if (
        (isTeamA && result.goals_team_a > result.goals_team_b) ||
        (isTeamB && result.goals_team_b > result.goals_team_a)
      ) {
        wins += 1;
      } else {
        losses += 1;
      }
    }

    const completed = wins + losses + draws;
    stats.set(playerId, {
      appearances: attendanceByPlayer.get(playerId)?.size ?? 0,
      wins,
      losses,
      draws,
      winRate: completed > 0 ? (wins / completed) * 100 : 0,
    });
  }

  return stats;
}

function TrophyCard({
  badge,
  achievementRows,
  seasonYears,
  selected,
  canSelect,
  locale,
}: {
  badge: BadgeDefinition;
  achievementRows: AchievementRow[];
  seasonYears: Map<number, string | null>;
  selected: boolean;
  canSelect: boolean;
  locale: AppLocale;
}) {
  const t = (key: Parameters<typeof translate>[1], params?: Record<string, string | number | null | undefined>) =>
    translate(locale, key, params);
  const repeatCount = achievementRows.length;
  const earnedSeasonYears = badge.scope === "season" ? [...new Set(achievementRows.flatMap(row => row.season_id === null ? [] : [seasonYears.get(row.season_id)]).filter((year): year is string => Boolean(year)))]: [];
  const latestSeasonYear = earnedSeasonYears[0] ?? null;

  return (
    <article
      className={[
        "relative overflow-hidden rounded-[24px] border p-4 text-white transition",
        selected
          ? "border-amber-300/60 bg-amber-400/[0.08] shadow-[0_18px_55px_rgba(245,158,11,0.14)]"
          : "border-white/10 bg-white/[0.055]",
      ].join(" ")}
    >
      <div className="flex items-center gap-3">
        <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center">
          <div className="absolute inset-1 rounded-[24px] bg-white/[0.04] blur-lg" />
          <AchievementBadgeVisual badgeKey={badge.key} size="xl" seasonYear={latestSeasonYear} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-black tracking-tight sm:text-base">{badge.title}</h3>
            {selected ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.1em] text-slate-950">
                <Star className="h-3 w-3 fill-current" />
                {t("badges.myTitle")}
              </span>
            ) : null}
          </div>

          <p className="mt-1 text-xs font-medium leading-5 text-white/60">
            {badge.description}
          </p>

          <div className="mt-2 text-[9px] font-black uppercase tracking-[0.16em] text-white/35">
            {badge.scope === "career" ? t("badges.career") : t("badges.seasonSeries")}
            {repeatCount > 1 ? ` · ${t("badges.reachedCount", { count: repeatCount })}` : ""}
            {earnedSeasonYears.length > 0 ? ` · ${earnedSeasonYears.join(", ")}` : ""}
          </div>
        </div>
      </div>

      {canSelect && !selected ? (
        <form action={setFeaturedBadgeAction} className="mt-3">
          <input type="hidden" name="badge_key" value={badge.key} />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] font-bold text-white/75 transition hover:bg-white hover:text-slate-950"
          >
            <Star className="h-3.5 w-3.5" />
            {t("badges.chooseTitle")}
          </button>
        </form>
      ) : null}
    </article>
  );
}

function LockedBadgeCard({ badge, locale }: { badge: BadgeDefinition; locale: AppLocale }) {
  const secret = SECRET_BADGES.has(badge.key);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);

  return (
    <article className="rounded-[20px] border border-slate-200 bg-slate-50 p-3.5">
      <div className="flex items-center gap-3">
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center opacity-35 grayscale">
          <AchievementBadgeVisual badgeKey={badge.key} size="lg" grayscale />
          <span className="absolute -bottom-0.5 -right-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-slate-50 bg-slate-700 text-white">
            <LockKeyhole className="h-2.5 w-2.5" />
          </span>
        </div>

        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-slate-700">
            {secret ? t("badges.secret") : badge.title}
          </h3>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            {secret ? t("badges.secretHint") : badge.description}
          </p>
        </div>
      </div>
    </article>
  );
}

function ComparisonMetricRow({
  label,
  leftValue,
  rightValue,
}: {
  label: string;
  leftValue: string;
  rightValue: string;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-3.5 sm:px-4">
      <div className="text-left text-lg font-black text-white sm:text-xl">{leftValue}</div>
      <div className="min-w-[96px] text-center text-[9px] font-black uppercase tracking-[0.14em] text-white/40 sm:min-w-[118px] sm:text-[10px]">
        {label}
      </div>
      <div className="text-right text-lg font-black text-white sm:text-xl">{rightValue}</div>
    </div>
  );
}

function PlayerBadgeCollection({
  title,
  playerId,
  badges,
  achievementMap,
  sharedKeys,
  locale,
}: {
  title: string;
  playerId: number;
  badges: readonly BadgeDefinition[];
  achievementMap: Map<string, AchievementRow[]>;
  sharedKeys: Set<string>;
  locale: AppLocale;
}) {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <section className="rounded-[24px] border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.17em] text-slate-400">
            {t("badges.badges")}
          </div>
          <Link
            href={`/badges?player=${playerId}`}
            className="mt-1 block text-sm font-black text-slate-950 underline decoration-slate-200 underline-offset-4 hover:decoration-slate-500 sm:text-base"
          >
            {title}
          </Link>
        </div>
        <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">
          {badges.length}
        </div>
      </div>

      {badges.length > 0 ? (
        <div className="mt-4 space-y-2">
          {badges.map((badge) => {
            const count = achievementMap.get(badge.key)?.length ?? 0;
            const shared = sharedKeys.has(badge.key);

            return (
              <div
                key={badge.key}
                className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-3 py-2.5"
              >
                <AchievementBadgeVisual badgeKey={badge.key} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-sm font-extrabold text-slate-900">{badge.title}</div>
                    {shared ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.08em] text-emerald-700">
                        {t("badges.shared")}
                      </span>
                    ) : null}
                    {count > 1 ? (
                      <span className="text-[10px] font-bold text-slate-400">{count}×</span>
                    ) : null}
                  </div>
                  <div className="mt-0.5 text-xs leading-5 text-slate-500">{badge.description}</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500">{t("badges.noneUnlocked")}</p>
      )}
    </section>
  );
}

async function setFeaturedBadgeAction(formData: FormData) {
  "use server";

  const { clubId, player } = await requireClub();
  if (!player) redirect("/badges");

  const badgeKey = String(formData.get("badge_key") ?? "").trim();
  const badgeDefinition = getBadgeDefinition(badgeKey);
  if (!badgeDefinition) throw new Error("Unbekanntes Badge.");

  const supabase = createAdminClient();
  const billingAccess = await getClubBillingAccess(supabase, clubId);
  if (!billingAccess.isPro && badgeDefinition.scope === "career") {
    throw new Error("Karriere-Badges sind eine PRO-Funktion.");
  }
  const { data: achievement, error: achievementError } = await supabase
    .from("player_achievements")
    .select("id")
    .eq("club_id", clubId)
    .eq("player_id", player.id)
    .eq("badge_key", badgeKey)
    .limit(1)
    .maybeSingle<{ id: string }>();

  if (achievementError) {
    throw new Error(`Badge konnte nicht geprüft werden: ${achievementError.message}`);
  }
  if (!achievement) throw new Error("Dieses Badge hast du noch nicht freigeschaltet.");

  const { error: updateError } = await supabase
    .from("players")
    .update({ selected_badge_key: badgeKey })
    .eq("club_id", clubId)
    .eq("id", player.id);

  if (updateError) {
    throw new Error(`Badge konnte nicht ausgewählt werden: ${updateError.message}`);
  }

  revalidatePath("/badges");
  revalidatePath("/profile");
  revalidatePath("/stats");
}

async function clearFeaturedBadgeAction() {
  "use server";

  const { clubId, player } = await requireClub();
  if (!player) redirect("/badges");

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("players")
    .update({ selected_badge_key: null })
    .eq("club_id", clubId)
    .eq("id", player.id);

  if (error) {
    throw new Error(`Badge-Auswahl konnte nicht entfernt werden: ${error.message}`);
  }

  revalidatePath("/badges");
  revalidatePath("/profile");
  revalidatePath("/stats");
}

export default async function BadgesPageV3({ searchParams }: PageProps) {
  const { locale, t } = await getServerI18n();
  const params = (await searchParams) ?? {};
  const { clubId, player, supportViewPlayer, isSupportView } = await requireClub();
  const viewPlayer = player ?? supportViewPlayer;
  const flags = await getFeatureFlagsForClub(clubId);

  if (!flags.hall_of_fame_badges) {
    return (
      <main className="min-h-screen bg-neutral-100">
        <section className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-4 sm:px-6">
          <PageHero
            eyebrow={t("badges.badges")}
            title="Hall of Fame"
            description={t("badges.featureDisabled")}
            backLabel={t("badges.back")}
            backHref="/stats"
            compact
          />
        </section>
      </main>
    );
  }

  await syncClubAchievements(clubId);
  const seasonBadgesEnabled = !!(await getSeasonBadgeStart(clubId));
  const supabase = createAdminClient();
  const billingAccess = await getClubBillingAccess(supabase, clubId);

  const [
    { data: clubData, error: clubError },
    { data: playersData, error: playersError },
    { data: achievementsData, error: achievementsError },
  ] = await Promise.all([
    supabase
      .from("clubs")
      .select("display_name, primary_color")
      .eq("id", clubId)
      .maybeSingle<ClubRow>(),
    supabase
      .from("players")
      .select("id, name, first_name, last_name, nickname, is_guest, selected_badge_key, birth_date, jersey_number, photo_path, photo_position_x, photo_position_y, photo_zoom, preferred_position")
      .eq("club_id", clubId)
      .order("first_name", { ascending: true }),
    fetchAllPages((from, to) => supabase
      .from("player_achievements")
      .select("player_id, badge_key, season_id, season_ref, earned_at")
      .eq("club_id", clubId)
      .order("earned_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to)),
  ]);

  if (clubError) throw new Error(`Club konnte nicht geladen werden: ${clubError.message}`);
  if (playersError) throw new Error(`Spieler konnten nicht geladen werden: ${playersError.message}`);
  if (achievementsError) throw new Error(`Badges konnten nicht geladen werden: ${achievementsError.message}`);

  const players = ((playersData ?? []) as PlayerRow[]).filter((item) => item.is_guest !== true);
  const achievements = (achievementsData ?? []) as AchievementRow[];
  const ownPlayer = players.find((item) => item.id === viewPlayer?.id) ?? null;

  if (!ownPlayer) {
    return (
      <main className="min-h-screen bg-neutral-100">
        <section className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-4 sm:px-6">
          <PageHero
            eyebrow={t("badges.badges")}
            title="Hall of Fame"
            description={t("badges.noProfile")}
            primaryColorKey={clubData?.primary_color}
            backLabel={t("badges.backStats")}
            backHref="/stats"
            compact
          />
        </section>
      </main>
    );
  }

  const useNicknames = flags.use_nicknames;
  const requestedPlayerId = parsePlayerId(params.player);
  const displayPlayer =
    players.find((candidate) => candidate.id === requestedPlayerId) ?? ownPlayer;
  const { data: badgeSeasons } = await supabase.from("seasons").select("id,start_date,end_date").eq("club_id", clubId);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const activeBadgeSeason = (badgeSeasons ?? []).filter(s => s.start_date && s.end_date && s.start_date <= today && s.end_date >= today).sort((a,b) => String(b.start_date).localeCompare(String(a.start_date)))[0];
  const seasonYears = new Map<number,string|null>((badgeSeasons ?? []).map(s => [Number(s.id),getSeasonYearLabel(s.start_date,s.end_date)]));
  const seasonHistory = await loadSeasonPlacementHistory(supabase, clubId, players, displayPlayer.id).catch(error=>{console.error("Season placement history unavailable",error);return null;});
  const seasonPodiums = seasonHistory?.flatMap(award=>award.ended&&award.place!==null?[{...award,place:award.place}]:[])??null;
  const isOwnHall = displayPlayer.id === ownPlayer.id;
  const [{ data: beerSettings }, { data: confirmedBeers }] = await Promise.all([
    supabase.from("club_settings").select("beerkasse_enabled").eq("club_id", clubId).maybeSingle(),
    supabase.from("beer_consumptions").select("player_id,quantity").eq("club_id", clubId).eq("payment_status", "paid").is("cancelled_at", null).gte("created_at", "2026-10-01T00:00:00+02:00"),
  ]);
  const beerCounts = new Map<number, number>();
  for (const entry of confirmedBeers ?? []) {
    beerCounts.set(entry.player_id, (beerCounts.get(entry.player_id) ?? 0) + Number(entry.quantity ?? 0));
  }
  const myBeerCount = beerCounts.get(displayPlayer.id) ?? 0;
  const beerRank = [...beerCounts.entries()].filter(([id]) => players.some(p => p.id === id)).sort((a, b) => b[1] - a[1]).findIndex(([id]) => id === displayPlayer.id) + 1;

  const achievementsByPlayer = new Map<number, AchievementRow[]>();
  for (const achievement of achievements) {
    if (!billingAccess.isPro && achievement.season_ref !== "career" && (!activeBadgeSeason || achievement.season_id !== Number(activeBadgeSeason.id))) continue;
    const rows = achievementsByPlayer.get(achievement.player_id) ?? [];
    rows.push(achievement);
    achievementsByPlayer.set(achievement.player_id, rows);
  }

  const displayAchievements = achievementsByPlayer.get(displayPlayer.id) ?? [];
  const displayAchievementMap = getAchievementMap(displayAchievements);
  const allEarnedBadges = getEarnedDefinitions(displayAchievements).map(
    (badge) => getLocalizedBadgeDefinition(badge.key, locale) ?? badge,
  );
  const earnedBadges = billingAccess.isPro
    ? allEarnedBadges
    : allEarnedBadges.filter((badge) => badge.scope === "season");
  const lockedCareerBadges = billingAccess.isPro
    ? []
    : allEarnedBadges.filter((badge) => badge.scope === "career");
  const openBadges = getOpenDefinitions(displayAchievements.filter(a=>a.season_ref==="career"||a.season_id===activeBadgeSeason?.id), seasonBadgesEnabled).map(
    (badge) => getLocalizedBadgeDefinition(badge.key, locale) ?? badge,
  );
  const displayName = getPlayerDisplayName(displayPlayer, { useNicknames });
  const selectedBadgeCandidate = displayPlayer.selected_badge_key
    ? getLocalizedBadgeDefinition(displayPlayer.selected_badge_key, locale)
    : null;
  const selectedBadge =
    !billingAccess.isPro && (selectedBadgeCandidate?.scope === "career" || (selectedBadgeCandidate?.scope === "season" && !displayAchievementMap.has(selectedBadgeCandidate.key)))
      ? null
      : selectedBadgeCandidate;

  const explicitCompareId = parsePlayerId(params.compare);
  const defaultCompareId = isOwnHall ? null : displayPlayer.id;
  const comparePlayerId = explicitCompareId ?? defaultCompareId;
  const comparePlayer =
    players.find(
      (candidate) => candidate.id === comparePlayerId && candidate.id !== ownPlayer.id,
    ) ?? null;
  const compareName = comparePlayer
    ? getPlayerDisplayName(comparePlayer, { useNicknames })
    : null;

  const ownAchievements = achievementsByPlayer.get(ownPlayer.id) ?? [];
  const ownEarnedBadges = getEarnedDefinitions(ownAchievements).map(
    (badge) => getLocalizedBadgeDefinition(badge.key, locale) ?? badge,
  );
  const ownAchievementMap = getAchievementMap(ownAchievements);
  const compareAchievements = comparePlayer
    ? achievementsByPlayer.get(comparePlayer.id) ?? []
    : [];
  const compareEarnedBadges = comparePlayer
    ? getEarnedDefinitions(compareAchievements).map(
        (badge) => getLocalizedBadgeDefinition(badge.key, locale) ?? badge,
      )
    : [];
  const compareAchievementMap = getAchievementMap(compareAchievements);

  const sharedKeys = new Set(
    ownEarnedBadges
      .map((badge) => badge.key)
      .filter((key) => compareEarnedBadges.some((badge) => badge.key === key)),
  );

  const statsPlayerIds = [ownPlayer.id, comparePlayer?.id]
    .filter((value): value is number => value != null);
  const statsByPlayer = await loadCareerStatsForPlayers(clubId, statsPlayerIds);
  const ownStats = statsByPlayer.get(ownPlayer.id) ?? emptyCareerStats();
  const compareStats = comparePlayer
    ? statsByPlayer.get(comparePlayer.id) ?? emptyCareerStats()
    : emptyCareerStats();

  const comparisonOptions = players
    .filter((candidate) => candidate.id !== ownPlayer.id)
    .sort((a, b) =>
      getPlayerDisplayName(a, { useNicknames }).localeCompare(
        getPlayerDisplayName(b, { useNicknames }),
        locale === "de" ? "de" : "en",
      ),
    );

  return (
    <main className="min-h-screen bg-neutral-100 pb-24">
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8">
        <PageHero
          eyebrow={t("badges.badges")}
          title={isOwnHall ? t("badges.myHall") : `${displayName} · Hall of Fame`}
          description={
            isOwnHall
              ? t("badges.myDescription")
              : t("badges.playerDescription", { name: displayName })
          }
          primaryColorKey={clubData?.primary_color}
          backLabel={isOwnHall ? t("badges.backStats") : t("badges.myHall")}
          backHref={isOwnHall ? "/stats" : "/badges"}
          topRightSlot={
            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-white/90">
              {billingAccess.isPro ? `${allEarnedBadges.length}/${getClubBadgeDefinitions(seasonBadgesEnabled).length}` : `${earnedBadges.length} Saison · PRO Karriere`}
            </span>
          }
          compact
        />

        <section className="overflow-hidden rounded-[26px] border border-stone-300 bg-[#f6f0d8] shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-300 bg-white/50 px-4 py-3">
            <div><div className="text-[9px] font-black uppercase tracking-[.22em] text-slate-500">strikr · digital</div><div className="text-lg font-black">{t("playerCard.title")}</div></div>
            <div className="text-right font-mono text-[9px] text-slate-500">{t("playerCard.cardNo")}<br/><b className="text-slate-800">STR-{String(displayPlayer.id).padStart(5,"0")}</b></div>
          </div>
          <div className="grid grid-cols-[88px_1fr] gap-4 p-4 sm:grid-cols-[110px_1fr]">
            <div className="aspect-[4/5] overflow-hidden border-2 border-white bg-stone-200 shadow-sm">
              {displayPlayer.photo_path ? <Image src={supabase.storage.from("player-photos").getPublicUrl(displayPlayer.photo_path).data.publicUrl} alt={displayName} width={220} height={275} unoptimized className="h-full w-full object-cover" style={{objectPosition:`${displayPlayer.photo_position_x??50}% ${displayPlayer.photo_position_y??50}%`,transform:`scale(${Number(displayPlayer.photo_zoom??1)})`,transformOrigin:`${displayPlayer.photo_position_x??50}% ${displayPlayer.photo_position_y??50}%`}}/> : <div className="flex h-full items-center justify-center text-3xl font-black text-stone-400">{displayName[0]}</div>}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xl font-black">{displayName}</div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div><span className="block text-[9px] uppercase text-slate-400">{t("playerCard.born")}</span><b>{displayPlayer.birth_date?new Date(`${displayPlayer.birth_date}T12:00:00`).toLocaleDateString(locale==="de"?"de-DE":"en-GB"):"—"}</b></div>
                <div><span className="block text-[9px] uppercase text-slate-400">{t("playerCard.jerseyNo")}</span><b>{displayPlayer.jersey_number||"—"}</b></div>
                <div><span className="block text-[9px] uppercase text-slate-400">{t("playerCard.position")}</span><b>{displayPlayer.preferred_position==="goalkeeper"?t("playerCard.goalkeeper"):displayPlayer.preferred_position==="defense"?t("playerCard.defense"):displayPlayer.preferred_position==="attack"?t("playerCard.attack"):"—"}</b></div>
                <div><span className="block text-[9px] uppercase text-slate-400">{t("playerCard.club")}</span><b className="line-clamp-1">{clubData?.display_name||"strikr Club"}</b></div>
              </div>
            </div>
          </div>
          <div className="border-t border-stone-300 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[.12em] text-slate-500">Spielerpass · Hall of Fame</div>
        </section>

        <section className="rounded-[26px] border border-slate-700 bg-slate-950 p-4 text-white shadow-sm sm:p-5">
          <div className="flex items-center gap-2"><Trophy className="h-5 w-5 text-amber-300"/><h2 className="text-lg font-black">Saisonpokale</h2></div>
          <p className="mt-1 text-xs text-slate-400">Gold, Silber und Bronze aus abgelaufenen Saisons · nach der Abschlusstabelle.</p>
          {seasonPodiums===null?<p className="mt-3 text-sm text-slate-300">Saisonpokale konnten gerade nicht geladen werden.</p>:seasonPodiums.length===0?<p className="mt-3 text-sm text-slate-300">Noch kein Saisonpokal. Hier ist Platz für deine nächsten Erfolge.</p>:<div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{seasonPodiums.map(award=><article key={award.seasonId} className="overflow-hidden rounded-2xl border bg-[#080f1c] p-2 text-center" style={{borderColor:podiumStyles[award.place].color+"55"}}><Image src={`/awards/season-podium-${award.place}.png`} alt={`${podiumStyles[award.place].label} · ${award.seasonName}`} width={640} height={640} className="mx-auto aspect-square w-full max-w-[180px] rounded-xl object-contain"/><p className="mt-2 text-sm font-black" style={{color:podiumStyles[award.place].color}}>Platz {award.place} · {podiumStyles[award.place].label}</p><p className="text-xs font-bold">{award.year?`Saison ${award.year}`:award.seasonName}</p><p className="mt-1 text-[11px] text-slate-400">{award.wins} Siege · {award.sessions} Einsätze{award.shared?" · geteilt":""}</p></article>)}</div>}
        </section>

        <section className="rounded-[26px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-lg font-black text-slate-950">{isOwnHall?"Meine Saisonhistorie":"Saisonhistorie"}</h2>
          <p className="mt-1 text-xs text-slate-500">Alle Saisons mit mindestens einem gewerteten Trainingseinsatz.</p>
          {seasonHistory===null?<p className="mt-3 text-sm text-slate-500">Saisonhistorie konnte gerade nicht geladen werden.</p>:seasonHistory.length===0?<p className="mt-3 text-sm text-slate-500">Noch keine Saisonteilnahme erfasst.</p>:<>
            <div className="mt-4 grid grid-cols-2 gap-2"><div className="rounded-xl bg-slate-100 p-3"><p className="text-xs font-semibold text-slate-500">Teilgenommene Saisons</p><p className="text-2xl font-black text-slate-950">{seasonHistory.length}</p></div><div className="rounded-xl bg-slate-100 p-3"><p className="text-xs font-semibold text-slate-500">Beste Endplatzierung</p><p className="text-2xl font-black text-slate-950">{seasonHistory.some(s=>s.ended)?`#${Math.min(...seasonHistory.filter(s=>s.ended).map(s=>s.rank))}`:"–"}</p></div></div>
            <div className="mt-3 divide-y divide-slate-100">{seasonHistory.map(s=><div key={s.seasonId} className="flex items-center gap-3 py-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-lg font-black" style={{color:s.ended&&s.place!==null?podiumStyles[s.place].color:"#e2e8f0"}}>#{s.rank}</div><div className="min-w-0 flex-1"><p className="text-sm font-black text-slate-950">{s.seasonName}{s.year&&!s.seasonName.includes(s.year)?` · ${s.year}`:""}</p><p className="mt-0.5 text-xs text-slate-500">{s.wins} Siege · {s.sessions} Einsätze · {s.playerCount} Spieler{s.shared?" · geteilter Platz":""}</p></div><span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">{s.ended?"Beendet":"Zwischenstand"}</span></div>)}</div>
          </>}
        </section>

        {beerSettings?.beerkasse_enabled === true ? (
          <section className="rounded-[26px] border border-amber-200 bg-amber-50 p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div><p className="text-[10px] font-black uppercase tracking-widest text-amber-700">🍺 Bierkasse</p><h2 className="mt-1 text-lg font-black text-slate-950">Persönliche Bierstatistik</h2></div>
              <Link href="/mannschaftskasse/bier-rangliste" className="text-xs font-black text-amber-900">Rangliste →</Link>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white p-3"><p className="text-xs font-semibold text-slate-500">Bestätigte Biere</p><p className="mt-1 text-2xl font-black text-slate-950">{myBeerCount} 🍺</p></div>
              <div className="rounded-xl bg-white p-3"><p className="text-xs font-semibold text-slate-500">Platzierung</p><p className="mt-1 text-2xl font-black text-slate-950">{beerRank > 0 ? `#${beerRank}` : "—"}</p></div>
            </div>
          </section>
        ) : null}

        <section className="relative overflow-hidden rounded-[32px] bg-slate-950 p-5 text-white shadow-[0_28px_70px_rgba(15,23,42,0.24)] sm:p-6">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-400/[0.08] blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-1/3 h-36 w-1/2 bg-amber-400/[0.045] blur-3xl" />

          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-white/40">
                <ShieldCheck className="h-4 w-4" />
                {displayName}
              </div>
              <h2 className="mt-2 text-2xl font-black tracking-[-0.04em] sm:text-3xl">
                {isOwnHall ? t("badges.myTrophyCase") : t("badges.trophyCase")}
              </h2>
              <p className="mt-2 text-sm font-medium text-white/55">
                {t("badges.unlockedSummary", {
                  count: earnedBadges.length,
                  career: countByScope(earnedBadges, "career"),
                  season: countByScope(earnedBadges, "season"),
                })}
              </p>
            </div>

            <div className="flex min-w-[210px] items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3">
              {selectedBadge ? (
                <AchievementBadgeVisual badgeKey={selectedBadge.key} size="lg" seasonYear={selectedBadge.scope === "season" ? seasonYears.get(displayAchievementMap.get(selectedBadge.key)?.[0]?.season_id ?? -1) ?? null : null}/>
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white/40">
                  <Star className="h-4 w-4" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-black uppercase tracking-[0.15em] text-white/35">
                  {t("badges.currentTitle")}
                </div>
                <div className="mt-0.5 truncate text-sm font-extrabold">
                  {selectedBadge?.title ?? t("badges.noTitle")}
                </div>
                {isOwnHall && selectedBadge && !isSupportView ? (
                  <form action={clearFeaturedBadgeAction} className="mt-1">
                    <button type="submit" className="text-[10px] font-bold text-white/40 underline underline-offset-4 hover:text-white">
                      {t("badges.remove")}
                    </button>
                  </form>
                ) : null}
              </div>
            </div>
          </div>

          {earnedBadges.length > 0 ? (
            <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {earnedBadges.map((badge) => (
                <TrophyCard
                  key={badge.key}
                  badge={badge}
                  achievementRows={displayAchievementMap.get(badge.key) ?? []}
                  seasonYears={seasonYears}
                  selected={displayPlayer.selected_badge_key === badge.key}
                  canSelect={isOwnHall && !isSupportView}
                  locale={locale}
                />
              ))}
            </div>
          ) : (
            <div className="relative mt-6 rounded-[24px] border border-dashed border-white/15 bg-white/[0.04] p-6 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-white/40" />
              <div className="mt-3 text-sm font-extrabold">{t("badges.emptyCase")}</div>
            </div>
          )}
          {!billingAccess.isPro && lockedCareerBadges.length > 0 ? (
            <div className="relative mt-4 rounded-[22px] border border-white/10 bg-white/[0.055] p-4">
              <div className="text-xs font-black uppercase tracking-[0.14em] text-amber-300">🔒 Karriere-Badges · PRO</div>
              <p className="mt-1 text-sm text-white/60">
                {lockedCareerBadges.length} bereits erreichte Karriere-Auszeichnung{lockedCareerBadges.length === 1 ? "" : "en"} werden mit PRO freigeschaltet.
              </p>
            </div>
          ) : null}
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                {t("badges.nextGoals")}
              </div>
              <h2 className="mt-2 text-xl font-black tracking-tight text-slate-950">
                {t("badges.whatNext")}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {t("badges.lockedHint")}
              </p>
            </div>
            <div className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600">
              {t("badges.open", { count: openBadges.length })}
            </div>
          </div>

          {openBadges.length > 0 ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {openBadges.map((badge) => (
                <LockedBadgeCard key={badge.key} badge={badge} locale={locale} />
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
              {t("badges.allCollected")}
            </div>
          )}
        </section>

        <details
          className="group rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
          open={Boolean(comparePlayer)}
        >
          <summary className="cursor-pointer list-none">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                  <Scale className="h-4 w-4" />
                  {t("badges.compare")}
                </div>
                <h2 className="mt-2 text-xl font-black tracking-tight text-slate-950">
                  {t("badges.compareTitle")}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {t("badges.compareHint")}
                </p>
              </div>
              <ChevronDown className="h-5 w-5 text-slate-400 transition group-open:rotate-180" />
            </div>
          </summary>

          <div className="mt-5 border-t border-slate-100 pt-5">
            <form method="get" action="/badges" className="flex flex-col gap-3 sm:flex-row sm:items-end">
              {isOwnHall ? null : <input type="hidden" name="player" value={displayPlayer.id} />}
              <label className="min-w-0 flex-1">
                <span className="mb-2 block text-xs font-bold text-slate-600">{t("badges.selectPlayer")}</span>
                <select
                  name="compare"
                  defaultValue={comparePlayer?.id ?? ""}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-slate-400"
                >
                  <option value="">{t("badges.pleaseSelect")}</option>
                  {comparisonOptions.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {getPlayerDisplayName(candidate, { useNicknames })}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                className="rounded-2xl bg-slate-950 px-5 py-3 text-sm font-black text-white transition hover:bg-slate-800"
              >
                {t("badges.compareButton")}
              </button>
            </form>

            {comparePlayer && compareName ? (
              <div className="mt-6 space-y-4">
                <section className="overflow-hidden rounded-[28px] bg-slate-950 p-4 text-white shadow-[0_22px_52px_rgba(15,23,42,0.2)] sm:p-5">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-1">
                    <div className="min-w-0">
                      <div className="text-[9px] font-black uppercase tracking-[0.15em] text-white/35">{t("badges.you")}</div>
                      <Link
                        href={`/badges?player=${ownPlayer.id}`}
                        className="mt-1 block max-w-[118px] whitespace-normal break-words text-[10px] font-black leading-[1.15] text-white underline decoration-white/15 underline-offset-4 hover:decoration-white/60 sm:max-w-[150px] sm:text-xs"
                      >
                        {getPlayerDisplayName(ownPlayer, { useNicknames })}
                      </Link>
                    </div>

                    <div className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.16em] text-white/40">
                      vs
                    </div>

                    <div className="min-w-0 text-right">
                      <div className="text-[9px] font-black uppercase tracking-[0.15em] text-white/35">{t("badges.compare")}</div>
                      <Link
                        href={`/badges?player=${comparePlayer.id}`}
                        className="mt-1 block max-w-[118px] whitespace-normal break-words text-[10px] font-black leading-[1.15] text-white underline decoration-white/15 underline-offset-4 hover:decoration-white/60 sm:max-w-[150px] sm:text-xs"
                      >
                        {compareName}
                      </Link>
                    </div>
                  </div>

                  <div className="mt-4 divide-y divide-white/10 overflow-hidden rounded-[22px] border border-white/10 bg-white/[0.045]">
                    <ComparisonMetricRow
                      label={t("badges.appearances")}
                      leftValue={String(ownStats.appearances)}
                      rightValue={String(compareStats.appearances)}
                    />
                    <ComparisonMetricRow
                      label={t("badges.wins")}
                      leftValue={String(ownStats.wins)}
                      rightValue={String(compareStats.wins)}
                    />
                    <ComparisonMetricRow
                      label={t("badges.winRate")}
                      leftValue={billingAccess.isPro ? formatPercent(ownStats.winRate, locale) : "🔒 PRO"}
                      rightValue={billingAccess.isPro ? formatPercent(compareStats.winRate, locale) : "🔒 PRO"}
                    />
                    <ComparisonMetricRow
                      label={t("badges.badges")}
                      leftValue={billingAccess.isPro ? String(ownEarnedBadges.length) : "🔒 PRO"}
                      rightValue={billingAccess.isPro ? String(compareEarnedBadges.length) : "🔒 PRO"}
                    />
                  </div>
                </section>

                {billingAccess.isPro ? (
                  <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
                  <PlayerBadgeCollection
                    title={getPlayerDisplayName(ownPlayer, { useNicknames })}
                    playerId={ownPlayer.id}
                    badges={ownEarnedBadges}
                    achievementMap={ownAchievementMap}
                    sharedKeys={sharedKeys}
                    locale={locale}
                  />
                  <PlayerBadgeCollection
                    title={compareName}
                    playerId={comparePlayer.id}
                    badges={compareEarnedBadges}
                    achievementMap={compareAchievementMap}
                    sharedKeys={sharedKeys}
                    locale={locale}
                  />
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-600">
                    🔒 Badge-Vergleich und gemeinsame Badges · PRO
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </details>
      </section>
    </main>
  );
}
