"use client";
import {useState,useRef,type FormEvent} from "react";
import {sendFeedback} from "./actions";
import { Mail, Copy, CheckCircle2 } from "lucide-react";
const recipient="mb1607@gmx.de";
const categories=["Etwas funktioniert nicht","Verbesserung / Bedienung","Eine Funktion fehlt","Lob / Sonstiges"];
const field="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 focus:border-cyan-600 focus:outline-none";
export default function FeedbackForm({name,club,email,origin,directSend}:{name:string;club:string;email:string;origin:string;directSend:boolean}){
 const [category,setCategory]=useState(categories[0]);
 const [message,setMessage]=useState("");
 const [sender,setSender]=useState(name);
 const [contact,setContact]=useState(email);
 const [team,setTeam]=useState(club);
 const [opened,setOpened]=useState(false);
 const [sending,setSending]=useState(false);
 const [sent,setSent]=useState(false);
 const [error,setError]=useState("");
 const request=useRef<{fingerprint:string;id:string}|null>(null);
 const [copyStatus,setCopyStatus]=useState("");
 const subject="strikr Feedback – "+category;
 function body(){return [message.trim(),"","---","Name: "+(sender.trim()||"Nicht angegeben"),"Team: "+(team.trim()||"Nicht angegeben"),"Kontakt: "+(contact.trim()||"Nicht angegeben"),"Bereich: "+origin].join("\n");}
 function openMail(){window.location.href="mailto:"+recipient+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body());setOpened(true);}
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!message.trim()||sending)return;
  if(!directSend){openMail();return;}
  setSending(true);setError("");setOpened(false);
  try{
   const fingerprint=JSON.stringify([category,message,sender,contact,team,origin]);
   if(request.current?.fingerprint!==fingerprint)request.current={fingerprint,id:crypto.randomUUID()};
   const result=await sendFeedback({category,message,sender,contact,team,origin,requestId:request.current.id});
   if(result.ok)setSent(true);else setError(result.message);
  }catch{setError("Versand konnte nicht bestätigt werden. Bitte versuche es erneut.");}
  finally{setSending(false);}
 }
 async function copy(){try{await navigator.clipboard.writeText(subject+"\n\n"+body());setCopyStatus("Feedback kopiert.");}catch{setCopyStatus("Kopieren nicht möglich. Bitte den Text manuell übernehmen.");}}
 if(sent)return <div role="status" className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm"><CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600"/><h2 className="text-xl font-black text-slate-950">Danke für dein Feedback!</h2><p className="text-sm leading-6 text-slate-600">Dein Feedback wurde zum Versand angenommen. Wir schauen es uns an. Schön, dass du strikr mitgestaltest.</p><button type="button" className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold" onClick={()=>{setSent(false);setMessage("");request.current=null;setError("");setOpened(false);setCopyStatus("");}}>Weiteres Feedback geben</button></div>;
 return <form onSubmit={send} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
  <label className="block text-sm font-bold">Worum geht's?<select value={category} onChange={e=>setCategory(e.target.value)} className={field}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
  <label className="block text-sm font-bold">Dein Feedback <span className="text-slate-500">*</span><textarea required maxLength={1500} rows={5} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Was ist dir aufgefallen? Was wünschst du dir?" className={field}/></label>
  <div className="space-y-3 rounded-xl bg-slate-50 p-3"><p className="text-xs font-black uppercase tracking-widest text-slate-500">Schon für dich ausgefüllt · editierbar</p>
  <label className="block text-sm font-semibold">Name (optional)<input className={field} maxLength={100} value={sender} onChange={e=>setSender(e.target.value)}/></label>
  <label className="block text-sm font-semibold">Team (optional)<input className={field} maxLength={100} value={team} onChange={e=>setTeam(e.target.value)}/></label>
  <label className="block text-sm font-semibold">E-Mail für Rückfragen (optional)<input type="email" className={field} maxLength={180} value={contact} onChange={e=>setContact(e.target.value)}/></label>
  <p className="break-all text-xs text-slate-500">Bereich: {origin}</p></div>
  <p className="text-xs leading-5 text-slate-500">{directSend?"Beim Senden werden dein Feedback und die oben angezeigten Angaben per E-Mail an strikr übermittelt.":"Dein Feedback und die oben angezeigten Angaben werden in einer E-Mail an strikr vorbereitet."} Bitte keine Passwörter oder vertraulichen Daten eintragen.</p>
  <button type="submit" disabled={!message.trim()||sending} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 font-black text-slate-950 disabled:opacity-40"><Mail size={20}/>{sending?"Wird gesendet …":directSend?"Feedback senden":"Feedback per Mail senden"}</button>
  {error&&<div role="alert" className="space-y-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900"><p>{error}</p><button type="button" className="font-bold underline" onClick={openMail}>Stattdessen per Mail senden</button></div>}
  {opened&&<p role="status" className="rounded-xl bg-cyan-50 p-3 text-sm text-slate-800">Deine Mail ist vorbereitet. Bitte in deiner Mail-App auf Senden tippen. Falls sich keine Mail-App öffnet, kannst du den Text kopieren und selbst an {recipient} senden.</p>}
  <button type="button" onClick={copy} disabled={!message.trim()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-700 disabled:opacity-40"><Copy size={16}/>Feedback kopieren</button>
  {copyStatus&&<p role="status" className="text-xs text-slate-600">{copyStatus}</p>}
 </form>;
}
