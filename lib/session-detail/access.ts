import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/context";

export type SessionType = "training" | "event";

export type SessionRow = {
  id: number;
  date: string;
  notes: string | null;
  type: SessionType | null;
  winner_photo_path: string | null;
  start_time: string | null;
  rsvp_deadline_minutes_before: number | null;
  session_mode: "normal" | "tournament" | null;
  tournament_team_count: number | null;
  tournament_match_minutes: number | null;
  tournament_winner_team_id: number | null;
  tournament_completed_at: string | null;
  club_id: string;
  cancelled_at: string | null;
};

type SessionAccessMembership = {
  club_id: string;
  role: string | null;
};

function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Service Role Client konnte nicht erstellt werden: fehlende Supabase ENV Variablen."
    );
  }

  return createAdminClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function requireSessionAccess(sessionId: number) {
  const ctx = await getAuthContext();

  if (!ctx.user) {
    return { error: "Nicht eingeloggt.", status: 401 as const };
  }

  if (!ctx.player && !ctx.isPowerUser) {
    return { error: "Onboarding unvollständig.", status: 403 as const };
  }

  if (!ctx.activeClubId) {
    return { error: "Kein aktiver Club gewählt.", status: 403 as const };
  }

  if (!ctx.memberships.length && !ctx.isPowerUser) {
    return { error: "Kein aktiver Club gewählt.", status: 403 as const };
  }

  const membership: SessionAccessMembership | null =
    ctx.memberships.find((m) => m.club_id === ctx.activeClubId) ??
    (ctx.isPowerUser
      ? {
          club_id: ctx.activeClubId,
          role: "power_user",
        }
      : null);

  if (!membership) {
    return {
      error: "Keine gültige Club-Mitgliedschaft gefunden.",
      status: 403 as const,
    };
  }

  const userSupabase = await createClient();

  const { data: sessionData, error: sessionError } = await userSupabase
    .from("sessions")
    .select("id, date, notes, type, winner_photo_path, start_time, rsvp_deadline_minutes_before, session_mode, tournament_team_count, tournament_match_minutes, tournament_winner_team_id, tournament_completed_at, club_id, cancelled_at")
    .eq("id", sessionId)
    .eq("club_id", ctx.activeClubId)
    .maybeSingle();

  if (sessionError) {
    return { error: sessionError.message, status: 500 as const };
  }

  if (!sessionData) {
    return { error: "Session nicht gefunden.", status: 404 as const };
  }

  if (sessionData.cancelled_at) return { error: "Dieser Termin wurde abgesagt.", status: 409 as const };

  const adminSupabase = createServiceRoleClient();

  const currentPlayerId =
    typeof ctx.player?.id === "number" && Number.isFinite(ctx.player.id)
      ? ctx.player.id
      : null;

  const { data: leadPlayer } = currentPlayerId !== null
    ? await adminSupabase.from("players").select("can_lead_training").eq("id", currentPlayerId).eq("club_id", ctx.activeClubId).maybeSingle()
    : { data: null };
  const canLeadTraining = leadPlayer?.can_lead_training === true;

  const currentUserEmail = ctx.user.email?.trim().toLowerCase() ?? null;

  return {
    supabase: userSupabase,
    adminSupabase,
    clubId: ctx.activeClubId,
    membership,
    isPowerUser: ctx.isPowerUser,
    canLeadTraining,
    session: sessionData as SessionRow,
    currentPlayerId,
    currentUserId: ctx.user.id,
    currentUserEmail,
  };
}