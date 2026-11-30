"use client";
import { useEffect, useState } from "react";
import { fetchImageAsFile, shareImageFile } from "@/lib/share/utils";

export default function PersonalWinnerCard({sessionId,playerId,locale="de",dismissible=false}:{sessionId:number;playerId:number;locale?:string;dismissible?:boolean}){
  const en=locale==="en";
  const key=`strikr:personal-winner:${playerId}:${sessionId}`;
  const [hidden,setHidden]=useState(false);
  const [open,setOpen]=useState(false);
  const [file,setFile]=useState<File|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const url=`/api/share/result/${sessionId}/image?personal=1&lang=${locale}`;
  useEffect(()=>{setHidden(dismissible&&localStorage.getItem(key)==="1")},[key,dismissible]);
  useEffect(()=>{
    if(!open)return;
    let active=true;
    setFile(null);setError("");setBusy(true);
    fetchImageAsFile(url,`strikr-sieger-${sessionId}.png`).then(f=>{if(active)setFile(f)}).catch(()=>{if(active)setError(en?"Card unavailable. Please refresh.":"Card nicht verfügbar. Bitte aktualisieren.")}).finally(()=>{if(active)setBusy(false)});
    return()=>{active=false};
  },[open,url,sessionId,en]);
  const [preview,setPreview]=useState<string|null>(null);
  useEffect(()=>{if(!file){setPreview(null);return;}const src=URL.createObjectURL(file);setPreview(src);return()=>URL.revokeObjectURL(src)},[file]);
  if(hidden)return null;
  return <section className="mx-auto w-full max-w-5xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">MATCHDAY</p><h2 className="mt-1 text-lg font-black text-slate-950">{en?"You won!":"Du hast gewonnen!"}</h2><p className="text-sm text-slate-600">{en?"Celebrate with your personal winner card.":"Teile deine persönliche Sieger-Card."}</p></div>{dismissible?<button type="button" aria-label={en?"Dismiss":"Ausblenden"} onClick={()=>{localStorage.setItem(key,"1");setHidden(true)}} className="p-2 text-slate-500">×</button>:null}</div>
    <button type="button" className="mt-3 rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white" onClick={()=>setOpen(v=>!v)}>{open?(en?"Close preview":"Vorschau schließen"):(en?"View card":"Card ansehen")}</button>
    {open?<div className="mt-3 space-y-3">{busy?<p className="text-sm text-slate-500">{en?"Preparing…":"Card wird erstellt …"}</p>:null}{preview?<img src={preview} alt={en?"Personal winner card":"Persönliche Sieger-Card"} className="mx-auto w-full max-w-xs rounded-xl"/>:null}{file?<div className="flex flex-wrap gap-2"><button type="button" className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white" onClick={async()=>{try{setError("");await shareImageFile(file,"strikr",en?"I won!":"Heute gewonnen!")}catch{setError(en?"Use Download to save the card.":"Nutze Speichern, falls Teilen nicht unterstützt wird.")}}}>{en?"Share":"Teilen"}</button><a href={preview??undefined} download={file.name} className="rounded-xl border px-4 py-2 text-sm font-bold">{en?"Download":"Speichern"}</a></div>:null}{error?<p role="status" className="text-sm text-slate-600">{error}</p>:null}</div>:null}
  </section>;
}
