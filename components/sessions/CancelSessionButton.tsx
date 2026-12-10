"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
export default function CancelSessionButton({id,locale,compact=false}:{id:number;locale:"de"|"en";compact?:boolean}){
  const de=locale==="de",router=useRouter();
  const [open,setOpen]=useState(false),[reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function submit(){
    if(busy)return;
    setBusy(true);setError("");
    try{
      const res=await fetch(`/api/sessions/${id}/cancel`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason})});
      const result=await res.json();
      if(!res.ok||!result.ok)throw new Error(result.error|| (de?"Absage fehlgeschlagen.":"Cancellation failed."));
      if(result.pushWarning||result.pushFailed>0)window.alert(de?"Termin abgesagt und In-App-Nachrichten erstellt. Einige Push-Nachrichten konnten nicht gesendet werden.":"Session cancelled. Some push messages could not be sent.");
      setOpen(false);router.refresh();
    }catch(e){setError(e instanceof Error?e.message:(de?"Absage fehlgeschlagen.":"Cancellation failed."));}
    finally{setBusy(false);}
  }
  return <div>
    {!open?<button type="button" onClick={()=>setOpen(true)} className={`rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 ${compact?"w-full":""}`}>{de?"Termin absagen":"Cancel session"}</button>:<section className="space-y-3 rounded-2xl border border-rose-200 bg-white p-4">
      <h2 className="text-lg font-bold text-rose-800">{de?"Termin wirklich absagen?":"Cancel this session?"}</h2>
      <p className="text-sm text-slate-600">{de?"Der Termin bleibt sichtbar und alle Clubmitglieder werden informiert. Nur dieser Termin wird abgesagt, nicht die Serie.":"The session stays visible and all club members will be informed. Other recurring sessions remain unchanged."}</p>
      <label className="block text-sm font-semibold text-slate-700">{de?"Grund (optional)":"Reason (optional)"}<textarea maxLength={300} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"/></label>
      {error?<p role="alert" className="text-sm text-rose-700">{error}</p>:null}
      <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>setOpen(false)} className="rounded-xl border px-4 py-3 text-sm font-semibold">{de?"Zurück":"Back"}</button><button type="button" disabled={busy} onClick={submit} className="rounded-xl bg-rose-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?(de?"Wird abgesagt…":"Cancelling…"):(de?"Absagen & alle informieren":"Cancel & notify everyone")}</button></div>
    </section>}
  </div>;
}
