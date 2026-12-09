"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { isInteractionEvent, cleanInteractionMetadata } from "@/lib/analytics/interaction-events";

const SKIP_PREFIXES = ["/login","/signup","/join","/onboarding","/datenschutz","/impressum","/power-user","/api"];
const DEVICE_KEY = "strikr:analytics-visit";
function deviceInfo() {
  if (typeof navigator === "undefined") return {};
  const agent=navigator.userAgent;
  const platform=/iPad|iPhone|iPod/.test(agent)?"ios":/Android/.test(agent)?"android":/Windows/.test(agent)?"windows":/Macintosh|Mac OS X/.test(agent)?"macos":"other";
  const standalone=typeof window!=="undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || ("standalone" in navigator && Boolean((navigator as Navigator & {standalone?:boolean}).standalone)));
  return {platform,standalone,app_mode:standalone?"standalone":"browser",user_agent:agent.slice(0,350)};
}
function send(event:string,path:string,metadata:Record<string,unknown>={}) {
 void fetch("/api/analytics/track",{
  method:"POST",headers:{"content-type":"application/json"},
  body:JSON.stringify({event,path,metadata:isInteractionEvent(event)?cleanInteractionMetadata({...metadata,...deviceInfo()}):{...metadata,...deviceInfo()}}),keepalive:true,
 }).catch(()=>undefined);
}
export function trackProductEvent(event:string,metadata?:Record<string,unknown>) {
 if(typeof window==="undefined" || SKIP_PREFIXES.some(prefix=>window.location.pathname===prefix||window.location.pathname.startsWith(prefix+"/")))return;
 send(event,window.location.pathname,metadata);
}
export default function ProductAnalyticsTracker(){
 const pathname=usePathname();
 const lastPath=useRef<string|null>(null);
 useEffect(()=>{
  if(!pathname||lastPath.current===pathname)return;
  lastPath.current=pathname;
  if(SKIP_PREFIXES.some(prefix=>pathname===prefix||pathname.startsWith(prefix+"/")))return;
  // First authenticated page view of each browser tab is a visit, not a verified login.
  try {if(!sessionStorage.getItem(DEVICE_KEY)){sessionStorage.setItem(DEVICE_KEY,"1");send("visit_started",pathname);}}catch{}
  send("page_open",pathname);
 },[pathname]);
 useEffect(()=>{
  if(!pathname || SKIP_PREFIXES.some(prefix=>pathname===prefix||pathname.startsWith(prefix+"/")) || pathname==="/demo")return;
  const visible=new Map<HTMLElement,string>();
  let frame=0;
  const selector='[data-track-popup], [role="dialog"][aria-modal="true"], dialog[open]';
  const scan=()=>{
   frame=0;
   if(document.visibilityState!=="visible")return;
   const now=new Map<HTMLElement,string>();
   for(const element of document.querySelectorAll<HTMLElement>(selector)){
    if(element.closest('[data-track-ignore]')||element.closest('[hidden],[aria-hidden="true"]'))continue;
    const rect=element.getBoundingClientRect(), style=getComputedStyle(element);
    if(!rect.width||!rect.height||style.display==="none"||style.visibility==="hidden"||rect.bottom<=0||rect.right<=0||rect.top>=innerHeight||rect.left>=innerWidth)continue;
    // Unclassified semantic dialogs are counted without collecting their labels/content.
    const feature=element.dataset.trackPopup||"unclassified_dialog";
    if(!/^[a-z][a-z0-9_]{1,63}$/.test(feature))continue;
    now.set(element,feature);
    if(visible.get(element)!==feature)send("popup_view",pathname,{feature});
   }
   for(const [element,feature] of visible)if(!now.has(element)&&document.visibilityState==="visible")send("popup_hidden",pathname,{feature});
   visible.clear();for(const [element,feature] of now)visible.set(element,feature);
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(scan);};
  const observer=new MutationObserver(schedule);
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","aria-hidden","aria-modal","open","class","style","data-track-popup"]});
  document.addEventListener("visibilitychange",schedule);
  const onClick=(event:MouseEvent)=>{
   const target=event.target;
   if(!(target instanceof Element)||target.closest('[data-track-ignore]'))return;
   const tracked=target.closest<HTMLElement>("[data-track-event]");
   const popup=target.closest<HTMLElement>('[data-track-popup]');
   const feature=tracked?.dataset.trackFeature;
   const action=tracked?.dataset.trackEvent;
   if(!action||!/^[a-z0-9_]{2,60}$/.test(action))return;
   if(popup)send("popup_action",pathname,{feature:popup.dataset.trackPopup,action});
   else if(feature)send("feature_action",pathname,{feature,action});
   else send("ui_action",pathname,{action});
  };
  document.addEventListener("click",onClick,true);
  schedule();
  return ()=>{observer.disconnect();cancelAnimationFrame(frame);document.removeEventListener("visibilitychange",schedule);document.removeEventListener("click",onClick,true);};
 },[pathname]);
 return null;
}
