import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
export function berlinDate() { return new Date().toLocaleDateString("sv-SE", {timeZone:"Europe/Berlin"}); }
export async function getSeasonBadgeStart(clubId:string):Promise<string|null>{
 const {data,error}=await createAdminClient().from("club_settings").select("season_badges_start_date").eq("club_id",clubId).maybeSingle();
 if(error){console.error("Season badge activation lookup failed",error.message);return null;}
 return data?.season_badges_start_date??null;
}
