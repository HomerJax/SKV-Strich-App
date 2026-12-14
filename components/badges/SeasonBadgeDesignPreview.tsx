"use client";

import BadgeUnlockMoment from "@/components/badges/BadgeUnlockMoment";
import { useState, useRef } from "react";
import { toBlob } from "html-to-image";
import { CalendarCheck, Footprints, Flame, CloudRain, Shield, Zap, X, Share2, Trophy } from "lucide-react";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";
import PlayerBadge from "@/components/badges/PlayerBadge";
import { getBadgeVisualMeta } from "@/lib/badges/visual-catalog";
import { getBadgeDefinition } from "@/lib/badges/catalog";
import { getAttendanceBadgeArtwork } from "@/lib/badges/attendance-artwork";

const ORIGINAL_ART = new Set(["attendance_streak_5","attendance_streak_20","win_streak_10","loss_streak_7","curse_broken","lucky_charm","comeback"]);
const finish = {none:"#a1a1aa",copper:"#a1a1aa",bronze:"#ce945f",silver:"#d0dbe7",gold:"#f2ce79",goat:"#c4b5fd"} as const;

export function SeasonBadgeDesign({badgeKey,seasonYear,size=104}:{badgeKey:string;seasonYear:string|null;size?:number}) {
 const meta=getBadgeVisualMeta(badgeKey);
 const def=getBadgeDefinition(badgeKey);
 const color=finish[meta.tier];
 const Icon=meta.motif==="kickoff"?CalendarCheck:meta.motif==="attendance"?Footprints:meta.motif==="win-streak"?Flame:meta.motif==="loss-streak"?CloudRain:meta.motif==="resilient"?Shield:Zap;
 const threshold=badgeKey==="season_kickoff"?"01":badgeKey==="resilient"?"8 / 5":badgeKey==="attendance_win_combo_7_5"?"7 / 5":badgeKey.split("_").at(-1);
 if(getAttendanceBadgeArtwork(badgeKey)||meta.family==="attendance"||ORIGINAL_ART.has(badgeKey)||def?.scope==="career")return <div className="flex items-center justify-center" style={{width:size,height:size}}><AchievementBadgeVisual badgeKey={badgeKey} seasonYear={seasonYear} size="xl"/></div>;
 return <div aria-label={def?.title} className="relative flex shrink-0 flex-col items-center justify-center" style={{width:size,height:size}}>
  <div className="absolute inset-[8%] rounded-[30%]" style={{background:`radial-gradient(ellipse,${color}33,transparent 72%)`}}/>
  <div className="absolute inset-[8%] rounded-[30%] border" style={{borderColor:color+"55",transform:"rotate(-8deg)"}}/>
  {meta.stage>2&&<div className="absolute inset-[4%] rounded-[32%] border" style={{borderColor:color+"33",transform:"rotate(8deg)"}}/>}
  <div className="absolute top-[4%] left-[5%] z-20 flex h-[28%] w-[28%] items-center justify-center rounded-full border bg-slate-950 shadow" style={{color,borderColor:color}}><Icon className="h-[65%] w-[65%]" strokeWidth={2}/></div>
  <div className="relative -mt-2"><PlayerBadge badgeKey={meta.tier} size="xl" mode="hero" hideIfNone={false}/></div>
  <span className="absolute right-[3%] top-[6%] z-20 rounded-md border bg-slate-950 px-1 text-[11px] font-black tabular-nums" style={{color,borderColor:color+"88"}}>{threshold}</span>
  <div className="absolute bottom-[1%] z-20 flex w-full flex-col items-center"><span className="w-full rounded-md border bg-slate-950 px-1 py-[3px] text-center text-[8px] font-black uppercase tracking-wide text-white" style={{borderColor:color+"88"}}>{def?.title}</span>{seasonYear&&<span className="-mt-px rounded-b border border-t-0 bg-slate-950 px-2 text-[9px] font-bold" style={{borderColor:color+"66",color}}>{seasonYear}</span>}</div>
 </div>;
}

export default function SeasonBadgeDesignPreview({badgeKey,seasonYear,clubName}:{badgeKey:string;seasonYear:string|null;clubName:string}){
 const def=getBadgeDefinition(badgeKey);
 const artwork=getAttendanceBadgeArtwork(badgeKey);
 const [open,setOpen]=useState(false);
 const [moment,setMoment]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const card=useRef<HTMLDivElement>(null);
 async function share(){if(!card.current||busy)return;setBusy(true);setNotice("");try{await document.fonts.ready;await Promise.all(Array.from(card.current.querySelectorAll("img")).map(i=>i.decode()));const blob=await toBlob(card.current,{pixelRatio:3,backgroundColor:"#080f1c"});if(!blob)throw Error("Keine Bilddaten");const file=new File([blob],`strikr-badge-vorschau-${badgeKey}.png`,{type:"image/png"});if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file]});}else{const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}setNotice("Vorschau bereit.");}catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setNotice("Export fehlgeschlagen. Bitte erneut versuchen.");}finally{setBusy(false);}}
 return <>{def?.scope==="season"&&<button type="button" onClick={()=>setMoment(true)} className="mt-3 w-full rounded-xl bg-cyan-300 p-2 text-xs font-black text-slate-950">Live-Freischaltung testen</button>}{moment&&<BadgeUnlockMoment badgeKey={badgeKey} title={def?.title??badgeKey} description={def?.description??null} seasonYear={seasonYear} preview onClose={()=>setMoment(false)}/>}<button type="button" onClick={()=>{setOpen(true);setNotice("")}} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white"><Trophy size={14}/> Freischaltung & Karte testen</button>
 {open&&<div role="dialog" aria-modal="true" aria-label="Badge-Freischaltung Vorschau" className="fixed inset-0 z-[9999] flex justify-center overflow-y-auto bg-[#080f1c] text-white"><div className="flex min-h-full w-full max-w-[500px] flex-col gap-4 px-4" style={{paddingTop:"max(16px, env(safe-area-inset-top))",paddingBottom:"max(16px, env(safe-area-inset-bottom))"}}><div className="flex items-center justify-between"><span className="text-xl font-black">strikr</span><button aria-label="Schließen" onClick={()=>setOpen(false)} className="rounded-full bg-white/10 p-2"><X size={20}/></button></div><p className="text-center text-xs uppercase tracking-widest text-slate-400">Power User · Simulation</p><div ref={card} className="my-auto flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-3xl border border-white/10 bg-[#0d1726] p-3 text-center"><div className="text-xs font-black uppercase tracking-[.2em] text-cyan-300">Badge freigeschaltet</div>{artwork ? <img src={artwork.poster} alt={def?.title ?? badgeKey} width={1254} height={1254} className="w-full max-w-[360px] rounded-2xl object-contain motion-safe:animate-[pulse_1s_ease-out_1]" /> : <><div className="flex h-[200px] items-center justify-center"><div className="scale-[1.65] motion-safe:animate-[pulse_2s_ease-in-out_1]"><SeasonBadgeDesign badgeKey={badgeKey} seasonYear={def?.scope==="season"?seasonYear:null}/></div></div><h1 className="text-4xl font-black tracking-tight">{def?.title}</h1><p className="text-sm text-slate-300">{def?.description}</p></>}<p className="text-xs font-bold text-slate-400">{clubName}{def?.scope==="season"&&seasonYear?` · Saison ${seasonYear}`:""}</p><div className="text-[10px] tracking-widest text-slate-500">strikr.team · VORSCHAU</div></div><button disabled={busy} onClick={share} className="flex items-center justify-center gap-2 rounded-2xl bg-cyan-300 p-4 text-sm font-black text-slate-950 disabled:opacity-50"><Share2 size={17}/>{busy?"Export…":"Bild teilen"}</button><p aria-live="polite" className="text-center text-xs text-slate-400">{notice||"Keine echte Badge-Vergabe oder Benachrichtigung."}</p></div></div>}</>;
}
