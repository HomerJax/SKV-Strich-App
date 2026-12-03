"use client";
import { useState } from "react";
import Link from "next/link";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";

const options = [
  { id: "now", title: "Ab sofort", description: "Bisherige Siege dieser Saison zählen mit." },
  { id: "next", title: "Ab der nächsten Saison", description: "Alle Spieler starten gemeinsam bei null." },
  { id: "off", title: "Vorerst nicht", description: "Später in den Vereinseinstellungen aktivieren." },
] as const;
export default function BadgeLaunchPreview() {
  const [choice, setChoice] = useState<"now" | "next" | "off">("next");
  const [done, setDone] = useState(false);
  return <main className="min-h-[100dvh] bg-slate-950 text-white">
    <section className="mx-auto max-w-md space-y-4 px-5 pb-8 pt-5">
      <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-widest text-slate-400">Power User · Vorschau</span><Link href="/power-user" aria-label="Vorschau schließen" className="rounded-full border border-white/20 px-3 py-1 text-xl">×</Link></div>
      <div className="text-center text-3xl font-black tracking-tight">strikr</div>
      <div className="text-center text-xs font-semibold tracking-[.22em] text-amber-300">NEU · SAISON-BADGES</div>
      <div className="flex items-center justify-center gap-1 py-2">
        <AchievementBadgeVisual badgeKey="win_streak_3" size="xl"/>
        <AchievementBadgeVisual badgeKey="win_streak_10" size="xl"/>
        <AchievementBadgeVisual badgeKey="win_streak_5" size="xl"/>
      </div>
      <h1 className="text-center text-3xl font-black tracking-tight">Jeder Sieg zählt.</h1>
      <p className="text-center text-sm leading-6 text-slate-300">Belohnt eure Spieler für Siege mit exklusiven Saison-Badges – von Blech bis Legendär. Kostenlos für alle Teams.</p>
      <div className="space-y-2 border-t border-white/10 pt-4">
        <h2 className="font-bold">Wann wollt ihr starten?</h2>
        {options.map(o => <button key={o.id} type="button" aria-pressed={choice===o.id} onClick={()=>{setChoice(o.id);setDone(false)}} className={"flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left "+(choice===o.id?"border-emerald-400 bg-emerald-950/50":"border-white/15 bg-white/5")}><span><span className="block font-bold">{o.title}</span><span className="mt-1 block text-xs text-slate-300">{o.description}</span></span><span className="text-xl text-emerald-300">{choice===o.id?"✓":"○"}</span></button>)}
      </div>
      <button type="button" onClick={()=>setDone(true)} className="w-full rounded-2xl bg-emerald-300 p-4 font-black text-slate-950">{choice==="now"?"Jetzt starten":choice==="next"?"Für nächste Saison vormerken":"Später entscheiden"}</button>
      {done && <p role="status" className="rounded-xl border border-emerald-500/40 p-3 text-sm text-emerald-200">Auswahl simuliert. Keine Änderung gespeichert und keine Nachricht verschickt.</p>}
      <p className="text-center text-xs text-slate-400">Nur Vorschau · keine Aktivierung</p>
    </section>
  </main>;
}
