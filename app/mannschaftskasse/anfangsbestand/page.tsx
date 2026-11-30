import Link from "next/link";
import { redirect } from "next/navigation";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveOpeningBalanceAction } from "./actions";

export default async function OpeningBalancePage({searchParams}:{searchParams?:Promise<{error?:string}>}){
 const ctx=await requireCashboxAccess({manage:true});
 if(ctx.isSupportView)redirect("/mannschaftskasse");
 const db=createAdminClient();
 const {count,error}=await db.from("cash_transactions").select("id",{count:"exact",head:true}).eq("club_id",ctx.clubId);
 if(error)throw new Error("Kassenbuch konnte nicht geprüft werden.");
 const existing=(count??0)>0;
 const q=await searchParams;
 return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28">
  <div className="mx-auto max-w-xl space-y-4">
   <Link href="/mannschaftskasse" className="text-sm font-bold text-slate-500">← Mannschaftskasse</Link>
   <header className="rounded-3xl bg-slate-950 p-5 text-white">
    <p className="text-xs font-black uppercase tracking-widest text-sky-300">Erste Einrichtung · optional</p>
    <h1 className="mt-2 text-2xl font-black">Anfangsbestand übernehmen</h1>
    <p className="mt-2 text-sm leading-6 text-slate-300">Habt ihr bereits Geld in eurer Mannschaftskasse? Hier übernehmt ihr den aktuellen Anfangsbestand genau einmal.</p>
   </header>
   {existing?<section className="rounded-2xl border border-slate-200 bg-white p-5">
    <h2 className="text-base font-black">Euer Kassenbuch enthält bereits Buchungen</h2>
    <p className="mt-2 text-sm leading-6 text-slate-600">Eine nachträgliche Übernahme könnte Geld doppelt zählen. Deshalb ist die automatische Anfangsbuchung jetzt gesperrt. Prüfe den Verlauf und kläre Korrekturen mit dem Kassenwart.</p>
    <Link href="/mannschaftskasse/verlauf" className="mt-4 inline-block text-sm font-bold text-sky-800">Kassenverlauf ansehen →</Link>
   </section>:<section className="rounded-2xl border border-slate-200 bg-white p-5">
     <h2 className="text-lg font-black">Wie viel ist schon in der Kasse?</h2>
     <p className="mt-2 text-sm leading-6 text-slate-600">Trage nur den tatsächlichen Bestand der normalen Mannschaftskasse ein. Nicht Bierkasse oder bereits separat erfasste Einnahmen dazurechnen.</p>
     {q?.error?<p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{q.error==="existing"?"Es wurden bereits Buchungen erfasst. Der Anfangsbestand kann nicht erneut übernommen werden.":"Die Buchung konnte nicht gespeichert werden. Prüfe den Betrag und versuche es erneut."}</p>:null}
     <form action={saveOpeningBalanceAction} className="mt-4 space-y-4">
       <label className="block text-sm font-bold text-slate-900">Anfangsbestand in €
        <input required name="amount" inputMode="decimal" placeholder="z. B. 125,50" className="mt-1 block w-full rounded-xl border border-slate-300 p-3 text-base"/>
       </label>
       <p className="text-xs leading-5 text-slate-500">Beim Speichern wird genau eine echte Buchung „Übernommener Anfangsbestand“ im Kassenverlauf erfasst. Das ist keine neue Einzahlung.</p>
       <button className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Anfangsbestand verbindlich übernehmen</button>
     </form>
     <Link href="/mannschaftskasse?guide=1#kassen-einfuehrung" className="mt-3 block text-center text-sm font-bold text-slate-600">Kein Anfangsbestand · Überspringen</Link>
    </section>}
  </div>
 </main>;
}
