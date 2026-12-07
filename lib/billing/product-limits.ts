import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/admin";
import { getClubBillingAccess } from "@/lib/billing/club-billing";

import { FREE_FIXED_PLAYER_LIMIT, FREE_GUESTS_PER_SESSION_LIMIT, FREE_ACTIVE_CATEGORY_LIMIT, FREE_BALANCE_GROUP_LIMIT, FREE_CONTRIBUTION_TYPE_LIMIT, FREE_TRANSACTION_HISTORY_LIMIT, FREE_RSVP_DEADLINE_MINUTES, FREE_FORM_GAMES, PRO_GAMES_PER_SESSION_LIMIT } from "@/lib/billing/product-limit-constants";
export { FREE_FIXED_PLAYER_LIMIT, FREE_GUESTS_PER_SESSION_LIMIT, FREE_ACTIVE_CATEGORY_LIMIT, FREE_BALANCE_GROUP_LIMIT, FREE_CONTRIBUTION_TYPE_LIMIT, FREE_TRANSACTION_HISTORY_LIMIT, FREE_RSVP_DEADLINE_MINUTES, FREE_FORM_GAMES, PRO_GAMES_PER_SESSION_LIMIT } from "@/lib/billing/product-limit-constants";

// Best-effort telemetry: never changes entitlement decisions or exposes user input.
export async function trackFreeLimit(clubId: string, feature: string, limit: number, current: number, path: string) {
  try {
    const ctx = await getAuthContext();
    if (!ctx.user || ctx.activeClubId !== clubId || ctx.isPowerUser) return;
    const { error } = await createAdminClient().from("product_analytics_events").insert({
      user_id: ctx.user.id, club_id: clubId, event_name: "free_limit_reached", path,
      metadata: { feature, limit, current, action: feature },
    });
    if (error) console.warn("free limit analytics failed", error.code);
  } catch {
    // Analytics must not interfere with the existing denial response.
  }
}

export async function getProductLimits(
  supabase: SupabaseClient,
  clubId: string,
) {
  const billing = await getClubBillingAccess(supabase, clubId);

  return {
    billing,
    isPro: billing.isPro,
    fixedPlayers: billing.isPro ? null : FREE_FIXED_PLAYER_LIMIT,
    guestsPerSession: billing.isPro ? null : FREE_GUESTS_PER_SESSION_LIMIT,
    activeCategories: billing.isPro ? null : FREE_ACTIVE_CATEGORY_LIMIT,
    balanceGroups: billing.isPro ? null : FREE_BALANCE_GROUP_LIMIT,
    contributionTypes: billing.isPro ? null : FREE_CONTRIBUTION_TYPE_LIMIT,
    transactionHistory: billing.isPro ? null : FREE_TRANSACTION_HISTORY_LIMIT,
    rsvpDeadlineMinutes: billing.isPro ? null : FREE_RSVP_DEADLINE_MINUTES,
    formGames: billing.isPro ? null : FREE_FORM_GAMES,
  };
}

export async function canAddFixedPlayer(
  supabase: SupabaseClient,
  clubId: string,
) {
  const limits = await getProductLimits(supabase, clubId);
  if (limits.fixedPlayers === null) return true;

  const { count, error } = await supabase
    .from("players")
    .select("id", { count: "exact", head: true })
    .eq("club_id", clubId)
    .eq("is_guest", false)
    .or("roster_role.is.null,roster_role.neq.staff");

  if (error) throw new Error(error.message);
  const allowed = (count ?? 0) < limits.fixedPlayers;
  if (!allowed) await trackFreeLimit(clubId, "fixed_players", limits.fixedPlayers, count ?? 0, "/admin/players");
  return allowed;
}

export async function canAddGuestToSession(
  supabase: SupabaseClient,
  clubId: string,
  sessionId: number,
) {
  const limits = await getProductLimits(supabase, clubId);
  if (limits.guestsPerSession === null) return true;

  const { data, error } = await supabase
    .from("session_players")
    .select("player_id, players!inner(is_guest, club_id)")
    .eq("session_id", sessionId)
    .eq("players.club_id", clubId)
    .eq("players.is_guest", true);

  if (error) throw new Error(error.message);
  const current = (data ?? []).length;
  const allowed = current < limits.guestsPerSession;
  if (!allowed) await trackFreeLimit(clubId, "guests_per_session", limits.guestsPerSession, current, "/sessions/" + sessionId);
  return allowed;
}
