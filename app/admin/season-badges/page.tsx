import {redirect} from "next/navigation";
import {getAuthContext,isActiveClubAdmin} from "@/lib/auth/context";
import {getSeasonBadgeStart} from "@/lib/badges/season-rollout";
import SeasonBadgeLaunch from "@/components/badges/SeasonBadgeLaunch";
export const dynamic="force-dynamic";
export default async function Page(){const ctx=await getAuthContext();if(!ctx.user||!ctx.activeClubId||!isActiveClubAdmin(ctx))redirect("/home");return <SeasonBadgeLaunch clubId={ctx.activeClubId} userId={ctx.user.id} isAdmin initialStart={await getSeasonBadgeStart(ctx.activeClubId)} settings/>;}
