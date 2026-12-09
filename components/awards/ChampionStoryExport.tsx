"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { trackProductEvent } from "@/components/ProductAnalyticsTracker";
import type { InteractionEvent } from "@/lib/analytics/interaction-events";
import { Film, Share2, Download, X } from "lucide-react";
import { toCanvas } from "html-to-image";

const WIDTH=720, HEIGHT=1280, FPS=24;
type Stage="idle"|"recording"|"ready"|"error";

function ensureActive(signal:AbortSignal){
 if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");
}
function waitVideo(video:HTMLVideoElement,signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
  const finish=(error?:Error)=>{clearTimeout(timer);video.removeEventListener("loadeddata",loaded);video.removeEventListener("error",failed);signal.removeEventListener("abort",abort);if(error)reject(error);else resolve();};
  const loaded=()=>finish();
  const failed=()=>finish(new Error("Pokalvideo konnte nicht geladen werden."));
  const abort=()=>finish(new DOMException("Abgebrochen","AbortError"));
  const timer=window.setTimeout(()=>finish(new Error("Pokalvideo konnte nicht rechtzeitig geladen werden.")),12000);
  if(signal.aborted){abort();return;}
  if(video.readyState>=2){loaded();return;}
  video.addEventListener("loadeddata",loaded,{once:true});video.addEventListener("error",failed,{once:true});signal.addEventListener("abort",abort,{once:true});
 });
}

async function renderStory(card:HTMLElement,signal:AbortSignal,onProgress:(value:number)=>void):Promise<File>{
 if(typeof MediaRecorder==="undefined"||typeof HTMLCanvasElement.prototype.captureStream!=="function"){
  throw new Error("Dieser Browser unterstützt den animierten Export noch nicht. Bitte öffne strikr in einem aktuellen Safari oder Chrome.");
 }
 const types=["video/mp4;codecs=avc1.42001f","video/mp4","video/webm;codecs=vp8","video/webm"];
 const mime=types.find(type=>MediaRecorder.isTypeSupported(type));
 if(!mime)throw new Error("Auf diesem Gerät ist kein kompatibler Video-Encoder verfügbar.");
 ensureActive(signal);
 await document.fonts.ready;
 const trophy=card.querySelector<HTMLElement>("[data-season-trophy]");
 if(!trophy)throw new Error("Pokal nicht gefunden.");
 // Wait for the existing reveal transitions, so the complete card is captured.
 const animations=card.getAnimations?.({subtree:true})??[];
 await Promise.race([Promise.allSettled(animations.filter(a=>a.playState==="running").map(a=>a.finished)),new Promise(r=>setTimeout(r,1200))]);
 ensureActive(signal);
 const bounds=card.getBoundingClientRect(), trophyBounds=trophy.getBoundingClientRect();
 const src=trophy.dataset.seasonTrophy;
 if(!src||!bounds.width||!bounds.height||!trophyBounds.width)throw new Error("Die Siegerkarte ist nicht vollständig geladen.");
 await Promise.all(Array.from(card.querySelectorAll("img")).map(img=>img.decode()));
 const snapshot=await toCanvas(card,{pixelRatio:2,backgroundColor:"#080f1c",cacheBust:false,filter:node=>!(node instanceof HTMLElement&&node.dataset.noExport==="true")});
 ensureActive(signal);
 const canvas=document.createElement("canvas");
 canvas.width=WIDTH;canvas.height=HEIGHT;
 // Compose away from the captured canvas so encoders never see a half-drawn frame.
 const buffer=document.createElement("canvas");buffer.width=WIDTH;buffer.height=HEIGHT;
 const ctx=buffer.getContext("2d",{alpha:false});
 const output=canvas.getContext("2d",{alpha:false});
 if(!ctx||!output)throw new Error("Video-Export kann nicht gestartet werden.");
 // Keep the entire approved card and fit it into a 9:16 story without cropping.
 const scale=Math.min((WIDTH-40)/bounds.width,(HEIGHT-56)/bounds.height);
 const w=bounds.width*scale,h=bounds.height*scale,x=(WIDTH-w)/2,y=(HEIGHT-h)/2;
 const tx=x+(trophyBounds.left-bounds.left)*scale,ty=y+(trophyBounds.top-bounds.top)*scale,tw=trophyBounds.width*scale,th=trophyBounds.height*scale;
 const video=document.createElement("video");
 video.muted=true;video.defaultMuted=true;video.loop=false;video.playsInline=true;video.preload="auto";
 video.style.cssText="position:fixed;width:1px;height:1px;left:0;top:0;opacity:.01;pointer-events:none";
 video.setAttribute("aria-hidden","true");document.body.appendChild(video);video.src=src;
 let stream:MediaStream|null=null,recorder:MediaRecorder|null=null,frame=0;
 try{
  await waitVideo(video,signal);ensureActive(signal);
  const length=video.duration*1000;
  if(!Number.isFinite(length)||length<=0)throw new Error("Ungültige Videolänge.");
  const draw=()=>{
   ctx.fillStyle="#080f1c";ctx.fillRect(0,0,WIDTH,HEIGHT);
   ctx.save();
   ctx.drawImage(snapshot,x,y,w,h);
   if(video.readyState>=2&&video.videoWidth>0){
    // Match object-contain and rounded corners of the original trophy component.
    ctx.save();ctx.beginPath();
    const r=Math.min(16*scale,tw/2,th/2);
    ctx.roundRect(tx,ty,tw,th,r);ctx.clip();
    ctx.fillStyle="#080f1c";ctx.fillRect(tx,ty,tw,th);
    const vScale=Math.min(tw/video.videoWidth,th/video.videoHeight),vw=video.videoWidth*vScale,vh=video.videoHeight*vScale;
    ctx.drawImage(video,tx+(tw-vw)/2,ty+(th-vh)/2,vw,vh);
    ctx.restore();
   }
   ctx.restore();
   output.drawImage(buffer,0,0);
  };
  draw();stream=canvas.captureStream(FPS);
  if(!stream.getVideoTracks().length)throw new Error("Der Browser konnte keinen Video-Stream erzeugen.");
  recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3000000});
  const rec=recorder,chunks:Blob[]=[];
  ensureActive(signal);
  const result=await new Promise<Blob>((resolve,reject)=>{
   let settled=false,start=0,lastProgress=-1,playing=false;
   let endedAt:number|null=null;
   const cleanup=()=>{clearTimeout(timeout);cancelAnimationFrame(frame);signal.removeEventListener("abort",abort);};
   const fail=(e:Error)=>{if(settled)return;settled=true;cleanup();if(rec.state!=="inactive")rec.stop();reject(e);};
   const abort=()=>fail(new DOMException("Abgebrochen","AbortError"));
   const timeout=window.setTimeout(()=>fail(new Error("Die Aufnahme wurde unterbrochen. Bitte bleibe beim Export in strikr.")),Math.max(15000,length+8000));
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   rec.onerror=()=>fail(new Error("Videoaufnahme fehlgeschlagen."));
   rec.onstop=()=>{if(settled)return;settled=true;cleanup();const blob=new Blob(chunks,{type:rec.mimeType||mime});if(blob.size)resolve(blob);else reject(new Error("Die erzeugte Videodatei ist leer."));};
   signal.addEventListener("abort",abort,{once:true});
   const tick=(now:number)=>{
    if(signal.aborted){abort();return;}
    const elapsed=now-start;
    // Give the recorder an initial frame before starting the untouched clip.
    if(elapsed>=250&&!playing){playing=true;void video.play().catch(()=>fail(new Error("Pokalvideo konnte nicht abgespielt werden.")));}
    draw();
    const progress=Math.min(99,Math.floor(video.currentTime*1000/length*100));
    if(progress!==lastProgress){lastProgress=progress;onProgress(progress);}
    if(video.ended&&endedAt===null)endedAt=now;
    // Hold the final original frame briefly so the encoder cannot trim the ending.
    if(endedAt!==null&&now-endedAt>=250){if(rec.state!=="inactive")rec.stop();return;}
    frame=requestAnimationFrame(tick);
   };
   try{ensureActive(signal);rec.start();start=performance.now();frame=requestAnimationFrame(tick);}catch(e){fail(e instanceof Error?e:new Error("Aufnahme nicht möglich."));}
  });
  const mp4=result.type.toLowerCase().includes("mp4");
  onProgress(100);
  return new File([result],`strikr-saison-platz-${trophy.dataset.podiumPlace??1}.${mp4?"mp4":"webm"}`,{type:mp4?"video/mp4":"video/webm"});
 }finally{
  cancelAnimationFrame(frame);
  if(recorder&&recorder.state!=="inactive")recorder.stop();
  stream?.getTracks().forEach(track=>track.stop());
  video.pause();video.removeAttribute("src");video.load();video.remove();
 }
}

async function nativeShare(file:File){
 const [{Capacitor},{Directory,Filesystem},{Share}]=await Promise.all([import("@capacitor/core"),import("@capacitor/filesystem"),import("@capacitor/share")]);
 if(!Capacitor.isNativePlatform())return false;
 if(!Capacitor.isPluginAvailable("Share")||!Capacitor.isPluginAvailable("Filesystem"))return false;
 const bytes=new Uint8Array(await file.arrayBuffer());let binary="";
 for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
 const written=await Filesystem.writeFile({path:"share/"+Date.now()+"-"+file.name,data:btoa(binary),directory:Directory.Cache,recursive:true});
 await Share.share({title:"strikr Saisonpodest",files:[written.uri],dialogTitle:"Saisonmoment teilen"});
 return true;
}

export default function ChampionStoryExport({card,disabled=false,analytics=false}:{card:RefObject<HTMLDivElement|null>;disabled?:boolean;analytics?:boolean}){
 const [stage,setStage]=useState<Stage>("idle");
 const [progress,setProgress]=useState(0);
 const [message,setMessage]=useState("");
 const [file,setFile]=useState<File|null>(null);
 const [url,setUrl]=useState("");
 const [sharing,setSharing]=useState(false);
 const controller=useRef<AbortController|null>(null);
 function record(event:InteractionEvent,format="video"){if(analytics)trackProductEvent(event,{feature:"season_podium",format});}
 useEffect(()=>()=>controller.current?.abort(),[]);
 useEffect(()=>{if(!file){setUrl("");return;}const objectUrl=URL.createObjectURL(file);setUrl(objectUrl);return()=>URL.revokeObjectURL(objectUrl);},[file]);
 function close(){if(stage==="recording")record("export_cancelled");controller.current?.abort();controller.current=null;setStage("idle");setFile(null);setMessage("");}
 async function prepare(){
  if(!card.current||stage==="recording")return;
  controller.current?.abort();const current=new AbortController();controller.current=current;
  setMessage("");setFile(null);setProgress(0);setStage("recording");record("export_started");
  try{const generated=await renderStory(card.current,current.signal,setProgress);if(!current.signal.aborted){setFile(generated);setStage("ready");record("export_ready",generated.type==="video/mp4"?"mp4":"webm");}}
  catch(e){if(!current.signal.aborted){setMessage(e instanceof Error?e.message:"Video konnte nicht erstellt werden.");setStage("error");record("export_failed");}}
 }
 async function share(){
  if(!file||sharing)return;
  setSharing(true);setMessage("");record("share_requested",file.type==="video/mp4"?"mp4":"webm");
  try{
   // Native first, so Capacitor saves the video with the correct extension.
   const native=Boolean((window as Window&{Capacitor?:{isNativePlatform?:()=>boolean}}).Capacitor?.isNativePlatform?.());
   if(native&&await nativeShare(file)){record("share_returned");return;}
   if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){await navigator.share({files:[file],title:"strikr Saisonpodest"});record("share_returned");return;}
   record("share_failed");setMessage("Direktes Teilen ist hier nicht verfügbar. Speichere das Video und öffne es in WhatsApp oder Instagram.");
  }catch(e){record(e instanceof Error&&e.name==="AbortError"?"share_cancelled":"share_failed");if(!(e instanceof Error&&e.name==="AbortError"))setMessage("Teilen war nicht möglich. Du kannst das Video stattdessen speichern.");}
  finally{setSharing(false);}
 }
 return <>
  <button type="button" onClick={prepare} disabled={disabled||stage==="recording"} className="mb-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 py-3 text-sm font-black text-slate-950 disabled:opacity-40"><Film size={19}/>Animierte Story erstellen</button>
  {stage!=="idle"&&<div data-track-popup="champion_story_export" data-track-ignore={!analytics?true:undefined} role="dialog" aria-modal="true" aria-label="Animierte Sieger-Story" className="fixed inset-0 z-[10050] flex items-center justify-center bg-[#080f1c]/95 p-4 text-white">
   <div className="flex max-h-[90dvh] w-full max-w-sm flex-col gap-3 overflow-y-auto rounded-3xl border border-white/15 bg-slate-900 p-5 shadow-2xl">
    <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-black text-amber-200">Dein Sieger-Moment.</h2><button type="button" onClick={close} aria-label="Schließen" className="rounded-full bg-white/10 p-2"><X size={20}/></button></div>
    {stage==="recording"&&<><p className="text-sm text-slate-300">Deine Story wird mit dem rotierenden Pokal aufgenommen. Bleibe bitte in strikr.</p><div role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-amber-300" style={{width:progress+"%"}}/></div><p className="text-center text-sm font-bold">{progress} %</p></>}
    {stage==="ready"&&file&&<>{url&&<video src={url} controls playsInline muted loop className="mx-auto max-h-[48dvh] w-auto max-w-full rounded-xl bg-black"/>}<p className="text-xs text-slate-300">{file.type==="video/mp4"?"MP4 · 9:16 · Originalanimation":"WebM · 9:16 · Originalanimation. MP4 wird auf diesem Gerät nicht unterstützt; Instagram kann WebM ablehnen."}</p><button type="button" disabled={sharing} onClick={share} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-amber-300 font-black text-slate-950 disabled:opacity-50"><Share2 size={18}/>{sharing?"Teilen …":"Story teilen"}</button>{url&&<a onClick={()=>record("download_requested",file.type==="video/mp4"?"mp4":"webm")} href={url} download={file.name} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 text-sm font-bold"><Download size={17}/>Video speichern</a>}</>}
    {message&&<p role="status" className="text-sm text-slate-300">{message}</p>}
    {stage==="error"&&<button type="button" onClick={prepare} className="min-h-12 rounded-xl bg-amber-300 font-black text-slate-950">Erneut versuchen</button>}
    <button type="button" onClick={close} className="min-h-10 text-sm font-semibold text-slate-400">{stage==="recording"?"Abbrechen":"Später"}</button>
   </div>
  </div>}
 </>;
}
