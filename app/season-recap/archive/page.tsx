import Link from "next/link";
import {Trophy} from "lucide-react";
import {requireClub} from "@/lib/auth/guards";
import {createClient} from "@/lib/supabase/server";
import {getServerI18n} from "@/lib/i18n/server";
import {redirect} from "next/navigation";
export const dynamic="force-dynamic";
export default async function Page(){
 const {clubId,player,isSupportView}=await requireClub();
 if(!player||isSupportView)redirect("/stats");
 const {locale}=await getServerI18n();const de=locale==="de";
 const today=new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Berlin"});
 const {data:seasons,error}=await (await createClient()).from("seasons").select("id,name,start_date,end_date").eq("club_id",clubId).lt("end_date",today).order("end_date",{ascending:false});
 const format=(d:string|null)=>d?d.split("-").reverse().join("."):"–";
 return <main className="min-h-screen bg-slate-50 pb-24"><section className="mx-auto max-w-lg space-y-4 p-4">
 <Link href="/stats" className="text-sm font-bold text-slate-600">{de?"← Meine Statistik":"← My stats"}</Link>
 <div className="rounded-3xl bg-gradient-to-br from-slate-950 to-slate-800 p-5 text-white"><Trophy className="mb-3 h-9 w-9 text-amber-300"/><h1 className="text-2xl font-black">{de?"Deine Saisonrückblicke":"Your season recaps"}</h1><p className="mt-2 text-sm text-slate-300">{de?"Deine Highlights und Erfolge bleiben hier jederzeit abrufbar.":"Revisit your highlights and achievements at any time."}</p></div>
 {error?<p className="rounded-2xl bg-white p-4 text-sm">{de?"Rückblicke konnten nicht geladen werden.":"Could not load recaps."}</p>:!seasons?.length?<p className="rounded-2xl bg-white p-4 text-sm">{de?"Noch keine abgeschlossene Saison.":"No completed season yet."}</p>:seasons.map(s=><Link key={s.id} href={`/season-recap?season=${s.id}`} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><Trophy className="h-7 w-7 shrink-0 text-amber-600"/><div className="flex-1"><h2 className="font-black">{s.name}</h2><p className="text-xs text-slate-500">{format(s.start_date)} – {format(s.end_date)}</p><p className="mt-1 text-sm font-bold text-slate-800">{de?"Rückblick ansehen":"View recap"}</p></div><span className="text-slate-500">›</span></Link>)}
 </section></main>;
}
