"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3, ChevronDown, UserCheck, UserX } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import LateRsvpModal from "@/components/sessions/LateRsvpModal";
import CancelSessionButton from "@/components/sessions/CancelSessionButton";
import { getSessionDeadlineEpochMs } from "@/lib/session-rsvp-deadline";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { AppLocale } from "@/lib/i18n/config";
import {
  getRequiredRsvpReasonError,
  isMeaningfulRsvpReason,
} from "@/lib/rsvp-reason";

type PresenceStatus = "in" | "out" | "open";
type PendingAction = "in" | "out" | null;
// Home attendance UI
 type DeadlineTone = "normal" | "soon" | "urgent" | "passed";

type NextSessionAttendanceCardProps = {
  sessionId: number;
  title: string;
  text: string;
  href: string;
  initialStatus: PresenceStatus;
  initialComment?: string | null;
  initialPresentCount: number;
  initialAbsentCount?: number;
  sessionDate?: string;
  startTime?: string | null;
  rsvpDeadlineMinutesBefore?: number;
  sessionRsvpDeadlineMinutesBefore?: number | null;
  participants?: { id: number; name: string; comment: string | null; photoUrl: string | null; photoPositionX: number | null; photoPositionY: number | null; photoZoom: number | null }[];
  absentPlayers?: { id: number; name: string; reason: string | null; photoUrl: string | null; photoPositionX: number | null; photoPositionY: number | null; photoZoom: number | null }[];
  requireAbsenceReason?: boolean;
  readOnly?: boolean;
  supportViewLabel?: string | null;
  compact?: boolean;
  canCancelSession?: boolean;
};

type AttendanceAvatarPlayer = { name: string; photoUrl: string | null; photoPositionX: number | null; photoPositionY: number | null; photoZoom: number | null };

// Shared attendance avatar uses the same crop viewport as the header.
function AttendanceAvatar({ player, tone }: { player: AttendanceAvatarPlayer; tone: "cyan" | "rose" }) {
  const fallbackClasses = tone === "cyan" ? "bg-cyan-100 text-cyan-800" : "bg-rose-100 text-rose-800";
  return (
    <span className={`relative inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-black ${fallbackClasses}`}>
      {player.photoUrl ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-[12.5%] block h-[125%] overflow-hidden">
          <img
            src={player.photoUrl}
            alt=""
            className="block h-full w-full object-cover"
            style={{ objectPosition: `${player.photoPositionX ?? 50}% ${player.photoPositionY ?? 50}%`, transform: `scale(${Number(player.photoZoom ?? 1)})`, transformOrigin: `${player.photoPositionX ?? 50}% ${player.photoPositionY ?? 50}%` }}
          />
        </span>
      ) : (player.name.trim().charAt(0) || "?")}
    </span>
  );
}

function formatDeadline(date: Date, locale: AppLocale) {
  return date.toLocaleString(locale === "de" ? "de-DE" : "en-GB", {
    timeZone: "Europe/Berlin",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getRemainingLabel(
  deadline: Date,
  now: Date,
  locale: AppLocale,
) {
  const diffMs = deadline.getTime() - now.getTime();
  if (diffMs <= 0) return locale === "de" ? "Frist vorbei" : "Deadline passed";
  const totalMinutes = Math.ceil(diffMs / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) {
    return locale === "de"
      ? `noch ${days} Tg ${hours} Std`
      : `${days}d ${hours}h left`;
  }
  if (hours > 0) {
    return locale === "de"
      ? `noch ${hours} Std ${minutes} Min`
      : `${hours}h ${minutes}m left`;
  }
  return locale === "de" ? `noch ${minutes} Min` : `${minutes}m left`;
}

function getDeadlineTone(deadline: Date | null, now: Date | null): DeadlineTone {
  if (!deadline || !now) return "normal";
  const diffMs = deadline.getTime() - now.getTime();
  if (diffMs <= 0) return "passed";
  if (diffMs <= 2 * 60 * 60 * 1000) return "urgent";
  if (diffMs <= 24 * 60 * 60 * 1000) return "soon";
  return "normal";
}

function deadlineTextClasses(tone: DeadlineTone) {
  if (tone === "passed") return "text-rose-700";
  if (tone === "urgent") return "text-amber-800";
  if (tone === "soon") return "text-amber-700";
  return "text-slate-500";
}

export default function NextSessionAttendanceCard({
  sessionId,
  title,
  text,
  href,
  initialStatus,
  initialComment = null,
  initialPresentCount,
  initialAbsentCount = 0,
  sessionDate,
  startTime,
  rsvpDeadlineMinutesBefore = 60,
  sessionRsvpDeadlineMinutesBefore = null,
  participants = [],
  absentPlayers = [],
  requireAbsenceReason = false,
  readOnly = false,
  supportViewLabel = null,
  compact = false,
  canCancelSession = false,
}: NextSessionAttendanceCardProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [status, setStatus] = useState<PresenceStatus>(initialStatus);
  const [presentCount, setPresentCount] = useState<number>(initialPresentCount);
  const [absentCount, setAbsentCount] = useState<number>(initialAbsentCount);
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [now, setNow] = useState<Date | null>(null);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [commentOpen, setCommentOpen] = useState(false);
  const popupOpen = commentOpen || reasonOpen;
  const [comment, setComment] = useState(initialComment ?? "");
  const [commentDraft, setCommentDraft] = useState(initialComment ?? "");
  const [notNominated, setNotNominated] = useState(false);
  const [latePenaltyMessage, setLatePenaltyMessage] = useState<string | null>(null);
  const [showAttendanceDetails, setShowAttendanceDetails] = useState(false);

  useEffect(() => {
    setNow(new Date());
    const interval = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const nextComment = initialComment ?? "";
    setStatus(initialStatus);
    setComment(nextComment);
    setCommentDraft(nextComment);
    setCommentOpen(false);
    setPresentCount(initialPresentCount);
    setAbsentCount(initialAbsentCount);
  }, [initialStatus, initialComment, initialPresentCount, initialAbsentCount, sessionId]);

  useEffect(() => {
    if (!popupOpen) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        setCommentOpen(false);
        setReasonOpen(false);
      }
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener("keydown", escape);
    };
  }, [popupOpen, busy]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const refreshOnFocus = () => router.refresh();

    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [router]);

  useEffect(() => {
    if (readOnly) {
      setNotNominated(false);
      return;
    }

    let active = true;
    fetch(`/api/sessions/${sessionId}/event-roster`, { credentials: "same-origin" })
      .then(async (response) => response.ok ? response.json() as Promise<{ isEvent?: boolean; currentPlayerNominated?: boolean }> : null)
      .then((payload) => {
        if (!active || !payload?.isEvent) return;
        setNotNominated(payload.currentPlayerNominated === false);
      })
      .catch(() => null);
    return () => { active = false; };
  }, [sessionId, readOnly]);

  const deadlineEpochMs = sessionDate
    ? getSessionDeadlineEpochMs({
        date: sessionDate,
        startTime,
        sessionOverrideMinutes: sessionRsvpDeadlineMinutesBefore,
        clubDefaultMinutes: rsvpDeadlineMinutesBefore,
      })
    : null;
  const deadline = deadlineEpochMs !== null ? new Date(deadlineEpochMs) : null;
  const deadlineTone = getDeadlineTone(deadline, now);
  const deadlineText = deadline ? t("session.rsvpUntil", { date: formatDeadline(deadline, locale) }) : null;
  const remainingText = deadline && now ? getRemainingLabel(deadline, now, locale) : null;

  async function updateStatus(
    nextStatus: PresenceStatus,
    action: Exclude<PendingAction, null>,
    absenceReason = "",
    attendanceComment = "",
    keepSameStatus = false,
  ) {
    if (readOnly || busy || (!keepSameStatus && status === nextStatus) || notNominated) return;

    if (nextStatus === "out" && requireAbsenceReason) {
      const reasonError = getRequiredRsvpReasonError(absenceReason, t("rsvp.reasonRequired"));
      if (reasonError) {
        setErrorMessage(reasonError);
        return;
      }
    }

    if (deadlineTone === "passed" && status === "in" && nextStatus === "open") {
      setErrorMessage(t("session.deadlineLockedError"));
      return;
    }

    const previousStatus = status;

    try {
      setBusy(true);
      setPendingAction(action);
      setErrorMessage("");
      setSavedMessage("");

      const formData = new FormData();
      formData.set("intent", "set_self_presence");
      formData.set("status", nextStatus);
      if (nextStatus === "out") formData.set("reason", absenceReason.trim().slice(0, 80));
      if (nextStatus === "in") formData.set("comment", attendanceComment.trim().slice(0, 120));
      const response = await fetch(`/api/sessions/${sessionId}`, { method: "POST", body: formData, credentials: "same-origin" });
      const raw = await response.text();
      const payload = raw ? JSON.parse(raw) : null;
      if (!response.ok) throw new Error(payload?.error || t("session.saveError"));

      setStatus(nextStatus);
      setSavedMessage(nextStatus==="in" ? (locale==="de" ? "✓ Deine Zusage wurde gespeichert." : "✓ Your attendance was saved.") : nextStatus==="out" ? (locale==="de" ? "✓ Deine Absage wurde gespeichert." : "✓ Your absence was saved.") : (locale==="de" ? "✓ Rückmeldung zurückgesetzt." : "✓ Response cleared."));
      if (nextStatus === "in" && payload?.latePenalty?.message) {
        setLatePenaltyMessage(String(payload.latePenalty.message));
      }
      setReasonOpen(false);
      setCommentOpen(false);
      if (nextStatus !== "out") setReason("");
      if (nextStatus === "in") {
        const savedComment = attendanceComment.trim().slice(0, 120);
        setComment(savedComment);
        setCommentDraft(savedComment);
      } else {
        setComment("");
        setCommentDraft("");
      }
      if (previousStatus === "in") setPresentCount((prev) => Math.max(0, prev - 1));
      if (previousStatus === "out") setAbsentCount((prev) => Math.max(0, prev - 1));
      if (nextStatus === "in") setPresentCount((prev) => prev + 1);
      if (nextStatus === "out") setAbsentCount((prev) => prev + 1);
      router.refresh();
    } catch (error) {
      console.error(error);
      setErrorMessage(error instanceof Error ? error.message : t("session.saveError"));
    } finally {
      setBusy(false);
      setPendingAction(null);
    }
  }

  const inActive = status === "in";
  const outActive = status === "out";
  const reasonValid =
    !requireAbsenceReason || isMeaningfulRsvpReason(reason);

  return (
    <section className="relative overflow-hidden rounded-[26px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
      <div className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-cyan-100/55 blur-3xl" />
      <div className="pointer-events-none absolute -left-16 bottom-0 h-40 w-40 rounded-full bg-slate-100/60 blur-3xl" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-600">{compact ? (locale === "de" ? "Weiterer Termin" : "Upcoming session") : t("session.nextTraining")}</div>
          <h2 className="mt-1.5 text-[18px] font-semibold leading-tight tracking-[-0.035em] text-slate-950 sm:text-[21px]"><Link href={href} className="hover:text-cyan-700 hover:underline underline-offset-4">{title}</Link></h2>
          {text?.trim() ? <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-5 text-slate-500">{text.trim()}</p> : null}
          {deadlineText ? (
            <div className={`mt-3 flex max-w-full items-start gap-1.5 text-[11px] font-semibold leading-4 ${deadlineTextClasses(deadlineTone)}`}>
              <Clock3 className="mt-px h-3.5 w-3.5 shrink-0" />
              <span>{deadlineText}{remainingText ? ` · ${remainingText}` : ""}</span>
            </div>
          ) : null}
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600 ring-1 ring-cyan-100"><CalendarDays className="h-4 w-4" /></div>
      </div>

      {notNominated ? (
        <div className="relative mt-4 rounded-[22px] border border-slate-200 bg-slate-50 px-3 py-3 text-xs font-bold text-slate-700">
          {t("session.notInRoster")}
        </div>
      ) : null}

      {errorMessage ? (
        <div className="relative mt-4 rounded-[18px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
          {errorMessage}
        </div>
      ) : null}
      {savedMessage ? <div role="status" className="relative mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">{savedMessage}</div> : null}

      {!notNominated ? (
        <div className="relative mt-4 rounded-[22px] bg-slate-50 p-1.5 ring-1 ring-slate-200">
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => { setReasonOpen(false); setCommentDraft(comment); setCommentOpen(true); setErrorMessage(""); }} disabled={readOnly || busy || (deadlineTone === "passed" && inActive)} aria-busy={pendingAction === "in"} className={["min-h-[68px] rounded-[18px] px-3 py-2.5 text-left transition disabled:opacity-60", inActive ? "bg-cyan-500 text-white shadow-[0_8px_18px_rgba(6,182,212,0.18)]" : "bg-white text-slate-950 ring-1 ring-slate-200 hover:bg-cyan-50"].join(" ")}>
              <div className="flex items-center gap-2.5"><span className={["flex h-10 w-10 shrink-0 items-center justify-center rounded-full", inActive ? "bg-white/20 text-white ring-1 ring-white/25" : "bg-cyan-50 text-cyan-600 ring-1 ring-cyan-100"].join(" ")}><UserCheck className="h-5 w-5" /></span><span className="min-w-0"><span className="block text-sm font-semibold tracking-[-0.03em]">{pendingAction === "in" ? t("session.saving") : inActive ? t("session.going") : t("session.imGoing")}</span><span className={["mt-0.5 block text-xs font-medium", inActive ? "text-white/75" : "text-slate-500"].join(" ")}>{t("session.goingCount", { count: presentCount })}</span></span></div>
            </button>
            <button type="button" onClick={() => { setCommentOpen(false); setReasonOpen(true); setErrorMessage(""); }} disabled={readOnly || busy || false} aria-busy={pendingAction === "out"} className={["min-h-[76px] rounded-[24px] px-3 py-3 text-left transition disabled:opacity-60", outActive ? "bg-rose-500 text-white shadow-[0_8px_18px_rgba(244,63,94,0.16)]" : "bg-rose-50 text-slate-950 shadow-[0_8px_18px_rgba(244,63,94,0.08)] hover:bg-rose-100/70"].join(" ")}>
              <div className="flex items-center gap-2.5"><span className={["flex h-10 w-10 shrink-0 items-center justify-center rounded-full", outActive ? "bg-white/15 text-white ring-1 ring-white/20" : "bg-white text-rose-500 ring-1 ring-rose-100"].join(" ")}><UserX className="h-5 w-5" /></span><span className="min-w-0"><span className="block text-sm font-semibold tracking-[-0.03em]">{pendingAction === "out" ? t("session.saving") : outActive ? t("session.notGoing") : t("session.imOut")}</span><span className={["mt-0.5 block text-xs font-medium", outActive ? "text-white/75" : "text-rose-500"].join(" ")}>{t("session.outCount", { count: absentCount })}</span></span></div>
            </button>
          </div>
          {readOnly ? (
            <div className="m-1.5 mt-2 rounded-[18px] border border-violet-200 bg-white px-3 py-2 text-xs font-semibold text-violet-700">
              {t("session.supportView", { label: supportViewLabel ? ` · ${supportViewLabel}` : "" })}
            </div>
          ) : deadlineTone === "passed" && inActive ? (
            <div className="m-1.5 mt-2 rounded-[18px] border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">
              {t("session.commitmentLocked")}
            </div>
          ) : null}

        </div>
      ) : null}

      <div className="relative mt-3 grid grid-cols-2 gap-2">
        <div className="overflow-hidden rounded-[18px] border border-slate-200 bg-slate-100/70">
          <button
            type="button"
            onClick={() => setShowAttendanceDetails((value) => !value)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-500 text-xs font-black text-white">
                {presentCount}
              </span>
              <div>
                <div className="text-sm font-black text-slate-950">{locale === "de" ? "Wer ist dabei?" : "Who is going?"}</div>
                <div className="text-[11px] font-medium text-cyan-700">
                  {presentCount === 1 ? t("session.oneGoing") : t("session.manyGoing", { count: presentCount })}
                </div>
              </div>
            </div>
            <ChevronDown className={`h-4 w-4 text-cyan-700 transition ${showAttendanceDetails ? "rotate-180" : ""}`} />
          </button>

          {showAttendanceDetails ? (
            <div className="border-t border-cyan-100 bg-white/80 px-3 py-3">
              {participants.length > 0 ? (
                <div className="divide-y divide-cyan-100/70">
                  {participants.map((player) => (
                     <Link href={`/badges?player=${player.id}`} key={`participant-${player.id}`} className="flex min-h-12 items-center gap-3 px-1 py-2.5 transition hover:bg-cyan-50/70">
                       <AttendanceAvatar player={player} tone="cyan" />
                       <span className="min-w-0">
                         <span className="block whitespace-normal break-words text-[12px] font-bold leading-[1.2] text-slate-800">{player.name}</span>
                         {player.comment ? (
                           <span className="mt-0.5 block text-[11px] font-medium leading-4 text-emerald-700">{player.comment}</span>
                         ) : null}
                       </span>
                     </Link>
                  ))}
                </div>
              ) : (
                <div className="px-1 py-1 text-xs font-medium text-slate-500">{t("session.noGoing")}</div>
              )}
            </div>
          ) : null}
        </div>

        <div className="overflow-hidden rounded-[20px] border border-slate-200 bg-slate-100/70">
          <button
            type="button"
            onClick={() => setShowAttendanceDetails((value) => !value)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 text-xs font-black text-white">
                {absentCount}
              </span>
              <div>
                <div className="text-sm font-black text-slate-950">{locale === "de" ? "Wer hat abgesagt?" : "Who declined?"}</div>
                <div className="text-[11px] font-medium text-rose-700">
                  {absentCount === 1 ? t("session.oneOut") : t("session.manyOut", { count: absentCount })}
                </div>
              </div>
            </div>
            <ChevronDown className={`h-4 w-4 text-rose-700 transition ${showAttendanceDetails ? "rotate-180" : ""}`} />
          </button>

          {showAttendanceDetails ? (
            <div className="border-t border-rose-100 bg-white/70 px-3 py-3">
              {absentPlayers.length > 0 ? (
                <div className="divide-y divide-rose-100/70">
                  {absentPlayers.map((player) => (
                     <Link href={`/badges?player=${player.id}`} key={`absence-${player.id}`} className="flex min-h-12 items-center gap-3 px-1 py-2.5 transition hover:bg-rose-50/80">
                       <AttendanceAvatar player={player} tone="rose" />
                       <div className="min-w-0">
                         <div className="whitespace-normal break-words text-[12px] font-black leading-[1.2] text-slate-800">{player.name}</div>
                         <div className={`mt-0.5 text-[11px] leading-4 ${player.reason ? "font-normal text-slate-500" : "text-slate-400"}`}>
                           {player.reason ? player.reason : t("session.noReason")}
                         </div>
                       </div>
                     </Link>
                  ))}
                </div>
              ) : (
                <div className="px-1 py-1 text-xs font-medium text-slate-500">{t("session.noOut")}</div>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {popupOpen && !readOnly ? createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center px-4 py-6">
          <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm" aria-hidden="true"
            onClick={() => { if (!busy) { setCommentOpen(false); setReasonOpen(false); } }} />
          <div role="dialog" aria-modal="true" aria-labelledby="home-rsvp-popup-title"
            className="relative w-full max-w-[420px] rounded-[26px] border border-slate-200 bg-white p-5 shadow-[0_25px_95px_rgba(0,0,0,.4)] sm:p-6">
            <span className={`inline-block rounded-full px-3 py-1.5 text-xs font-black ${commentOpen ? "bg-cyan-100 text-cyan-800" : "bg-rose-100 text-rose-800"}`}>
              {commentOpen ? (locale === "de" ? "Ich bin dabei" : "I'm going") : (locale === "de" ? "Ich sage ab" : "I'm not going")}
            </span>
            <h2 id="home-rsvp-popup-title" className="mt-4 text-xl font-black text-slate-950">
              {commentOpen ? (locale === "de" ? "Bemerkung hinzufügen?" : "Add a note?") : t("session.whyOut")}
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              {commentOpen ? (locale === "de" ? "Deine Notiz ist freiwillig. Bestätige danach deine Zusage." : "A note is optional. Confirm your attendance below.")
                : requireAbsenceReason ? (locale === "de" ? "Bitte einen Absagegrund eingeben." : "Please enter a reason for declining.") : (locale === "de" ? "Du kannst freiwillig einen Grund angeben." : "You can optionally add a reason.")}
            </p>
            <textarea autoFocus rows={3} maxLength={commentOpen ? 120 : 80}
              value={commentOpen ? commentDraft : reason}
              placeholder={commentOpen ? t("session.attendanceCommentPlaceholder") : t("session.reasonPlaceholder")}
              onChange={event => { if (commentOpen) setCommentDraft(event.target.value); else setReason(event.target.value); setErrorMessage(""); }}
              className="mt-4 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-950 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" />
            {reasonOpen && requireAbsenceReason ? <p className="mt-2 text-xs font-semibold text-slate-500">{t("session.reasonHint")}</p> : null}
            {errorMessage ? <p role="alert" className="mt-2 text-xs font-bold text-rose-700">{errorMessage}</p> : null}
            <div className="mt-5 flex gap-2">
              <button type="button" disabled={busy} onClick={() => { setCommentOpen(false); setReasonOpen(false); setErrorMessage(""); }}
                className="min-h-12 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700 disabled:opacity-50">
                {t("common.cancel")}
              </button>
              <button type="button" disabled={busy || (reasonOpen && !reasonValid)}
                onClick={() => commentOpen
                  ? void updateStatus("in", "in", "", commentDraft, true)
                  : void updateStatus("out", "out", reason, "", true)}
                className={`min-h-12 flex-1 rounded-xl px-4 text-sm font-black text-white disabled:opacity-50 ${commentOpen ? "bg-cyan-600 hover:bg-cyan-700" : "bg-rose-600 hover:bg-rose-700"}`}>
                {busy ? t("session.saving") : commentOpen
                  ? (locale === "de" ? "Zusage speichern" : "Save attendance")
                  : (locale === "de" ? "Absage speichern" : "Save absence")}
              </button>
            </div>
            {((inActive && commentOpen && deadlineTone !== "passed") || (outActive && reasonOpen)) ? (
              <button type="button" disabled={busy}
                onClick={() => void updateStatus("open", commentOpen ? "in" : "out")}
                className="mt-3 w-full py-2 text-xs font-semibold text-slate-500 underline underline-offset-2 disabled:opacity-50">
                {locale === "de" ? "Rückmeldung zurücknehmen" : "Withdraw response"}
              </button>
            ) : null}
          </div>
        </div>,
        document.body,
      ) : null}

      <LateRsvpModal
        open={latePenaltyMessage !== null}
        message={latePenaltyMessage ?? ""}
        onClose={() => setLatePenaltyMessage(null)}
      />

      {canCancelSession && !readOnly ? <div className="mt-3 border-t border-slate-200 pt-3"><CancelSessionButton id={sessionId} locale={locale} compact/></div> : null}
      <div className="relative mt-3 flex justify-end">
        <Link href={href} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-[0_8px_18px_rgba(15,23,42,0.05)] transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">{t("session.openTraining")}<ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>
    </section>
  );
}
