import SeasonBadgeLaunch from "@/components/badges/SeasonBadgeLaunch";
import { getSeasonBadgeStart } from "@/lib/badges/season-rollout";
import SeasonRecapNotice from "@/components/notifications/SeasonRecapNotice";
import { createAdminClient } from "@/lib/supabase/admin";
import { berlinDate } from "@/lib/badges/season-rollout";
import AppBottomNav from "@/components/AppBottomNav";
import BigUpdateLaunchModal from "@/components/notifications/BigUpdateLaunchModal";
import CareerBadgeLaunchModal from "@/components/notifications/CareerBadgeLaunchModal";
import { NotificationToastCenter } from "@/components/notifications/NotificationToastCenter";
import NativePushRegistration from "@/components/native/NativePushRegistration";
import { getAuthContext } from "@/lib/auth/context";
import { isAdminRole } from "@/lib/auth/access";

export default async function AppAuthChrome() {
  const ctx = await getAuthContext();

  if (!ctx.user) {
    return null;
  }

  const activeMembership = ctx.activeClubId
    ? (ctx.memberships.find(
        (membership) => membership.club_id === ctx.activeClubId
      ) ?? null)
    : null;

  const isAdmin =
    ctx.isPowerUser || isAdminRole(activeMembership?.role ?? null);

  let endedSeason:{id:number;name:string}|null=null;
  if(ctx.activeClubId&&activeMembership&&ctx.player?.club_id===ctx.activeClubId){
    const today=berlinDate();const since=new Date(today+"T12:00:00Z");since.setUTCDate(since.getUTCDate()-14);
    const {data}=await createAdminClient().from("seasons").select("id,name").eq("club_id",ctx.activeClubId).lt("end_date",today).gte("end_date",since.toISOString().slice(0,10)).order("end_date",{ascending:false}).limit(1).maybeSingle();
    endedSeason=data;
  }
  return (
    <>
      <BigUpdateLaunchModal />
      <CareerBadgeLaunchModal />
      {endedSeason&&ctx.activeClubId ? <SeasonRecapNotice clubId={ctx.activeClubId} userId={ctx.user.id} seasonId={endedSeason.id} seasonName={endedSeason.name}/> : null}
      {ctx.activeClubId && activeMembership ? <SeasonBadgeLaunch key={ctx.activeClubId} clubId={ctx.activeClubId} userId={ctx.user.id} isAdmin={isAdmin} initialStart={await getSeasonBadgeStart(ctx.activeClubId)} /> : null}
      <NotificationToastCenter />
      <NativePushRegistration />
      <AppBottomNav isAdmin={isAdmin} />
    </>
  );
}
