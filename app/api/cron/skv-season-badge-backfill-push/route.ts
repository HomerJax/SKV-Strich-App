import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push/send-push";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 if(!process.env.CRON_SECRET || req.headers.get("authorization")!=="Bearer "+process.env.CRON_SECRET) return NextResponse.json({error:"Unauthorized"},{status:401});
 if(process.env.VERCEL_ENV!=="production") return NextResponse.json({skipped:true});
 const db=createAdminClient();
 const clubId="108590d9-0877-4787-90a5-4679615b3b76";
 const {data,error}=await db.from("user_notifications").select("id,user_id,payload").eq("club_id",clubId).eq("type","badge_unlocked").eq("payload->>seasonRef","season:51").in("payload->>badgeKey",["season_kickoff","season_wins_1"]).gte("created_at","2026-12-14T00:00:00Z").lt("created_at","2026-12-15T00:00:00Z");
 if(error)return NextResponse.json({error:error.message},{status:500});
 const users=new Map<string,number>();
 for(const row of data??[]) if(!users.has(row.user_id))users.set(row.user_id,row.id);
 let claimed=0,sent=0,failed=0,filtered=0,skipped=0;
 for(const [userId,id] of users){
  // Claim via an atomic conditional update of one existing notification;
  // no new notification or repeat push on subsequent cron invocations.
  const row=(data??[]).find(r=>r.id===id);
  const {data:claim,error:claimError}=await db.from("user_notifications").update({payload:{...row?.payload,backfillPushClaimed:true}}).eq("id",id).eq("user_id",userId).is("payload->>backfillPushClaimed",null).select("id").maybeSingle();
  if(claimError){failed++;continue;}
  if(!claim)continue;
  claimed++;
  try{
   const result=await sendPushToUsers({userIds:[userId],clubId,title:"🏆 Dein neues Saison-Badge ist da!",body:"Du hast beim Saisonauftakt ein Badge verdient. Öffne strikr und feiere deinen Erfolg!",url:"/home",preference:"badges"});
   sent+=result.sent;failed+=result.failed;filtered+=result.filtered;if(result.skipped)skipped++;
   await db.from("user_notifications").update({payload:{...row?.payload,backfillPushClaimed:true,backfillPushResult:{sent:result.sent,failed:result.failed,filtered:result.filtered,skipped:result.skipped}}}).eq("id",id);
  }catch(e){failed++;console.error("SKV season badge backfill push failed",e);}
 }
 console.info("SKV badge backfill push",{claimed,sent,failed,filtered,skipped});
 return NextResponse.json({recipients:users.size,claimed,sent,failed,filtered,skipped});
}
