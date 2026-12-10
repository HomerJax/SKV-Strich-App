import PersonalWinnerCard from "@/components/share/PersonalWinnerCard";
import { getPersonalWin } from "@/lib/share/personal-win";
import { getServerI18n } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import CancelSessionButton from "@/components/sessions/CancelSessionButton";
import CancelledSessionCard from "@/components/sessions/CancelledSessionCard";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireClub } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/auth/access";
import { getFeatureFlagsForClub } from "@/lib/feature-flags";
import HomePullToRefresh from "@/components/home/HomePullToRefresh";
import SessionDetailClient from "./SessionDetailClient";
import SessionDetailClientPilot from "./SessionDetailClientPilot";
import ConfirmPlayedTrainingButton from "./ConfirmPlayedTrainingButton";
import type { Player, SessionRow } from "./session-types";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { FREE_RSVP_DEADLINE_MINUTES } from "@/lib/billing/product-limits";
import { hasGuidedTrainingAssistant, STRIKR_TRAINING_WIZARD_CLUB_ID } from "@/lib/training-wizard-pilots";

export const dynamic = "force-dynamic";
export const revalidate = 0;


export const metadata = {
  title: "Session in strikr",
  description: "Training, Teams und Ergebnis in strikr ansehen.",
};

type ClubSettings = {
  use_strength: boolean;
  protected_player_id?: number | null;
  strength_default: number;
  use_categories: boolean;
  category_label: string | null;
  position_label: string | null;
  attack_label: string | null;
  defense_label: string | null;
  goalkeeper_label: string | null;
  use_nicknames?: boolean;
  use_field_view?: boolean;
  rsvp_deadline_minutes_before?: number | null;
  require_rsvp_reason_on_absence?: boolean | null;
};

const DEFAULT_CLUB_SETTINGS: ClubSettings = {
  use_strength: true,
  strength_default: 3,
  use_categories: true,
  category_label: "Kategorie",
  position_label: "Position",
  attack_label: "Mittelfeld/Vorne",
  defense_label: "Hinten",
  goalkeeper_label: "Torwart",
  use_nicknames: false,
  use_field_view: false,
  rsvp_deadline_minutes_before: FREE_RSVP_DEADLINE_MINUTES,
  require_rsvp_reason_on_absence: false,
};

type ClubRow = { id: string; primary_color: string | null; display_name: string | null; name: string | null };
type ResultRow = { id: number; game_no: number; team_a_id: number | null; team_b_id: number | null; goals_team_a: number | null; goals_team_b: number | null };
type TeamRow = { id: number; name: string };
type TeamPlayerRow = { team_id: number; player_id: number };
type SessionPlayerRow = { player_id: number };
type SessionRsvpRow = { player_id: number; status: "in" | "out"; reason: string | null };
type EventExclusionRow = { player_id: number };
type BalanceCategoryRow = { key: string; label: string; sort_order: number; is_active: boolean; is_strong: boolean };
type PageProps = { params: Promise<{ id: string }> };

export default async function SessionDetailPage({ params }: PageProps) {
  const resolvedParams = await params;
  const sessionId = Number(resolvedParams.id);
  const { clubId, membership, isPowerUser, player, isSupportView } = await requireClub();
  const supabase = await createClient();
  const mayReadIndividualStrength = isPowerUser || isAdminRole(membership.role);
  const playerQuery = mayReadIndividualStrength
    ? createAdminClient()
        .from("players")
        .select("id, name, first_name, last_name, nickname, photo_path, photo_position_x, photo_position_y, photo_zoom, is_active, age_group, category_key, balance_group, roster_role, preferred_position, strength, is_guest")
        .eq("club_id", clubId).order("name")
    : supabase
        .from("players")
        .select("id, name, first_name, last_name, nickname, photo_path, photo_position_x, photo_position_y, photo_zoom, is_active, age_group, category_key, balance_group, roster_role, preferred_position, is_guest")
        .eq("club_id", clubId).order("name");

  if (!Number.isFinite(sessionId)) redirect("/sessions");

  const [
    { data: trainingLeadRecord },
    featureFlags,
    billingAccess,
    { data: clubData, error: clubError },
    { data: settingsData, error: settingsError },
    { data: sessionData, error: sessionError },
    { data: playersData, error: playersError },
    { data: categoriesData, error: categoriesError },
    { data: sessionPlayersData, error: sessionPlayersError },
    { data: sessionRsvpsData, error: sessionRsvpsError },
    { data: eventExclusionsData, error: eventExclusionsError },
    { data: resultData, error: resultError },
    { data: teamsData, error: teamsError },
  ] = await Promise.all([
    player?.id
      ? supabase.from("players").select("can_lead_training").eq("id", player.id).eq("club_id", clubId).maybeSingle()
      : Promise.resolve({ data: null }),
    getFeatureFlagsForClub(clubId),
    getClubBillingAccess(supabase, clubId),
    supabase.from("clubs").select("id, primary_color, display_name, name").eq("id", clubId).maybeSingle<ClubRow>(),
    supabase
      .from("club_settings")
      .select("protected_player_id, use_strength, strength_default, use_categories, category_label, position_label, attack_label, defense_label, goalkeeper_label, rsvp_deadline_minutes_before, require_rsvp_reason_on_absence")
      .eq("club_id", clubId)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("sessions")
      .select("id, date, notes, type, winner_photo_path, event_kind, event_title, event_score_for, event_score_against, event_report, event_photo_path, start_time, rsvp_deadline_minutes_before, series_id, series_index, club_id, session_mode, tournament_team_count, tournament_match_minutes, tournament_winner_team_id, tournament_completed_at, completed_at, cancelled_at, cancellation_reason")
      .eq("id", sessionId)
      .eq("club_id", clubId)
      .single(),
    playerQuery,
    supabase
      .from("club_categories")
      .select("key, label, sort_order, is_active, is_strong")
      .eq("club_id", clubId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase.from("session_players").select("player_id").eq("session_id", sessionId),
    supabase.from("session_rsvps").select("player_id, status, reason").eq("session_id", sessionId).eq("club_id", clubId),
    supabase.from("session_event_exclusions").select("player_id").eq("session_id", sessionId).eq("club_id", clubId),
    supabase.from("results").select("id, game_no, team_a_id, team_b_id, goals_team_a, goals_team_b").eq("session_id", sessionId).order("game_no", { ascending: true }),
    supabase.from("teams").select("id, name").eq("session_id", sessionId).eq("club_id", clubId),
  ]);

  if (clubError) throw new Error(`Club konnte nicht geladen werden: ${clubError.message}`);
  if (settingsError) throw new Error(`Club-Settings konnten nicht geladen werden: ${settingsError.message}`);
  if (sessionError || !sessionData) redirect("/sessions");
  if (playersError) throw new Error(`Spieler konnten nicht geladen werden: ${playersError.message}`);
  if (categoriesError) throw new Error(`Kategorien konnten nicht geladen werden: ${categoriesError.message}`);
  if (sessionPlayersError) throw new Error(`Session-Spieler konnten nicht geladen werden: ${sessionPlayersError.message}`);
  if (sessionRsvpsError) throw new Error(`Rückmeldungen konnten nicht geladen werden: ${sessionRsvpsError.message}`);
  if (eventExclusionsError) throw new Error(`Event-Kader konnte nicht geladen werden: ${eventExclusionsError.message}`);
  if (resultError) throw new Error(`Ergebnis konnte nicht geladen werden: ${resultError.message}`);
  if (teamsError) throw new Error(`Teams konnten nicht geladen werden: ${teamsError.message}`);

  const canLeadTraining = trainingLeadRecord?.can_lead_training === true;
  const mvpVotingEnabled = featureFlags.session_mvp_voting === true;
  const useNicknames = featureFlags.use_nicknames === true;
  const useFieldView = featureFlags.use_field_view === true;
  const homeSessionRsvpEnabled = featureFlags.home_session_rsvp === true;
  const sessionTypesEnabled = featureFlags.session_types === true;
  const session = sessionData as SessionRow & { completed_at: string | null; cancelled_at: string | null; cancellation_reason: string | null };
  if (session.cancelled_at) {
    const {locale}=await getServerI18n();
    return <main className="mx-auto max-w-5xl px-4 py-6"><CancelledSessionCard id={sessionId} date={session.date} startTime={session.start_time} reason={session.cancellation_reason} locale={locale} detail/></main>;
  }

  const clubSettings: ClubSettings = {
    ...DEFAULT_CLUB_SETTINGS,
    ...((settingsData ?? {}) as Partial<ClubSettings>),
    use_nicknames: useNicknames,
    use_field_view: useFieldView,
  };

  const categoryLabelByKey = new Map(
    ((categoriesData ?? []) as BalanceCategoryRow[]).map((category) => [category.key, category.label])
  );
  const rsvpByPlayerId = new Map(
    ((sessionRsvpsData ?? []) as SessionRsvpRow[]).map((row) => [row.player_id, row])
  );
  const eventExcludedPlayerIds = new Set(
    ((eventExclusionsData ?? []) as EventExclusionRow[]).map((row) => row.player_id)
  );
  const isEvent = session.type === "event";

  // Only actual club administrators receive individual ratings in the serialized
  // session page. Training leaders use the server-side generator instead.
  const players = (((playersData ?? []).filter((player) => player.is_active !== false) ?? []) as Player[]).map((player) => {
    const rsvp = rsvpByPlayerId.get(player.id);
    return {
      ...player,
      photo_url: player.photo_path
        ? supabase.storage.from("player-photos").getPublicUrl(player.photo_path).data.publicUrl
        : null,
      strength: mayReadIndividualStrength ? (player.strength ?? clubSettings.strength_default ?? 3) : null,
      roster_role: player.roster_role ?? "player",
      category_label: player.category_key && categoryLabelByKey.has(player.category_key)
        ? categoryLabelByKey.get(player.category_key) ?? null
        : null,
      rsvp_status: rsvp?.status ?? null,
      rsvp_reason: rsvp?.reason?.trim() || null,
      event_nominated: !isEvent || !eventExcludedPlayerIds.has(player.id),
    };
  });

  const presentIds = ((sessionPlayersData ?? []) as SessionPlayerRow[])
    .map((row) => row.player_id)
    .filter((playerId) => !isEvent || !eventExcludedPlayerIds.has(playerId));
  const results = (resultData ?? []) as ResultRow[];
  const result = results[0] ?? null;
  const teams = (teamsData ?? []) as TeamRow[];
  const manualTeams: Record<number, "A" | "B" | null> = {};
  presentIds.forEach((playerId) => { manualTeams[playerId] = null; });

  const goalsA = "";
  const goalsB = "";
  const hasResult = results.length > 0;

  const savedTeamAId = result?.team_a_id ?? teams.find((team) => team.name === "Team 1")?.id ?? null;
  const savedTeamBId = result?.team_b_id ?? teams.find((team) => team.name === "Team 2")?.id ?? null;
  const teamIds = [savedTeamAId, savedTeamBId].filter((teamId): teamId is number => Number.isFinite(teamId));

  const teamPlayersPromise = teamIds.length > 0
    ? supabase.from("team_players").select("team_id, player_id").in("team_id", teamIds)
    : Promise.resolve({ data: [] as TeamPlayerRow[], error: null });

  let dayWinsA = 0;
  let dayWinsB = 0;
  for (const savedResult of results) {
    if (
      savedResult.goals_team_a == null ||
      savedResult.goals_team_b == null
    ) {
      continue;
    }
    if (savedResult.goals_team_a > savedResult.goals_team_b) dayWinsA += 1;
    if (savedResult.goals_team_b > savedResult.goals_team_a) dayWinsB += 1;
  }
  const hasUniqueDayWinner = results.length > 0 && dayWinsA !== dayWinsB;
  const sessionForClient: SessionRow = {
    ...session,
    winner_photo_path: hasUniqueDayWinner ? session.winner_photo_path : null,
  };
  const winnerPhotoPromise =
    sessionForClient.winner_photo_path
      ? supabase.storage
          .from("session-photos")
          .createSignedUrl(sessionForClient.winner_photo_path, 60 * 60)
      : Promise.resolve({ data: null as { signedUrl: string } | null, error: null });

  const eventPhotoPromise = isEvent && session.event_photo_path
    ? supabase.storage.from("session-photos").createSignedUrl(session.event_photo_path, 60 * 60)
    : Promise.resolve({ data: null as { signedUrl: string } | null, error: null });

  const [
    { data: teamPlayersData, error: teamPlayersError },
    { data: winnerPhotoData, error: winnerPhotoError },
    { data: eventPhotoData, error: eventPhotoError },
  ] = await Promise.all([teamPlayersPromise, winnerPhotoPromise, eventPhotoPromise]);

  if (teamPlayersError) throw new Error(`Team-Zuordnungen konnten nicht geladen werden: ${teamPlayersError.message}`);

  for (const teamPlayer of (teamPlayersData ?? []) as TeamPlayerRow[]) {
    if (!(teamPlayer.player_id in manualTeams)) continue;
    if (teamPlayer.team_id === savedTeamAId) manualTeams[teamPlayer.player_id] = "A";
    if (teamPlayer.team_id === savedTeamBId) manualTeams[teamPlayer.player_id] = "B";
  }

  const balanceCategories = ((categoriesData ?? []) as BalanceCategoryRow[])
    .filter((category) => category.is_active)
    .map((category) => ({ key: category.key, label: category.label, isStrong: category.is_strong }));
  const winnerPhotoUrl = winnerPhotoError ? null : winnerPhotoData?.signedUrl ?? null;
  // Keep the established strikr pilot behavior, but enable the new wizard
  // for training sessions only at the two newly invited pilot clubs.
  const useGuidedTrainingAssistant = clubId === STRIKR_TRAINING_WIZARD_CLUB_ID ||
    (!isEvent && hasGuidedTrainingAssistant(clubId));
  const TrainingDetailComponent = useGuidedTrainingAssistant ? SessionDetailClientPilot : SessionDetailClient;

  const personalWin = hasResult ? await getPersonalWin(supabase,clubId,player,sessionId) : null;
  const {locale}=await getServerI18n();
  const canCancelSession = !isSupportView && (isAdminRole(membership.role) || membership.role === "owner" || canLeadTraining) && !session.completed_at && !session.tournament_completed_at && !hasResult && session.event_score_for == null && session.event_score_against == null && session.date >= new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const useCancellationInOverview = useGuidedTrainingAssistant && !isEvent;
  return (
    <HomePullToRefresh>
      {canCancelSession && !useCancellationInOverview ? <div className="mx-auto max-w-5xl px-4 pt-3"><CancelSessionButton id={sessionId} locale={locale}/></div> : null}
      {personalWin && player ? <div className="mx-auto max-w-5xl px-4 pt-3"><PersonalWinnerCard sessionId={sessionId} playerId={player.id} locale={locale}/></div> : null}
      {(isPowerUser || isAdminRole(membership.role) || canLeadTraining) && !(useGuidedTrainingAssistant && session.type === "training") && (
        <div className="mx-auto flex max-w-5xl flex-wrap gap-2 px-4 pt-3">
          <Link href={`/sessions/${sessionId}/attendance-review`}
            className="inline-flex rounded-xl bg-amber-50 px-4 py-2 text-sm font-bold text-amber-900 ring-1 ring-amber-200">
            ⚠️ Spätabsagen / Nichterscheinen prüfen
          </Link>
        </div>
      )}
      {(isPowerUser || isAdminRole(membership.role) || canLeadTraining) &&
        session.type !== "event" && session.session_mode !== "tournament" &&
        !session.completed_at && !hasResult && session.date >= "2026-11-10" && presentIds.length >= 2 &&
        session.date <= new Intl.DateTimeFormat("en-CA", {
          timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
        }).format(new Date()) ? <ConfirmPlayedTrainingButton sessionId={sessionId} /> : null}
      <TrainingDetailComponent
      announcementSlot={null}
      cancellationSlot={canCancelSession && useCancellationInOverview ? <CancelSessionButton id={sessionId} locale={locale} compact/> : null}
      sessionId={sessionId}
      initialSession={sessionForClient}
      initialPlayers={players}
      initialPresentIds={presentIds}
      initialManualTeams={manualTeams}
      initialClubId={clubId}
      initialIsAdmin={isPowerUser || isAdminRole(membership.role) || canLeadTraining}
      initialIsClubAdmin={isPowerUser || isAdminRole(membership.role)}
      initialCurrentPlayerId={player?.id ?? null}
      initialClubSettings={clubSettings}
      initialBalanceCategories={balanceCategories}
      initialWinnerPhotoUrl={winnerPhotoUrl}
      initialEventPhotoUrl={eventPhotoError ? null : eventPhotoData?.signedUrl ?? null}
      initialGoalsA={goalsA}
      initialGoalsB={goalsB}
      initialHasResult={hasResult}
      initialResults={results}
      initialPrimaryColor={clubData?.primary_color ?? "black"}
      initialMvpVotingEnabled={mvpVotingEnabled}
      initialUseNicknames={useNicknames}
      initialUseFieldView={useFieldView}
      initialHomeSessionRsvpEnabled={homeSessionRsvpEnabled}
      initialSessionType={session.type === "event" ? "event" : "training"}
      sessionTypesEnabled={sessionTypesEnabled}
      initialRsvpDeadlineMinutesBefore={billingAccess.isPro ? (clubSettings.rsvp_deadline_minutes_before ?? FREE_RSVP_DEADLINE_MINUTES) : FREE_RSVP_DEADLINE_MINUTES}
      initialIsPro={billingAccess.isPro}
      />
    </HomePullToRefresh>
  );
}
