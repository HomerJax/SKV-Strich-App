"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { getAttendanceBadgeArtwork } from "@/lib/badges/attendance-artwork";

/** Share the approved original poster with the actual season in a separate footer. */
export default function AttendanceBadgeShareButton({badgeKey,title,seasonYear}:{badgeKey:string;title:string;seasonYear:string|null}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const artwork = getAttendanceBadgeArtwork(badgeKey);
  if (!artwork) return null;
  const poster = artwork.poster;
  async function share() {
    if (busy) return;
    setBusy(true);setError("");
    try {
      const image = new Image();
      image.src = poster;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = seasonYear ? 1184 : 1080;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.fillStyle = "#080d13";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,1080,1080);
      if (seasonYear) {
        ctx.fillStyle = "#fff";ctx.textAlign = "center";ctx.font = "bold 30px sans-serif";
        ctx.fillText(`Saison ${seasonYear} · strikr.team`,540,1142);
      }
      const blob = await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("Export failed")),"image/png"));
      const file = new File([blob],`strikr-${badgeKey}.png`,{type:"image/png"});
      if (navigator.canShare?.({files:[file]}) && navigator.share) await navigator.share({files:[file],title});
      else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");link.href=url;link.download=file.name;link.click();
        setTimeout(()=>URL.revokeObjectURL(url),2000);
      }
    } catch (e) {
      if (!(e instanceof Error && e.name==="AbortError")) setError("Bild konnte nicht geteilt werden. Bitte erneut versuchen.");
    } finally {setBusy(false);}
  }
  return <div><button type="button" onClick={share} disabled={busy} className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-100 px-4 py-2 text-sm font-bold text-slate-900 disabled:opacity-50"><Share2 size={16}/>{busy?"Bild wird erstellt…":"Badge teilen"}</button>{error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}</div>;
}
