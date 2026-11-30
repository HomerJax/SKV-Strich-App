"use client";

import Link from "next/link";
import { useState } from "react";

type Props={canManage:boolean;canTakeOpeningBalance:boolean;duesCentral:boolean;parentName:string|null;setupSaved:boolean};
export default function CashboxIntroductionWizard({canManage,canTakeOpeningBalance,duesCentral,parentName,setupSaved}:Props){
 const [step,setStep]=useState(0);
 const total=5;
 const items=[
  {eyebrow:"Willkommen",title:setupSaved?"Eure Mannschaftskasse ist eingerichtet.":"So funktioniert eure Mannschaftskasse.",description:"Alles rund ums Mannschaftsgeld auf einen Blick. Die normale Mannschaftskasse, Bierkasse und Beiträge bleiben übersichtlich getrennt.",bullet:"Du kannst diese Einführung jederzeit erneut starten."},
  {eyebrow:"Überblick",title:"Behalte eure Kasse im Blick.",description:canManage?"Du siehst den gebuchten Kassenstand und kannst Einnahmen oder Ausgaben erfassen. Jede Buchung erscheint im Verlauf.":"Du findest die Übersicht eurer Kasse und kannst den Buchungsverlauf nachvollziehen.",bullet:"Die Bierkasse wird nicht zum normalen Kassenstand addiert."},
  {eyebrow:canManage?"Verantwortung":"Deine Posten",title:canManage?"So verwaltest du Zahlungen.":"Hier siehst du, was noch offen ist.",description:canManage?"Als Kassenwart kannst du Buchungen erfassen, offene Posten kontrollieren und gemeldete Zahlungen prüfen.":"Unter „Offene Posten“ findest du deine Beiträge und Strafen. Eine gemeldete Zahlung wartet auf die Bestätigung durch den Kassenwart.",bullet:"Erst nach Prüfung des Geldeingangs gilt eine Zahlung als bestätigt."},
  {eyebrow:"Zusatzbereiche",title:"Alles dort, wo es hingehört.",description:duesCentral?`Mitgliedsbeiträge laufen zentral über ${parentName||"den Dachverein"}. Teamumlagen, Strafen und Bierkasse haben weiterhin eigene Bereiche.`:"Teambeiträge, Strafen und Bierkasse lassen sich nach Bedarf nutzen. Sie haben ihre eigenen Ansichten und Abläufe.",bullet:"Ihr müsst nicht alle Bereiche aktivieren, um die normale Mannschaftskasse zu nutzen."},
  {eyebrow:"Los geht’s",title:"Ihr seid startklar.",description:canManage?"Starte mit eurer ersten Buchung oder übernehmt optional einen vorhandenen Anfangsbestand, solange die Kasse noch leer ist.":"Öffne deine offenen Posten oder den Kassenverlauf. Mehr musst du für den Einstieg nicht wissen.",bullet:"Die Einführung kannst du später unter „Weitere Funktionen“ wiederholen."}
 ];
 const current=items[step];
 return <main className="fixed inset-0 z-[500] flex h-[100dvh] flex-col overflow-hidden bg-[#f5f6f8] text-slate-950">
  <header className="shrink-0 border-b border-slate-200 bg-[#f5f6f8] px-4 pb-4 pt-[max(14px,env(safe-area-inset-top))]">
   <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
    <Link href="/mannschaftskasse" className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700">Schließen</Link>
    <div className="text-center"><p className="text-[10px] font-black uppercase tracking-[.15em] text-slate-500">strikr · Mannschaftskasse</p><p className="mt-1 text-xs font-bold text-slate-800">Schritt {step+1} von {total}</p></div>
    <div className="w-[86px]"/>
   </div>
   <div className="mx-auto mt-4 flex max-w-xl gap-1.5" aria-label="Fortschritt">{items.map((_,i)=><div key={i} className={`h-1.5 flex-1 rounded-full ${i<=step?"bg-slate-950":"bg-slate-200"}`}/>)}</div>
  </header>
  <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col justify-center overflow-y-auto px-6 py-6">
   <div className="space-y-5">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-950 text-2xl text-white" aria-hidden>{["€","✓","↗","≡","✓"][step]}</div>
    <div>
     <p className="text-xs font-black uppercase tracking-[.18em] text-sky-700">{current.eyebrow}</p>
     <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{current.title}</h1>
     <p className="mt-4 text-base leading-7 text-slate-600">{current.description}</p>
    </div>
    <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">{current.bullet}</div>
    {step===4?<div className="grid gap-2">
      {canManage&&canTakeOpeningBalance?<Link href="/mannschaftskasse/anfangsbestand" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-bold">Optional: Anfangsbestand übernehmen</Link>:null}
      <Link href={canManage?"/mannschaftskasse/buchen":"/mannschaftskasse/offen"} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-bold">{canManage?"Erste Buchung erfassen":"Meine offenen Posten ansehen"}</Link>
    </div>:null}
   </div>
  </div>
  <footer className="shrink-0 border-t border-slate-200 bg-[#f5f6f8] px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3">
   <div className="mx-auto flex max-w-xl gap-3">
    <button type="button" disabled={step===0} onClick={()=>setStep(v=>Math.max(0,v-1))} className="min-h-12 flex-1 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-bold disabled:opacity-30">Zurück</button>
    {step===total-1?<Link href="/mannschaftskasse" className="flex min-h-12 flex-[1.7] items-center justify-center rounded-2xl bg-slate-950 px-4 text-center text-sm font-black text-white">Zur Mannschaftskasse</Link>:<button type="button" onClick={()=>setStep(v=>Math.min(total-1,v+1))} className="min-h-12 flex-[1.7] rounded-2xl bg-slate-950 px-4 text-sm font-black text-white">{step===0?"Einführung starten":"Weiter"}</button>}
   </div>
  </footer>
 </main>;
}
