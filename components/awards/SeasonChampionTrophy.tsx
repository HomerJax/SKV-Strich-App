"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";

/** Same rendered 3D geometry and rotation as the approved video; no regenerated frames. */
export default function SeasonChampionTrophy({year}:{year:string|null}){
 const base=year==="2026"?"/awards/season-champion-2026":"/awards/season-champion";
 const video=useRef<HTMLVideoElement>(null);
 const [animate,setAnimate]=useState(false);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync=()=>setAnimate(!media.matches);
  sync();
  media.addEventListener("change",sync);
  return()=>media.removeEventListener("change",sync);
 },[]);
 return <div data-season-trophy={base+".mp4"} className="relative mx-auto w-full max-w-[330px] overflow-hidden rounded-2xl bg-[#080f1c]" aria-label="Goldener Saisonpokal, erster Platz">
  <img src={base+".png"} alt="Goldener Fußballschuh auf einem Pokalsockel" className="block h-auto w-full" />
  {animate&&!failed&&<video ref={video} data-no-export="true" aria-hidden="true" src={base+".mp4"} poster={base+".png"} className="absolute inset-0 h-full w-full object-contain" autoPlay loop muted playsInline preload="auto" onError={()=>setFailed(true)}/>}
 </div>;
}
