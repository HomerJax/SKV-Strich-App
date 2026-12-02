import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import FeedbackForm from "./FeedbackForm";

export const dynamic="force-dynamic";
export const metadata={title:"Feedback | strikr"};
export default async function FeedbackPage({searchParams}:{searchParams?:Promise<{from?:string}>}){
 const ctx=await getAuthContext();
 if(!ctx.user)redirect("/login?next=%2Ffeedback");
 const params=await searchParams;
 const origin=typeof params?.from==="string"&&/^\/(?!\/)[a-zA-Z0-9/_-]{0,180}$/.test(params.from)&&params.from!=="/feedback"?params.from:"/home";
 const db=ctx.isPowerUser?createAdminClient():await createClient();
 const {data:club}=ctx.activeClubId?await db.from("clubs").select("name,display_name").eq("id",ctx.activeClubId).maybeSingle():{data:null};
 const name=[ctx.player?.first_name,ctx.player?.last_name].filter(Boolean).join(" ")||ctx.player?.nickname||"";
 return <main className="mx-auto max-w-lg space-y-5 px-4 py-6 pb-24">
  <Link href={origin} className="text-sm font-bold text-slate-600">← Zurück</Link>
  <div className="rounded-3xl bg-slate-950 p-6 text-white"><p className="text-xs font-black uppercase tracking-widest text-cyan-300">strikr · Gemeinsam besser</p><h1 className="mt-2 text-3xl font-black tracking-tight">Dein Feedback zählt.</h1><p className="mt-3 text-sm leading-6 text-slate-300">Etwas funktioniert nicht? Du hast eine Idee oder dir fehlt eine Funktion? Sag uns, was wir besser machen können.</p></div>
  <FeedbackForm name={name} club={club?.display_name||club?.name||""} email={ctx.user.email||""} origin={origin} directSend={Boolean(process.env.RESEND_FEEDBACK_API_KEY?.trim())}/>
 </main>;
}
