"use client";
import {getAttendanceBadgeArtwork} from "@/lib/badges/attendance-artwork";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";
import AttendanceBadgeShareButton from "@/components/badges/AttendanceBadgeShareButton";
export default function BadgeUnlockMoment({badgeKey,title,description,seasonYear,remaining=0,onClose,onView,preview=false}:{badgeKey:string;title:string;description:string|null;seasonYear:string|null;remaining?:number;onClose:()=>void;onView?:()=>void;preview?:boolean}){
 const artwork=getAttendanceBadgeArtwork(badgeKey);
 return <div role="dialog" aria-modal="true" aria-label="Badge freigeschaltet" className="fixed inset-0 z-[9999] overflow-y-auto bg-[#080f1c] text-white">
 <section className="relative mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 px-5 text-center" style={{paddingTop:"max(24px, env(safe-area-inset-top))",paddingBottom:"max(24px, env(safe-area-inset-bottom))"}}>
 <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">{Array.from({length:24},(_,i)=><span key={i} className="absolute h-2 w-1 rounded-sm motion-safe:animate-bounce" style={{left:(i*37%100)+"%",top:(i*17%85)+"%",background:["#f5cb72","#67e8f9","#c4b5fd"][i%3],animationDelay:(i%7)*90+"ms",animationIterationCount:3,opacity:.65}}/>)}</div>
 <div className="relative text-xs font-black uppercase tracking-[.22em] text-cyan-300">{preview?"Vorschau · ":""}Badge freigeschaltet!</div>
 <div className="relative w-full max-w-[340px] motion-safe:animate-[pulse_1s_ease-out_1]">{artwork?<img src={artwork.poster} alt={title} width={1254} height={1254} className="mx-auto w-full rounded-2xl object-contain"/>:<div className="mx-auto flex h-48 items-center justify-center"><AchievementBadgeVisual badgeKey={badgeKey} seasonYear={seasonYear} size="xl"/></div>}</div>
 <h2 className="relative text-2xl font-black">{title}</h2>{seasonYear&&<p className="text-sm font-bold text-cyan-200">Saison {seasonYear}</p>}{description&&<p className="text-sm text-slate-300">{description}</p>}
 {artwork&&<div className="relative w-full"><AttendanceBadgeShareButton badgeKey={badgeKey} title={title} seasonYear={seasonYear}/></div>}
 <button type="button" onClick={onClose} className="relative w-full rounded-2xl bg-cyan-300 p-4 font-black text-slate-950">{remaining>0?"Weiter":"Stark!"}</button>
 {onView&&<button type="button" onClick={onView} className="relative w-full rounded-2xl border border-white/20 p-3 font-bold">Badges ansehen</button>}
 </section></div>;
}
