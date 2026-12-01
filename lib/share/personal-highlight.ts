import type { createClient } from "@/lib/supabase/server";
import type { ExtendedResultShareData } from "@/components/share/result-share/result-share.types";

export async function getPersonalHighlight(db:Awaited<ReturnType<typeof createClient>>,clubId:string,playerId:number,seasonId:number,date:string,sessionId:number):Promise<ExtendedResultShareData["personalHighlight"]>{
  const sessions=await db.from("sessions").select("id,date").eq("club_id",clubId).eq("season_id",seasonId).eq("type","training").not("completed_at","is",null).lte("date",date).order("date",{ascending:false}).order("id",{ascending:false}).limit(1000);
  if(sessions.error || !sessions.data || sessions.data.length>=1000)return;
  const ids=sessions.data.filter(s=>s.date<date || (s.date===date && s.id<=sessionId)).map(s=>s.id);
  if(!ids.length || ids[0]!==sessionId)return;
  const [present,results,teams]=await Promise.all([
    db.from("session_players").select("session_id").eq("player_id",playerId).in("session_id",ids).limit(1000),
    db.from("results").select("session_id,team_a_id,team_b_id,goals_team_a,goals_team_b").in("session_id",ids).limit(1000),
    db.from("teams").select("id,session_id").eq("club_id",clubId).in("session_id",ids).limit(1000)
  ]);
  if(present.error||results.error||teams.error||!present.data||!results.data||!teams.data||[present.data,results.data,teams.data].some(x=>x.length>=1000))return;
  const teamIds=teams.data.map(t=>t.id);
  if(!teamIds.length)return;
  const membership=await db.from("team_players").select("team_id").eq("player_id",playerId).in("team_id",teamIds).limit(1000);
  if(membership.error||!membership.data||membership.data.length>=1000)return;
  const ownTeams=new Set(membership.data.map(m=>m.team_id));
  const attended=new Set(present.data.map(p=>p.session_id));
  const outcomes:("win"|"other"|"absent")[]=[];
  for(const id of ids){
    const games=results.data.filter(r=>r.session_id===id);
    if(!games.length||games.some(g=>g.goals_team_a==null||g.goals_team_b==null||!g.team_a_id||!g.team_b_id))continue;
    const a=games[0].team_a_id!,b=games[0].team_b_id!;
    if(a===b||games.some(g=>g.team_a_id!==a||g.team_b_id!==b))continue;
    const wa=games.filter(g=>Number(g.goals_team_a)>Number(g.goals_team_b)).length;
    const wb=games.filter(g=>Number(g.goals_team_b)>Number(g.goals_team_a)).length;
    if(!attended.has(id)){if(wa!==wb)outcomes.push("absent");continue;}
    if(ownTeams.has(a)===ownTeams.has(b)){outcomes.push("other");continue;}
    outcomes.push(wa!==wb&&ownTeams.has(wa>wb?a:b)?"win":"other");
  }
  if(outcomes[0]!=="win")return;
  const wins=outcomes.filter(x=>x==="win").length;
  const appearances=outcomes.filter(x=>x!=="absent").length;
  let streak=0;for(const x of outcomes){if(x!=="win")break;streak++;}
  if(streak>=3)return {kind:"streak",value:streak};
  if(wins>=5&&wins%5===0)return {kind:"milestone",value:wins};
  if(wins===1)return {kind:"first",value:1};
  const rate=Math.round(wins/appearances*100);
  if(appearances>=5&&rate>=70)return {kind:"rate",value:rate};
}
