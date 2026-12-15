"use client";

import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {X,Maximize2} from "lucide-react";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";
import {getAttendanceBadgeArtwork} from "@/lib/badges/attendance-artwork";
import {getLocalizedBadgeDefinition} from "@/lib/badges/catalog";
import {useI18n} from "@/components/i18n/I18nProvider";

export default function TeamFeedBadgeCards({badgeKeys,actorName,seasonYear}:{badgeKeys:string[];actorName?:string;seasonYear?:string|null}){
 const {locale}=useI18n();
 const de=locale==="de";
 const [selected,setSelected]=useState<string|null>(null);
 const closeRef=useRef<HTMLButtonElement>(null);
 const triggerRef=useRef<HTMLButtonElement|null>(null);
 const definition=selected?getLocalizedBadgeDefinition(selected,locale):null;
 const artwork=selected?getAttendanceBadgeArtwork(selected):null;
 const careerAsset=selected?.match(/^career_(appearances|wins)_(1|10|25|50|100|250|500)$/);
 const careerTier=careerAsset?(careerAsset[1]==="wins"?({"1":"blech","10":"bronze","25":"silber","50":"gold","100":"legend","250":"goat"} as Record<string,string>)[careerAsset[2]]:({"10":"blech","25":"bronze","50":"silber","100":"gold","250":"legend","500":"goat"} as Record<string,string>)[careerAsset[2]]):null;
 const poster=artwork?.poster??(careerAsset&&careerTier?`/badges/career-${careerAsset[1]}-${careerAsset[2]}-${careerTier}.png`:null);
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
  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
   {badgeKeys.map((key,i)=>{
    const def=getLocalizedBadgeDefinition(key,locale);
    const label=def?.title??key;
    const art=getAttendanceBadgeArtwork(key);
    return <button key={key+":"+i} type="button" onClick={event=>{triggerRef.current=event.currentTarget;setSelected(key);}} aria-label={label+" · "+(de?"groß anzeigen":"view large")} className="relative flex min-w-0 flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-2 text-center transition hover:border-cyan-400 active:scale-[0.98]">
     <Maximize2 aria-hidden="true" className="absolute right-2 top-2 h-3.5 w-3.5 text-slate-400"/>
     {art?<img src={art.poster} alt="" className="mb-1 aspect-square w-full max-w-[108px] rounded-lg object-contain" loading="lazy"/>:<div className="mb-1 flex h-[108px] items-center justify-center"><AchievementBadgeVisual badgeKey={key} size="xl" interactive={false}/></div>}
     <span className="text-xs font-black leading-4 text-slate-900">{label}</span>
     {def?.description&&<span className="mt-1 text-[10px] leading-4 text-slate-600">{def.description}</span>}
    </button>;
   })}
  </div>
  {selected&&typeof document!=="undefined"?createPortal(
   <div role="dialog" aria-modal="true" aria-label={definition?.title??selected} onClick={event=>{if(event.target===event.currentTarget)setSelected(null);}} className="fixed inset-0 z-[10000] flex flex-col items-center justify-center overflow-y-auto bg-[#05080e]/95 px-3 text-white" style={{paddingTop:"max(56px, env(safe-area-inset-top))",paddingBottom:"max(24px, env(safe-area-inset-bottom))"}}>
    <button ref={closeRef} type="button" aria-label={de?"Vollbild schließen":"Close fullscreen"} onClick={()=>setSelected(null)} className="absolute right-4 top-[calc(12px+env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-slate-900 text-white"><X size={22}/></button>
    <div className="flex w-full max-w-xl flex-col items-center gap-2 text-center">
     {actorName&&<p className="text-xs font-bold uppercase tracking-widest text-cyan-300">{actorName}</p>}
     <h2 className="text-xl font-black">{definition?.title??selected}</h2>
     {poster?<img src={poster} alt={definition?.title??selected} className="w-full max-w-[540px] max-h-[65dvh] object-contain"/>:<div className="flex h-[min(55dvh,300px)] w-full items-center justify-center"><div className="scale-[2.5]"><AchievementBadgeVisual badgeKey={selected} size="xl" interactive={false}/></div></div>}
     {seasonYear&&definition?.scope==="season"&&<p className="text-sm font-bold text-cyan-200">{de?"Saison":"Season"} {seasonYear}</p>}
     {definition?.description&&<p className="max-w-sm text-sm text-slate-300">{definition.description}</p>}
    </div>
   </div>,document.body):null}
 </>;
}
