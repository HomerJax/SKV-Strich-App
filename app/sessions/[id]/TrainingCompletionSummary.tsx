"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import TournamentWinnerCard from "./TournamentWinnerCard";
import { useI18n } from "@/components/i18n/I18nProvider";

export default function TrainingCompletionSummary({sessionId,attendance,tournament,photoUrl,onClose,onHome,pilotStoryEnabled=false}:{sessionId:number;attendance:number;tournament:boolean;photoUrl:string|null;onClose:()=>void;onHome:()=>void;pilotStoryEnabled?:boolean}){
 const {locale}=useI18n();
 const en=locale==="en";
 useEffect(()=>{
  const previous=document.body.style.overflow;
  document.body.style.overflow="hidden";
  const escape=(event:KeyboardEvent)=>{if(event.key==="Escape")onClose();};
  document.addEventListener("keydown",escape);
  return()=>{document.body.style.overflow=previous;document.removeEventListener("keydown",escape);};
 },[onClose]);
 if(typeof document==="undefined")return null;
 return createPortal(<div role="dialog" aria-modal="true" aria-labelledby="training-completion-title" data-track-popup="training_completion_summary" className="fixed inset-0 z-[1000] flex items-end justify-center bg-slate-950/60 p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:items-center">
  <div className="max-h-[calc(100dvh-2rem-env(safe-area-inset-bottom))] w-full max-w-lg overflow-y-auto overscroll-contain rounded-[28px] bg-white shadow-2xl">
   <div className="relative bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 p-5 text-white">
    <button type="button" onClick={onClose} aria-label={en?"Close":"Schließen"} className="absolute right-4 top-4 h-10 w-10 rounded-full bg-white/10 text-lg">✕</button>
    <p className="text-xs font-black uppercase tracking-widest text-teal-300">✓ {en?"Saved":"Gespeichert"}</p>
    <h2 id="training-completion-title" className="mt-2 pr-12 text-2xl font-black">{en?"Training complete!":"Training abgeschlossen!"}</h2>
    <p className="mt-3 text-sm text-white/80">{attendance} {en?"participants":"Teilnehmer"}</p>
    <p className="mt-1 text-sm text-white/80">{tournament?(en?"Tournament complete":"Turnier abgeschlossen"):(en?"Attendance saved. No match result recorded.":"Anwesenheit gespeichert. Kein Spielergebnis erfasst.")}</p>
   </div>
   {tournament?<TournamentWinnerCard sessionId={sessionId} photoUrl={photoUrl} onBack={onClose} pilotStoryEnabled={pilotStoryEnabled}/>:null}
   <div className="grid gap-2 border-t border-slate-200 p-4">
    <button type="button" data-track-event="home" onClick={onHome} className="min-h-12 rounded-xl bg-slate-950 px-4 py-3 font-black text-white">{en?"Back to home":"Zur Startseite"}</button>
    <button type="button" data-track-event="view_training" onClick={onClose} className="min-h-12 rounded-xl border border-slate-200 px-4 py-3 font-bold text-slate-900">{en?"View training":"Training ansehen"}</button>
   </div>
  </div>
 </div>,document.body);
}
