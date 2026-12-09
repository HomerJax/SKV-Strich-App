"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
export default function SeasonRecapNotice({clubId,userId,seasonId,seasonName}:{clubId:string;userId:string;seasonId:number;seasonName:string}){
 const key="strikr:season-recap:v1:"+clubId+":"+userId+":"+seasonId;
 const [open,setOpen]=useState(false);useEffect(()=>{try{setOpen(localStorage.getItem(key)!=="seen")}catch{setOpen(true)}},[key]);
 function close(){try{localStorage.setItem(key,"seen")}catch{}setOpen(false)}
 if(!open)return null;
 return <div data-track-popup="season_recap_notice" role="dialog" aria-modal="true" className="fixed inset-0 z-[980] flex items-center justify-center overflow-y-auto bg-[#080f1c] px-5 text-white"><div className="w-full max-w-md space-y-6 text-center"><div className="text-xl font-black">strikr</div><div className="text-6xl">🏆</div><p className="text-xs font-bold tracking-widest text-cyan-300">SAISONABSCHLUSS · {seasonName}</p><h1 className="text-4xl font-black">Das war eure Saison.</h1><p className="text-slate-300">Dein persönlicher Rückblick, eure Saisonbesten und deine Highlights warten auf dich.</p><Link data-track-event="open_recap" href={`/season-recap?season=${seasonId}`} onClick={close} className="block rounded-2xl bg-cyan-300 p-4 font-black text-slate-950">Meinen Saisonmoment ansehen</Link><button data-track-event="later" type="button" onClick={close} className="p-3 text-sm text-slate-400">Später ansehen</button></div></div>;
}
