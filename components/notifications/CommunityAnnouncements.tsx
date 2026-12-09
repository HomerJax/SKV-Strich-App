"use client";

import { useEffect, useState } from "react";
import { Instagram, X, Beer, Trophy, Wallet, ClipboardList, Users, CreditCard, MessageSquarePlus } from "lucide-react";

// Flip only after the beer feature has been explicitly released to all clubs.
// The club's own beerkasse_enabled setting remains opt-in.
const BEER_ANNOUNCEMENT_RELEASED = true;
const BEER_KEY = "strikr:announcement:beer-rollout-2026-11";
const INSTAGRAM_KEY = "strikr:announcement:instagram-getstrikr-2026-11";

const CASHBOX_KEY = "strikr:announcement:cashbox-update-2026-11-30-v1";
const FEEDBACK_KEY = "strikr:announcement:feedback-2026-12-02-v1";
type Notice = "beer" | "instagram" | "cashbox" | "feedback";
export default function CommunityAnnouncements({ clubId, userId, isAdmin, preview, onPreviewClose }: { clubId: string; userId: string; isAdmin: boolean; preview?: Notice; onPreviewClose?: () => void }) {
  const [notice, setNotice] = useState<Notice | null>(preview ?? null);
  const cashboxKey = `${CASHBOX_KEY}:${userId}:${clubId}:${isAdmin ? "admin" : "player"}`;
  const feedbackKey = `${FEEDBACK_KEY}:${userId}`;
  useEffect(() => {
    if (preview) { setNotice(preview); return; }
    const beerKey = `${BEER_KEY}:${clubId}`;
    const instaKey = `${INSTAGRAM_KEY}:${clubId}`;
    if (localStorage.getItem(feedbackKey) !== "seen") setNotice("feedback");
    else if (localStorage.getItem(cashboxKey) !== "seen") setNotice("cashbox");
    else if (BEER_ANNOUNCEMENT_RELEASED && localStorage.getItem(beerKey) !== "seen") setNotice("beer");
    else if (localStorage.getItem(instaKey) !== "seen") setNotice("instagram");
  }, [clubId, cashboxKey, feedbackKey, preview]);
  useEffect(() => {
    if (!notice) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [notice]);
  function close() {
    if (!notice) return;
    if (preview) { onPreviewClose?.(); return; }
    if (notice === "feedback") { localStorage.setItem(feedbackKey, "seen"); setNotice(null); return; }
    if (notice === "cashbox") { localStorage.setItem(cashboxKey, "seen"); setNotice(null); return; }
    localStorage.setItem(`${notice === "beer" ? BEER_KEY : INSTAGRAM_KEY}:${clubId}`, "seen");
    if (notice === "beer" && localStorage.getItem(`${INSTAGRAM_KEY}:${clubId}`) !== "seen") setNotice("instagram");
    else setNotice(null);
  }
  if (!notice) return null;
  const feedback = notice === "feedback";
  const beer = notice === "beer";
  const cashbox = notice === "cashbox";
  return <div data-track-popup="community_announcement" data-track-ignore={preview?true:undefined} role="dialog" aria-modal="true" aria-labelledby="community-notice-title" className="fixed inset-0 z-[1400] flex min-h-[100dvh] flex-col overflow-y-auto bg-[#030d16] text-white">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_95%_0%,rgba(52,127,165,0.26),transparent_50%)]"/>
    <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))]">
      <div className="flex items-center justify-between"><span className="text-sm font-black tracking-tight">strikr<span className="text-[#00b6fe]">.</span></span><button data-track-event="dismiss" type="button" onClick={close} aria-label="Schließen" className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10"><X size={22}/></button></div>
      <div className="flex flex-1 flex-col justify-center py-12">
        <div className="mb-5 text-xs font-extrabold uppercase tracking-[0.23em] text-[#00b6fe]">{feedback ? "Neu in strikr" : cashbox ? (isAdmin ? "Update für Teamadmins" : "Neu in strikr") : beer ? "Optional für eure Mannschaft" : "Mehr von strikr"}</div>
        <h1 id="community-notice-title" className="text-[clamp(2.6rem,10vw,4rem)] font-black italic leading-[1.04] tracking-tight">{feedback ? "Dein Feedback zählt" : cashbox ? "Eure Mannschaftskasse" : beer ? "Die Bierkasse" : "Bleib am Ball"}<span className="text-[#00b6fe]">.</span></h1>
        <p className="mt-3 text-xl italic text-white/85">{feedback ? "Gemeinsam machen wir strikr besser." : cashbox ? "Neu organisiert. Klarer. Transparenter." : beer ? "Für euren Kreisliga-Moment." : "Folge strikr auf Instagram."}</p>
        <div className="mt-7 h-1.5 w-32 rounded-full bg-[#00b6fe]"/>
        {feedback ? <div className="mt-7 space-y-5"><div className="inline-flex items-center gap-2 rounded-xl bg-[#00b6fe] px-4 py-3 text-sm font-black text-slate-950"><MessageSquarePlus size={20}/> Feedback</div><p className="text-base leading-7 text-white/85">Etwas läuft nicht so, wie es soll? Du findest, etwas gehört an eine andere Stelle? Oder dir fehlt eine Funktion?</p><p className="text-base leading-7 text-white/85">Sag uns Bescheid! Ob kleine Idee oder große Verbesserung – wir schauen uns dein Feedback an.</p><p className="text-sm font-bold text-[#00b6fe]">Den neuen Feedback-Button findest du oben im Header. Danke, dass du strikr mitgestaltest!</p></div> : cashbox ? <div className="mt-8 space-y-5">
          <div className="flex items-start gap-3"><Wallet className="mt-1 shrink-0 text-[#00b6fe]" size={25}/><div><h2 className="font-black">Mannschaftskasse im Überblick</h2><p className="mt-1 text-sm leading-6 text-white/80">{isAdmin ? "Einnahmen und Ausgaben erfassen, Anfangsbestand übernehmen und Buchungen nachvollziehen. Bierkasse, Strafen und Teamkasse bleiben getrennt." : "Offene Posten, Buchungen und die verschiedenen Kassenbereiche an einem Ort."}</p></div></div>
          <div className="flex items-start gap-3"><Users className="mt-1 shrink-0 text-[#00b6fe]" size={25}/><div><h2 className="font-black">Mitgliedsbeiträge & Transparenz</h2><p className="mt-1 text-sm leading-6 text-white/80">{isAdmin ? "Jahresbeiträge anlegen, Zahlungseingänge bestätigen und Beitragsstände für die Mitglieder sichtbar machen. Bei Dachvereinen ist eine zentrale Verwaltung möglich, ohne doppelte Beiträge für Mitglieder mehrerer Teams. Spieler bleiben in ihrem Team und können die gemeinsame Liste filtern." : "Sieh deinen Beitragsstatus und die Beitragsübersicht deiner Mannschaft. Bei zentraler Verwaltung siehst du auch die Beiträge des Dachvereins und kannst nach deinem Team filtern – ohne Vereinswechsel."}</p></div></div>
          <div className="flex items-start gap-3"><CreditCard className="mt-1 shrink-0 text-[#00b6fe]" size={25}/><div><h2 className="font-black">Zahlungen nachvollziehen</h2><p className="mt-1 text-sm leading-6 text-white/80">Je nach Einrichtung per PayPal, SumUp, Überweisung oder bar. Gemeldete Zahlungen gelten erst nach Bestätigung durch die Verantwortlichen als bezahlt.</p></div></div>
          <div className="flex items-start gap-3"><Beer className="mt-1 shrink-0 text-[#00b6fe]" size={25}/><div><h2 className="font-black">Bierkasse & Kabinenregeln</h2><p className="mt-1 text-sm leading-6 text-white/80">Bier-Ranglisten, persönliche Vorgänge und Strafen bleiben in ihren eigenen Bereichen.</p></div></div>
          {isAdmin ? <div className="flex items-start gap-3"><ClipboardList className="mt-1 shrink-0 text-[#00b6fe]" size={25}/><div><h2 className="font-black">Einrichtung & Rollen</h2><p className="mt-1 text-sm leading-6 text-white/80">Die Einführung hilft euch bei der Einrichtung. Ihr könnt Kassenwarte bestimmen und auf der Kassen-Startseite die Ansicht als Admin, Kassenwart oder Spieler testen.</p></div></div> : null}
          <p className="rounded-2xl border border-[#00b6fe]/30 bg-[#00b6fe]/10 p-4 text-sm leading-6">{isAdmin ? "Öffnet eure Mannschaftskasse und prüft die Einstellungen. Bei Fragen oder beim Umstieg helfen wir euch persönlich." : "Schaut in eure Mannschaftskasse. Eure Teamadmins entscheiden, welche Bereiche ihr nutzt."}</p>
        </div> : beer ? <div className="mt-12 space-y-5">
          <div className="flex items-center gap-4"><Beer className="shrink-0 text-[#00b6fe]" size={30}/><p className="text-lg">Bier direkt über die App bezahlen.</p></div>
          <div className="flex items-center gap-4"><Trophy className="shrink-0 text-[#00b6fe]" size={30}/><p className="text-lg">Die Bier-Rangliste entdecken.</p></div>
          <p className="mt-7 rounded-2xl border border-[#00b6fe]/30 bg-[#00b6fe]/10 p-5 text-base leading-7"><strong>Sprecht eure Team-Admins an,</strong> damit sie die Bierkasse für euren Verein aktivieren.</p>
        </div> : <div className="mt-12"><Instagram size={48} className="text-[#00b6fe]"/><p className="mt-5 text-lg leading-8 text-white/80">Neue Features, Einblicke hinter die Kulissen und echte Momente aus den Teams. Ohne Bier-Dauerwerbung. 😉</p><p className="mt-5 text-2xl font-black">@getstrikr</p></div>}
      </div>
      {feedback ? <a data-track-event="open_feedback" href="/feedback?from=%2Fhome" onClick={event => { if (preview) event.preventDefault(); close(); }} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[#00b6fe] px-5 font-black text-slate-950"><MessageSquarePlus size={20}/> Feedback geben</a> : cashbox ? <a data-track-event="open_cashbox" href="/mannschaftskasse" onClick={event => { if (preview) event.preventDefault(); close(); }} className="flex min-h-14 items-center justify-center rounded-2xl bg-[#00b6fe] px-5 font-black text-slate-950">Mannschaftskasse entdecken</a> : beer ? <button data-track-event="acknowledge" type="button" onClick={close} className="min-h-14 rounded-2xl bg-[#00b6fe] px-5 font-black text-slate-950">Verstanden</button> : <a data-track-event="open_instagram" href="https://www.instagram.com/getstrikr/" target="_blank" rel="noopener noreferrer" onClick={event => { if (preview) event.preventDefault(); close(); }} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[#00b6fe] px-5 font-black text-slate-950"><Instagram size={20}/> Auf Instagram folgen</a>}
      <button data-track-event="later" type="button" onClick={close} className="mt-3 min-h-11 text-sm font-semibold text-white/65">Schließen</button>
    </div>
  </div>;
}
