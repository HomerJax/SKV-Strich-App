"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { getAttendanceBadgeArtwork } from "@/lib/badges/attendance-artwork";
import { getLocalizedBadgeDefinition } from "@/lib/badges/catalog";
import { useI18n } from "@/components/i18n/I18nProvider";

type Props = {
  badgeKey: string;
  px: number;
  grayscale?: boolean;
  className?: string;
  interactive?: boolean;
  seasonYear?: string | null;
};

export default function AttendanceBadgeArtwork({badgeKey,px,grayscale=false,className="",interactive=true,seasonYear=null}:Props) {
  const [open,setOpen]=useState(false);
  const trigger=useRef<HTMLButtonElement>(null);
  const close=useRef<HTMLButtonElement>(null);
  const {locale}=useI18n();
  const artwork=getAttendanceBadgeArtwork(badgeKey);
  const label=getLocalizedBadgeDefinition(badgeKey,locale)?.title??badgeKey;
  const seasonLabel=seasonYear ? `${locale==="de"?"Saison":"Season"} ${seasonYear}` : null;
  useEffect(()=>{
    if(!open)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    close.current?.focus();
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false);if(e.key==="Tab"){e.preventDefault();close.current?.focus();}};
    window.addEventListener("keydown",key);
    return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",key);trigger.current?.focus();};
  },[open]);
  if(!artwork)return null;
  const thumb=<>
    <span className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[22%] ${grayscale?"grayscale opacity-45":""}`}>
      <Image src={artwork.compact} alt="" width={Math.ceil(px*1.72)} height={Math.ceil(px*1.72)} className="absolute left-1/2 top-1/2 block max-w-none" style={{width:"172%",height:"auto",transform:"translate(-50%, -40%)"}}/>
    </span>
    {seasonYear&&px>=36?<span className="pointer-events-none absolute bottom-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/25 bg-slate-950/95 px-1.5 py-0.5 text-[9px] font-black leading-none text-white">{seasonYear}</span>:null}
  </>;
  const base=`relative inline-flex shrink-0 items-center justify-center overflow-hidden border-0 bg-transparent p-0 ${className}`;
  if(!interactive||grayscale||px<36)return <span className={base} style={{width:px,height:px}} aria-label={seasonLabel?`${label} · ${seasonLabel}`:label}>{thumb}</span>;
  return <>
    <button ref={trigger} type="button" onClick={()=>setOpen(true)} className={`${base} cursor-zoom-in`} style={{width:px,height:px}} aria-label={`${label}${seasonLabel?` · ${seasonLabel}`:""} · ${locale==="de"?"groß anzeigen":"view large"}`} title={label}>{thumb}</button>
    {open&&typeof document!=="undefined"?createPortal(
      <div role="dialog" data-track-popup="attendance_badge" aria-modal="true" aria-label={label} onMouseDown={e=>{if(e.target===e.currentTarget)setOpen(false)}} className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-2 bg-black/95 p-3 backdrop-blur-xl">
        <button ref={close} type="button" onClick={()=>setOpen(false)} aria-label={locale==="de"?"Vollbild schließen":"Close fullscreen"} className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white"><X size={20}/></button>
        <img src={artwork.poster} alt={label} width={1254} height={1254} className="max-h-[calc(100dvh-100px)] max-w-full object-contain"/>
        {seasonLabel?<span className="rounded-full border border-white/20 bg-slate-900 px-4 py-2 text-sm font-bold tracking-wider text-white">{seasonLabel}</span>:null}
      </div>,document.body):null}
  </>;
}
