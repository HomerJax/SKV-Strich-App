"use client";
import { useState } from "react";
import Link from "next/link";
import { addCashTransactionAction } from "@/app/admin/penalties/cashbox-actions";

export default function BookingWizard() {
 const [step,setStep]=useState(1);
 const [kind,setKind]=useState<"income"|"expense"|null>(null);
 const [title,setTitle]=useState("");
 const [amount,setAmount]=useState("");
 const [category,setCategory]=useState("Sonstiges");
 const [notes,setNotes]=useState("");
 const [saving,setSaving]=useState(false);
 const canContinue=title.trim().length>0 && /^\d+(?:[,.]\d{1,2})?$/.test(amount.trim()) && Number(amount.replace(",","."))>0;
 return <div className="space-y-4">
  <div className="flex items-center justify-between text-xs font-bold text-slate-500"><span>Schritt {step} von 3</span><span>{step===1?"Buchungsart":step===2?"Angaben":"Prüfen"}</span></div>
  <div className="grid grid-cols-3 gap-2" aria-label="Fortschritt">{[1,2,3].map(n=><div key={n} className={`h-1.5 rounded-full ${n<=step?"bg-sky-500":"bg-slate-200"}`}/>)}</div>
  <form action={addCashTransactionAction} onSubmit={()=>setSaving(true)} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
   <input type="hidden" name="direction" value={kind||"income"}/>
   <input type="hidden" name="title" value={title}/>
   <input type="hidden" name="amount" value={amount}/>
   <input type="hidden" name="category" value={category}/>
   <input type="hidden" name="notes" value={notes}/>
   {step===1?<section className="space-y-3">
    <h2 className="text-xl font-black text-slate-950">Was möchtest du buchen?</h2>
    <p className="text-sm text-slate-500">Wähle die Buchungsart. Strafen und Bier laufen weiter über ihre eigenen Abläufe.</p>
    <div className="grid gap-3">
     {([{type:"income",title:"Einzahlung",help:"Geld ist tatsächlich eingegangen"},{type:"expense",title:"Ausgabe",help:"Geld wurde aus der Teamkasse ausgegeben"}] as const).map(item=><button type="button" key={item.type} onClick={()=>{setKind(item.type);setStep(2)}} className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 text-left hover:border-sky-400"><span><span className="block font-black">{item.title}</span><span className="text-sm text-slate-500">{item.help}</span></span><span className="text-xl text-slate-400">›</span></button>)}
    </div>
    <div className="mt-4 border-t border-slate-100 pt-4"><p className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-500">Andere Vorgänge</p><div className="grid gap-2 sm:grid-cols-2"><Link href="/admin/penalties?tab=penalties" className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold">+ Strafe erfassen ›</Link><Link href="/mannschaftskasse/bier" className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold">Bierkasse verwalten ›</Link><Link href="/admin/penalties?tab=contributions" className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold sm:col-span-2">+ Beitrag / Umlage erfassen ›</Link></div></div>
   </section>:null}
   {step===2?<section className="space-y-4">
    <h2 className="text-xl font-black">Details zur {kind==="expense"?"Ausgabe":"Einzahlung"}</h2>
    <p className="text-sm text-slate-500">Hier werden nur bereits erfolgte Zahlungen gebucht. Für offene Beiträge nutze „Beiträge“.</p>
    <label className="block text-sm font-bold">Wofür?<input required value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} placeholder={kind==="expense"?"z. B. Grillgut":"z. B. Mannschaftsspende"} className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-3 text-base"/></label>
    <label className="block text-sm font-bold">Betrag in €<input required inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="z. B. 15,00" className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-3 text-base"/></label>
    <label className="block text-sm font-bold">Kategorie<select value={category} onChange={e=>setCategory(e.target.value)} className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-3"><option>Sonstiges</option><option>Spende</option><option>Verpflegung</option><option>Ausrüstung</option><option>Platzmiete</option><option>Veranstaltung</option></select></label>
    <label className="block text-sm font-bold">Notiz (optional)<textarea value={notes} onChange={e=>setNotes(e.target.value)} maxLength={500} rows={2} className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-3"/></label>
    <div className="flex gap-2"><button type="button" onClick={()=>setStep(1)} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold">Zurück</button><button type="button" disabled={!canContinue} onClick={()=>setStep(3)} className="flex-1 rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white disabled:opacity-40">Weiter</button></div>
   </section>:null}
   {step===3?<section className="space-y-4">
    <h2 className="text-xl font-black">Buchung prüfen</h2>
    <div className="divide-y divide-slate-100 rounded-2xl bg-slate-50 p-4 text-sm">
     {([["Typ",kind==="expense"?"Ausgabe":"Einzahlung"],["Titel",title],["Betrag",amount+" €"],["Kategorie",category],["Status","Bereits bezahlt"]] as const).map(([k,v])=><div key={k} className="flex justify-between gap-4 py-2"><span className="text-slate-500">{k}</span><span className="text-right font-bold">{v}</span></div>)}
    </div>
    <p className="text-xs text-slate-500">Mit „Speichern“ wird der Kassenstand verändert. Strafen und Bier werden hier nicht zusätzlich gebucht.</p>
    <div className="flex gap-2"><button type="button" disabled={saving} onClick={()=>setStep(2)} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold">Zurück</button><button type="submit" disabled={saving||!canContinue} className="flex-1 rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white disabled:opacity-40">{saving?"Speichere …":"Verbindlich buchen"}</button></div>
   </section>:null}
  </form>
 </div>;
}
