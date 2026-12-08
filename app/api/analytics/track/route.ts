import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/admin";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { getProTrialNoticePhase } from "@/lib/billing/pro-trial-notice";

const ALLOWED_EVENTS = new Set([
  "home_open","sessions_open","session_detail_open","my_stats_open",
  "standings_open","player_pass_open","compare_open","mvp_open",
  "team_feed_open","badge_open","team_cashbox_open","beer_cashbox_open",
  "event_roster_open","admin_open","other_page_open","visit_started","ui_action"
]);

function normalizeEvent(path: string) {
  if (path === "/home") return "home_open";
  if (path === "/sessions") return "sessions_open";
  if (/^\/sessions\/[^/]+/.test(path)) return "session_detail_open";
  if (path === "/stats" || path.startsWith("/stats/")) return "my_stats_open";
  if (path === "/standings" || path.startsWith("/standings/")) return "standings_open";
  if (path.includes("compare") || path.includes("vergleich")) return "compare_open";
  if (path.includes("player-pass") || path.includes("spielerpass") || path.startsWith("/profile")) return "player_pass_open";
  if (path.includes("mvp")) return "mvp_open";
  if (path.startsWith("/mannschaftskasse")) return "team_cashbox_open";
  if (path.includes("beerkasse")) return "beer_cashbox_open";
  if (path.startsWith("/admin")) return "admin_open";
  return "other_page_open";
}

export async function POST(request: Request) {
  try {
    const ctx = await getAuthContext();
    if (!ctx.user) return NextResponse.json({ ok: false }, { status: 401 });

    const body = (await request.json().catch(() => ({}))) as {
      event?: string; path?: string; metadata?: Record<string, unknown>;
    };
    const path = typeof body.path === "string" ? body.path.slice(0, 300) : null;
    const requested = typeof body.event === "string" ? body.event : null;
    const eventName = requested && ALLOWED_EVENTS.has(requested)
      ? requested
      : path ? normalizeEvent(path) : null;
    if (!eventName) return NextResponse.json({ ok: false }, { status: 400 });

    let metadata = body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
      ? body.metadata : {};
    if (eventName === "ui_action" && (typeof metadata.action !== "string" || !/^[a-z0-9_]{2,60}$/.test(metadata.action))) return NextResponse.json({ ok: false }, { status: 400 });

    const admin = createAdminClient();
    if (eventName === "ui_action" && typeof metadata.action === "string" && metadata.action.startsWith("pro_trial_notice_")) {
      const clubId = ctx.activeClubId;
      const membership = ctx.memberships.find(m => m.club_id === clubId && m.id !== "__power_user__");
      if (!clubId || !membership || ctx.isPowerUser || metadata.clubId !== clubId || !["pro_trial_notice_view", "pro_trial_notice_upgrade"].includes(metadata.action)) return NextResponse.json({ ok: false }, { status: 403 });
      const access = await getClubBillingAccess(admin, clubId);
      const phase = getProTrialNoticePhase(access.billing.trial_ends_at, access.billing.plan_key, access.billing.status, access.isPro, membership.role === "admin");
      if (!phase || phase !== metadata.phase || access.billing.trial_ends_at !== metadata.trialEnd) return NextResponse.json({ ok: false }, { status: 409 });
      metadata = { action: metadata.action, phase, trialEnd: access.billing.trial_ends_at, role: membership.role === "admin" ? "admin" : "player" };
    }
    const { error } = await admin.from("product_analytics_events").insert({
      user_id: ctx.user.id,
      club_id: ctx.activeClubId ?? null,
      event_name: eventName,
      path,
      metadata,
    });
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("analytics track failed", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
