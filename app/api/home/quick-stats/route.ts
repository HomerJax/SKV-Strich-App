import { fetchAllPages, fetchAllByIds } from "@/lib/supabase/paginate";
import { NextResponse } from "next/server";
import { requireClub } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type SeasonRow = {
  id: number;
  start_date: string | null;
  end_date: string | null;
};

type ResultRow = {
  team_a_id: number | null;
  team_b_id: number | null;
  goals_team_a: number | null;
  goals_team_b: number | null;
};

function isDateWithinSeason(dateIso: string, season: SeasonRow) {
  if (!season.start_date || !season.end_date) return false;
  return dateIso >= season.start_date && dateIso <= season.end_date;
}

export async function GET() {
  const { clubId, player, supportViewPlayer, isSupportView } = await requireClub();
  const viewPlayer = player ?? supportViewPlayer;

  if (!viewPlayer) {
    return NextResponse.json({
      attendanceCount: 0,
      winRate: null,
      attendanceRank: null,
      badgeCount: 0,
    });
  }

  const supabase = isSupportView ? createAdminClient() : await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ data: seasonsData }, { data: clubPlayersData }] = await Promise.all([
    supabase
      .from("seasons")
      .select("id,start_date,end_date")
      .eq("club_id", clubId)
      .order("start_date", { ascending: false }),
    supabase.from("players").select("id").eq("club_id", clubId),
  ]);

  const seasons = (seasonsData ?? []) as SeasonRow[];
  const currentSeason =
    seasons.find((season) => isDateWithinSeason(today, season)) ??
    seasons[0] ??
    null;

  if (!currentSeason) {
    return NextResponse.json({
      attendanceCount: 0,
      winRate: null,
      attendanceRank: null,
      badgeCount: 0,
    });
  }

  const { data: sessionData, error: sessionError } = await fetchAllPages((from, to) => supabase
    .from("sessions")
    .select("id")
    .eq("club_id", clubId)
    .not("completed_at", "is", null)
    .eq("type", "training")
    .eq("season_id", currentSeason.id)
    .lte("date", today)
      .order("id", { ascending: true })
      .range(from, to));

  if (sessionError) return NextResponse.json({ error: "Statistics unavailable" }, { status: 500 });

  const sessionIds = (sessionData ?? [])
    .map((row) => Number(row.id))
    .filter((id) => Number.isFinite(id));

  if (sessionIds.length === 0) {
    return NextResponse.json({
      attendanceCount: 0,
      winRate: null,
      attendanceRank: null,
      badgeCount: 0,
    });
  }

  const clubPlayerIds = (clubPlayersData ?? [])
    .map((row) => Number(row.id))
    .filter((id) => Number.isFinite(id));

  const [
    { data: resultsData, error: resultsError },
    { data: attendanceData, error: attendanceError },
    { data: achievementsData, error: achievementsError },
  ] = await Promise.all([
    fetchAllByIds(sessionIds, (batchIds, from, to) => supabase
      .from("results")
      .select("team_a_id,team_b_id,goals_team_a,goals_team_b")
      .eq("club_id", clubId)
      .in("session_id", batchIds)
      .order("id", { ascending: true })
      .range(from, to)),
    clubPlayerIds.length
      ? fetchAllByIds(sessionIds, (batchIds, from, to) => supabase
          .from("stats_session_players")
          .select("player_id")
          .in("player_id", clubPlayerIds)
          .in("session_id", batchIds)
      .order("id", { ascending: true })
      .range(from, to))
      : Promise.resolve({ data: [] as { player_id: number }[], error: null }),
    fetchAllPages((from, to) => supabase
      .from("player_achievements")
      .select("badge_key")
      .eq("club_id", clubId)
      .eq("player_id", viewPlayer.id)
      .order("id", { ascending: true })
      .range(from, to)),
  ]);

  if (resultsError || attendanceError || achievementsError) return NextResponse.json({ error: "Statistics unavailable" }, { status: 500 });

  const results = (resultsData ?? []) as ResultRow[];
  const teamIds = Array.from(
    new Set(
      results.flatMap((result) =>
        [result.team_a_id, result.team_b_id].filter(
          (value): value is number => typeof value === "number" && Number.isFinite(value),
        ),
      ),
    ),
  );

  const { data: myTeamsData, error: teamsError } = teamIds.length
    ? await fetchAllByIds(teamIds, (batchIds, from, to) => supabase
        .from("team_players")
        .select("team_id")
        .eq("player_id", viewPlayer.id)
        .in("team_id", batchIds)
      .order("id", { ascending: true })
      .range(from, to))
    : { data: [] as { team_id: number }[], error: null };

  if (teamsError) return NextResponse.json({ error: "Statistics unavailable" }, { status: 500 });

  const myTeamIds = new Set(
    (myTeamsData ?? [])
      .map((row) => Number(row.team_id))
      .filter((id) => Number.isFinite(id)),
  );

  let wins = 0;
  let completed = 0;
  for (const result of results) {
    const isA = result.team_a_id !== null && myTeamIds.has(result.team_a_id);
    const isB = result.team_b_id !== null && myTeamIds.has(result.team_b_id);
    if (!isA && !isB) continue;
    if (
      typeof result.goals_team_a !== "number" ||
      typeof result.goals_team_b !== "number"
    ) {
      continue;
    }

    completed += 1;
    if (
      (isA && result.goals_team_a > result.goals_team_b) ||
      (isB && result.goals_team_b > result.goals_team_a)
    ) {
      wins += 1;
    }
  }

  const attendanceCounts = new Map<number, number>();
  for (const row of attendanceData ?? []) {
    const playerId = Number(row.player_id);
    attendanceCounts.set(playerId, (attendanceCounts.get(playerId) ?? 0) + 1);
  }

  const attendanceCount = attendanceCounts.get(viewPlayer.id) ?? 0;
  const attendanceRank =
    1 +
    clubPlayerIds.filter(
      (playerId) => (attendanceCounts.get(playerId) ?? 0) > attendanceCount,
    ).length;

  const badgeCount = new Set(
    (achievementsData ?? [])
      .map((row) => String(row.badge_key ?? "").trim())
      .filter(Boolean),
  ).size;

  return NextResponse.json(
    {
      attendanceCount,
      winRate: completed > 0 ? Math.round((wins / completed) * 100) : null,
      attendanceRank,
      badgeCount,
    },
    {
      headers: {
        "cache-control": "private, no-store",
      },
    },
  );
}
