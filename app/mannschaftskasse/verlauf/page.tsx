import Link from "next/link";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatCents } from "@/lib/cashbox/money";

export default async function CashboxHistoryPage({searchParams}:{searchParams?:Promise<{kind?:string}>}){
 const ctx=await requireCashboxAccess();
 const filter=(await searchParams)?.kind;
 const db=createAdminClient();
 const query=db.from("cash_transactions").select("id,amount_cents,title,kind,category,occurred_on,created_at").eq("club_id",ctx.clubId).order("created_at",{ascending:false}).limit(150);
 const {data:transactions,error}=ctx.canManageCashbox?await query:{data:[],error:null};
 if(error)throw new Error("Buchungsverlauf konnte nicht geladen werden.");
 const items=(transactions??[]).filter(t=>filter==="income"?t.amount_cents>0:filter==="expense"?t.amount_cents<0:true);
 const choices=[{key:"all",title:"Alle"},{key:"income",title:"Einnahmen"},{key:"expense",title:"Ausgaben"}];
 return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28"><div className="mx-auto max-w-2xl space-y-4">
  <Link href="/mannschaftskasse" className="text-sm font-bold text-slate-500">← Mannschaftskasse</Link>
  <header className="rounded-[26px] bg-slate-950 p-5 text-white"><span className="text-xs font-black uppercase tracking-widest text-sky-300">strikr · Kasse</span><h1 className="mt-2 text-2xl font-black">Buchungsverlauf</h1><p className="mt-1 text-sm text-slate-300">Gebuchte Ein- und Ausgaben – keine offenen Forderungen.</p></header>
  {ctx.canManageCashbox?<><nav aria-label="Buchungsfilter" className="flex flex-wrap gap-2">{choices.map(c=><Link key={c.key} href={c.key==="all"?"/mannschaftskasse/verlauf":"/mannschaftskasse/verlauf?kind="+c.key} className={`rounded-full px-4 py-2 text-xs font-bold ${(filter||"all")===c.key?"bg-slate-950 text-white":"border border-slate-200 bg-white text-slate-700"}`}>{c.title}</Link>)}</nav>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {items.length===0?<p className="p-5 text-sm text-slate-500">Keine Buchungen in dieser Auswahl.</p>:null}
      <div className="divide-y divide-slate-100">{items.map(t=><div key={t.id} className="flex items-center justify-between gap-3 p-4 text-sm">
       <div className="min-w-0"><span className="block truncate font-bold text-slate-950">{t.title}</span><span className="text-xs text-slate-500">{t.category} · {new Date(t.occurred_on||t.created_at).toLocaleDateString("de-DE")}{t.kind==="reversal"?" · Storno":""}</span></div>
       <span className={`shrink-0 font-black tabular-nums ${t.amount_cents>=0?"text-emerald-700":"text-slate-950"}`}>{formatCents(t.amount_cents)}</span>
      </div>)}</div>
    </section>
    <p className="text-xs text-slate-500">Die letzten 150 Buchungen. Der vollständige Verlauf und Stornos bleiben in der erweiterten Kassenverwaltung verfügbar.</p>
    <Link href="/admin/penalties?tab=transactions" className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-bold">Vollständiges Kassenbuch öffnen</Link>
  </>:<section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-black">Meine Vorgänge</h2><p className="mt-2 text-sm text-slate-500">Als Spieler siehst du deine offenen Strafen und Bierzahlungen in den jeweiligen Bereichen. Die Team-Finanzbuchungen sind nur für Kassenverantwortliche sichtbar.</p><Link href="/mannschaftskasse/offen" className="mt-4 inline-block text-sm font-bold text-sky-700">Meine offenen Posten →</Link></section>}
 </div></main>;
}
