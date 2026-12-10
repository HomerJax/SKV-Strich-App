import { NextRequest, NextResponse } from "next/server";
import { requireClub } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push/send-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: {params: Promise<{id:string}>}) {
  const id = Number((await context.params).id);
  if (!Number.isSafeInteger(id) || id < 1) return NextResponse.json({error:"Ungültiger Termin."},{status:400});
  const ctx = await requireClub();
  if (ctx.isSupportView) return NextResponse.json({error:"Support-Ansicht ist schreibgeschützt."},{status:403});
  const body = await request.json().catch(()=>null);
  if (!body || (body.reason != null && typeof body.reason !== "string")) return NextResponse.json({error:"Ungültige Anfrage."},{status:400});
  const db = createAdminClient();
  const {data,error} = await db.rpc("cancel_club_session",{
    p_session_id:id,p_club_id:ctx.clubId,p_actor:ctx.user.id,p_reason:(body.reason??"").trim().slice(0,300),
  });
  if(error) {
    const status = error.code==="42501"?403:error.code==="P0002"?404:error.code==="22023"?409:500;
    return NextResponse.json({error:status===500?"Termin konnte nicht abgesagt werden.":error.message},{status});
  }
  if(data?.already_cancelled) return NextResponse.json({ok:true,alreadyCancelled:true});
  if (!data || !Array.isArray(data.user_ids)) return NextResponse.json({error:"Absagestatus konnte nicht bestätigt werden."},{status:500});
  try {
    const push = await sendPushToUsers({userIds:data.user_ids,title:data.title,body:data.body,url:`/sessions/${id}`,clubId:ctx.clubId,preference:"announcements"});
    return NextResponse.json({ok:true,notified:data.user_ids.length,pushSent:push.sent,pushFailed:push.failed});
  } catch(e) {
    console.error("Session cancelled; push delivery failed",e);
    return NextResponse.json({ok:true,notified:data.user_ids.length,pushWarning:true});
  }
}
