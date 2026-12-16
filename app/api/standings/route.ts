import { fetchAllPages, fetchAllByIds } from "@/lib/supabase/paginate";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireClub } from "@/lib/auth/guards";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { addRanks } from "@/app/standings/standings-ui";
import { getServerI18n } from "@/lib/i18n/server";
import { buildWeeklyReport, type WeeklyWheelMoment, type WeeklyPenaltyMoment, type WeeklyBadgeMoment } from "@/lib/standings/weekly-report";
import { getLocalizedBadgeDefinition } from "@/lib/badges/catalog";
import { choosePenaltySpecial, isKistePenalty } from "@/lib/standings/weekly-penalty-special";
import { createAdminClient } from "@/lib/supabase/admin";
import { isWeeklyReportPilotClub } from "@/lib/standings/weekly-report-pilots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";


/** Return Berlin calendar date exactly seven calendar days before today. */
function getWeekCutoffDate() {
  const [year, month, day] = getTodayInBerlin().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - 7)).toISOString().slice(0, 10);
}


type Season = {
  id: number;
  name: string;
  start_date: string | null;
  end_date?: string | null;
};

type ClubSettings = {
  awards_started_at: string | null;
  badges_started_at: string | null;
};

type Session = {
  id: number;
  date: string;
  season_id: number | null;
  mvp_voting_finalized_at: string | null;
};

type StandingRow = {
  player_id: number;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  nickname?: string | null;
  wins: number;
  sessions: number;
  mvps: number;
  currentWinStreak: number;
  currentLossStreak: number;
  currentAttendanceStreak: number;
  photoUrl?: string | null;
};

type RankRow = StandingRow & {
  rank: number;
  deltaRank?: number | null;
};

type SessionPlayerRow = {
  session_id: number;
  player_id: number;
};

type PlayerStandingSourceRow = {
  id: number;
  name: string | null;
  first_name: string | null;
  last_name: string | null;
  nickname: string | null;
  photo_path: string | null;
  is_guest: boolean | null;
};

type ResultSourceRow = {
  session_id: number;
  goals_team_a: number | null;
  goals_team_b: number | null;
  team_a_id: number | null;
  team_b_id: number | null;
};

type TeamPlayerRow = {
  team_id: number;
  player_id: number;
};

type MvpVoteRow = {
  session_id: number;
  voted_player_id: number;
};

function getTodayInBerlin() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function fetchSessions(
  clubId: string,
  seasonIdOrAll: string,
  supabase: Awaited<ReturnType<typeof createClient>>
) {
  let query = supabase
    .from("sessions")
    .select("id, date, season_id, mvp_voting_finalized_at")
    .eq("club_id", clubId)
    .eq("type", "training")
    .not("completed_at", "is", null)
    .lte("date", getTodayInBerlin())
    .order("date", { ascending: true });

  if (seasonIdOrAll !== "all") {
    query = query.eq("season_id", Number(seasonIdOrAll));
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as Session[];
}

function buildPresentPlayersBySession(rows: SessionPlayerRow[]) {
  const presentBySession = new Map<number, Set<number>>();

  for (const row of rows) {
    if (!presentBySession.has(row.session_id)) {
      presentBySession.set(row.session_id, new Set<number>());
    }

    presentBySession.get(row.session_id)!.add(row.player_id);
  }

  return presentBySession;
}

function buildTeamPlayerSets(rows: TeamPlayerRow[]) {
  const playersByTeamSet = new Map<number, Set<number>>();

  for (const row of rows) {
    if (!playersByTeamSet.has(row.team_id)) {
      playersByTeamSet.set(row.team_id, new Set<number>());
    }

    playersByTeamSet.get(row.team_id)!.add(row.player_id);
  }

  return playersByTeamSet;
}

function buildDecidedResultMap(results: ResultSourceRow[]) {
  const winsBySession = new Map<
    number,
    {
      winsByTeam: Map<number, number>;
      teamIds: Set<number>;
    }
  >();

  for (const result of results) {
    const ga = result.goals_team_a;
    const gb = result.goals_team_b;

    if (
      ga == null ||
      gb == null ||
      result.team_a_id == null ||
      result.team_b_id == null
    ) {
      continue;
    }

    if (!winsBySession.has(result.session_id)) {
      winsBySession.set(result.session_id, {
        winsByTeam: new Map<number, number>(),
        teamIds: new Set<number>(),
      });
    }

    const aggregate = winsBySession.get(result.session_id)!;
    aggregate.teamIds.add(result.team_a_id);
    aggregate.teamIds.add(result.team_b_id);

    if (ga === gb) continue;

    const winnerId = ga > gb ? result.team_a_id : result.team_b_id;
    aggregate.winsByTeam.set(
      winnerId,
      (aggregate.winsByTeam.get(winnerId) ?? 0) + 1,
    );
  }

  const resultBySession = new Map<
    number,
    { winnerTeamId: number; loserTeamId: number }
  >();

  for (const [sessionId, aggregate] of winsBySession) {
    const teamIds = [...aggregate.teamIds];
    if (teamIds.length !== 2) continue;

    const [teamAId, teamBId] = teamIds;
    const winsA = aggregate.winsByTeam.get(teamAId) ?? 0;
    const winsB = aggregate.winsByTeam.get(teamBId) ?? 0;
    if (winsA === winsB) continue;

    resultBySession.set(sessionId, {
      winnerTeamId: winsA > winsB ? teamAId : teamBId,
      loserTeamId: winsA > winsB ? teamBId : teamAId,
    });
  }

  return resultBySession;
}

function computeCurrentTrainingStreaks({
  sessions,
  presentRows,
  results,
  teamPlayers,
  nonGuestPlayerIds,
}: {
  sessions: Session[];
  presentRows: SessionPlayerRow[];
  results: ResultSourceRow[];
  teamPlayers: TeamPlayerRow[];
  nonGuestPlayerIds: Set<number>;
}) {
  const presentBySession = buildPresentPlayersBySession(presentRows);
  const teamPlayerSets = buildTeamPlayerSets(teamPlayers);
  const resultBySession = buildDecidedResultMap(results);
  const sessionsDesc = [...sessions].sort((a, b) => b.date.localeCompare(a.date));

  const currentAttendanceStreak = new Map<number, number>();
  const currentWinStreak = new Map<number, number>();
  const currentLossStreak = new Map<number, number>();

  for (const playerId of nonGuestPlayerIds) {
    let attendanceStreak = 0;

    for (const session of sessionsDesc) {
      const present = presentBySession.get(session.id)?.has(playerId) === true;

      if (!present) {
        break;
      }

      attendanceStreak += 1;
    }

    currentAttendanceStreak.set(playerId, attendanceStreak);

    let winStreak = 0;

    for (const session of sessionsDesc) {
      const result = resultBySession.get(session.id);

      if (!result) {
        continue;
      }

      const present = presentBySession.get(session.id)?.has(playerId) === true;

      if (!present) {
        break;
      }

      const winnerPlayers = teamPlayerSets.get(result.winnerTeamId);

      if (winnerPlayers?.has(playerId)) {
        winStreak += 1;
        continue;
      }

      break;
    }

    currentWinStreak.set(playerId, winStreak);

    let lossStreak = 0;

    for (const session of sessionsDesc) {
      const result = resultBySession.get(session.id);

      if (!result) {
        continue;
      }

      const present = presentBySession.get(session.id)?.has(playerId) === true;

      if (!present) {
        break;
      }

      const loserPlayers = teamPlayerSets.get(result.loserTeamId);

      if (loserPlayers?.has(playerId)) {
        lossStreak += 1;
        continue;
      }

      break;
    }

    currentLossStreak.set(playerId, lossStreak);
  }

  return {
    currentAttendanceStreak,
    currentWinStreak,
    currentLossStreak,
  };
}

function buildMvpWinsMap(votes: MvpVoteRow[]) {
  const sessionVoteMap = new Map<number, Map<number, number>>();

  for (const vote of votes) {
    const sessionId = Number(vote.session_id);
    const playerId = Number(vote.voted_player_id);

    if (!Number.isFinite(sessionId) || !Number.isFinite(playerId)) {
      continue;
    }

    if (!sessionVoteMap.has(sessionId)) {
      sessionVoteMap.set(sessionId, new Map<number, number>());
    }

    const playerCounts = sessionVoteMap.get(sessionId)!;
    playerCounts.set(playerId, (playerCounts.get(playerId) ?? 0) + 1);
  }

  const mvpWinsMap = new Map<number, number>();

  for (const [, playerCounts] of sessionVoteMap) {
    let maxVotes = 0;

    for (const [, count] of playerCounts) {
      if (count > maxVotes) {
        maxVotes = count;
      }
    }

    if (maxVotes <= 0) {
      continue;
    }

    const winners = Array.from(playerCounts.entries())
      .filter(([, count]) => count === maxVotes)
      .map(([playerId]) => playerId);

    for (const playerId of winners) {
      mvpWinsMap.set(playerId, (mvpWinsMap.get(playerId) ?? 0) + 1);
    }
  }

  return mvpWinsMap;
}

async function computeStandings(
  clubId: string,
  sessions: Session[],
  supabase: Awaited<ReturnType<typeof createClient>>,
  awardsStartedAt: string | null = null
): Promise<StandingRow[]> {
  const sessionIds = sessions.map((session) => session.id);

  if (sessionIds.length === 0) {
    return [];
  }

  const finalizedSessionIds = sessions
    .filter((session) => session.mvp_voting_finalized_at !== null)
    .map((session) => session.id);

  const mvpVotesPromise =
    finalizedSessionIds.length > 0
      ? fetchAllByIds(finalizedSessionIds, (batchIds, from, to) => supabase
          .from("session_mvp_votes")
          .select("session_id, voted_player_id")
          .eq("club_id", clubId)
          .in("session_id", batchIds)
      .order("id", { ascending: true })
      .range(from, to))
      : Promise.resolve({ data: [] as MvpVoteRow[], error: null });

  const [
    { data: spData, error: spErr },
    { data: resultData, error: resultErr },
    { data: mvpVotesData, error: mvpVotesError },
  ] = await Promise.all([
    (async () => {
      const rows: SessionPlayerRow[] = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase
          .from("stats_session_players")
          .select("session_id, player_id")
          .in("session_id", sessionIds)
          .order("session_id", { ascending: true })
          .order("player_id", { ascending: true })
          .order("id", { ascending: true })
          .range(offset, offset + 499);
        if (error) return { data: null, error };
        rows.push(...((data ?? []) as SessionPlayerRow[]));
        if ((data ?? []).length < 500) return { data: rows, error: null };
      }
    })(),
    fetchAllByIds(sessionIds, (batchIds, from, to) => supabase
      .from("results")
      .select("session_id, goals_team_a, goals_team_b, team_a_id, team_b_id")
      .eq("club_id", clubId)
      .in("session_id", batchIds)
      .order("id", { ascending: true })
      .range(from, to)),
    mvpVotesPromise,
  ]);

  if (spErr) {
    throw new Error(spErr.message);
  }

  if (resultErr) {
    throw new Error(resultErr.message);
  }

  if (mvpVotesError) {
    throw new Error(mvpVotesError.message);
  }

  const presentRows = (spData ?? []) as SessionPlayerRow[];
  const results = (resultData ?? []) as ResultSourceRow[];
  const playerIds = Array.from(new Set(presentRows.map((row) => row.player_id)));
  const teamIds = Array.from(
    new Set(
      results
        .flatMap((result) => [result.team_a_id, result.team_b_id])
        .filter((value): value is number => typeof value === "number")
    )
  );

  const teamPlayersPromise =
    teamIds.length > 0
      ? (async () => {
          const rows: TeamPlayerRow[] = [];
          // Keep the IN filter short for long club histories, and page each batch.
          for (let start = 0; start < teamIds.length; start += 100) {
            for (let offset = 0; ; offset += 500) {
              const { data, error } = await supabase
                .from("team_players")
                .select("team_id, player_id")
                .in("team_id", teamIds.slice(start, start + 100))
                .order("team_id", { ascending: true })
                .order("player_id", { ascending: true })
                .range(offset, offset + 499);
              if (error) return { data: null, error };
              rows.push(...((data ?? []) as TeamPlayerRow[]));
              if ((data ?? []).length < 500) break;
            }
          }
          return { data: rows, error: null };
        })()
      : Promise.resolve({ data: [] as TeamPlayerRow[], error: null });

  const [
    { data: playerData, error: playerErr },
    { data: tpData, error: tpErr },
  ] = await Promise.all([
    supabase
      .from("players")
      .select("id, name, first_name, last_name, nickname, photo_path, is_guest")
      .eq("club_id", clubId)
      .in("id", playerIds.length > 0 ? playerIds : [-1]),
    teamPlayersPromise,
  ]);

  if (playerErr) {
    throw new Error(playerErr.message);
  }

  if (tpErr) {
    throw new Error(tpErr.message);
  }

  const typedPlayers = (playerData ?? []) as PlayerStandingSourceRow[];
  const teamPlayers = (tpData ?? []) as TeamPlayerRow[];
  const nonGuestPlayerIds = new Set<number>(
    typedPlayers
      .filter((player) => player.is_guest !== true)
      .map((player) => player.id)
  );

  const playersByTeam = new Map<number, number[]>();

  for (const teamPlayer of teamPlayers) {
    if (!playersByTeam.has(teamPlayer.team_id)) {
      playersByTeam.set(teamPlayer.team_id, []);
    }

    playersByTeam.get(teamPlayer.team_id)!.push(teamPlayer.player_id);
  }

  const playerById = new Map<
    number,
    {
      name: string | null;
      first_name: string | null;
      last_name: string | null;
      nickname: string | null;
      photo_path: string | null;
    }
  >();

  for (const player of typedPlayers) {
    if (player.is_guest === true) {
      continue;
    }

    playerById.set(player.id, {
      name: player.name,
      first_name: player.first_name,
      last_name: player.last_name,
      nickname: player.nickname,
      photo_path: player.photo_path,
    });
  }

  const sessionsCount = new Map<number, number>();

  for (const row of presentRows) {
    if (!nonGuestPlayerIds.has(row.player_id)) {
      continue;
    }

    sessionsCount.set(row.player_id, (sessionsCount.get(row.player_id) ?? 0) + 1);
  }

  const winsCount = new Map<number, number>();

  for (const result of results) {
    const ga = result.goals_team_a;
    const gb = result.goals_team_b;

    if (ga == null || gb == null || ga === gb) {
      continue;
    }

    const winnerTeamId = ga > gb ? result.team_a_id : result.team_b_id;

    if (!winnerTeamId) {
      continue;
    }

    const winnerPlayers = playersByTeam.get(winnerTeamId) ?? [];

    for (const playerId of winnerPlayers) {
      if (!nonGuestPlayerIds.has(playerId)) {
        continue;
      }

      winsCount.set(playerId, (winsCount.get(playerId) ?? 0) + 1);
    }
  }

  const awardSessions = awardsStartedAt
    ? sessions.filter((session) => session.date >= awardsStartedAt)
    : sessions;

  const awardSessionIds = new Set(awardSessions.map((session) => session.id));

  const streaks = computeCurrentTrainingStreaks({
    sessions: awardSessions,
    presentRows: awardsStartedAt
      ? presentRows.filter((row) => awardSessionIds.has(row.session_id))
      : presentRows,
    results: awardsStartedAt
      ? results.filter((result) => awardSessionIds.has(result.session_id))
      : results,
    teamPlayers,
    nonGuestPlayerIds,
  });

  const mvpWinsMap = buildMvpWinsMap((mvpVotesData ?? []) as MvpVoteRow[]);

  const allPlayers = Array.from(
    new Set([
      ...Array.from(sessionsCount.keys()),
      ...Array.from(winsCount.keys()),
      ...Array.from(mvpWinsMap.keys()),
    ])
  );

  return allPlayers.map((playerId) => {
    const player = playerById.get(playerId);

    return {
      player_id: playerId,
      name: player?.name ?? "Unbekannt",
      first_name: player?.first_name ?? null,
      last_name: player?.last_name ?? null,
      nickname: player?.nickname ?? null,
      photoUrl: isWeeklyReportPilotClub(clubId) && player?.photo_path
        ? supabase.storage.from("player-photos").getPublicUrl(player.photo_path).data.publicUrl
        : null,
      wins: winsCount.get(playerId) ?? 0,
      sessions: sessionsCount.get(playerId) ?? 0,
      mvps: mvpWinsMap.get(playerId) ?? 0,
      currentWinStreak: streaks.currentWinStreak.get(playerId) ?? 0,
      currentLossStreak: streaks.currentLossStreak.get(playerId) ?? 0,
      currentAttendanceStreak: streaks.currentAttendanceStreak.get(playerId) ?? 0,
    };
  });
}

function mergeWithPreviousRanks(
  currentRows: RankRow[],
  previousRows: RankRow[] | null
): RankRow[] {
  if (!previousRows) {
    return currentRows;
  }

  const prevRankByPlayerId = new Map<number, number>();

  for (const row of previousRows) {
    prevRankByPlayerId.set(row.player_id, row.rank);
  }

  return currentRows.map((row) => {
    const previousRank = prevRankByPlayerId.get(row.player_id);
    const deltaRank = previousRank == null ? null : previousRank - row.rank;

    return {
      ...row,
      deltaRank,
    };
  });
}

export async function GET(request: NextRequest) {
  const { t, locale } = await getServerI18n();
  try {
    const { clubId } = await requireClub();
    const supabase = await createClient();

    const [
      { data: seasonData, error: seasonError },
      billingAccess,
      { data: settingsData, error: settingsError },
    ] = await Promise.all([
      supabase
        .from("seasons")
        .select("id, name, start_date, end_date")
        .eq("club_id", clubId)
        .order("id", { ascending: false }),
      getClubBillingAccess(supabase, clubId),
      supabase
        .from("club_settings")
        .select("awards_started_at,badges_started_at")
        .eq("club_id", clubId)
        .maybeSingle<ClubSettings>(),
    ]);

    if (seasonError) {
      return NextResponse.json({ error: seasonError.message }, { status: 500 });
    }

    if (settingsError) {
      return NextResponse.json({ error: settingsError.message }, { status: 500 });
    }

    const seasons = (seasonData ?? []) as Season[];
    const requestedSeason = request.nextUrl.searchParams.get("season");
    const latestSeasonId = seasons.length > 0 ? String(seasons[0].id) : "all";
    const selected = billingAccess.isPro
      ? requestedSeason ?? latestSeasonId
      : latestSeasonId;
    const awardsStartedAt = settingsData?.awards_started_at ?? null;
    const awardsOfficial = Boolean(awardsStartedAt);
    const sessions = await fetchSessions(clubId, selected, supabase);

    if (sessions.length === 0) {
      return NextResponse.json({
        seasons,
        selected,
        awardsStartedAt,
        awardsOfficial,
        rows: [],
        isPro: billingAccess.isPro,
      });
    }

    const sessionIds = sessions.map((session) => session.id);
    const { data: movementResultData, error: movementResultError } =
      sessionIds.length > 0
        ? await fetchAllByIds(sessionIds, (batchIds, from, to) => supabase
            .from("results")
            .select("session_id")
            .eq("club_id", clubId)
            .in("session_id", batchIds)
      .order("id", { ascending: true })
      .range(from, to))
        : { data: [] as Array<{ session_id: number }>, error: null };

    if (movementResultError) {
      return NextResponse.json(
        { error: movementResultError.message },
        { status: 500 },
      );
    }

    const completedSessionIds = new Set(
      ((movementResultData ?? []) as Array<{ session_id: number }>).map(
        (row) => Number(row.session_id),
      ),
    );

    const latestCompletedSession =
      [...sessions]
        .reverse()
        .find((session) => completedSessionIds.has(session.id)) ?? null;

    const previousSessions = latestCompletedSession
      ? sessions.filter((session) => session.id !== latestCompletedSession.id)
      : null;

    // Pilot only: reconstruct standings from training dates before the rolling
    // seven-day window. Historic snapshots are not stored; later edits to
    // earlier results are reflected consistently in both calculations.
    const isWeeklyPilot = isWeeklyReportPilotClub(clubId);
    const cutoffDate = getWeekCutoffDate();
    const completedBeforeCutoff = sessions.some(
      (session) => session.date < cutoffDate && completedSessionIds.has(session.id),
    );
    const weeklyPreviousSessions = isWeeklyPilot && completedBeforeCutoff
      ? sessions.filter((session) => session.date < cutoffDate)
      : null;

    const [currentStandingRows, previousStandingRows, weeklyPreviousStandingRows] = await Promise.all([
      computeStandings(clubId, sessions, supabase, awardsStartedAt),
      !isWeeklyPilot && previousSessions
        ? computeStandings(clubId, previousSessions, supabase, awardsStartedAt)
        : Promise.resolve(null),
      weeklyPreviousSessions
        ? computeStandings(clubId, weeklyPreviousSessions, supabase, awardsStartedAt)
        : Promise.resolve(null),
    ]);

    const currentRows = addRanks(currentStandingRows) as RankRow[];
    const previousRows = previousStandingRows
      ? (addRanks(previousStandingRows) as RankRow[])
      : null;
    const weeklyPreviousRows = weeklyPreviousStandingRows
      ? (addRanks(weeklyPreviousStandingRows) as RankRow[])
      : null;
    // For pilot clubs, rank arrows and recaps must use the same comparison.
    const rows = mergeWithPreviousRanks(currentRows, isWeeklyPilot ? weeklyPreviousRows : previousRows);

    let weeklyReport = null;
    if (isWeeklyPilot) {
      const completedTrainings = sessions.filter(
        (session) => session.date >= cutoffDate && completedSessionIds.has(session.id),
      ).length;
      const selectedSeason = seasons.find((season) => String(season.id) === selected);
      const seasonEndDate = selectedSeason?.end_date ?? null;
      let upcomingTrainings: number | null = null;
      if (seasonEndDate && seasonEndDate >= getTodayInBerlin()) {
        const { data: plannedSessions, error: plannedError } = await supabase
          .from("sessions")
          .select("id,date")
          .eq("club_id", clubId)
          .eq("type", "training")
          .is("cancelled_at", null)
          .gte("date", getTodayInBerlin())
          .lte("date", seasonEndDate)
          .eq("season_id", Number(selected));
        if (!plannedError) {
          upcomingTrainings = (plannedSessions ?? []).filter(
            (planned) => !completedSessionIds.has(planned.id),
          ).length;
        }
      }

      // Find the latest real wheel result in the same rolling week.
      // Never treat wheel spins as payment/cancellation of the original penalty.
      // Exclude the two explicit demonstration penalty records (source_key=test:...).
      let wheelMoment: WeeklyWheelMoment | null = null;
      const { data: recentSpins, error: spinsError } = await supabase
        .from("penalty_wheel_spins")
        .select("player_id,penalty_id,outcome_label,outcome_detail,outcome_icon,spun_at")
        .eq("club_id", clubId)
        .gte("spun_at", cutoffDate + "T00:00:00Z")
        .order("spun_at", { ascending: false })
        .limit(12);
      if (!spinsError && recentSpins?.length) {
        const penaltyIds = [...new Set(recentSpins.map((spin) => spin.penalty_id))];
        const { data: linkedPenalties, error: linkedError } = await supabase
          .from("penalties")
          .select("id,source_key")
          .eq("club_id", clubId)
          .in("id", penaltyIds);
        if (!linkedError && linkedPenalties) {
          const genuinePenaltyIds = new Set(
            linkedPenalties
              .filter((entry) => !entry.source_key?.startsWith("test:"))
              .map((entry) => entry.id),
          );
          const spin = recentSpins.find(
            (item) => genuinePenaltyIds.has(item.penalty_id) && item.outcome_label?.trim(),
          );
          if (spin) {
            const row = currentRows.find((entry) => entry.player_id === spin.player_id);
            // Other active players can spin even when they have no standings yet.
            const { data: player } = !row
              ? await supabase.from("players")
                  .select("id,name,first_name,last_name,nickname,photo_path")
                  .eq("club_id", clubId).eq("id", spin.player_id).maybeSingle()
              : { data: null };
            const displayName = row
              ? ([row.first_name, row.last_name].filter(Boolean).join(" ").trim()
                || row.nickname || row.name)
              : (player?.nickname || [player?.first_name, player?.last_name]
                  .filter(Boolean).join(" ").trim() || player?.name);
            if (displayName) {
              wheelMoment = {
                playerId: spin.player_id,
                playerName: displayName,
                photoUrl: row?.photoUrl ?? (player?.photo_path
                  ? supabase.storage.from("player-photos").getPublicUrl(player.photo_path).data.publicUrl
                  : null),
                outcomeLabel: spin.outcome_label,
                outcomeDetail: spin.outcome_detail,
                outcomeIcon: spin.outcome_icon,
              };
            }
          }
        }
      }

      // A recorded penalty (not a rule/preset) is proof of a real Kabinenmoment.
      // The service client only reads this authenticated member's club and
      // never writes or modifies the penalty/payment.
      let penaltyMoment: WeeklyPenaltyMoment | null = null;
      const adminDb = createAdminClient();
      const { data: recentPenalties, error: penaltySpecialError } = await adminDb
        .from("penalties")
        .select("id,player_id,reason,type,value,source_key,created_at")
        .eq("club_id", clubId)
        .gte("created_at", cutoffDate + "T00:00:00Z")
        .order("created_at", { ascending: false })
        .limit(40);
      if (!penaltySpecialError && recentPenalties?.length) {
        // A missed penalty wins over birthday entries, then latest by creation.
        const special = choosePenaltySpecial(recentPenalties);
        if (special) {
          const row = currentRows.find((entry) => entry.player_id === special.player_id);
          const { data: player } = !row
            ? await adminDb.from("players")
                .select("id,name,first_name,last_name,nickname,photo_path")
                .eq("club_id", clubId).eq("id", special.player_id).maybeSingle()
            : { data: null };
          const displayName = row
            ? ([row.first_name, row.last_name].filter(Boolean).join(" ").trim()
              || row.nickname || row.name)
            : (player?.nickname || [player?.first_name, player?.last_name]
                .filter(Boolean).join(" ").trim() || player?.name);
          if (displayName) {
            penaltyMoment = {
              kind: special.specialKind,
              playerId: special.player_id,
              playerName: displayName,
              photoUrl: row?.photoUrl ?? (player?.photo_path
                ? supabase.storage.from("player-photos").getPublicUrl(player.photo_path).data.publicUrl
                : null),
              value: special.value || "Strafe eingetragen",
              isKiste: isKistePenalty(special),
            };
          }
        }
      }

      // Only persisted, newly earned achievements count as weekly awards.
      // Keep this section independent from the results/standings and never
      // invoke badge sync here: reading a recap must not unlock old badges.
      let badgeMoments: WeeklyBadgeMoment[] = [];
      if (settingsData?.badges_started_at) {
        const { data: badgeFlag, error: badgeFlagError } = await adminDb
          .from("club_feature_flags")
          .select("enabled")
          .eq("club_id", clubId)
          .eq("feature_key", "hall_of_fame_badges")
          .maybeSingle();
        if (!badgeFlagError && badgeFlag?.enabled === true) {
          // Query one extra UTC day to cover the Berlin midnight boundary
          // (DST included), then filter precisely by Berlin calendar dates.
          const badgeQueryStart = new Date(
            Date.parse(cutoffDate + "T00:00:00Z") - 86_400_000,
          ).toISOString();
          const { data: recentAwards, error: awardsError } = await adminDb
            .from("player_achievements")
            .select("player_id,badge_key,earned_at")
            .eq("club_id", clubId)
            .gte("earned_at", badgeQueryStart)
            .order("earned_at", { ascending: false })
            .limit(200);

          if (awardsError) {
            console.error("Weekly badges could not be loaded", awardsError.code);
          } else if (recentAwards?.length) {
            const berlinDate = (value: string) => new Intl.DateTimeFormat("en-CA", {
              timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
            }).format(new Date(value));
            const validAwards = recentAwards.flatMap((entry) => {
              const badge = getLocalizedBadgeDefinition(entry.badge_key, locale);
              if (!badge || !entry.earned_at) return [];
              const awardedDate = berlinDate(entry.earned_at);
              // Exclude the activation day's historical/backfilled awards.
              if (awardedDate < cutoffDate || awardedDate > getTodayInBerlin() ||
                  awardedDate <= settingsData.badges_started_at!) return [];
              return [{ ...entry, badgeTitle: badge.title }];
            });

            if (validAwards.length) {
              const ids = [...new Set(validAwards.map(entry => entry.player_id))];
              const { data: badgePlayers, error: playersError } = await adminDb
                .from("players")
                .select("id,name,first_name,last_name,nickname,photo_path")
                .eq("club_id", clubId)
                .in("id", ids);
              if (playersError) {
                console.error("Weekly badge players could not be loaded", playersError.code);
              } else {
                const byId = new Map((badgePlayers ?? []).map(player => [player.id, player]));
                badgeMoments = validAwards.flatMap((entry): WeeklyBadgeMoment[] => {
                  const player = byId.get(entry.player_id);
                  if (!player) return [];
                  const name = [player.first_name, player.last_name].filter(Boolean).join(" ").trim()
                    || player.nickname || player.name;
                  if (!name) return [];
                  return [{
                    playerId: player.id, playerName: name, badgeKey: entry.badge_key,
                    badgeTitle: entry.badgeTitle, earnedAt: entry.earned_at,
                    photoUrl: player.photo_path
                      ? supabase.storage.from("player-photos").getPublicUrl(player.photo_path).data.publicUrl
                      : null,
                  }];
                });
              }
            }
          }
        }
      }

      weeklyReport = buildWeeklyReport({
        current: currentRows,
        previous: weeklyPreviousRows ?? [],
        cutoffDate,
        completedTrainings,
        upcomingTrainings,
        seasonEndDate,
        wheelMoment,
        penaltyMoment,
        badgeMoments,
      });
    }

    return NextResponse.json({
      seasons,
      selected,
      awardsStartedAt,
      awardsOfficial,
      rows,
      ...(isWeeklyPilot ? { weeklyReport } : {}),
      isPro: billingAccess.isPro,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : t("standingsApi.loadFailed");

    return NextResponse.json({ error: message }, { status: 500 });
  }
}