import Link from "next/link";
export default function CancelledSessionCard({id,date,startTime,reason,locale,detail=false}:{id:number;date:string;startTime?:string|null;reason?:string|null;locale:"de"|"en";detail?:boolean}){
  const formatted=new Date(date+"T12:00:00").toLocaleDateString(locale==="de"?"de-DE":"en-GB",{weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"});
  return <section className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-950 shadow-sm">
    <div className="text-xs font-black uppercase tracking-wide text-rose-700">{locale==="de"?"Termin abgesagt":"Session cancelled"}</div>
    <div className="mt-1 text-lg font-bold">{formatted}{startTime?" · "+startTime.slice(0,5):""}</div>
    <p className="mt-1 text-sm">{locale==="de"?"Dieser Termin findet nicht statt.":"This session will not take place."}</p>
    {reason?<p className="mt-2 break-words text-sm">{reason}</p>:null}
    <Link href={detail?"/sessions":`/sessions/${id}`} className="mt-3 inline-block text-sm font-bold text-rose-700 underline">{detail?(locale==="de"?"Alle Termine":"All sessions"):(locale==="de"?"Termin ansehen":"View session")}</Link>
  </section>;
}
