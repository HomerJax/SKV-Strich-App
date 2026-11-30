import Link from "next/link";
import { redirect } from "next/navigation";
import { requireClub } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function DachvereinCashboxPage(){
 const ctx=await requireClub();
 if(ctx.isSupportView) redirect("/mannschaftskasse");
 const db=createAdminClient();
 const {data:org,error:orgError}=await db.from("pilot_parent_clubs").select("name,admin_user_ids").eq("owner_club_id",ctx.clubId).maybeSingle();
 if(orgError||!org||(!ctx.isPowerUser&&!org.admin_user_ids?.includes(ctx.user.id))) redirect("/mannschaftskasse");
 const {data:links,error:linkError}=await db.from("pilot_parent_club_team_links").select("target_club_id,status").eq("owner_club_id",ctx.clubId).eq("status","linked");
 if(linkError)throw new Error("Dachvereins-Mannschaften konnten nicht geladen werden.");
 const clubIds=[ctx.clubId,...(links??[]).map(l=>l.target_club_id)];
 const {data:clubs,error:clubsError}=await db.from("clubs").select("id,display_name,name").in("id",clubIds).is("deleted_at",null);
 if(clubsError)throw new Error("Mannschaften konnten nicht geladen werden.");
 const sorted=(clubs??[]).sort((a,b)=>a.id===ctx.clubId?-1:b.id===ctx.clubId?1:(a.display_name||"").localeCompare(b.display_name||""));
 return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28"><div className="mx-auto max-w-2xl space-y-4">
  <Link href="/mannschaftskasse" className="text-sm font-bold text-slate-500">← Mannschaftskasse</Link>
  <header className="rounded-[26px] bg-slate-950 p-5 text-white"><span className="text-xs font-black uppercase tracking-widest text-sky-300">strikr · Dachverein</span><h1 className="mt-2 text-2xl font-black">{org.name}</h1><p className="mt-2 text-sm text-slate-300">Mannschaftskassen im Dachverein – jede Mannschaft bleibt unabhängig.</p></header>
  <Link href="/mannschaftskasse/beitraege?scope=parent" className="flex items-center justify-between gap-4 rounded-2xl border border-sky-200 bg-white p-4">
    <span><span className="block text-xs font-black uppercase tracking-widest text-sky-700">Dachverein · Beiträge</span><span className="mt-1 block text-lg font-black text-slate-950">Mitgliedsbeiträge</span><span className="mt-1 block text-sm text-slate-500">Zentral oder pro Team verwalten – hier festlegen</span></span><span aria-hidden="true" className="text-2xl text-slate-500">›</span>
  </Link>
  <section className="space-y-3"><h2 className="text-lg font-black">Mannschaften <span className="text-sm font-medium text-slate-500">({sorted.length})</span></h2>
   {sorted.map(team=><article key={team.id} className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between gap-3"><div><h3 className="font-black text-slate-950">{team.display_name||team.name||"Mannschaft"}</h3><p className="mt-1 text-xs text-slate-500">{team.id===ctx.clubId?"Verwaltende Mannschaft":"Eigenständige Mannschaft"}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">Getrennte Kasse</span></div>
    <p className="mt-3 text-sm text-slate-600">Buchungen und offene Posten werden nur im jeweiligen Team angezeigt.</p>
    {team.id===ctx.clubId?<Link href="/mannschaftskasse" className="mt-3 inline-block rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white">Teamkasse öffnen</Link>:<Link href="/select-club" className="mt-3 inline-block rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-800">Mannschaft wechseln</Link>}
   </article>)}
  </section>
  <p className="text-xs leading-5 text-slate-500">Es gibt hier bewusst keine addierten Kontostände und keinen Zugriff auf fremde Kassen. Für die operative Verwaltung brauchst du die entsprechende Team-Berechtigung.</p>
  <Link href="/admin/organization" className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-bold">Dachverein verwalten</Link>
 </div></main>;
}
