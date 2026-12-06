import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthContext } from "@/lib/auth/context";
import { requirePowerUser } from "@/lib/auth/power-user";
import { getSeasonYearLabel } from "@/lib/seasons/year-label";
import { podiumResult } from "@/lib/seasons/podium";
import { addRanks } from "@/app/standings/standings-ui";

type Session = {id:number;date:string;season_id:number|null};
type Player = {id:number;name:string|null;first_name:string|null;last_name:string|null;nickname:string|null;is_guest:boolean|null;photo_path:string|null};
type Result = {session_id:number;team_a_id:number|null;team_b_id:number|null;goals_team_a:number|null;goals_team_b:number|null};
type Presence = {session_id:number;player_id:number};
type TeamMember = {team_id:number;player_id:number};
type Season = {id:number;name:string;start_date:string|null;end_date:string|null};
type Achievement = {badge_key:string;season_id:number|null;season_ref:string;earned_at:string};
type RecordStats = {wins:number;draws:number;losses:number};
const zero=():RecordStats=>({wins:0,draws:0,losses:0});
const games=(x:RecordStats)=>x.wins+x.draws+x.losses;
const pct=(x:RecordStats)=>games(x)?100*x.wins/games(x):0;
const display=(p:Player)=>p.nickname?.trim()||[p.first_name,p.last_name].filter(Boolean).join(" ")||p.name||"Spieler";
function check<T>(res:{data:T|null;error:{message:string}|null}):T{if(res.error||res.data===null)throw new Error(res.error?.message||"Daten fehlen");return res.data;}
export async function loadSeasonRecap(live=false, seasonId?:number){
 const ctx=live?await getAuthContext():await requirePowerUser();
 if(live&&(!ctx.activeClubId||!ctx.memberships.some(m=>m.club_id===ctx.activeClubId)||!ctx.player||ctx.player.club_id!==ctx.activeClubId))return null;
 if(!ctx.user)throw new Error("Keine Anmeldung");
 const db=createAdminClient();
 const own=check(await db.from("players").select("id,club_id,name,first_name,last_name,nickname,is_guest,photo_path").eq("user_id",ctx.user.id).eq("is_guest",false));
 const ownClubIds=own.map(p=>p.club_id).filter(Boolean);
 if(!ownClubIds.length)return null;
 const clubs=check(await db.from("clubs").select("id,name,display_name").in("id",ownClubIds).is("deleted_at",null));
 const club=live?clubs.find(c=>c.id===ctx.activeClubId):clubs.find(c=>/SKV Rutesheim.*(Ü32|AH)/i.test(c.display_name||c.name||""))||clubs.find(c=>c.id===ctx.activeClubId)||clubs[0];
 if(!club)return null;
 const me=own.find(p=>p.club_id===club.id)!;
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const seasons=check(await db.from("seasons").select("id,name,start_date,end_date").eq("club_id",club.id).order("start_date",{ascending:false})) as Season[];
 const season=live?seasons.find(s=>s.end_date&&s.end_date<today&&(seasonId===undefined||s.id===seasonId)):seasons.find(s=>s.start_date&&s.end_date&&s.start_date<=today&&s.end_date>=today)||seasons.find(s=>!s.start_date||s.start_date<=today);
 if(!season)return null;
 const [sessionRes,playerRes,achievementRes]=await Promise.all([
 db.from("sessions").select("id,date,season_id").eq("club_id",club.id).eq("type","training").not("completed_at","is",null).lte("date",today).order("date",{ascending:true}).order("id",{ascending:true}).limit(1000),
 db.from("players").select("id,name,first_name,last_name,nickname,is_guest,photo_path").eq("club_id",club.id),
 db.from("player_achievements").select("badge_key,season_id,season_ref,earned_at").eq("club_id",club.id).eq("player_id",me.id)]);
 const sessions=check(sessionRes) as Session[], players=check(playerRes) as Player[], achievements=check(achievementRes) as Achievement[];
 const map=new Map(players.map(p=>[p.id,p]));
 const members=new Map<number,Set<number>>(), attendance=new Map<number,Set<number>>();
 const results:Result[]=[];
 // Chunk by session and paginate each query to avoid the default row cap.
 const ids=sessions.map(s=>s.id);
 for(let i=0;i<ids.length;i+=40){
  const chunk=ids.slice(i,i+40);
  for(let page=0;;page++){
   const rows=check(await db.from("stats_session_players").select("session_id,player_id").in("session_id",chunk).order("session_id").order("player_id").range(page*500,page*500+499)) as Presence[];
   for(const r of rows){if(!attendance.has(r.session_id))attendance.set(r.session_id,new Set());attendance.get(r.session_id)!.add(r.player_id);}
   if(rows.length<500)break;
  }
  const rr=check(await db.from("results").select("session_id,team_a_id,team_b_id,goals_team_a,goals_team_b").eq("club_id",club.id).in("session_id",chunk).order("id")) as Result[];
  results.push(...rr.filter(r=>r.team_a_id!==null&&r.team_b_id!==null&&r.goals_team_a!==null&&r.goals_team_b!==null));
 }
 const teamIds=[...new Set(results.flatMap(r=>[r.team_a_id!,r.team_b_id!]))];
 for(let i=0;i<teamIds.length;i+=40){
  for(let page=0;;page++){
   const rows=check(await db.from("team_players").select("team_id,player_id").in("team_id",teamIds.slice(i,i+40)).order("team_id").order("player_id").range(page*500,page*500+499)) as TeamMember[];
   for(const r of rows){if(!map.has(r.player_id))continue;if(!members.has(r.team_id))members.set(r.team_id,new Set());members.get(r.team_id)!.add(r.player_id);}
   if(rows.length<500)break;
  }
 }
 const bySession=new Map<number,Result[]>();for(const r of results){if(!bySession.has(r.session_id))bySession.set(r.session_id,[]);bySession.get(r.session_id)!.push(r);}
 const scoped=sessions.filter(s=>s.season_id===season.id);
 if(live&&!scoped.length)return null;
 const tally=new Map<number,RecordStats&{sessions:number}>();
 const pairs=new Map<number,RecordStats>(), opponents=new Map<number,RecordStats>();
 const trend:number[]=[], ranks:number[]=[];
 const matches:{date:string;for:number;against:number;outcome:"wins"|"draws"|"losses"}[]=[];
 let attendanceRun=0,maxAttendance=0,winRun=0,maxWins=0,lossRun=0,maxLosses=0;
 const row=(id:number)=>{if(!tally.has(id))tally.set(id,{...zero(),sessions:0});return tally.get(id)!};
 const rankRows=()=>addRanks([...tally].filter(([id,r])=>map.get(id)?.is_guest!==true&&(r.sessions>0||r.wins>0)).map(([id,r])=>({player_id:id,name:display(map.get(id)!),first_name:map.get(id)?.first_name,last_name:map.get(id)?.last_name,nickname:map.get(id)?.nickname,wins:r.wins,sessions:r.sessions,mvps:0,currentWinStreak:0,currentLossStreak:0,currentAttendanceStreak:0})));
 const pair=(m:Map<number,RecordStats>,id:number,outcome:keyof RecordStats)=>{if(id===me.id||map.get(id)?.is_guest===true)return;const x=m.get(id)||zero();x[outcome]++;m.set(id,x);};
 for(const s of scoped){
  const present=attendance.get(s.id)||new Set<number>();
  for(const id of present)if(map.has(id)&&map.get(id)?.is_guest!==true)row(id).sessions++;
  attendanceRun=present.has(me.id)?attendanceRun+1:0;maxAttendance=Math.max(maxAttendance,attendanceRun);
  for(const r of bySession.get(s.id)||[]){
   const a=members.get(r.team_a_id!)||new Set<number>(),b=members.get(r.team_b_id!)||new Set<number>();
   const ga=r.goals_team_a!,gb=r.goals_team_b!;
   const outA=ga>gb?"wins":ga<gb?"losses":"draws",outB=ga<gb?"wins":ga>gb?"losses":"draws";
   for(const id of a)if(!b.has(id))row(id)[outA]++;
   for(const id of b)if(!a.has(id))row(id)[outB]++;
   if(a.has(me.id)===b.has(me.id))continue;
   const mine=a.has(me.id),outcome=mine?outA:outB;
   matches.push({date:s.date,for:mine?ga:gb,against:mine?gb:ga,outcome});
   trend.push(outcome==="wins"?1:outcome==="losses"?-1:0);
   winRun=outcome==="wins"?winRun+1:0;lossRun=outcome==="losses"?lossRun+1:0;maxWins=Math.max(maxWins,winRun);maxLosses=Math.max(maxLosses,lossRun);
   for(const id of mine?a:b)pair(pairs,id,outcome);
   for(const id of mine?b:a)pair(opponents,id,outcome);
  }
  const rank=rankRows().find(r=>r.player_id===me.id)?.rank;if(rank!==undefined)ranks.push(rank);
 }
 const rows=rankRows();
 const podium=podiumResult(rows,me.id);
 const ownStats=tally.get(me.id)||{...zero(),sessions:0};
 const formatPairs=(m:Map<number,RecordStats>)=>[...m].map(([id,r])=>({name:display(map.get(id)!),...r,games:games(r),rate:pct(r)})).sort((a,b)=>b.wins-a.wins||b.games-a.games);
 const duo=formatPairs(pairs),duels=formatPairs(opponents);
 const eligible=rows.filter(r=>games(tally.get(r.player_id)!)>=10);
 const bestRate=Math.max(0,...eligible.map(r=>pct(tally.get(r.player_id)!)));
 const leaders=rows.filter(r=>r.rank===1).map(r=>r.player_id);
 const award=(title:string,ids:number[],value:string)=>({title,names:ids.map(id=>display(map.get(id)!)),value,personal:ids.includes(me.id)});
 const topWins=Math.max(0,...rows.map(r=>r.wins)),topAttendance=Math.max(0,...rows.map(r=>r.sessions));
 const awards=[...(topWins?[award("Meiste Siege",rows.filter(r=>r.wins===topWins).map(r=>r.player_id),topWins+" Siege")]:[]),...(topAttendance?[award("Meiste Einsätze",rows.filter(r=>r.sessions===topAttendance).map(r=>r.player_id),topAttendance+" Trainings")]:[]),...(eligible.length?[award("Beste Siegquote (mind. 10 Spiele)",eligible.filter(r=>pct(tally.get(r.player_id)!)===bestRate).map(r=>r.player_id),bestRate.toFixed(1).replace(".",",")+" %")]:[])];
 // Optional fun award based on confirmed beer bookings, not open or cancelled payments.
 let beer:{own:number;rank:number|null;total:number;participants:number;leaders:string[];leaderCount:number;leaderProfiles:{name:string;photo:string|null;personal:boolean}[]}|null=null;
 const beerSettings=await db.from("club_settings").select("beerkasse_enabled").eq("club_id",club.id).maybeSingle();
 if(beerSettings.error)console.error("Season recap beer settings unavailable",beerSettings.error.message);
 if(beerSettings.data?.beerkasse_enabled&&season.start_date&&season.end_date){
  try{
   const counts=new Map<number,number>();
   const dateFormatter=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"});
   const earliest=new Date(Date.parse(season.start_date+"T00:00:00Z")-86400000).toISOString();
   const cutoff=today<season.end_date?today:season.end_date;
   const latest=new Date(Date.parse(cutoff+"T00:00:00Z")+2*86400000).toISOString();
   for(let page=0;;page++){
    const beers=check(await db.from("beer_consumptions").select("player_id,quantity,created_at").eq("club_id",club.id).eq("payment_status","paid").is("cancelled_at",null).gte("created_at",earliest).lt("created_at",latest).lte("created_at",new Date().toISOString()).order("id").range(page*500,page*500+499));
    for(const entry of beers){
     const day=dateFormatter.format(new Date(entry.created_at));
     if(day<season.start_date||day>cutoff||!map.has(entry.player_id)||map.get(entry.player_id)?.is_guest===true)continue;
     counts.set(entry.player_id,(counts.get(entry.player_id)||0)+Number(entry.quantity||0));
    }
    if(beers.length<500)break;
   }
   const max=Math.max(0,...counts.values());
   const ownCount=counts.get(me.id)||0;
   const leaderIds=[...counts].filter(([,n])=>n===max&&max>0).map(([id])=>id);
   beer={own:ownCount,rank:ownCount>0?1+[...counts.values()].filter(n=>n>ownCount).length:null,total:[...counts.values()].reduce((a,b)=>a+b,0),participants:counts.size,leaders:leaderIds.map(id=>display(map.get(id)!)),leaderCount:max,leaderProfiles:leaderIds.map(id=>{const p=map.get(id)!;return {name:display(p),photo:p.photo_path?db.storage.from("player-photos").getPublicUrl(p.photo_path).data.publicUrl:null,personal:id===me.id};})};
   if(max>0)awards.push(award("🍺 Bierbauch des Jahres",leaderIds,max+" bestätigte Biere"));
  }catch(error){console.error("Season recap beer award unavailable",error);}
 }
 const prior=seasons.find(s=>s.id!==season.id&&s.start_date&&season.start_date&&s.start_date<season.start_date);
 const compare=(id:number)=>{const ss=sessions.filter(s=>s.season_id===id);const st=zero();for(const s of ss)for(const r of bySession.get(s.id)||[]){const a=members.get(r.team_a_id!)?.has(me.id)||false,b=members.get(r.team_b_id!)?.has(me.id)||false;if(a===b)continue;const d=(r.goals_team_a!-r.goals_team_b!)*(a?1:-1);st[d>0?"wins":d<0?"losses":"draws"]++;}return {...st,sessions:ss.filter(s=>attendance.get(s.id)?.has(me.id)).length};};
 const career=sessions.reduce((sum,s)=>sum+(attendance.get(s.id)?.has(me.id)?1:0),0);
 const careerWins=sessions.reduce((sum,s)=>sum+(bySession.get(s.id)||[]).filter(r=>{const a=members.get(r.team_a_id!)?.has(me.id)||false,b=members.get(r.team_b_id!)?.has(me.id)||false;return a!==b&&(a?r.goals_team_a!>r.goals_team_b!:r.goals_team_b!>r.goals_team_a!)}).length,0);
 const best=matches.filter(m=>m.outcome==="wins").sort((a,b)=>(b.for-b.against)-(a.for-a.against))[0]||null;
 const photo=(me.photo_path?db.storage.from("player-photos").getPublicUrl(me.photo_path).data.publicUrl:null);
 const podiumPlayers=rows.filter(r=>r.rank>=1&&r.rank<=3).map(r=>{const id=r.player_id;const p=map.get(id)!;return {rank:r.rank,name:display(p),photo:p.photo_path?db.storage.from("player-photos").getPublicUrl(p.photo_path).data.publicUrl:null,wins:tally.get(id)!.wins,sessions:tally.get(id)!.sessions,personal:id===me.id};});
 return {podium,podiumPlayers,beer,club:club.display_name||club.name||"Verein",season:season.name,year:getSeasonYearLabel(season.start_date,season.end_date),today,name:display(me as Player),photo,trainings:scoped.length,teamGames:scoped.reduce((n,s)=>n+(bySession.get(s.id)?.length||0),0),players:rows.length,own:ownStats,leaders:leaders.map(id=>({name:display(map.get(id)!),photo:map.get(id)?.photo_path?db.storage.from("player-photos").getPublicUrl(map.get(id)!.photo_path!).data.publicUrl:null,wins:tally.get(id)!.wins,sessions:tally.get(id)!.sessions,personal:id===me.id})),awards,rank:rows.find(r=>r.player_id===me.id)?.rank??null,ranks,trend,duo,duels,maxAttendance,maxWins,maxLosses,best,seasonBadges:achievements.filter(a=>a.season_ref==="season:"+season.id).map(a=>a.badge_key),careerBadges:achievements.filter(a=>a.season_ref==="career").map(a=>a.badge_key),newCareerBadges:achievements.filter(a=>a.season_ref==="career"&&!!season.start_date&&a.earned_at.slice(0,10)>=season.start_date&&a.earned_at.slice(0,10)<=today).map(a=>a.badge_key),career,careerWins,prior:prior?{name:prior.name,...compare(prior.id)}:null};
}
export type RecapData=NonNullable<Awaited<ReturnType<typeof loadSeasonRecap>>>;
