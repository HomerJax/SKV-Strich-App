import Link from "next/link";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatCents } from "@/lib/cashbox/money";
import { getMyOutstandingMembershipDues } from "@/lib/cashbox/membership-dues";

export default async function OpenCashboxPage(){
 const ctx=await requireCashboxAccess();
 const db=createAdminClient();
 const membershipDues=await getMyOutstandingMembershipDues();
 const outstandingDues=membershipDues.charges;
 const [{data:penalties},{data:settlements},{data:beer},{data:contributions},{data:dues}] = await Promise.all([
  db.from("penalties").select("id,player_id,reason,type,value,resolved_at").eq("club_id",ctx.clubId).is("resolved_at",null).order("created_at",{ascending:false}).limit(300),
  db.from("pilot_penalty_settlements").select("penalty_id,state").eq("club_id",ctx.clubId).limit(1000),
  db.from("beer_consumptions").select("id,player_id,total_cents,payment_status").eq("club_id",ctx.clubId).eq("payment_status","pending").limit(300),
  db.from("cash_contributions").select("id,title,amount_cents").eq("club_id",ctx.clubId).is("archived_at",null).limit(300),
  db.from("cash_contribution_members").select("contribution_id,player_id,status").eq("club_id",ctx.clubId).eq("status","open").limit(1000),
 ]);
 const states=new Map((settlements??[]).map(x=>[x.penalty_id,x.state]));
 const openPenalties=(penalties??[]).filter(p=>!["confirmed","cancelled"].includes(states.get(p.id)??"open"));
 const own=openPenalties.filter(p=>p.player_id===ctx.player?.id);
 const ownBeer=(beer??[]).filter(b=>b.player_id===ctx.player?.id);
 const contributionById=new Map((contributions??[]).map(c=>[c.id,c]));
 const ownDues=(dues??[]).filter(d=>d.player_id===ctx.player?.id&&contributionById.has(d.contribution_id));
 const teamReview=openPenalties.filter(p=>states.get(p.id)==="reported").length+(beer??[]).length;
 return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28"><div className="mx-auto max-w-2xl space-y-4">
  <Link href="/mannschaftskasse" className="text-sm font-bold text-slate-500">← Mannschaftskasse</Link>
  <header className="rounded-[26px] bg-slate-950 p-5 text-white"><span className="text-xs font-black uppercase tracking-widest text-sky-300">strikr · Kasse</span><h1 className="mt-2 text-2xl font-black">Offene Posten</h1><p className="mt-1 text-sm text-slate-300">Erst das, was noch erledigt werden muss.</p></header>
  <section className="rounded-2xl border border-slate-200 bg-white p-4">
   <div className="flex items-center justify-between"><h2 className="text-lg font-black">Meine Aufgaben</h2><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black">{own.length+ownBeer.length+ownDues.length+outstandingDues.length} offen</span></div>
   {own.length+ownBeer.length+ownDues.length+outstandingDues.length===0?<p className="mt-3 text-sm text-slate-500">Alles erledigt – aktuell keine offenen Vorgänge.</p>:null}
   <div className="mt-3 divide-y divide-slate-100">
    {own.slice(0,5).map(p=><Link key={p.id} href="/mannschaftskasse/strafen" className="flex items-center justify-between gap-3 py-3"><span><span className="block text-sm font-bold">{p.reason||"Strafe"}</span><span className="text-xs text-slate-500">{states.get(p.id)==="reported"?"Bestätigung ausstehend":"Offen · Strafe"}</span></span><span className="text-sm font-bold text-sky-700">Öffnen ›</span></Link>)}
    {ownBeer.slice(0,5).map(b=><Link key={b.id} href="/mannschaftskasse/bier-rangliste" className="flex items-center justify-between gap-3 py-3"><span className="text-sm font-bold">Bierzahlung · {formatCents(b.total_cents)}</span><span className="text-sm font-bold text-sky-700">Öffnen ›</span></Link>)}
    {ownDues.slice(0,5).map(d=><div key={d.contribution_id} className="flex justify-between gap-3 py-3 text-sm"><span className="font-bold">{contributionById.get(d.contribution_id)?.title||"Beitrag"}</span><span className="font-bold">{formatCents(contributionById.get(d.contribution_id)?.amount_cents??0)}</span></div>)}
    {outstandingDues.map(d=><Link key={`membership:${d.id}`} href={membershipDues.centrallyManaged?"/mannschaftskasse/beitraege?scope=parent":"/mannschaftskasse/beitraege"} className="flex items-center justify-between gap-3 py-3">
      <span className="min-w-0"><span className="block text-sm font-bold text-slate-950">{d.title} · {formatCents(d.amount_cents)}</span>
      <span className="block text-xs text-slate-500">{membershipDues.centrallyManaged?`Dachverein ${membershipDues.parentName} · `:""}{d.status==="reported"?"Zahlung gemeldet – Bestätigung ausstehend":"Mitgliedsbeitrag noch offen"}</span></span>
      <span className="shrink-0 text-sm font-bold text-sky-700">{d.status==="reported"?"Status ›":"Zahlung melden ›"}</span>
    </Link>)}
   </div>
   {own.length+ownBeer.length+ownDues.length+outstandingDues.length>15?<p className="mt-2 text-xs text-slate-500">Weitere offene Vorgänge in den jeweiligen Bereichen.</p>:null}
  </section>
  {outstandingDues.length>0?<p className="px-1 text-xs text-slate-500">Mitgliedsbeiträge erscheinen hier persönlich, auch wenn sie zentral vom Dachverein verwaltet werden. Eine gemeldete Zahlung bleibt bis zur Bestätigung sichtbar.</p>:null}
  {ctx.canManageCashbox?<section className="rounded-2xl border border-slate-200 bg-white p-4">
   <div className="flex items-center justify-between"><h2 className="text-lg font-black">Team verwalten</h2><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">{teamReview} zur Prüfung</span></div>
   <p className="mt-2 text-sm text-slate-500">Zahlungsbestätigungen, offene Strafen und Beiträge bleiben in ihren bewährten Prüfabläufen.</p>
   <div className="mt-4 grid gap-2 sm:grid-cols-2">
    <Link href="/admin/penalties?tab=penalties" className="rounded-xl bg-slate-950 px-4 py-3 text-center text-sm font-bold text-white">Strafen prüfen</Link>
    <Link href="/admin/penalties?tab=contributions" className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-bold">Beiträge prüfen</Link>
    {ctx.canManageBeer?<Link href="/mannschaftskasse/bier" className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-bold sm:col-span-2">Bierzahlungen bestätigen</Link>:null}
   </div>
  </section>:null}
 </div></main>;
}
