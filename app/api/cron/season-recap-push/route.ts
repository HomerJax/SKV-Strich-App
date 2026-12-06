import {NextRequest,NextResponse} from "next/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {berlinDate} from "@/lib/badges/season-rollout";
import {emptyRecapPushStats,sendSeasonRecapPush} from "@/lib/seasons/recap-push";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req:NextRequest){
 if(!process.env.CRON_SECRET||req.headers.get("authorization")!=="Bearer "+process.env.CRON_SECRET")return NextResponse.json({error:"Unauthorized"},{status:401});
 if(process.env.VERCEL_ENV!=="production")return NextResponse.json({skipped:true});
 const db=createAdminClient(),today=berlinDate(),since=new Date(today+"T12:00:00Z");
 since.setUTCDate(since.getUTCDate()-7);
 const totals=emptyRecapPushStats();
 try{
  const {data,error}=await db.from("seasons").select("id,club_id,name,end_date").lt("end_date",today).gte("end_date",since.toISOString().slice(0,10));
  if(error)throw error;
  for(const season of data??[]){
   const r=await sendSeasonRecapPush(season);
   totals.seasons+=r.seasons;totals.notifications+=r.notifications;totals.sent+=r.sent;totals.failed+=r.failed;totals.filtered+=r.filtered;
  }
  console.info("Season recap push",totals);
  return NextResponse.json({ok:true,...totals});
 }catch(error){console.error("Season recap cron failed",error);return NextResponse.json({error:"Season recap cron failed",...totals},{status:500});}
}
