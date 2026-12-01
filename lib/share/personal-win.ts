import { createClient } from "@/lib/supabase/server";
import type { AuthPlayer } from "@/lib/auth/context";
import { trimName } from "@/lib/share/utils";

type Client = Awaited<ReturnType<typeof createClient>>;

// The existing winner photo represents the winner of the entire training day.
export async function getPersonalWin(supabase: Client, clubId: string, player: AuthPlayer | null, sessionId: number) {
  if (!player || player.club_id !== clubId || !player.user_id || !Number.isSafeInteger(sessionId) || sessionId <= 0) return null;
  const [session, attendance, results] = await Promise.all([
    supabase.from("sessions").select("id,type,session_mode,season_id,date,completed_at").eq("id",sessionId).eq("club_id",clubId).maybeSingle(),
    supabase.from("session_players").select("player_id").eq("session_id",sessionId).eq("player_id",player.id).maybeSingle(),
    supabase.from("results").select("team_a_id,team_b_id,goals_team_a,goals_team_b").eq("session_id",sessionId).order("game_no",{ascending:true}),
  ]);
  if(session.error || attendance.error || results.error || !session.data || !attendance.data || session.data.type === "event" || session.data.session_mode === "tournament" || !results.data?.length) return null;
  const rows=results.data;
  const first=rows[0];
  const a=first.team_a_id,b=first.team_b_id;
  if(!a || !b || a===b || rows.some(r=>r.team_a_id!==a || r.team_b_id!==b || r.goals_team_a==null || r.goals_team_b==null)) return null;
  const winsA=rows.filter(r=>Number(r.goals_team_a)>Number(r.goals_team_b)).length;
  const winsB=rows.filter(r=>Number(r.goals_team_b)>Number(r.goals_team_a)).length;
  if(winsA===winsB)return null;
  const teams=await supabase.from("teams").select("id").eq("club_id",clubId).eq("session_id",sessionId).in("id",[a,b]);
  if(teams.error || teams.data?.length!==2)return null;
  const members=await supabase.from("team_players").select("team_id").eq("player_id",player.id).in("team_id",[a,b]);
  if(members.error || members.data?.length!==1 || members.data[0].team_id!==(winsA>winsB?a:b))return null;
  const name=trimName(player.nickname?.trim() || player.first_name?.trim() || "strikr",24);
  const [profile, winnerTeam] = await Promise.all([
    supabase.from("players").select("photo_path").eq("club_id",clubId).eq("id",player.id).maybeSingle(),
    supabase.from("teams").select("name").eq("club_id",clubId).eq("session_id",sessionId).eq("id",winsA>winsB?a:b).maybeSingle(),
  ]);
  const photoUrl = profile.data?.photo_path ? supabase.storage.from("player-photos").getPublicUrl(profile.data.photo_path).data.publicUrl : null;
  return {sessionId,name,photoUrl,teamName:winnerTeam.data?.name ?? undefined,gameCount:rows.length,seasonId:session.data.season_id,date:session.data.date,completedAt:session.data.completed_at,goalsA:String(rows.length===1?first.goals_team_a:winsA),goalsB:String(rows.length===1?first.goals_team_b:winsB)};
}
