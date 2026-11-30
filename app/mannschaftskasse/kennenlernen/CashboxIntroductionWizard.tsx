"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { BookOpen, Check, ChevronLeft, ChevronRight, ClipboardList, Landmark, ReceiptText, Wallet } from "lucide-react";

type Props={
  canManage:boolean;
  hasParent:boolean;
  duesCentral:boolean;
  setupSaved:boolean;
};

export default function CashboxIntroductionWizard({canManage,hasParent,duesCentral,setupSaved}:Props){
  const [step,setStep]=useState(0);
  const items=[
    {
      eyebrow:"Willkommen",
      title:"Die Mannschaftskasse. Einfach erklärt.",
      description:"In strikr behaltet ihr Einnahmen, Ausgaben und offene Beträge im Blick – übersichtlich und für die Mannschaft nachvollziehbar.",
      insight:"Diese Einführung erklärt die Funktionen. Sie nimmt keine Einstellungen vor.",
      icon:BookOpen,
    },
    {
      eyebrow:"Mannschaftskasse",
      title:"Was kommt rein, was geht raus?",
      description:"Einnahmen und Ausgaben werden als Buchungen festgehalten. Der Kassenverlauf zeigt, was passiert ist; der gebuchte Kassenstand ergibt sich daraus.",
      insight:"Die Bierkasse ist ein eigener Bereich und wird nicht einfach mit der normalen Teamkasse vermischt.",
      icon:Wallet,
    },
    {
      eyebrow:"Offene Posten",
      title:"Wer muss noch etwas bezahlen?",
      description:"Offene Beiträge oder Strafen werden den betroffenen Mitgliedern angezeigt. So kann jeder seine eigenen ausstehenden Beträge nachvollziehen.",
      insight:"Eine gemeldete Zahlung ist noch keine bestätigte Zahlung. Erst der geprüfte Geldeingang schließt den Vorgang ab.",
      icon:ReceiptText,
    },
    {
      eyebrow:"Verantwortung",
      title:"Wer sieht was – und wer verwaltet?",
      description:canManage
        ?"Als Teamadmin oder Kassenwart kannst du Buchungen verwalten und eingegangene Zahlungen bestätigen. Spieler sehen ihre persönlichen offenen Posten und die für Mitglieder vorgesehenen Ansichten."
        :"Du siehst deine eigenen offenen Posten und die für Mitglieder vorgesehenen Kassenansichten. Buchungen verwalten und Zahlungen bestätigen die zuständigen Teamadmins oder Kassenwarte.",
      insight:"Das sorgt für Transparenz, ohne dass jedes Mannschaftsmitglied Buchungen bearbeiten kann.",
      icon:ClipboardList,
    },
    {
      eyebrow:hasParent?"Beiträge & Vereinsstruktur":"Weitere Bereiche",
      title:hasParent?"Mannschaft und Dachverein sind getrennt.":"Alles hat seinen eigenen Platz.",
      description:hasParent
        ?duesCentral
          ?"Wenn euer Dachverein Mitgliedsbeiträge zentral verwaltet, erscheinen sie in einer gemeinsamen Beitragsübersicht. Die normale Mannschaftskasse, Teamumlagen, Strafen und Bierkasse bleiben getrennte Bereiche."
          :"Bei euch gibt es einen Dachverein. Mitgliedsbeiträge werden derzeit pro Mannschaft verwaltet; Teamkasse, Strafen und Bierkasse haben weiterhin ihre eigenen Bereiche."
        :"Neben der normalen Mannschaftskasse gibt es bei Bedarf Teambeiträge, Strafen und eine Bierkasse. Jeder Bereich hat seinen eigenen Ablauf – auch ganz ohne Dachverein.",
      insight:"Nicht jede Mannschaft nutzt alle Bereiche. Das Grundprinzip bleibt immer gleich: nachvollziehbar und getrennt.",
      icon:Landmark,
    },
    {
      eyebrow:"Das war’s schon",
      title:"Jetzt kennst du die Grundlagen.",
      description:"Du weißt, wofür die Mannschaftskasse da ist, wie offene Posten funktionieren und welche Aufgaben Kassenwarte übernehmen.",
      insight:"Die Einführung kannst du jederzeit über „Einführung & Kasseneinstellungen“ erneut ansehen.",
      icon:Check,
    },
  ];
  const current=items[step];
  const CurrentIcon=current.icon;
  return <main className="fixed inset-0 z-[500] flex h-[100dvh] flex-col overflow-hidden bg-[#f5f6f8] text-slate-950">
    <header className="shrink-0 border-t-[3px] border-t-slate-950 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)] shadow-sm">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:h-[72px]">
        <div className="flex items-center gap-2">
          <Image src="/icon-dark.png" alt="strikr" width={40} height={40} className="h-9 w-9 rounded-xl sm:h-10 sm:w-10" priority/>
          <span className="text-[28px] font-black lowercase leading-none tracking-[-.04em] sm:text-[32px]">strikr</span>
        </div>
        <Link href="/mannschaftskasse" className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-700">Schließen</Link>
      </div>
    </header>
    <div className="shrink-0 border-b border-slate-200/80 bg-white/70 px-5 py-3">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
        <span className="text-xs font-bold text-slate-600">Mannschaftskasse kennenlernen</span>
        <span className="text-xs font-bold tabular-nums text-slate-500">{step+1} / {items.length}</span>
      </div>
      <div className="mx-auto mt-3 flex max-w-xl gap-1.5" aria-label="Fortschritt">
        {items.map((_,i)=><span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i<=step?"bg-slate-950":"bg-slate-200"}`}/>)}
      </div>
    </div>
    <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col justify-center overflow-y-auto px-6 py-6 sm:px-7">
      <section key={step} className="space-y-5">
        <div className="flex h-14 w-14 items-center justify-center rounded-[18px] border border-slate-200 bg-white shadow-sm">
          <CurrentIcon size={28} strokeWidth={1.8} className="text-slate-950"/>
        </div>
        <div>
          <p className="text-[11px] font-black uppercase tracking-[.19em] text-sky-700">{current.eyebrow}</p>
          <h1 className="mt-3 text-[29px] font-black leading-[1.13] tracking-tight sm:text-4xl">{current.title}</h1>
          <p className="mt-4 text-[15px] leading-7 text-slate-600">{current.description}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
          <div className="flex gap-3">
            <Check className="mt-0.5 shrink-0 text-slate-700" size={18}/>
            <p className="text-sm leading-6 text-slate-700">{current.insight}</p>
          </div>
        </div>
        {canManage && step===0 ? <Link href="/mannschaftskasse/setup?module=full" className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm font-bold text-slate-950">Du kennst die Kasse schon? Direkt zu den Einstellungen <ChevronRight size={18}/></Link> : null}
        {canManage && step===items.length-1 ? <Link href="/mannschaftskasse/setup?module=full" className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm font-bold text-slate-950">Kasseneinstellungen öffnen <ChevronRight size={18}/></Link> : null}
      </section>
    </div>
    <footer className="shrink-0 border-t border-slate-200 bg-white px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3">
      <div className="mx-auto flex max-w-xl gap-3">
        <button type="button" disabled={step===0} onClick={()=>setStep(v=>Math.max(0,v-1))} className="flex min-h-12 flex-1 items-center justify-center gap-1 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-bold disabled:opacity-30"><ChevronLeft size={17}/> Zurück</button>
        {step===items.length-1
          ?<Link href="/mannschaftskasse" className="flex min-h-12 flex-[1.7] items-center justify-center rounded-2xl bg-slate-950 px-4 text-center text-sm font-black text-white">Einführung beenden <Check size={17} className="ml-2"/></Link>
          :<button type="button" onClick={()=>setStep(v=>Math.min(items.length-1,v+1))} className="flex min-h-12 flex-[1.7] items-center justify-center gap-2 rounded-2xl bg-slate-950 px-4 text-sm font-black text-white">Weiter <ChevronRight size={17}/></button>}
      </div>
    </footer>
  </main>;
}
