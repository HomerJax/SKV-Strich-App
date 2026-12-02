"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X, Share2, Trophy, Crown, RotateCcw, UserRound, Flame, Swords, CalendarDays } from "lucide-react";
import { toBlob } from "html-to-image";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";
import { getBadgeDefinition } from "@/lib/badges/catalog";

const titles = ["Saisonabschluss","Saisonmeister","Eure Besten","Deine Anwesenheit","Deine Bilanz","Deine Form","Dein Tabellenverlauf","Dein bestes Duo","Deine Mitspieler","Deine Gegner","Deine Rekorde","Dein Saisonmoment","Saison-Badges","Karriere-Badges","Deine Entwicklung","Deine Saisonkarte"];
const seasonBadges = ["season_kickoff","attendance_streak_3","attendance_streak_5","win_streak_1","win_streak_3","curse_broken"];
const careerBadges = ["career_appearances_100","career_wins_50"];
const panel = "rounded-2xl border border-white/10 bg-white/[0.045] p-4";
const eyebrow = "text-xs font-bold uppercase tracking-[.2em] text-slate-400";
const heading = "text-3xl sm:text-4xl font-black tracking-tight leading-[1.05]";
function Big({value,label,accent=false}:{value:string;label:string;accent?:boolean}) {
 return <div><div className={"text-[clamp(3rem,12vw,5.5rem)] font-black leading-none tracking-[-.07em] "+(accent?"text-amber-300":"text-cyan-300")}>{value}</div><div className="mt-2 text-sm font-bold text-slate-300">{label}</div></div>;
}
function Avatar({name}:{name:string}) {return <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-slate-800 font-black text-slate-200">{name.slice(0,2).toUpperCase()}</div>}
function StatRows({rows}:{rows:string[][]}) {return <div className={panel+" space-y-3"}>{rows.map(([k,v])=><div key={k} className="flex items-center justify-between gap-3 text-sm"><span className="text-slate-300">{k}</span><strong className="text-white">{v}</strong></div>)}</div>}
function Trend({rank=false}:{rank?:boolean}) {
 const values=rank?[8,7,9,6,5,6,4,3,4,3,3,3]:[40,50,40,60,60,80,60,80,80,60,80,80];
 const y=(v:number)=>rank?20+(v-1)*12:145-v*1.25;
 const pts=values.map((v,i)=>[35+i*24,y(v)]);
 return <svg viewBox="0 0 320 178" className="w-full" role="img" aria-label={rank?"Beispielhafter Tabellenverlauf":"Beispielhafte Formkurve"}>
 {[0,1,2,3,4].map(i=><g key={i}><line x1="30" x2="305" y1={20+i*30} y2={20+i*30} stroke="#ffffff18"/><text x="24" y={24+i*30} fill="#94a3b8" fontSize="9" textAnchor="end">{rank?1+i*2:100-i*25}</text></g>)}
 <polyline points={pts.map(p=>p.join(",")).join(" ")} fill="none" stroke={rank?"#fcd34d":"#67e8f9"} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
 {pts.map(([x,yy],i)=><circle key={i} cx={x} cy={yy} r="3" fill={rank?"#fcd34d":"#67e8f9"}/>)}
 {["Jan","Mär","Jun","Sep","Dez"].map((m,i)=><text key={m} x={35+i*66} y="165" textAnchor="middle" fill="#94a3b8" fontSize="10">{m}</text>)}
 </svg>;
}
export default function SeasonRecapPreview(){
 const [step,setStep]=useState(0);
 const [winner,setWinner]=useState(false);
 const [opened,setOpened]=useState(true);
 const [badge,setBadge]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const start=useRef<{x:number;y:number}|null>(null);
 const card=useRef<HTMLDivElement>(null);
 const next=()=>{setBadge(null);setNotice("");setStep(s=>Math.min(titles.length-1,s+1));};
 const prev=()=>{setBadge(null);setNotice("");setStep(s=>Math.max(0,s-1));};
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key==="ArrowRight")setStep(s=>Math.min(titles.length-1,s+1));if(e.key==="ArrowLeft")setStep(s=>Math.max(0,s-1));if(e.key==="Escape"){setBadge(null);setOpened(false);}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[]);
 const name=winner?"Thomas":"Alex";
 async function share(){
  if(!card.current||busy)return;
  setBusy(true);setNotice("");
  try{
   const blob=await toBlob(card.current,{pixelRatio:3,backgroundColor:"#080f1c",cacheBust:false,filter:node=>!(node instanceof HTMLElement && node.dataset.noExport==="true")});
   if(!blob)throw new Error("Keine Bilddaten");
   const file=new File([blob],"strikr-vorschau-"+(badge||step+1)+".png",{type:"image/png"});
   if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file]});setNotice("Vorschau geteilt.");}
   else{const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);setNotice("Vorschau als Bild gespeichert.");}
  }catch(e){if(!(e instanceof Error && e.name==="AbortError"))setNotice("Bild konnte nicht exportiert werden. Bitte erneut versuchen.");}
  finally{setBusy(false);}
 }
 function badges(keys:string[],career=false){return <div className="grid grid-cols-2 gap-3">{keys.map(k=><button type="button" key={k} onClick={()=>setBadge(k)} className={panel+" flex min-h-32 flex-col items-center justify-center gap-6 text-center hover:bg-white/10"}><AchievementBadgeVisual badgeKey={k} size="xl" seasonYear={career?null:"2027"}/><span className="text-xs font-bold">{getBadgeDefinition(k)?.title}</span></button>)}</div>}
 function slide(){
 switch(step){
 case 0:return <><div className={eyebrow}>Saison 2027 · Demo-Team</div><Trophy className="h-20 w-20 text-amber-300"/><h1 className="text-5xl font-black leading-none tracking-[-.055em]">Das war eure Saison.</h1><p className="text-slate-300">Eine Saison. Viele Geschichten.</p><StatRows rows={[["Trainings","40"],["Gewertete Spiele","40"],["Aktive Spieler","24"]]}/></>;
 case 1:return <><div className={eyebrow}>Die Sieger stehen fest</div><Crown className="h-20 w-20 text-amber-300"/><h1 className={heading}>{winner?"Yes. Saisonsieg.":"Unser Saisonmeister."}</h1><div className="flex items-center gap-4"><Avatar name="Thomas"/><div><div className="text-3xl font-black">Thomas</div><div className="text-amber-300 font-bold">Platz 1 · Saison 2027</div></div></div><StatRows rows={[["Punkte","79"],["Siege","25"],["Einsätze","36"]]}/>{winner&&<p className="text-cyan-300 font-bold">Dein Titel. Dein Moment. Teile ihn!</p>}</>;
 case 2:return <><div className={eyebrow}>Saison-Awards</div><h1 className={heading}>Eure Besten.</h1>{[["Trainingsweltmeister","Simon","38 Einsätze"],["Siegermaschine","Thomas","25 Siege"],["Beste Siegquote","Marc","75 %"],["Dauerbrenner","Simon","20 Trainings in Folge"]].map(([t,n,v])=><div key={t} className={panel+" flex gap-3 items-center"}><Avatar name={n}/><div><div className="text-[11px] uppercase tracking-wide text-amber-300">{t}</div><div className="font-black">{n}</div><div className="text-xs text-slate-300">{v}</div></div></div>)}</>;
 case 3:return <><div className={eyebrow}>Dein Jahr auf dem Platz</div><h1 className={heading}>Du warst dabei.</h1><Big value="32" label="von 40 Trainings"/><div className="h-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full w-4/5 rounded-full bg-cyan-300"/></div><StatRows rows={[["Teilnahmequote","80 %"],["Verpasst","8"],["Längste Serie","15 Trainings"]]}/></>;
 case 4:return <><div className={eyebrow}>Deine Ergebnisse</div><h1 className={heading}>Deine Bilanz.</h1><Big value="62,5 %" label="Siegquote"/><div className="flex h-3 overflow-hidden rounded-full"><div className="w-[62.5%] bg-emerald-400"/><div className="w-[12.5%] bg-slate-400"/><div className="w-1/4 bg-rose-400"/></div><div className="grid grid-cols-3 gap-2 text-center">{[["20","Siege"],["4","Remis"],["8","Niederlagen"]].map(([n,l])=><div key={l} className={panel+" !p-2"}><div className="text-2xl font-black">{n}</div><div className="text-xs text-slate-300">{l}</div></div>)}</div><StatRows rows={[["Punkte","64"],["Punkte pro Spiel","2,0"],["Tabellenplatz",winner?"1":"3"]]}/></>;
 case 5:return <><div className={eyebrow}>Letzte 5 eigene Spiele · rollierend</div><h1 className={heading}>Deine Formkurve.</h1><Trend/><Big value="80 %" label="Siegquote am Saisonende"/><StatRows rows={[["Beste Phase","September"],["Schwächste Phase","Januar"]]}/></>;
 case 6:return <><div className={eyebrow}>Dein Weg durch die Saison</div><h1 className={heading}>Nach oben.</h1><Big value={winner?"8 → 1":"8 → 3"} label="Start- und Endplatzierung" accent/><Trend rank/><StatRows rows={[["Bester Rang",winner?"1":"3"],["Schlechtester Rang","9"],["Verbesserung",winner?"+7 Plätze":"+5 Plätze"]]}/></>;
 case 7:return <><div className={eyebrow}>Dein bestes Duo</div><h1 className={heading}>Zusammen stark.</h1><div className="flex items-center justify-center gap-3"><Avatar name={name}/><span className="font-black text-cyan-300">+</span><Avatar name="Simon"/></div><p className="text-center font-bold">{name} & Simon</p><Big value="12" label="Gemeinsame Siege"/><StatRows rows={[["Gemeinsame Spiele","16"],["Siegquote","75 %"],["Beste Quote","Marc · 80 % (10 Spiele)"]]}/></>;
 case 8:return <><div className={eyebrow}>Mitspieler-Bilanzen</div><h1 className={heading}>Mit wem lief's?</h1>{[["Simon","12 / 1 / 3","16 Spiele"],["Marc","8 / 1 / 1","10 Spiele"],["Chris","4 / 2 / 4","10 Spiele"],["Timo","3 / 1 / 6","10 Spiele"]].map(([n,v,l])=><div key={n} className={panel+" flex items-center gap-3"}><Avatar name={n}/><div className="flex-1"><strong>{n}</strong><div className="text-xs text-slate-400">{l}</div></div><div className="text-right font-bold">{v}<div className="text-[10px] text-slate-400">S / U / N</div></div></div>)}</>;
 case 9:return <><div className={eyebrow}>Duellbilanzen</div><Swords className="h-12 w-12 text-amber-300"/><h1 className={heading}>Deine Gegner.</h1><StatRows rows={[["Gegen Marc","8 S · 1 U · 3 N"],["Gegen Simon","4 S · 2 U · 6 N"],["Gegen Chris","6 S · 1 U · 2 N"],["Gegen Timo","3 S · 1 U · 7 N"]]}/><p className="text-sm text-slate-300">Dein häufigster Gegner: Marc (12 Spiele).</p></>;
 case 10:return <><div className={eyebrow}>Persönliche Bestleistungen</div><Flame className="h-14 w-14 text-amber-300"/><h1 className={heading}>Deine Rekorde.</h1><Big value="5" label="Siege in Folge" accent/><Big value="15" label="Trainings in Folge"/><StatRows rows={[["Längste Niederlagenserie","3"],["Comeback nach Pause","3 verpasste Trainings"]]}/></>;
 case 11:return <><div className={eyebrow}>19. November 2027</div><CalendarDays className="h-12 w-12 text-cyan-300"/><h1 className={heading}>Dein bester Abend.</h1><Big value="8 : 1" label="Höchster Trainingssieg" accent/><p className="text-slate-300">Ein Abend für die Geschichtsbücher.</p><StatRows rows={[["Knappster Sieg","5 : 4"],["Meiste Tore im eigenen Team","8"]]}/></>;
 case 12:return <><div className={eyebrow}>Deine Sammlung · 2027</div><h1 className={heading}>6 neue Saison-Badges.</h1><p className="text-sm text-slate-300">Tippe auf ein Badge für die persönliche Karte.</p>{badges(seasonBadges)}</>;
 case 13:return <><div className={eyebrow}>Saisonübergreifend</div><h1 className={heading}>Deine Karriere.</h1><Big value="100" label="Einsätze insgesamt" accent/>{badges(careerBadges,true)}<StatRows rows={[["Karrieresiege","50"],["Nächster Meilenstein","100 Siege"]]}/></>;
 case 14:return <><div className={eyebrow}>2026 vs. 2027</div><h1 className={heading}>Deine Entwicklung.</h1><div className={panel+" flex h-36 items-end justify-around gap-6"}>{[["2026","20","50%"],["2027","32","80%"]].map(([yr,n,h])=><div key={yr} className="flex h-full flex-1 flex-col justify-end text-center"><strong>{n}</strong><div className="mx-auto w-12 rounded-t-lg bg-cyan-300/80" style={{height:h}}/><span className="text-xs text-slate-300">{yr}</span></div>)}</div><Big value="+60 %" label="Mehr Einsätze"/><StatRows rows={[["Siegquote 2026","50 %"],["Siegquote 2027","62,5 %"]]}/></>;
 default:return <><div className={eyebrow}>Meine Saison · 2027</div><div className="flex items-center gap-3"><Avatar name={name}/><div><h1 className={heading}>{name}.</h1><p className="text-sm text-slate-300">Demo-Team</p></div></div><Big value="32" label="Einsätze"/><StatRows rows={[["Siege","20"],["Siegquote","62,5 %"],["Tabellenplatz",winner?"1":"3"],["Neue Saison-Badges","6"],["Neue Karriere-Badges","2"]]}/><p className="text-lg font-black text-cyan-300">Auf die nächste Saison.</p></>;
 }
 }
 return <div className="min-h-screen bg-slate-100 p-4"><div className="mx-auto max-w-lg space-y-4"><Link className="text-sm font-bold" href="/power-user">← Power User</Link><h1 className="text-2xl font-black">Deine Saison. – Vorschau</h1><p className="text-sm">Interaktiver Prototyp mit fiktiven Daten. Kein Saisonabschluss, keine Benachrichtigung, keine Datenänderung.</p><button className="rounded-xl bg-slate-950 px-5 py-3 font-bold text-white" onClick={()=>{setStep(0);setBadge(null);setOpened(true)}}>Vorschau erneut öffnen</button></div>
 {opened&&<div className="fixed inset-0 z-[9999] flex justify-center overflow-hidden bg-[#080f1c] text-white" role="dialog" aria-modal="true" aria-label="Saisonrückblick Vorschau"><div className="flex h-full w-full max-w-[500px] flex-col overflow-hidden" style={{paddingTop:"max(12px, env(safe-area-inset-top))",paddingBottom:"max(12px, env(safe-area-inset-bottom))"}}>
 <header className="shrink-0 px-4 pb-2"><div className="flex items-center justify-between gap-2"><span className="text-xl font-black tracking-tight">strikr</span><span className="text-[10px] font-bold tracking-widest text-slate-400">VORSCHAU</span><button aria-label="Schließen" onClick={()=>{setOpened(false);setBadge(null)}} className="rounded-full bg-white/10 p-2"><X size={20}/></button></div><div className="mt-3 flex gap-1">{titles.map((t,i)=><button key={t} title={t} aria-label={t} onClick={()=>{setStep(i);setBadge(null);setNotice("")}} className={"h-2 flex-1 rounded-full "+(i<=step?"bg-cyan-300":"bg-white/15")}/>)}</div><div className="mt-2 flex items-center justify-between text-xs text-slate-400"><span>{step+1} / {titles.length} · {titles[step]}</span><button onClick={()=>setWinner(v=>!v)} className="rounded-lg border border-white/15 px-2 py-1 text-slate-200">{winner?"Sieger-Modus":"Spieler-Modus"}</button></div></header>
 <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4" onTouchStart={e=>{start.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}} onTouchEnd={e=>{const p=start.current;start.current=null;if(!p||badge)return;const dx=e.changedTouches[0].clientX-p.x;const dy=e.changedTouches[0].clientY-p.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3){if(dx<0)next();else prev();}}}>
 <div ref={card} className="relative mx-auto flex min-h-[420px] w-full flex-col gap-5 rounded-3xl border border-white/10 bg-[#0d1726] p-5 sm:p-7" style={{backgroundImage:"radial-gradient(ellipse at 100% 0%, #17374a 0%, transparent 55%)"}}>
 {badge?<><div className={eyebrow}>{badge.startsWith("career_")?"Karriere-Badge":"Saison-Badge · 2027"}</div><div className="my-12 flex justify-center"><div className="scale-[1.65]"><AchievementBadgeVisual badgeKey={badge} size="xl" seasonYear={badge.startsWith("career_")?null:"2027"}/></div></div><h1 className={heading}>{getBadgeDefinition(badge)?.title}</h1><p className="text-slate-300">{getBadgeDefinition(badge)?.description}</p><p className="font-bold text-cyan-300">{name} · Demo-Team</p><button data-no-export="true" className="rounded-xl border border-white/15 p-3" onClick={()=>{setBadge(null);setNotice("")}}>Zurück zur Sammlung</button></>:slide()}
 <div className="mt-auto flex justify-between border-t border-white/10 pt-3 text-[10px] font-bold tracking-wide text-slate-400"><span>strikr.team</span><span>DEMO · BEISPIELDATEN</span></div>
 </div></main>
 <footer className="shrink-0 px-4 pt-3"><div className="flex items-center gap-2"><button aria-label="Vorherige Karte" onClick={prev} disabled={step===0} className="rounded-xl bg-white/10 p-3 disabled:opacity-30"><ChevronLeft/></button><button onClick={share} disabled={busy} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 p-3 text-sm font-bold disabled:opacity-40"><Share2 size={17}/>{busy?"Export…":"Teilen"}</button><button onClick={()=>{if(step===titles.length-1){setStep(0);setBadge(null);setNotice("")}else next()}} className="flex items-center gap-1 rounded-xl bg-cyan-300 p-3 text-sm font-black text-slate-950">{step===titles.length-1?<RotateCcw size={20}/>:<>Weiter<ChevronRight size={20}/></>}</button></div><p aria-live="polite" className="mt-2 min-h-4 text-center text-xs text-slate-400">{notice||"Wischen oder Weiter · jederzeit schließen"}</p></footer>
 </div></div>}
 </div>;
}
