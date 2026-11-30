import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push/send-push";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 if(!process.env.CRON_SECRET || req.headers.get("authorization")!=="Bearer "+process.env.CRON_SECRET) return NextResponse.json({error:"Unauthorized"},{status:401});
 if(process.env.VERCEL_ENV!=="production") return NextResponse.json({skipped:true});
 const db=createAdminClient();
 const {data:clubs,error:ce}=await db.from("clubs").select("id").is("deleted_at",null);
 if(ce) return NextResponse.json({error:"clubs"},{status:500});
 const ids=(clubs??[]).map(c=>c.id);
 if(!ids.length)return NextResponse.json({sent:0});
 const {data:members,error:me}=await db.from("club_memberships").select("user_id,club_id").in("club_id",ids).in("role",["admin","owner"]);
 if(me)return NextResponse.json({error:"members"},{status:500});
 const unique=new Map((members??[]).map(m=>[m.user_id,m.club_id]));
 const title="Eure Mannschaftskasse. Jetzt noch besser!";
 const body="Mitgliedsbeiträge, Bierkasse, Glücksrad, Kassenwarte und mehr Transparenz. Entdeckt die neuen Möglichkeiten eurer Mannschaftskasse!";
 let sent=0,failed=0,filtered=0,claimed=0;
 for(const [userId,clubId] of unique){
  const key="cashbox_launch_20261130:"+userId;
  const {error}=await db.from("user_notifications").insert({user_id:userId,club_id:clubId,type:"club_announcement",title,body,cta_href:"/mannschaftskasse",cta_label:"Mannschaftskasse öffnen",dedupe_key:key});
  if(error?.code==="23505")continue;
  if(error){failed++;continue;}
  claimed++;
  try{const r=await sendPushToUsers({userIds:[userId],title,body,url:"/mannschaftskasse",preference:"announcements"});sent+=r.sent;failed+=r.failed;filtered+=r.filtered;}catch(e){failed++;console.error("cashbox launch push failed",e);}
 }
 console.info("cashbox launch result",{claimed,sent,failed,filtered});
 return NextResponse.json({claimed,sent,failed,filtered});
}
