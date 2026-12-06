import "server-only";
import {createAdminClient} from "@/lib/supabase/admin";
import {sendPushToUsers} from "@/lib/push/send-push";
import {berlinDate} from "@/lib/badges/season-rollout";

type Season={id:number;club_id:string;name:string;end_date:string|null};
export type RecapPushStats={seasons:number;notifications:number;sent:number;failed:number;filtered:number};
export function emptyRecapPushStats():RecapPushStats{return {seasons:0,notifications:0,sent:0,failed:0,filtered:0};}
export async function sendSeasonRecapPush(season:Season):Promise<RecapPushStats>{
 const stats=emptyRecapPushStats();
 if(!season.end_date||season.end_date>=berlinDate())return stats;
 const db=createAdminClient();
 const {data:club,error:clubError}=await db.from("clubs").select("display_name,name,is_test_club").eq("id",season.club_id).is("deleted_at",null).maybeSingle();
 if(clubError)throw clubError;
 if(!club||club.is_test_club)return stats;
 const {count,error:sessionError}=await db.from("sessions").select("id",{count:"exact",head:true}).eq("club_id",season.club_id).eq("season_id",season.id).eq("type","training").not("completed_at","is",null).lte("date",season.end_date);
 if(sessionError)throw sessionError;
 if(!count)return stats;
 const title="🏆 Das war eure Saison!";
 const body=(club.display_name||club.name||"Dein Verein")+" · Dein persönlicher Saisonrückblick ist da. Entdecke deine Highlights, eure Besten und deine Erfolge.";
 const url="/season-recap?season="+season.id;
 const ids=new Set<string>();
 for(let offset=0;;offset+=500){
  const {data,error}=await db.from("club_memberships").select("id,user_id").eq("club_id",season.club_id).order("id").range(offset,offset+499);
  if(error)throw error;
  for(const row of data??[])if(row.user_id)ids.add(row.user_id);
  if((data??[]).length<500)break;
 }
 // Only linked real players can access a personal recap. No guests or outsiders.
 const memberIds=[...ids];
 for(let offset=0;offset<memberIds.length;offset+=50){
  const batch=memberIds.slice(offset,offset+50);
  const {data:players,error:playerError}=await db.from("players").select("user_id").eq("club_id",season.club_id).eq("is_guest",false).in("user_id",batch);
  if(playerError)throw playerError;
  const eligible=[...new Set((players??[]).map(p=>p.user_id).filter((id):id is string=>typeof id==="string"&&id.length>0))];
  if(!eligible.length)continue;
  const rows=eligible.map(user_id=>({user_id,club_id:season.club_id,type:"season_recap",title,body,cta_href:url,cta_label:"Saisonrückblick ansehen",dedupe_key:"season_recap:"+season.club_id+":"+season.id+":"+user_id,payload:{seasonId:season.id}}));
  // Atomic per-user claim: a concurrent or repeated run gets no already inserted rows.
  const {data:claimed,error}=await db.from("user_notifications").upsert(rows,{onConflict:"dedupe_key",ignoreDuplicates:true}).select("user_id");
  if(error)throw error;
  const userIds=(claimed??[]).map(r=>r.user_id).filter((id):id is string=>typeof id==="string");
  stats.notifications+=userIds.length;
  if(!userIds.length)continue;
  try{
   const r=await sendPushToUsers({userIds,title,body,url,clubId:season.club_id,preference:"results"});
   stats.sent+=r.sent;stats.failed+=r.failed;stats.filtered+=r.filtered;
  }catch(error){stats.failed+=userIds.length;console.error("Season recap push failed",season.id,error);}
 }
 stats.seasons=1;
 return stats;
}
