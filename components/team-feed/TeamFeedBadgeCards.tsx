"use client";

import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {X,Maximize2} from "lucide-react";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";
import {getAttendanceBadgeArtwork} from "@/lib/badges/attendance-artwork";
import {getLocalizedBadgeDefinition} from "@/lib/badges/catalog";
import {useI18n} from "@/components/i18n/I18nProvider";

// Match the original assets used by the Hall of Fame artwork components.
const CAREER_POSTERS:Record<string,string>={
  "career_appearances_10": "/badges/career-appearances-10-blech.png",
  "career_appearances_25": "/badges/career-appearances-25-bronze.png",
  "career_appearances_50": "/badges/career-appearances-50-silver.png",
  "career_appearances_100": "/badges/career-appearances-100-gold.png",
  "career_appearances_250": "/badges/career-appearances-250-legend.png",
  "career_appearances_500": "/badges/career-appearances-500-goat.png",
  "career_wins_1": "/badges/career-wins-1-blech.png",
  "career_wins_10": "/badges/career-wins-10-bronze.png",
  "career_wins_25": "/badges/career-wins-25-silver.png",
  "career_wins_50": "/badges/career-wins-50-gold.png",
  "career_wins_100": "/badges/career-wins-100-legend.png",
  "career_wins_250": "/badges/career-wins-250-goat.png"
};

export default function TeamFeedBadgeCards({badgeKeys,actorName,seasonYear}:{badgeKeys:string[];actorName?:string;seasonYear?:string|null}){
 const {locale}=useI18n();
 const de=locale==="de";
 const [selected,setSelected]=useState<string|null>(null);
 const closeRef=useRef<HTMLButtonElement>(null);
 const triggerRef=useRef<HTMLButtonElement|null>(null);
 const definition=selected?getLocalizedBadgeDefinition(selected,locale):null;
 const artwork=selected?getAttendanceBadgeArtwork(selected):null;
 const [failedPoster,setFailedPoster]=useState<string|null>(null);
 const poster=artwork?.poster??(selected?CAREER_POSTERS[selected]:null)??null;
 useEffect(()=>{
  if(!selected)return;
  const previous=document.body.style.overflow;
  document.body.style.overflow="hidden";
  closeRef.current?.focus();
  const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setSelected(null);if(event.key==="Tab"){event.preventDefault();closeRef.current?.focus();}};
  window.addEventListener("keydown",onKey);
  return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",onKey);triggerRef.current?.focus();};
 },[selected]);
 return <>
  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
   {badgeKeys.map((key,i)=>{
    const def=getLocalizedBadgeDefinition(key,locale);
    const label=def?.title??key;
    return <button key={key+":"+i} type="button" onClick={event=>{triggerRef.current=event.currentTarget;setFailedPoster(null);setSelected(key);}} aria-label={label+" · "+(de?"groß anzeigen":"view large")} className="group flex min-h-12 max-w-full items-center gap-2 rounded-lg py-1 text-left transition hover:bg-slate-50 active:scale-[0.98]">
     <span className="flex h-12 w-12 shrink-0 items-center justify-center"><AchievementBadgeVisual badgeKey={key} size="lg" interactive={false}/></span>
     <span className="min-w-0 max-w-[105px] text-[11px] font-bold leading-[14px] text-slate-800">{label}</span>
     <Maximize2 aria-hidden="true" className="h-3 w-3 shrink-0 text-slate-400 group-hover:text-cyan-600"/>
    </button>;
   })}
  </div>
  {selected&&typeof document!=="undefined"?createPortal(
   <div role="dialog" aria-modal="true" aria-label={definition?.title??selected} onClick={event=>{if(event.target===event.currentTarget)setSelected(null);}} className="fixed inset-0 z-[10000] flex flex-col items-center justify-center overflow-y-auto bg-[#05080e]/95 px-3 text-white" style={{paddingTop:"max(56px, env(safe-area-inset-top))",paddingBottom:"max(24px, env(safe-area-inset-bottom))"}}>
    <button ref={closeRef} type="button" aria-label={de?"Vollbild schließen":"Close fullscreen"} onClick={()=>setSelected(null)} className="absolute right-4 top-[calc(12px+env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-slate-900 text-white"><X size={22}/></button>
    <div className="flex w-full max-w-xl flex-col items-center gap-2 text-center">
     {actorName&&<p className="text-xs font-bold uppercase tracking-widest text-cyan-300">{actorName}</p>}
     <h2 className="text-xl font-black">{definition?.title??selected}</h2>
     {poster&&failedPoster!==poster?<img onError={()=>setFailedPoster(poster)} src={poster} alt={definition?.title??selected} className="w-full max-w-[540px] max-h-[65dvh] object-contain"/>:<div className="flex h-[min(55dvh,300px)] w-full items-center justify-center"><div className="scale-[2.5]"><AchievementBadgeVisual badgeKey={selected} size="xl" interactive={false}/></div></div>}
     {seasonYear&&definition?.scope==="season"&&<p className="text-sm font-bold text-cyan-200">{de?"Saison":"Season"} {seasonYear}</p>}
     {definition?.description&&<p className="max-w-sm text-sm text-slate-300">{definition.description}</p>}
    </div>
   </div>,document.body):null}
 </>;
}
