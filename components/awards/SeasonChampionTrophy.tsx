"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { podiumStyles, type PodiumPlace } from "@/lib/seasons/podium";

/** Approved originals already contain the rank-specific sizes and celebrations. */
export default function SeasonChampionTrophy({year,place=1}:{year:string|null;place?:PodiumPlace}) {
 const base=`/awards/season-podium-${place}`;
 const {label}=podiumStyles[place];
 const [animate,setAnimate]=useState(false);
 const [failedSource,setFailedSource]=useState<string|null>(null);
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync=()=>setAnimate(!media.matches);
  sync();media.addEventListener("change",sync);
  return()=>media.removeEventListener("change",sync);
 },[]);
 return <div data-season-trophy={base+".mp4"} data-podium-place={place} className="relative mx-auto aspect-square w-full max-w-[280px] sm:max-w-[330px] overflow-hidden rounded-2xl bg-[#080f1c]" aria-label={`${label} · Platz ${place} · Saison ${year??""}`}>
  <img src={base+".png"} alt={`${label}-Saisonpokal · Platz ${place}`} width={640} height={640} className="block h-auto w-full"/>
  {animate&&failedSource!==base&&<video key={base} data-no-export="true" aria-hidden="true" src={base+".mp4"} poster={base+".png"} className="absolute inset-0 h-full w-full object-contain" autoPlay loop muted playsInline preload="auto" onError={()=>setFailedSource(base)}/>}
 </div>;
}
