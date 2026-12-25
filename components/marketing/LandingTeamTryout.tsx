"use client";
import { useState } from "react";
import Link from "next/link";
const names = ["Alex","Ben","Chris","Daniel","Emil","Flo","Jan","Kai","Leo","Marco","Nico","Tom"];
const strengths = [5,4,3,2,1,5,4,3,2,1,4,2];
export default function LandingTeamTryout({isEnglish,signupHref}:{isEnglish:boolean;signupHref:string}) {
 const [teams,setTeams]=useState<number[][] | null>(null);
 function generate(){
  const order=names.map((_,i)=>i).sort((a,b)=>strengths[b]-strengths[a] || Math.random()-.5);
  const a:number[]=[],b:number[]=[]; let sa=0,sb=0;
  for(const i of order){if(a.length<6&&(b.length===6||sa<=sb)){a.push(i);sa+=strengths[i];}else{b.push(i);sb+=strengths[i];}}
  setTeams([a,b]);
 }
 return <section id="try-teams" className="mx-auto mt-6 max-w-xl scroll-mt-6 rounded-3xl border border-cyan-300/30 bg-slate-950 p-4 text-left sm:p-6">
 <h2 className="text-xl font-black text-white">{isEnglish?"Try balanced teams now":"Teste den Teamgenerator"}</h2>
 <p className="mt-1 text-sm text-white/75">{isEnglish?"12 sample players. No account needed.":"12 Beispielspieler. Keine Anmeldung nötig."}</p>
 <div className="mt-3 grid grid-cols-2 gap-2">{(teams??[names.map((_,i)=>i).slice(0,6),names.map((_,i)=>i).slice(6)]).map((group,j)=><div key={j} className="rounded-xl border border-white/15 p-3"><div className="mb-2 text-xs font-bold text-cyan-300">{teams?"Team "+(j===0?"A":"B"):(isEnglish?"Players":"Spieler")+" "+(j+1)}{teams?" · "+group.reduce((sum,i)=>sum+strengths[i],0):""}</div>{group.map(i=><div key={i} className="flex justify-between text-sm text-white"><span>{names[i]}</span><span className="text-white/60">{strengths[i]}</span></div>)}</div>)}</div>
 <button type="button" onClick={generate} data-analytics-event="landing_mini_generator_click" className="mt-4 min-h-12 w-full rounded-xl bg-cyan-300 px-4 font-black text-slate-950">{teams?(isEnglish?"Generate again":"Neu auslosen"):(isEnglish?"Generate teams":"Faire Teams generieren")}</button>
 {teams&&<Link href={signupHref} data-analytics-event="landing_mini_generator_signup_click" className="mt-3 flex min-h-12 items-center justify-center rounded-xl bg-white px-4 text-center text-sm font-black text-slate-950">{isEnglish?"Create teams with your own players":"Jetzt mit deinen eigenen Spielern starten"}</Link>}
 <p className="mt-2 text-xs text-white/60">{isEnglish?"Simplified example based on player strength.":"Vereinfachtes Beispiel anhand der Spielstärke."}</p>
 </section>;
}
