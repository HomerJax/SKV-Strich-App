import {NextRequest,NextResponse} from "next/server";
import {getAuthContext,isActiveClubAdmin} from "@/lib/auth/context";
import {createAdminClient} from "@/lib/supabase/admin";
import {berlinDate} from "@/lib/badges/season-rollout";
import {sendSeasonRecapPush} from "@/lib/seasons/recap-push";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function POST(req:NextRequest){
 const ctx=await getAuthContext();
 if(!ctx.user||!ctx.activeClubId||!isActiveClubAdmin(ctx))return NextResponse.json({error:"Forbidden"},{status:403});
 if(req.headers.get("sec-fetch-site")==="cross-site"||req.headers.get("origin")&&req.headers.get("origin")!==req.nextUrl.origin)return NextResponse.json({error:"Forbidden"},{status:403});
 const back=new URL("/admin/season-transition",req.url);
 try{
  if(process.env.VERCEL_ENV!=="production")throw Error("Versand nur in Production.");
  const form=await req.formData(),id=Number(form.get("seasonId"));
  if(form.get("clubId")!==ctx.activeClubId||!Number.isSafeInteger(id)||id<=0)throw Error("Ungültige Saison oder Vereinswechsel.");
  const {data,error}=await createAdminClient().from("seasons").select("id,club_id,name,end_date").eq("id",id).eq("club_id",ctx.activeClubId).lt("end_date",berlinDate()).maybeSingle();
  if(error||!data)throw Error("Keine abgeschlossene Saison gefunden.");
  const r=await sendSeasonRecapPush(data);
  back.searchParams.set("message",r.notifications===0?"Keine neuen Empfänger. Bereits versandte Meldungen werden nicht wiederholt.":r.notifications+" neue App-Nachrichten · "+r.sent+" Push-Zustellungen von Firebase angenommen · "+r.failed+" fehlgeschlagen · "+r.filtered+" durch Einstellungen ausgeschlossen.");
 }catch(error){console.error("Manual season recap push",error);back.searchParams.set("error","Versand nicht vollständig möglich. Bitte erneut prüfen.");}
 return NextResponse.redirect(back,303);
}
