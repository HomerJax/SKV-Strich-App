import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
import { addRanks } from "@/app/standings/standings-ui";
import { podiumResult, type PodiumPlace } from "@/lib/seasons/podium";
import { getSeasonYearLabel } from "@/lib/seasons/year-label";

type DB = ReturnType<typeof createAdminClient>;
type Player = {id:number;name:string|null;first_name:string|null;last_name:string|null;nickname:string|null};
type Season = {id:number;name:string;start_date:string|null;end_date:string|null};
type Session = {id:number;season_id:number|null};
type Presence = {session_id:number;player_id:number};
type Result = {session_id:number;team_a_id:number|null;team_b_id:number|null;goals_team_a:number|null;goals_team_b:number|null};
type Member = {team_id:number;player_id:number};
function checked<T>(r:{data:T|null;error:{message:string}|null}):T {
 if(r.error||r.data===null)throw new Error(r.error?.message??"Missing rows");
 return r.data;
}
function chunks<T>(rows:T[],size:number){const out:T[][]=[];for(let i=0;i<rows.length;i+=size)out.push(rows.slice(i,i+size));return out;}

/** Read-only history scoped to the already-authorized club and non-guest players.
 * Only expired seasons qualify for trophies; active seasons are provisional.
 */
export async function loadSeasonPlacementHistory(db:DB,clubId:string,players:Player[],playerId:number){
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const seasons=checked(await db.from("seasons").select("id,name,start_date,end_date").eq("club_id",clubId).order("start_date",{ascending:false,nullsFirst:false})) as Season[];
 const awards:{seasonId:number;seasonName:string;year:string|null;rank:number;place:PodiumPlace|null;shared:boolean;wins:number;sessions:number;playerCount:number;ended:boolean}[]=[];
 const playerMap=new Map(players.map(p=>[p.id,p]));
 if(!playerMap.has(playerId))return awards;
 for(const season of seasons){
  if(season.start_date&&season.start_date>today)continue;
  const sessions:Session[]=[];
  for(let page=0;;page++){
   const rows=checked(await db.from("sessions").select("id,season_id").eq("club_id",clubId).eq("season_id",season.id).eq("type","training").not("completed_at","is",null).lte("date",today).order("id").range(page*500,page*500+499)) as Session[];
   sessions.push(...rows);if(rows.length<500)break;
  }
  if(!sessions.length)continue;
  const appearances=new Map<number,number>(),wins=new Map<number,number>(),results:Result[]=[];
  for(const ids of chunks(sessions.map(s=>s.id),40)){
   for(let page=0;;page++){
    const rows=checked(await db.from("stats_session_players").select("session_id,player_id").in("session_id",ids).order("session_id").order("player_id").range(page*500,page*500+499)) as Presence[];
    for(const row of rows)if(playerMap.has(row.player_id))appearances.set(row.player_id,(appearances.get(row.player_id)??0)+1);
    if(rows.length<500)break;
   }
   for(let page=0;;page++){
    const rows=checked(await db.from("results").select("session_id,team_a_id,team_b_id,goals_team_a,goals_team_b").eq("club_id",clubId).in("session_id",ids).order("id").range(page*500,page*500+499)) as Result[];
    results.push(...rows);if(rows.length<500)break;
   }
  }
  if(!appearances.has(playerId))continue;
  const winningTeams=results.flatMap(r=>r.goals_team_a==null||r.goals_team_b==null||r.goals_team_a===r.goals_team_b?[]:[r.goals_team_a>r.goals_team_b?r.team_a_id:r.team_b_id]).filter((id):id is number=>id!==null);
  const members=new Map<number,Set<number>>();
  for(const ids of chunks([...new Set(winningTeams)],40)){
   for(let page=0;;page++){
    const rows=checked(await db.from("team_players").select("team_id,player_id").in("team_id",ids).order("team_id").order("player_id").range(page*500,page*500+499)) as Member[];
    for(const row of rows){if(!appearances.has(row.player_id))continue;if(!members.has(row.team_id))members.set(row.team_id,new Set());members.get(row.team_id)!.add(row.player_id);}
    if(rows.length<500)break;
   }
  }
  for(const team of winningTeams)for(const id of members.get(team)??[])wins.set(id,(wins.get(id)??0)+1);
  const ranked=addRanks([...appearances].map(([id,count])=>{const p=playerMap.get(id)!;return {player_id:id,name:p.name??"Spieler",first_name:p.first_name,last_name:p.last_name,nickname:p.nickname,wins:wins.get(id)??0,sessions:count,mvps:0,currentWinStreak:0,currentLossStreak:0,currentAttendanceStreak:0};}));
  const podium=podiumResult(ranked,playerId);
  if(podium.rank!==null)awards.push({seasonId:season.id,seasonName:season.name,year:getSeasonYearLabel(season.start_date,season.end_date),rank:podium.rank,place:podium.place,shared:podium.shared,wins:wins.get(playerId)??0,sessions:appearances.get(playerId)??0,playerCount:ranked.length,ended:!!season.end_date&&season.end_date<today});
 }
 return awards;
}
