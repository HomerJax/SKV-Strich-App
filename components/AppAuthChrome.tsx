import SeasonBadgeLaunch from "@/components/badges/SeasonBadgeLaunch";
import { getSeasonBadgeStart } from "@/lib/badges/season-rollout";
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

  return (
    <>
      <BigUpdateLaunchModal />
      <CareerBadgeLaunchModal />
      {ctx.activeClubId && activeMembership ? <SeasonBadgeLaunch key={ctx.activeClubId} clubId={ctx.activeClubId} userId={ctx.user.id} isAdmin={isAdmin} initialStart={await getSeasonBadgeStart(ctx.activeClubId)} /> : null}
      <NotificationToastCenter />
      <NativePushRegistration />
      <AppBottomNav isAdmin={isAdmin} />
    </>
  );
}
