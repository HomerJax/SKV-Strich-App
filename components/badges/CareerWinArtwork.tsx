"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { getLocalizedBadgeDefinition } from "@/lib/badges/catalog";
import { useI18n } from "@/components/i18n/I18nProvider";

type Props = { badgeKey: string; px: number; grayscale?: boolean; className?: string; interactive?: boolean };
type WinConfig = { value: number; tier: string; artwork: string };

const CONFIG: Record<string, WinConfig> = {
  career_wins_1: { value: 1, tier: "Blech", artwork: "/badges/career-wins-1-blech.png" },
  career_wins_10: { value: 10, tier: "Bronze", artwork: "/badges/career-wins-10-bronze.png" },
  career_wins_25: { value: 25, tier: "Silber", artwork: "/badges/career-wins-25-silver.png" },
  career_wins_50: { value: 50, tier: "Gold", artwork: "/badges/career-wins-50-gold.png" },
  career_wins_100: { value: 100, tier: "Legende", artwork: "/badges/career-wins-100-legend.png" },
  career_wins_250: { value: 250, tier: "GOAT", artwork: "/badges/career-wins-250-goat.png" },
};

export default function CareerWinArtwork({ badgeKey, px, grayscale=false, className="", interactive=true }: Props) {
  const [open,setOpen]=useState(false);
  const { locale } = useI18n();
  const c=CONFIG[badgeKey];
  const definition=useMemo(()=>getLocalizedBadgeDefinition(badgeKey, locale),[badgeKey,locale]);
  const winsLabel = locale === "de" ? "Siege" : "Wins";
  const closeLabel = locale === "de" ? "Vollbild schließen" : "Close fullscreen";
  const viewLargeLabel = locale === "de" ? "groß anzeigen" : "view large";

  useEffect(()=>{
    if(!open)return;
    const prev=document.body.style.overflow;
    document.body.style.overflow="hidden";
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false)};
    window.addEventListener("keydown",key);
    return()=>{document.body.style.overflow=prev;window.removeEventListener("keydown",key)};
  },[open]);

  if(!c)return null;

  if (!interactive) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border-0 bg-transparent p-0 ${className}`}
        style={{ width: px, height: px }}
        aria-label={definition?.title ?? badgeKey}
      >
        <div className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[22%] ${grayscale ? "grayscale opacity-45" : ""}`}>
          <img
            src={c.artwork}
            alt={`${c.value} ${winsLabel} · ${c.tier}`}
            className="absolute left-1/2 top-1/2 block max-w-none"
            style={{ width: "166%", height: "auto", transform: "translate(-50%, -43%)" }}
          />
        </div>
      </span>
    );
  }

  const modal = open ? (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/95 p-0 backdrop-blur-xl" role="dialog" data-track-popup="career_win_badge" aria-modal="true" aria-label={definition?.title??badgeKey} onMouseDown={e=>{if(e.currentTarget===e.target)setOpen(false)}}>
      <button type="button" onClick={()=>setOpen(false)} className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur" aria-label={closeLabel}><X className="h-5 w-5"/></button>
      <img src={c.artwork} alt={`${c.value} ${winsLabel} · ${c.tier}`} className="max-h-[100dvh] max-w-full object-contain"/>
    </div>
  ) : null;

  return <>
    <button type="button" onClick={()=>!grayscale&&setOpen(true)} className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border-0 bg-transparent p-0 ${grayscale?"cursor-default":"cursor-zoom-in"} ${className}`} style={{width:px,height:px}} title={badgeKey} aria-label={`${definition?.title??badgeKey} ${viewLargeLabel}`}>
      <div className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[22%] ${grayscale?"grayscale opacity-45":""}`}>
        <img src={c.artwork} alt={`${c.value} ${winsLabel} · ${c.tier}`} className="absolute left-1/2 top-1/2 block max-w-none" style={{width:"166%",height:"auto",transform:"translate(-50%, -43%)"}} />
      </div>
    </button>
    {modal && typeof document !== "undefined" ? createPortal(modal, document.body) : null}
  </>;
}
