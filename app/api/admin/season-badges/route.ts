import { NextResponse } from "next/server";
import { getAuthContext,isActiveClubAdmin } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/admin";
import { berlinDate } from "@/lib/badges/season-rollout";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 const ctx=await getAuthContext();
 if(!ctx.user||!ctx.activeClubId||!isActiveClubAdmin(ctx))return NextResponse.json({error:"Nur Vereinsadmins können Saison-Badges aktivieren."},{status:403});
 if(!request.headers.get("content-type")?.startsWith("application/json")||request.headers.get("sec-fetch-site")==="cross-site")return NextResponse.json({error:"Ungültige Anfrage."},{status:400});
 const body=await request.json().catch(()=>null);
 if(!body||body.clubId!==ctx.activeClubId||!["now","next","off"].includes(body.choice))return NextResponse.json({error:"Ungültige Auswahl oder Vereinswechsel."},{status:400});
 const db=createAdminClient();const today=berlinDate();
 const {data:seasons,error}=await db.from("seasons").select("id,start_date,end_date").eq("club_id",ctx.activeClubId).order("start_date",{ascending:true});
 if(error)return NextResponse.json({error:"Saisons konnten nicht geladen werden."},{status:500});
 const current=(seasons??[]).find(s=>s.start_date&&s.start_date<=today&&(!s.end_date||s.end_date>=today));
 const future=(seasons??[]).find(s=>s.start_date&&s.start_date>today);
 let start:string|null=null;
 if(body.choice==="now"){if(!current?.start_date)return NextResponse.json({error:"Bitte zuerst eine aktuelle Saison anlegen."},{status:409});start=current.start_date;}
 if(body.choice==="next"){
  if(future?.start_date)start=future.start_date;
  else if(current?.end_date){const d=new Date(current.end_date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+1);start=d.toISOString().slice(0,10);}
  else return NextResponse.json({error:"Bitte zuerst die nächste Saison planen."},{status:409});
 }
 const {data,error:saveError}=await db.from("club_settings").update({season_badges_start_date:start}).eq("club_id",ctx.activeClubId).select("season_badges_start_date").single();
 if(saveError)return NextResponse.json({error:"Einstellung konnte nicht gespeichert werden."},{status:500});
 return NextResponse.json({start:data.season_badges_start_date});
}
