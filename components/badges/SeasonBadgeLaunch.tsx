"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {getAttendanceBadgeArtwork} from "@/lib/badges/attendance-artwork";
type Choice="now"|"next"|"off";
const options:{id:Choice;title:string;description:string}[]=[
 {id:"now",title:"Ab sofort",description:"Auch bisherige Siege und Einsätze der laufenden Saison zählen."},
 {id:"next",title:"Ab der nächsten Saison",description:"Alle starten gemeinsam bei null."},
 {id:"off",title:"Vorerst nicht",description:"Später im Admin-Bereich aktivieren."}
];
export default function SeasonBadgeLaunch({clubId,userId,isAdmin,initialStart,settings=false,preview=false}:{clubId:string;userId:string;isAdmin:boolean;initialStart:string|null;settings?:boolean;preview?:boolean}){
 const router=useRouter();const [open,setOpen]=useState(settings||preview);const [adminView,setAdminView]=useState(isAdmin);const [choice,setChoice]=useState<Choice>(initialStart&&initialStart<=new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Berlin"})?"now":"next");const [start,setStart]=useState(initialStart);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [saved,setSaved]=useState(false);
 const key="strikr:season-badges:v1:"+clubId+":"+userId+":"+isAdmin;
 useEffect(()=>{setStart(initialStart);if(settings||preview)return;try{setOpen(localStorage.getItem(key)!=="seen");}catch{setOpen(true)}},[key,initialStart,settings,preview]);
 const close=()=>{if(preview){setSaved(true);return;}if(!settings){try{localStorage.setItem(key,"seen")}catch{}setOpen(false)}};
 async function submit(){if(!adminView)return;setBusy(true);setError("");try{if(preview){setSaved(true);return;}const r=await fetch("/api/admin/season-badges",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({clubId,choice})});const d=await r.json();if(!r.ok)throw new Error(d.error??"Speichern fehlgeschlagen.");setStart(d.start);setSaved(true);close();router.refresh();}catch(e){setError(e instanceof Error?e.message:"Speichern fehlgeschlagen.")}finally{setBusy(false)}}
 if(!open)return null;
 return <div data-track-popup={settings||preview?undefined:"season_badges_launch"} data-track-ignore={preview?true:undefined} role={settings||preview?undefined:"dialog"} aria-modal={settings||preview?undefined:true} aria-label="Saison-Badges" className={(settings||preview?"min-h-[100dvh]":"fixed inset-0 z-[950] overflow-y-auto")+" bg-[#080f1c] text-white"}>
 <section className="mx-auto max-w-md space-y-4 px-4 py-6" style={{paddingTop:"max(20px, env(safe-area-inset-top))",paddingBottom:"max(24px, env(safe-area-inset-bottom))"}}>
 <div className="flex items-center justify-between"><span className="text-xl font-black">strikr</span>{!settings&&!preview&&<button data-track-event="dismiss" type="button" onClick={close} aria-label="Schließen" className="rounded-full border border-white/20 px-3 py-1 text-xl">×</button>}{settings&&<a href="/admin" className="text-sm text-slate-300">Zurück</a>}</div>
 {preview&&<div className="flex gap-2"><button className="flex-1 rounded-xl bg-white/10 p-2" onClick={()=>{setAdminView(true);setSaved(false)}}>Admin</button><button className="flex-1 rounded-xl bg-white/10 p-2" onClick={()=>{setAdminView(false);setSaved(false)}}>Spieler</button></div>}
 <p className="text-center text-xs font-bold tracking-widest text-cyan-300">NEU · SAISON-BADGES</p>
 <div className="grid grid-cols-3 gap-2">{["attendance_streak_10","season_wins_10","season_wins_20"].map(k=><img key={k} src={getAttendanceBadgeArtwork(k)?.poster} alt="Saison-Badge" className="aspect-square w-full rounded-xl object-contain"/>)}</div>
 <h1 className="text-center text-3xl font-black">Jeder Sieg zählt.</h1>
 <p className="text-center text-sm leading-6 text-slate-300">Sammle Auszeichnungen für Siege und regelmäßige Teilnahme. Saison-Badges sind kostenlos.</p>
 {start&&<p className="rounded-xl bg-emerald-950/60 p-3 text-center text-sm text-emerald-200">Aktivierung ab {start.split("-").reverse().join(".")}</p>}
 {adminView&&(!start||settings||preview)?<><h2 className="font-bold">Wann wollt ihr starten?</h2>{options.map(o=><button key={o.id} type="button" onClick={()=>{setChoice(o.id);setSaved(false)}} aria-pressed={choice===o.id} className={"block w-full rounded-2xl border p-3 text-left "+(choice===o.id?"border-cyan-300 bg-cyan-950":"border-white/15 bg-white/5")}><strong>{o.title}</strong><span className="block text-xs text-slate-300">{o.description}</span></button>)}<button data-track-event="save_choice" type="button" disabled={busy} onClick={submit} className="w-full rounded-xl bg-cyan-300 p-4 font-black text-slate-950">{busy?"Speichern…":"Auswahl speichern"}</button></>:<><p className="rounded-xl bg-white/5 p-4 text-sm">{start?"Euer Verein hat Saison-Badges aktiviert. Schau in deine Hall of Fame!":"Sprich euren Admin an, damit ihr gemeinsam mit den neuen Saison-Badges starten könnt."}</p><button data-track-event="acknowledge" type="button" onClick={close} className="w-full rounded-xl bg-cyan-300 p-4 font-black text-slate-950">Alles klar!</button></>}
 {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}{saved&&<p role="status" className="text-sm text-emerald-300">{preview?"Vorschau – keine Daten geändert.":"Gespeichert."}</p>}
 </section></div>;
}
