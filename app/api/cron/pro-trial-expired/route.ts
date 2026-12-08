import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { sendPushToUsers } from "@/lib/push/send-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Daily catch-up window: only recently expired trials, not old historical clubs.
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (process.env.VERCEL_ENV !== "production") return NextResponse.json({ skipped: true });
  const db = createAdminClient();
  const now = new Date();
  const since = new Date(now.getTime() - 48 * 3600000);
  const stats = { clubs: 0, notifications: 0, sent: 0, failed: 0, filtered: 0 };
  try {
    const { data: trials, error } = await db.from("club_billing")
      .select("club_id,trial_ends_at").eq("plan_key","pro_trial").eq("status","active")
      .is("billing_provider",null).is("stripe_subscription_id",null)
      .gte("trial_ends_at",since.toISOString()).lte("trial_ends_at",now.toISOString());
    if (error) throw error;
    for (const trial of trials ?? []) {
      if (!trial.trial_ends_at) continue;
      const { data: club, error: clubError } = await db.from("clubs")
        .select("id,name,display_name,is_test_club,is_archived").eq("id",trial.club_id).is("deleted_at",null).maybeSingle();
      if (clubError) throw clubError;
      if (!club || club.is_test_club || club.is_archived) continue;
      const access = await getClubBillingAccess(db, club.id);
      if (!access.isFree || access.billing.plan_key !== "pro_trial" || access.billing.status !== "active" || access.billing.trial_ends_at !== trial.trial_ends_at) continue;
      const { data: members, error: memberError } = await db.from("club_memberships")
        .select("user_id").eq("club_id",club.id).eq("role","admin");
      if (memberError) throw memberError;
      const ids = [...new Set((members ?? []).map(m=>m.user_id).filter((id): id is string=>typeof id==="string" && !!id))];
      if (!ids.length) continue;
      const title = "Euer PRO-Test ist beendet";
      const body = (club.display_name || club.name || "Euer Team") + ": Ihr nutzt strikr jetzt kostenlos mit Free. Eure Daten bleiben erhalten. PRO könnt ihr jederzeit wieder freischalten.";
      const url = "/pro";
      const rows = ids.map(user_id=>({user_id,club_id:club.id,type:"pro_trial_expired",title,body,cta_href:url,cta_label:"Free und PRO vergleichen",dedupe_key:"pro_trial_expired:"+club.id+":"+trial.trial_ends_at+":"+user_id,payload:{trialEnd:trial.trial_ends_at}}));
      const { data: claimed, error: claimError } = await db.from("user_notifications")
        .upsert(rows,{onConflict:"dedupe_key",ignoreDuplicates:true}).select("user_id");
      if (claimError) throw claimError;
      const userIds = (claimed ?? []).map(r=>r.user_id).filter((id): id is string=>typeof id==="string" && !!id);
      stats.clubs++;
      stats.notifications += userIds.length;
      if (!userIds.length) continue;
      try {
        const push = await sendPushToUsers({userIds,title,body,url,clubId:club.id,preference:"announcements"});
        stats.sent += push.sent; stats.failed += push.failed; stats.filtered += push.filtered;
      } catch (e) { stats.failed += userIds.length; console.error("PRO expiry push failed",club.id,e); }
    }
    console.info("PRO trial expiry",stats);
    return NextResponse.json({ok:true,...stats});
  } catch(e) {
    console.error("PRO trial expiry cron failed",e);
    return NextResponse.json({error:"PRO trial expiry cron failed",...stats},{status:500});
  }
}
