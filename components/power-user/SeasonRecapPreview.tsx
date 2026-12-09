"use client";

/* eslint-disable @next/next/no-img-element -- Exportable cards require original image elements. */

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X, Share2, Trophy, RotateCcw, Flame, Swords, CalendarDays } from "lucide-react";
import { toBlob } from "html-to-image";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";
import { getBadgeDefinition } from "@/lib/badges/catalog";
import type { RecapData } from "@/lib/seasons/recap-preview";
import SeasonChampionTrophy from "@/components/awards/SeasonChampionTrophy";
import { podiumPlace, podiumStyles, seasonPodiumTitle, type PodiumPlace } from "@/lib/seasons/podium";
import ChampionStoryExport from "@/components/awards/ChampionStoryExport";
import { trackProductEvent } from "@/components/ProductAnalyticsTracker";
import type { InteractionEvent } from "@/lib/analytics/interaction-events";

const baseTitles = ["Saisonabschluss","Saisonpodest","Eure Besten","Deine Anwesenheit","Deine Bilanz","Deine Form","Dein Tabellenverlauf","Dein bestes Duo","Deine Mitspieler","Deine Gegner","Deine Rekorde","Dein Saisonmoment","Saison-Badges","Karriere-Badges","Deine Entwicklung","Deine Saisonkarte"];
const panel = "rounded-2xl border border-white/10 bg-white/[0.045] p-4";
const eyebrow = "text-xs font-bold uppercase tracking-[.2em] text-slate-400";
const heading = "text-3xl sm:text-4xl font-black tracking-tight leading-[1.05]";
function Big({value,label,accent=false}:{value:string;label:string;accent?:boolean}) {
 return <div><div className={"text-[clamp(3rem,12vw,5.5rem)] font-black leading-none tracking-[-.07em] "+(accent?"text-amber-300":"text-cyan-300")}>{value}</div><div className="mt-2 text-sm font-bold text-slate-300">{label}</div></div>;
}
function Avatar({name}:{name:string}) {return <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-slate-800 font-black text-slate-200">{name.slice(0,2).toUpperCase()}</div>}
function StatRows({rows}:{rows:string[][]}) {return <div className={panel+" space-y-3"}>{rows.map(([k,v])=><div key={k} className="flex items-center justify-between gap-3 text-sm"><span className="text-slate-300">{k}</span><strong className="text-white">{v}</strong></div>)}</div>}
function Trend({values,rank=false}:{values:number[];rank?:boolean}) {
 if(!values.length)return <p className="text-sm text-slate-400">Noch keine Verlaufsdaten vorhanden.</p>;
 const max=rank?Math.max(3,...values):1;
 const y=(v:number)=>rank?20+(v-1)*120/Math.max(1,max-1):80-v*55;
 const pts=values.map((v,i)=>[35+i*270/Math.max(1,values.length-1),y(v)]);
 return <svg viewBox="0 0 320 178" className="w-full" role="img" aria-label={rank?"Tabellenverlauf":"Formkurve"}>
 {(rank?[1,Math.ceil(max/2),max]:[1,0,-1]).map((v,i)=><g key={i}><line x1="30" x2="305" y1={y(v)} y2={y(v)} stroke="#ffffff18"/><text x="24" y={y(v)+4} fill="#94a3b8" fontSize="10" textAnchor="end">{rank?v:v===1?"S":v===0?"U":"N"}</text></g>)}
 <polyline points={pts.map(p=>p.join(",")).join(" ")} fill="none" stroke={rank?"#fcd34d":"#67e8f9"} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
 {pts.map(([x,yy],i)=><circle key={i} cx={x} cy={yy} r="2.5" fill={rank?"#fcd34d":values[i]===1?"#6ee7b7":values[i]===-1?"#fda4af":"#94a3b8"}/>)}
 <text x="35" y="165" fill="#94a3b8" fontSize="10">Beginn</text><text x="305" y="165" textAnchor="end" fill="#94a3b8" fontSize="10">Heute</text>
 </svg>;
}
export default function SeasonRecapPreview({data=null,startAtChampion=false,initialPlace=1,live=false}:{data?:RecapData|null;startAtChampion?:boolean;initialPlace?:PodiumPlace;live?:boolean}){
 type Slide = {title:string;index:number;badgeKey?:string;place?:PodiumPlace};
 const slides:Slide[]=baseTitles.flatMap((title,index):Slide[]=>{
  const items:Slide[]=[{title,index}];
  if(index===1)for(const place of [1,2,3] as const)if(data?.podiumPlayers.some(p=>p.rank===place))items.push({title:`Saisonpodest · Platz ${place}`,index:19,place});
  if(index===2&&data?.beer?.leaders.length)items.push({title:"Bierbauch des Jahres",index:17});
  if(index===12)for(const key of new Set(data?.seasonBadges??[]))items.push({title:getBadgeDefinition(key)?.title??key,index:18,badgeKey:key});
  if(index===13)for(const key of new Set(data?.newCareerBadges??[]))items.push({title:getBadgeDefinition(key)?.title??key,index:18,badgeKey:key});
  return items;
 });
 if(data?.beer)slides.push({title:"Deine Bierbilanz",index:16});
 const titles=slides.map(s=>s.title);
 const [step,setStep]=useState(startAtChampion?1:0);
 const [testChampion,setTestChampion]=useState(!live&&startAtChampion);
 const [testPlace,setTestPlace]=useState<PodiumPlace>(initialPlace);
 const [testShared,setTestShared]=useState(false);
 const [testOther,setTestOther]=useState(false);
 const [popup,setPopup]=useState<PodiumPlace|"other"|null>(live?(podiumPlace(data?.rank??null)??"other"):null);
 const [opened,setOpened]=useState(true);
 const [badge,setBadge]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const start=useRef<{x:number;y:number}|null>(null);
 const card=useRef<HTMLDivElement>(null);
 const visited=useRef(new Set<number>());
 const recapDone=useRef(false);
 const lastCard=useRef<string|null>(null);
 const cardKeys=["season_intro","personal_podium","awards","attendance","record","form","rank_history","best_duo","teammates","opponents","records","season_moment","season_badges","career_badges","development","season_card","beer_balance","beer_award","badge_award","team_podium"];
 const currentCard=slides[step];
 const cardKey=badge?"badge_detail":currentCard?.place?`team_podium_${currentCard.place}`:cardKeys[currentCard?.index??0]??"unknown";
 const yearNumber=Number(data?.year);
 const recapMetadata={feature:"season_recap",card:cardKey,position:step+1,total:titles.length,...(Number.isInteger(yearNumber)&&yearNumber>0?{year:yearNumber}:{})};
 function recapEvent(event:InteractionEvent,extra:Record<string,unknown>={}){if(live&&data)trackProductEvent(event,{...recapMetadata,...extra});}
 useEffect(()=>{visited.current.clear();recapDone.current=false;lastCard.current=null;},[data?.year,data?.season]);
 useEffect(()=>{
  if(!live||!data||!opened||popup!==null){lastCard.current=null;return;}
  const key=`${step}:${cardKey}:${badge??""}`;
  if(lastCard.current===key)return;
  lastCard.current=key;
  if(badge){recapEvent("recap_badge_view");return;}
  visited.current.add(step);
  recapEvent("recap_card_view");
  if(step===titles.length-1)recapEvent("recap_end_reached");
  if(!recapDone.current&&visited.current.size===titles.length){recapDone.current=true;recapEvent("recap_all_cards_viewed");}
 },[live,data,opened,popup,step,cardKey,badge,titles.length]);
 const next=()=>{setBadge(null);setNotice("");setStep(s=>Math.min(titles.length-1,s+1));};
 const prev=()=>{setBadge(null);setNotice("");setStep(s=>Math.max(0,s-1));};
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key==="ArrowRight")setStep(s=>Math.min(titles.length-1,s+1));if(e.key==="ArrowLeft")setStep(s=>Math.max(0,s-1));if(e.key==="Escape"){setBadge(null);setOpened(false);}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[titles.length]);
 const name=data?.name||"Spieler";
 const year=data?.year||data?.season||"";
 const fmt=(n:number)=>n.toLocaleString("de-DE",{maximumFractionDigits:1});
 const rate=(w:number,n:number)=>n?fmt(100*w/n)+" %":"–";
 const num=(n:number|null)=>n===null?"–":String(n);
 async function share(){
  if(!card.current||busy||!data)return;
  setBusy(true);setNotice("");recapEvent("export_started",{format:"png"});
  try{
   await document.fonts.ready;
   await Promise.all(Array.from(card.current.querySelectorAll("img")).map(img=>img.decode()));
   const blob=await toBlob(card.current,{pixelRatio:3,backgroundColor:"#080f1c",cacheBust:false,filter:node=>!(node instanceof HTMLElement && node.dataset.noExport==="true")});
   if(!blob)throw new Error("Keine Bilddaten");
   recapEvent("export_ready",{format:"png"});
   const file=new File([blob],(live?"strikr-saison-":"strikr-vorschau-")+(badge||slides[step]?.badgeKey||step+1)+".png",{type:"image/png"});
   if(navigator.canShare?.({files:[file]})&&navigator.share){recapEvent("share_requested",{format:"png"});await navigator.share({files:[file]});recapEvent("share_returned",{format:"png"});setNotice(live?"Saisonkarte geteilt.":"Vorschau geteilt.");}
   else{const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=file.name;a.click();recapEvent("download_requested",{format:"png"});setTimeout(()=>URL.revokeObjectURL(url),2000);setNotice(live?"Saisonkarte gespeichert.":"Vorschau als Bild gespeichert.");}
  }catch(e){recapEvent(e instanceof Error && e.name==="AbortError"?"share_cancelled":"export_failed",{format:"png"});if(!(e instanceof Error && e.name==="AbortError"))setNotice("Bild konnte nicht exportiert werden. Bitte erneut versuchen.");}
  finally{setBusy(false);}
 }
 function badges(keys:string[],career=false){return <div className="grid grid-cols-2 gap-3">{keys.map(k=><button type="button" key={k} onClick={()=>setBadge(k)} className={panel+" flex min-h-32 flex-col items-center justify-center gap-6 text-center hover:bg-white/10"}><AchievementBadgeVisual badgeKey={k} size="xl" seasonYear={career?null:year}/><span className="text-xs font-bold">{getBadgeDefinition(k)?.title}</span></button>)}</div>}
 function badgeAward(key:string){
  const career=key.startsWith("career_");
  const definition=getBadgeDefinition(key);
  return <div className="relative flex min-h-[450px] flex-col items-center justify-center gap-5 py-5 text-center">
    <div className={eyebrow}>{career?"Karriere-Meilenstein":"Saison-Badge · "+year}</div>
    <div className="text-sm font-bold uppercase tracking-[.18em] text-cyan-300">Freigeschaltet.</div>
    <div className="relative flex h-52 w-full items-center justify-center overflow-visible">
      <div aria-hidden="true" className="pointer-events-none absolute h-44 w-44 rounded-full bg-cyan-300/10 blur-3xl"/>
      <div className="relative scale-[2.25]"><AchievementBadgeVisual badgeKey={key} size="xl" seasonYear={career?null:year}/></div>
    </div>
    <h1 className="text-4xl font-black leading-[1.05] tracking-tight">{definition?.title??key}</h1>
    <p className="max-w-xs text-base leading-relaxed text-slate-300">{definition?.description}</p>
    <div className="mt-2 border-t border-white/10 pt-4 text-sm font-bold text-slate-200">{name} · {data?.club}</div>
    {career&&<span className="text-xs text-slate-400">Dein Karriereerfolg bleibt über die Saison hinaus erhalten.</span>}
  </div>;
 }
 function slide(){
 if(!data)return <p>Für deinen Spieler und Verein sind keine Saisondaten verfügbar.</p>;
 const d=data,o=d.own,n=o.wins+o.draws+o.losses,duo=d.duo[0],bestRate=[...d.duo].filter(x=>x.games>=10).sort((a,b)=>b.rate-a.rate||b.games-a.games)[0];
 const currentForm=d.trend.slice(-5),recentWins=currentForm.filter(x=>x===1).length;
 const firstRank=d.ranks[0]??null,lastRank=d.rank;
 const ownPlace=podiumPlace(d.rank);
 const showChampionMoment=!testOther&&(ownPlace!==null||testChampion);
 const ownAvatar=d.photo?<img src={d.photo} alt={name} className="h-16 w-16 rounded-full object-cover border border-white/15"/>:<Avatar name={name}/>;
 const activeSlide=slides[step];
 switch(activeSlide?.index){
 case 0:return <><div className={eyebrow}>{d.season} · {d.club}</div><Trophy className="h-20 w-20 text-amber-300"/><h1 className="text-5xl font-black leading-none tracking-[-.055em]">Das war eure Saison.</h1><p className="text-slate-300">{live?"Deine Highlights und Erfolge der abgeschlossenen Saison.":("Vorschau auf Basis der abgeschlossenen Trainings bis "+d.today.split("-").reverse().join(".")+". Die Saison läuft noch.")}</p><StatRows rows={[["Trainings",num(d.trainings)],["Gewertete Spiele",num(d.teamGames)],["Spieler in der Tabelle",num(d.players)]]}/></>;
 case 1:return <><div className={eyebrow}>Saison {year} · {d.club}</div>{showChampionMoment?(()=>{
  const place=testChampion?testPlace:ownPlace!;
  const style=podiumStyles[place];
  const shared=testChampion?testShared:d.podium.shared;
  return <div key={place} data-podium-card={place} className="relative flex flex-col items-center gap-3 text-center" style={{color:style.color}}>
   <h1 className="text-[clamp(1.4rem,5.5vw,2rem)] font-black leading-[1.05] tracking-tight">{seasonPodiumTitle(place,d.year,d.season,d.club,shared)}</h1>
   <div className="w-full rounded-2xl" style={{boxShadow:`0 0 ${place===1?32:18}px ${style.glow}33`}}><SeasonChampionTrophy year={d.year} place={place}/></div>
   <div className="flex items-center justify-center gap-3 text-left">
    {d.photo?<img src={d.photo} alt={d.name} className="h-12 w-12 rounded-full border-2 object-cover" style={{borderColor:style.color,width:48,height:48,flexShrink:0}}/>:<Avatar name={d.name}/>}
    <div><div className="text-xl font-black text-white">{d.name}</div><div className="text-xs font-black uppercase tracking-wider">Platz {place}{shared?" · geteilt":""} · {style.label}</div></div>
   </div>
   <div className="grid w-full grid-cols-2 gap-2">{[[o.wins,"Siege"],[o.sessions,"Einsätze"]].map(([value,label])=><div key={label} className="rounded-xl border bg-white/[.03] p-2" style={{borderColor:style.color+"33"}}><div className="text-2xl font-black">{value}</div><div className="text-xs font-bold text-slate-300">{label}</div></div>)}</div>
   <p className="text-sm font-bold">{style.line}</p>
  </div>;
 })():<>
 <h1 className="text-center text-4xl font-black leading-none tracking-tight text-cyan-300">{seasonPodiumTitle(null,d.year,d.season,d.club)}</h1>
 <div className="flex items-center justify-center gap-3">{ownAvatar}<div className="text-xl font-black">{d.name}</div></div>
 <StatRows rows={[["Tabellenplatz",testOther?"Außerhalb des Podests":num(d.rank)],["Siege",num(o.wins)],["Einsätze",num(o.sessions)]]}/>
 <p className="text-center text-slate-300">Jedes Training zählt. Entdecke deine Highlights und das Saisonpodest deiner Mannschaft.</p>
 </>}<p className="text-center text-xs text-slate-400">{testChampion||testOther?"Simulation · Platzierung frei gewählt.":live?"Saisonabschluss · offizielle Platzierung":"Vorläufig · Vergabe erst beim offiziellen Saisonabschluss."}</p></>;

 case 19:{
  const place=activeSlide.place!;
  const style=podiumStyles[place];
  const players=d.podiumPlayers.filter(p=>p.rank===place);
  return <><div className={eyebrow}>Saisonpodest · {year} · {d.club}</div><h1 className="text-center text-4xl font-black tracking-tight" style={{color:style.color}}>Platz {place} · {style.label}</h1><SeasonChampionTrophy year={d.year} place={place}/>{players.map((p,i)=><div key={i} className={panel+" flex items-center gap-3"}>{p.photo?<img src={p.photo} alt={p.name} className="h-12 w-12 shrink-0 rounded-full object-cover" style={{width:48,height:48}}/>:<Avatar name={p.name}/>}<div><div className="text-xl font-black">{p.name}</div><div className="text-sm" style={{color:style.color}}>{players.length>1?"Geteilter Platz · ":""}{p.wins} Siege · {p.sessions} Einsätze</div></div></div>)}<p className="text-center text-xs text-slate-400">{live?"Abschlusstabelle":"Vorläufig · aktueller Tabellenstand"}</p></>;
 }
 case 2:return <><div className={eyebrow}>{live?"Saison-Awards":"Zwischenstand Saison-Awards"}</div><h1 className={heading}>Eure Besten.</h1>{d.awards.filter(a=>!a.title.includes("Bierbauch")).map(a=><div key={a.title} className={panel}><div className="text-xs uppercase tracking-wide text-amber-300">{a.title}</div><div className="font-black">{a.names.join(" · ")}</div><div className="text-sm text-slate-300">{a.value}{a.personal?" · Du bist dabei!":""}</div></div>)}{!d.awards.length&&<p>Noch keine Auswertung möglich.</p>}</>;
 case 3:return <><div className={eyebrow}>{name} · Deine Anwesenheit</div><h1 className={heading}>Du warst dabei.</h1><Big value={num(o.sessions)} label={"von "+d.trainings+" abgeschlossenen Trainings"}/><div className="h-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-cyan-300" style={{width:(d.trainings?100*o.sessions/d.trainings:0)+"%"}}/></div><StatRows rows={[["Teilnahmequote",rate(o.sessions,d.trainings)],["Nicht teilgenommen",num(Math.max(0,d.trainings-o.sessions))],["Längste Serie",d.maxAttendance+" Trainings"]]}/></>;
 case 4:return <><div className={eyebrow}>Deine Ergebnisse</div><h1 className={heading}>Deine Bilanz.</h1><Big value={rate(o.wins,n)} label="Siegquote"/><div className="flex h-3 overflow-hidden rounded-full bg-white/10">{[["bg-emerald-400",o.wins],["bg-slate-400",o.draws],["bg-rose-400",o.losses]].map(([c,v])=><div key={c} className={String(c)} style={{width:(n?100*Number(v)/n:0)+"%"}}/>)}</div><div className="grid grid-cols-3 gap-2 text-center">{[[o.wins,"Siege"],[o.draws,"Remis"],[o.losses,"Niederlagen"]].map(([v,l])=><div key={l} className={panel+" !p-2"}><div className="text-2xl font-black">{v}</div><div className="text-xs text-slate-300">{l}</div></div>)}</div><StatRows rows={[["Gewertete Spiele",num(n)],["Tabellenplatz",num(d.rank)]]}/></>;
 case 5:return <><div className={eyebrow}>Jedes gewertete Spiel</div><h1 className={heading}>Deine Formkurve.</h1><Trend values={d.trend}/><Big value={rate(recentWins,currentForm.length)} label={"Siegquote der letzten "+currentForm.length+" Spiele"}/></>;
 case 6:return <><div className={eyebrow}>Rekonstruierte Tabelle nach jedem Training</div><h1 className={heading}>Dein Tabellenverlauf.</h1><Big value={num(firstRank)+" → "+num(lastRank)} label="Erster und aktueller Rang" accent/><Trend rank values={d.ranks}/><StatRows rows={[["Bester Rang",d.ranks.length?num(Math.min(...d.ranks)):"–"],["Schlechtester Rang",d.ranks.length?num(Math.max(...d.ranks)):"–"],["Veränderung",firstRank!==null&&lastRank!==null?String(firstRank-lastRank)+" Plätze":"–"]]}/></>;
 case 7:return <><div className={eyebrow}>Dein bestes Duo</div><h1 className={heading}>Zusammen stark.</h1>{duo?<><div className="flex items-center justify-center gap-3">{ownAvatar}<span className="font-black text-cyan-300">+</span><Avatar name={duo.name}/></div><p className="text-center font-bold">{name} & {duo.name}</p><Big value={num(duo.wins)} label="Gemeinsame Siege"/><StatRows rows={[["Gemeinsame Spiele",num(duo.games)],["Siegquote",rate(duo.wins,duo.games)],["Beste Quote (mind. 10 Spiele)",bestRate?bestRate.name+" · "+rate(bestRate.wins,bestRate.games):"–"]]}/></>:<p>Keine gemeinsame Spielbilanz vorhanden.</p>}</>;
 case 8:return <><div className={eyebrow}>Mitspieler-Bilanzen · nach Siegen</div><h1 className={heading}>Mit wem lief’s?</h1>{d.duo.length?d.duo.slice(0,6).map((p,i)=><div key={i} className={panel+" flex items-center gap-3"}><Avatar name={p.name}/><div className="flex-1"><strong>{p.name}</strong><div className="text-xs text-slate-400">{p.games} Spiele</div></div><div className="text-right font-bold">{p.wins} / {p.draws} / {p.losses}<div className="text-[10px] text-slate-400">S / U / N</div></div></div>):<p>Keine Daten vorhanden.</p>}</>;
 case 9:return <><div className={eyebrow}>Duellbilanzen · nach Niederlagen</div><Swords className="h-12 w-12 text-amber-300"/><h1 className={heading}>Deine Gegner.</h1>{d.duels.length?<StatRows rows={[...d.duels].sort((a,b)=>b.losses-a.losses||b.games-a.games).slice(0,6).map(p=>[p.name,p.wins+" S · "+p.draws+" U · "+p.losses+" N"])}/>:<p>Keine Daten vorhanden.</p>}</>;
 case 10:return <><div className={eyebrow}>Persönliche Bestleistungen</div><Flame className="h-14 w-14 text-amber-300"/><h1 className={heading}>Deine Rekorde.</h1><Big value={num(d.maxWins)} label="Spielsiege in Folge" accent/><Big value={num(d.maxAttendance)} label="Trainings in Folge"/><StatRows rows={[["Längste Niederlagenserie",num(d.maxLosses)]]}/></>;
 case 11:return <><div className={eyebrow}>{d.best?d.best.date.split("-").reverse().join("."):"Saisonmoment"}</div><CalendarDays className="h-12 w-12 text-cyan-300"/><h1 className={heading}>Dein bester Abend.</h1>{d.best?<><Big value={d.best.for+" : "+d.best.against} label="Höchster Sieg nach Tordifferenz" accent/><p className="text-slate-300">Ein Abend für die Geschichtsbücher.</p></>:<p>Noch kein Sieg mit erfasstem Ergebnis.</p>}</>;
 case 12:return <><div className={eyebrow}>Deine Sammlung · {year}</div><h1 className={heading}>{d.seasonBadges.length} Saison-Badges.</h1><p className="text-sm text-slate-300">Tatsächlich vergebene Badges. Wische weiter, um jeden Erfolg einzeln anzusehen und zu teilen.</p>{d.seasonBadges.length?badges(d.seasonBadges):<p>Für diese Saison sind noch keine Badges freigeschaltet.</p>}</>;
 case 13:return <><div className={eyebrow}>Saisonübergreifend</div><h1 className={heading}>Deine Karriere.</h1><Big value={num(d.career)} label="Trainingsteilnahmen insgesamt" accent/><p className="text-sm text-slate-300">{d.newCareerBadges.length} in dieser Saison gespeicherte neue Karriere-Badges</p>{d.careerBadges.length?badges(d.careerBadges,true):<p>Noch keine Karriere-Badges gespeichert.</p>}<StatRows rows={[["Gewonnene Einzelspiele (Karriere)",num(d.careerWins)]]}/></>;
 case 14:return <><div className={eyebrow}>Saisonübergreifender Vergleich</div><h1 className={heading}>Deine Entwicklung.</h1>{d.prior?<><StatRows rows={[[d.prior.name,d.prior.sessions+" Einsätze"],[d.season,o.sessions+" Einsätze"]]}/><div className={panel+" flex h-36 items-end justify-around gap-6"}>{[[d.prior.name,d.prior.sessions],[d.season,o.sessions]].map(([yr,v],i)=><div key={i} className="flex h-full flex-1 flex-col justify-end text-center"><strong>{v}</strong><div className="mx-auto w-12 rounded-t-lg bg-cyan-300/80" style={{height:Math.max(0,80*Number(v)/Math.max(1,o.sessions,d.prior!.sessions))+"%"}}/><span className="text-xs text-slate-300">{yr}</span></div>)}</div><StatRows rows={[[d.prior.name+" · Siegquote",rate(d.prior.wins,d.prior.wins+d.prior.draws+d.prior.losses)],[d.season+" · Siegquote",rate(o.wins,n)]]}/><p className="text-xs text-slate-400">Absolute Werte; unterschiedliche Saisonlängen möglich.</p></>:<p>Noch keine frühere Saison zum Vergleich vorhanden.</p>}</>;
 case 18:return activeSlide?.badgeKey?badgeAward(activeSlide.badgeKey):null;
 case 17:return <><div className={eyebrow}>Saison-Award · {year} · {d.club}</div><div className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-amber-300/30 bg-amber-300/10 text-5xl" aria-hidden="true">🍺</div><h1 className="text-center text-4xl font-black leading-[1.05] tracking-tight text-amber-300">Bierbauch<br/>des Jahres.</h1>{d.beer?.leaderProfiles.map((p,i)=><div key={i} className="flex flex-col items-center gap-3 text-center">{p.photo?<img src={p.photo} alt={p.name} className="h-28 w-28 rounded-full border-2 border-amber-300/70 object-cover"/>:<div className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-amber-300/70 bg-slate-800 text-3xl font-black">{p.name.slice(0,2).toUpperCase()}</div>}<div className="text-3xl font-black tracking-tight">{p.name}</div>{p.personal&&<p className="text-sm font-bold text-amber-300">Dein Saison-Award.</p>}</div>)}<p className="text-center text-sm text-slate-300">{d.beer?.leaderCount} bestätigte Biere laut Bierkasse.</p><div className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-center text-xs font-bold uppercase tracking-widest text-amber-200">{live?"Saisonabschluss":"Vorläufig"} · Platz 1{(d.beer?.leaders.length??0)>1?" geteilt":""}</div></>;
 case 16:return <><div className={eyebrow}>Die dritte Halbzeit · {year}</div><div className="text-6xl" aria-hidden="true">🍺</div><h1 className={heading}>Deine Bierbilanz.</h1>{d.beer?<><Big value={num(d.beer.own)} label="Bestätigte Bierbuchungen" accent/><StatRows rows={[["Dein Platz in der Bier-Rangliste",num(d.beer.rank)],["Spieler mit bestätigten Buchungen",num(d.beer.participants)],["Buchungen in der Mannschaft (Biere)",num(d.beer.total)]]}/>{d.beer.leaders.length>0&&<div className={panel}><div className={eyebrow}>Bierbauch des Jahres</div><div className="mt-2 text-xl font-black text-amber-300">{d.beer.leaders.join(" · ")}</div><p className="text-sm text-slate-300">{d.beer.leaderCount} bestätigte Biere</p></div>}<p className="text-xs text-slate-400">Basis: bestätigte Buchungen der Saison, keine Aussage über tatsächlich konsumierte Getränke.</p></>:<p>Keine Bierstatistik verfügbar.</p>}</>;
 default:return <><div className={eyebrow}>Meine Saison · {year}</div><div className="flex items-center gap-3">{ownAvatar}<div><h1 className={heading}>{name}.</h1><p className="text-sm text-slate-300">{d.club}</p></div></div><Big value={num(o.sessions)} label="Einsätze"/><StatRows rows={[["Siege",num(o.wins)],["Siegquote",rate(o.wins,n)],["Tabellenplatz",num(d.rank)],["Saison-Badges",num(d.seasonBadges.length)],["Neue Karriere-Badges",num(d.newCareerBadges.length)]]}/><p className="text-lg font-black text-cyan-300">Auf die nächste Saison.</p></>;
 }
 }

 return <div className="min-h-screen bg-slate-100 p-4"><div className="mx-auto max-w-lg space-y-4"><Link className="text-sm font-bold" href={live?"/season-recap/archive":"/power-user"}>{live?"← Saisonrückblicke":"← Power User"}</Link><h1 className="text-2xl font-black">{live?"Deine Saison.":"Deine Saison. – Vorschau"}</h1><p className="text-sm">{live?"Dein persönlicher Saisonrückblick.":"Vorschau mit deinen echten Daten. Kein Saisonabschluss, keine Benachrichtigung, keine Datenänderung."}</p><button className="rounded-xl bg-slate-950 px-5 py-3 font-bold text-white" onClick={()=>{setStep(0);setBadge(null);setOpened(true)}}>{live?"Saisonrückblick öffnen":"Vorschau erneut öffnen"}</button></div>
 {opened&&<div className="fixed inset-0 z-[9999] flex justify-center overflow-hidden bg-[#080f1c] text-white" role="dialog" aria-modal="true" aria-label={live?"Saisonrückblick":"Saisonrückblick Vorschau"}><div className="flex h-full w-full max-w-[500px] flex-col overflow-hidden" style={{paddingTop:"max(12px, env(safe-area-inset-top))",paddingBottom:"max(12px, env(safe-area-inset-bottom))"}}>
 <header className="shrink-0 px-4 pb-2"><div className="flex items-center justify-between gap-2"><span className="text-xl font-black tracking-tight">strikr</span><span className="text-[10px] font-bold tracking-widest text-slate-400">{live?"SAISONABSCHLUSS":"VORSCHAU"}</span><button aria-label="Schließen" onClick={()=>{setOpened(false);setBadge(null)}} className="rounded-full bg-white/10 p-2"><X size={20}/></button></div><div className="mt-3 flex gap-0.5">{titles.map((t,i)=><button key={i+"-"+t} title={t} aria-label={t} onClick={()=>{setStep(i);setBadge(null);setNotice("")}} className={"h-2 flex-1 rounded-full "+(i<=step?"bg-cyan-300":"bg-white/15")}/>)}</div><div className="mt-2 flex items-center justify-between text-xs text-slate-400"><span>{step+1} / {titles.length} · {titles[step]}</span><span className="truncate max-w-[48%]">{data?.club}</span></div></header>
 <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4" onTouchStart={e=>{start.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}} onTouchEnd={e=>{const p=start.current;start.current=null;if(!p||badge)return;const dx=e.changedTouches[0].clientX-p.x;const dy=e.changedTouches[0].clientY-p.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3){if(dx<0)next();else prev();}}}>
 {!live&&!badge&&slides[step]?.index===1&&<div className="mb-3 space-y-2 rounded-xl border border-white/15 p-2" aria-label="Podest simulieren"><div className="flex gap-1">{([1,2,3] as const).map(p=><button type="button" key={p} aria-pressed={testChampion&&testPlace===p} onClick={()=>{setTestPlace(p);setTestOther(false);setTestChampion(true);setNotice("")}} className="min-h-10 flex-1 rounded-lg border border-white/20 px-2 text-sm font-bold" style={testChampion&&testPlace===p?{backgroundColor:podiumStyles[p].color,color:"#080f1c"}:{}}>Platz {p}</button>)}<button type="button" aria-pressed={!testChampion&&!testOther} onClick={()=>{setTestOther(false);setTestChampion(false);setNotice("")}} className="rounded-lg border border-white/20 px-2 text-xs">Echt</button></div><div className="flex gap-2"><button type="button" aria-pressed={testOther} onClick={()=>{setTestOther(true);setTestChampion(false);setNotice("")}} className={"flex-1 rounded-lg border border-white/20 p-2 text-xs font-bold "+(testOther?"bg-cyan-300 text-slate-950":"")}>Andere (ab Platz 4)</button><button type="button" onClick={()=>setPopup(testOther?"other":testChampion?testPlace:podiumPlace(data?.rank??null)??"other")} className="flex-1 rounded-lg bg-white/10 p-2 text-xs font-bold">Pop-up testen</button></div>{testChampion&&<label className="flex min-h-8 items-center justify-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={testShared} onChange={e=>setTestShared(e.target.checked)}/>Geteilten Platz simulieren</label>}</div>}
 <div ref={card} className="relative mx-auto flex min-h-[420px] w-full flex-col gap-5 rounded-3xl border border-white/10 bg-[#0d1726] p-5 sm:p-7" style={{backgroundImage:"radial-gradient(ellipse at 100% 0%, #17374a 0%, transparent 55%)"}}>
 {badge?<><div className={eyebrow}>{badge.startsWith("career_")?"Karriere-Badge":"Saison-Badge · "+year}</div><div className="my-12 flex justify-center"><div className="scale-[1.65]"><AchievementBadgeVisual badgeKey={badge} size="xl" seasonYear={badge.startsWith("career_")?null:year}/></div></div><h1 className={heading}>{getBadgeDefinition(badge)?.title}</h1><p className="text-slate-300">{getBadgeDefinition(badge)?.description}</p><p className="font-bold text-cyan-300">{name} · {data?.club}</p><button data-no-export="true" className="rounded-xl border border-white/15 p-3" onClick={()=>{setBadge(null);setNotice("")}}>Zurück zur Sammlung</button></>:slide()}
 <div className="mt-auto flex justify-between border-t border-white/10 pt-3 text-[10px] font-bold tracking-wide text-slate-400"><span>strikr.team</span><span>{live?"SAISONABSCHLUSS":"VORSCHAU · VORLÄUFIG"}</span></div>
 </div></main>
 <footer className="shrink-0 px-4 pt-3">{!badge&&slides[step]?.index===1&&!!data&&!testOther&&(testChampion||podiumPlace(data.rank)!==null)&&<ChampionStoryExport analytics={live&&!!data} key={`${testChampion}-${testPlace}-${testShared}-${data.rank}`} card={card} disabled={busy}/>}<div className="flex items-center gap-2"><button aria-label="Vorherige Karte" onClick={prev} disabled={step===0} className="rounded-xl bg-white/10 p-3 disabled:opacity-30"><ChevronLeft/></button><button onClick={share} disabled={busy} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 p-3 text-sm font-bold disabled:opacity-40"><Share2 size={17}/>{busy?"Export…":!badge&&slides[step]?.index===1?"Bild teilen":"Teilen"}</button><button onClick={()=>{if(step===titles.length-1){setStep(0);setBadge(null);setNotice("")}else next()}} className="flex items-center gap-1 rounded-xl bg-cyan-300 p-3 text-sm font-black text-slate-950">{step===titles.length-1?<RotateCcw size={20}/>:<>Weiter<ChevronRight size={20}/></>}</button></div><p aria-live="polite" className="mt-2 min-h-4 text-center text-xs text-slate-400">{notice||"Wischen oder Weiter · jederzeit schließen"}</p></footer>
 </div></div>}
 {popup!==null&&<div data-track-popup="season_recap_intro" data-track-ignore={!live?true:undefined} role="dialog" aria-modal="true" aria-label={live?"Saisonabschluss":"Saisonabschluss Pop-up Simulation"} className="fixed inset-0 z-[10000] flex justify-center overflow-y-auto bg-[#080f1c] text-white"><div className="flex min-h-full w-full max-w-[500px] flex-col gap-4 px-5" style={{paddingTop:"max(20px, env(safe-area-inset-top))",paddingBottom:"max(20px, env(safe-area-inset-bottom))"}}><div className="flex items-center justify-between"><span className="text-xl font-black">strikr</span><button type="button" data-track-event="dismiss" aria-label="Pop-up schließen" onClick={()=>setPopup(null)} className="rounded-full bg-white/10 p-2"><X size={20}/></button></div><p className="text-center text-xs font-bold uppercase tracking-widest text-slate-400">{live?"Saisonabschluss":"Simulation"} · Saison {year}</p><div className="my-auto flex flex-col items-center gap-4 text-center">{popup==="other"?<><Trophy className="h-20 w-20 text-cyan-300"/><h1 className="text-4xl font-black">{seasonPodiumTitle(null,data?.year??null,data?.season??"",data?.club??"deinem Verein")}</h1><p className="text-slate-300">Entdecke deine persönlichen Highlights, Statistiken und die besten Spieler deiner Mannschaft.</p></>:<><h1 className="text-[clamp(1.7rem,6.5vw,2.5rem)] font-black leading-tight" style={{color:podiumStyles[popup].color}}>{seasonPodiumTitle(popup,data?.year??null,data?.season??"",data?.club??"deinem Verein",testChampion?testShared:!!data?.podium.shared)}</h1><SeasonChampionTrophy year={data?.year??null} place={popup}/><p className="text-xl font-black">{name}</p><p className="font-bold" style={{color:podiumStyles[popup].color}}>Platz {popup}{(testChampion?testShared:data?.podium.shared)?" · geteilt":""} · {podiumStyles[popup].label}</p><p className="text-slate-300">{podiumStyles[popup].line}</p></>}</div><button type="button" data-track-event="open_recap" onClick={()=>{if(popup==="other"){setTestOther(!live);setTestChampion(false);setStep(0)}else{setTestOther(false);setTestPlace(popup);setTestChampion(!live);setStep(1)}setBadge(null);setNotice("");setOpened(true);setPopup(null)}} className="rounded-2xl bg-cyan-300 p-4 text-sm font-black text-slate-950">{popup==="other"?"Saisonrückblick ansehen":"Meine Siegercard ansehen"}</button><button data-track-event="later" type="button" onClick={()=>setPopup(null)} className="rounded-xl p-3 text-sm font-bold text-slate-400">Später ansehen</button></div></div>}
 </div>;
}
