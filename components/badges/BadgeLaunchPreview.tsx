"use client";
import { useState } from "react";
import Link from "next/link";

const options = [
  { id: "now", title: "Ab sofort", description: "Bisherige Siege dieser Saison zählen mit." },
  { id: "next", title: "Ab der nächsten Saison", description: "Alle Spieler starten gemeinsam bei null." },
  { id: "off", title: "Vorerst nicht", description: "Später in den Vereinseinstellungen aktivieren." },
] as const;
const views = [{id:"admin",label:"Admin"},{id:"player",label:"Spieler"},{id:"skv",label:"SKV-Spieler"}] as const;
const artwork = [
  {src:"/badges/attendance/attendance_streak_10.png",alt:"Teilnahme und Disziplin"},
  {src:"/badges/attendance/attendance_streak_15.png",alt:"Goldenes Teilnahme-Badge"},
  {src:"/badges/attendance/attendance_streak_20.png",alt:"Legendäres Teilnahme-Badge"},
];
export default function BadgeLaunchPreview() {
  const [view,setView]=useState<"admin"|"player"|"skv">("admin");
  const [choice,setChoice]=useState<"now"|"next"|"off">("next");
  const [done,setDone]=useState(false);
  const admin=view==="admin";
  const skv=view==="skv";
  return <main className="min-h-[100dvh] bg-[#080f1c] text-white">
    <section className="mx-auto max-w-md space-y-4 px-4" style={{paddingTop:"max(16px, env(safe-area-inset-top))",paddingBottom:"max(24px, env(safe-area-inset-bottom))"}}>
      <div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Power User · Vorschau</span><Link href="/power-user" aria-label="Vorschau schließen" className="rounded-full border border-white/20 px-3 py-1 text-xl">×</Link></div>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1">{views.map(v=><button type="button" key={v.id} aria-pressed={view===v.id} onClick={()=>{setView(v.id);setDone(false)}} className={"rounded-lg px-1 py-2 text-xs font-bold "+(view===v.id?"bg-white text-slate-950":"text-slate-300")}>{v.label}</button>)}</div>
      {skv&&<p className="text-center text-[11px] text-amber-200">SKV · Simulation · 3 Tage nach Saisonabschluss</p>}
      <div className="text-center text-3xl font-black tracking-tight">strikr</div>
      <div className="text-center text-[10px] font-bold tracking-[.22em] text-amber-300">{skv?"NEUE SAISON · NEUE ZIELE":"NEU · SAISON-BADGES"}</div>
      <div className="grid grid-cols-3 items-center gap-1 py-2">{artwork.map((a,i)=><div key={a.src} className={"overflow-hidden rounded-xl border border-white/10 bg-[#080f1c] shadow-lg "+(i===1?"scale-105":"")}><img src={a.src} alt={a.alt} className="aspect-square w-full object-contain" /></div>)}</div>
      <h1 className="text-center text-3xl font-black tracking-tight">{skv?"Neue Saison. Neue Ziele.":"Jeder Sieg zählt."}</h1>
      <p className="text-center text-sm leading-6 text-slate-300">{admin?"Belohnt eure Spieler für Siege und regelmäßige Teilnahme mit exklusiven Saison-Badges – von Blech bis Legendär.":skv?"Ab Saison 2027 kannst du für deine Siege und deinen Einsatz auf dem Platz exklusive Saison-Badges sammeln. Alle starten gemeinsam bei null.":"Deine Siege und dein Einsatz auf dem Platz werden zu besonderen Auszeichnungen. Sammle Saison-Badges und teile deine Erfolge."}</p>
      <p className="text-center text-xs font-semibold text-emerald-300">Saison-Badges sind kostenlos.</p>
      {admin?<div className="space-y-2 border-t border-white/10 pt-4"><h2 className="font-bold">Wann wollt ihr starten?</h2>{options.map(o=><button key={o.id} type="button" aria-pressed={choice===o.id} onClick={()=>{setChoice(o.id);setDone(false)}} className={"flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left "+(choice===o.id?"border-emerald-400 bg-emerald-950/50":"border-white/15 bg-white/5")}><span><span className="block font-bold">{o.title}</span><span className="mt-1 block text-xs text-slate-300">{o.description}</span></span><span className="text-xl text-emerald-300">{choice===o.id?"✓":"○"}</span></button>)}</div>:<div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm"><p>🏆 Gewinne Badges für deine sportlichen Erfolge.</p><p>🎯 Verfolge dein nächstes Ziel auf Home.</p><p>📲 Teile deine schönsten Erfolge.</p>{!skv&&<p className="border-t border-white/10 pt-3 font-semibold text-amber-200">Sprich euren Admin an, damit ihr gemeinsam mit den neuen Saison-Badges starten könnt.</p>}</div>}
      <button type="button" onClick={()=>setDone(true)} className="w-full rounded-2xl bg-emerald-300 p-4 font-black text-slate-950">{admin?(choice==="now"?"Jetzt starten":choice==="next"?"Für nächste Saison vormerken":"Später entscheiden"):skv?"Auf geht’s!":"Alles klar!"}</button>
      {done&&<p role="status" className="rounded-xl border border-emerald-500/40 p-3 text-sm text-emerald-200">Vorschau bestätigt. Keine Änderung gespeichert und keine Nachricht verschickt.</p>}
      <p className="text-center text-[11px] text-slate-400">Nur Vorschau · keine Aktivierung</p>
    </section>
  </main>;
}
