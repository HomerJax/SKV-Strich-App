import Link from "next/link";
import CancelledSessionCard from "@/components/sessions/CancelledSessionCard";
import PilotSessionsList from "@/components/sessions/PilotSessionsList";
import SessionAnnouncementPicker from "@/components/sessions/SessionAnnouncementPicker";
import { getAuthContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { requireClub } from "@/lib/auth/guards";
import PageHero from "@/components/ui/PageHero";
import SessionTypeBadge from "@/components/sessions/SessionTypeBadge";
import SessionRsvpButtons from "@/components/sessions/SessionRsvpButtons";
import {
  formatDeadlineForDisplay,
  getSessionDeadlineEpochMs,
} from "@/lib/session-rsvp-deadline";
import { getServerI18n } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/config";
import { formatDateOnly } from "@/lib/date-only";

type SessionsPageProps = { searchParams?: Promise<{ success?: string }> };
type Season = { id: number; name: string; start_date: string | null; end_date: string | null };
type SessionType = "training" | "event";
type SessionRow = { id: number; date: string; start_time: string | null; rsvp_deadline_minutes_before: number | null; notes: string | null; season_id: number | null; type: SessionType | null; event_kind: "event" | "match" | null; event_title: string | null; event_score_for: number | null; event_score_against: number | null; cancelled_at: string | null; cancellation_reason: string | null; completed_at: string | null; tournament_completed_at: string | null };
type ClubRow = { id: string; display_name: string | null; primary_color: string | null };
type PresenceStatus = "in" | "out" | "open";

function fmtDate(iso: string, locale: AppLocale) {
  return formatDateOnly(iso, locale === "de" ? "de-DE" : "en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}
function getTodayIsoDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
function isDateWithinSeason(dateIso: string, season: Season) {
  return !!season.start_date && !!season.end_date && dateIso >= season.start_date && dateIso <= season.end_date;
}
function getCurrentSeason(seasons: Season[]) {
  const today = getTodayIsoDate();
  return seasons.find((season) => isDateWithinSeason(today, season)) ?? seasons[0] ?? null;
}
function sortAscByDate(a: SessionRow, b: SessionRow) { return a.date.localeCompare(b.date); }
function sortDescByDate(a: SessionRow, b: SessionRow) { return b.date.localeCompare(a.date); }

function SessionCard({
  session,
  rsvpStatus,
  rsvpComment = null,
  allowRsvp = false,
  clubDeadlineMinutes,
  requireAbsenceReason,
  readOnlyRsvp = false,
  locale,
}: {
  session: SessionRow;
  rsvpStatus?: PresenceStatus;
  rsvpComment?: string | null;
  allowRsvp?: boolean;
  clubDeadlineMinutes: number;
  requireAbsenceReason: boolean;
  readOnlyRsvp?: boolean;
  locale: AppLocale;
}) {
  const t = (key: Parameters<typeof translate>[1], params?: Record<string, string | number | null | undefined>) =>
    translate(locale, key, params);
  if(session.cancelled_at) return <CancelledSessionCard id={session.id} date={session.date} startTime={session.start_time} reason={session.cancellation_reason} locale={locale}/>;
  const deadlineEpochMs = getSessionDeadlineEpochMs({
    date: session.date,
    startTime: session.start_time,
    sessionOverrideMinutes: session.rsvp_deadline_minutes_before,
    clubDefaultMinutes: clubDeadlineMinutes,
  });
  const deadlineLabel = formatDeadlineForDisplay(
    deadlineEpochMs,
    locale === "de" ? "de-DE" : "en-GB",
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
      <Link href={`/sessions/${session.id}`} className="block transition hover:opacity-75">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xl font-bold tracking-tight text-slate-950">{fmtDate(session.date, locale)}</div>
            {session.start_time ? (
              <div className="mt-1 text-xs font-semibold text-slate-500">
                {t("session.startAt", { time: session.start_time.slice(0, 5) })}
                {deadlineLabel ? ` · ${t("session.registrationDeadline", { deadline: deadlineLabel })}` : ""}
              </div>
            ) : null}
            {session.event_title ? <div className="mt-1 truncate text-sm font-semibold text-slate-800">{session.event_title}</div> : null}
            <div className={`mt-1 text-sm ${session.notes ? "text-slate-500" : "text-slate-400"}`}>
              {session.notes || t("session.noNote")}
            </div>
          </div>
          <div className="shrink-0">{session.type === "event" && session.event_kind === "match" ? <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">{locale === "de" ? "Spiel" : "Match"}</span> : <SessionTypeBadge type={session.type ?? "training"} />}</div>
        </div>
      </Link>
      {allowRsvp && rsvpStatus ? (
        <SessionRsvpButtons
          sessionId={session.id}
          initialStatus={rsvpStatus}
          initialComment={rsvpComment}
          deadlineEpochMs={deadlineEpochMs}
          requireAbsenceReason={requireAbsenceReason}
          readOnly={readOnlyRsvp}
        />
      ) : null}
    </div>
  );
}

function SectionCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3">
        <div className="text-sm font-semibold text-slate-900">{title}</div>
        {subtitle ? <div className="mt-1 text-sm text-slate-500">{subtitle}</div> : null}
      </div>
      {children}
    </section>
  );
}

export default async function SessionsPage({ searchParams }: SessionsPageProps) {
  const { locale, t } = await getServerI18n();
  const { clubId, player, supportViewPlayer, isSupportView } = await requireClub();
  const viewPlayer = player ?? supportViewPlayer;
  const supabase = await createClient();
  const resolvedSearchParams = await searchParams;
  const successMessage = resolvedSearchParams?.success ?? "";

  const [
    { data: clubData },
    { data: seasonsData, error: seasonsError },
    { data: sessionsData, error: sessionsError },
    { data: rsvpSettingsData, error: rsvpSettingsError },
  ] = await Promise.all([
    supabase.from("clubs").select("id, display_name, primary_color").eq("id", clubId).maybeSingle<ClubRow>(),
    supabase.from("seasons").select("id, name, start_date, end_date").eq("club_id", clubId).order("start_date", { ascending: false }),
    supabase.from("sessions").select("id, date, start_time, rsvp_deadline_minutes_before, notes, season_id, type, event_kind, event_title, event_score_for, event_score_against, cancelled_at, cancellation_reason, completed_at, tournament_completed_at").eq("club_id", clubId).order("date", { ascending: false }),
    supabase.from("club_settings").select("rsvp_deadline_minutes_before, require_rsvp_reason_on_absence").eq("club_id", clubId).maybeSingle(),
  ]);

  if (seasonsError || sessionsError || rsvpSettingsError) {
    throw new Error(seasonsError?.message ?? sessionsError?.message ?? rsvpSettingsError?.message ?? (locale === "de" ? "Daten konnten nicht geladen werden." : "Could not load data."));
  }

  const club = (clubData ?? null) as ClubRow | null;
  const seasons = (seasonsData as Season[] | null) ?? [];
  const sessions = (sessionsData as SessionRow[] | null) ?? [];
  const todayIso = getTodayIsoDate();
  const currentSeason = getCurrentSeason(seasons);
  const currentSeasonId = currentSeason?.id ?? null;
  const currentSeasonSessions = sessions.filter((session) => session.season_id === currentSeasonId);
  const withoutSeason = sessions.filter((session) => session.season_id == null).slice().sort(sortDescByDate);
  const futureCurrentSeasonSessions = currentSeasonSessions.filter((session) => session.date >= todayIso).slice().sort(sortAscByDate);
  const pastCurrentSeasonSessions = currentSeasonSessions.filter((session) => session.date < todayIso).slice().sort(sortDescByDate);
  const nextSession = futureCurrentSeasonSessions[0] ?? null;
  const moreUpcomingSessions = futureCurrentSeasonSessions.slice(1);
  const archivedSeasons = seasons.filter((season) => currentSeasonId !== null && season.id !== currentSeasonId);
  const totalSessions = sessions.length;
  const totalTrainings = sessions.filter((session) => !session.cancelled_at && session.type !== "event").length;
  const totalEvents = sessions.filter((session) => !session.cancelled_at && session.type === "event").length;
  const playerId = viewPlayer?.id ?? null;
  const rsvpSettings = rsvpSettingsData as {
    rsvp_deadline_minutes_before?: number | null;
    require_rsvp_reason_on_absence?: boolean | null;
  } | null;
  const clubDeadlineMinutes =
    rsvpSettings?.rsvp_deadline_minutes_before ?? 60;
  const requireAbsenceReason =
    rsvpSettings?.require_rsvp_reason_on_absence === true;

  const rsvpBySession = new Map<number, { status: PresenceStatus; comment: string | null }>();
  if (playerId && futureCurrentSeasonSessions.length > 0) {
    const ids = futureCurrentSeasonSessions.map((session) => session.id);
    const { data: rsvps } = await supabase
      .from("session_rsvps")
      .select("session_id, status, reason")
      .eq("club_id", clubId)
      .eq("player_id", playerId)
      .in("session_id", ids);

    for (const row of rsvps ?? []) {
      if (row.status === "in" || row.status === "out" || row.status === "open") {
        rsvpBySession.set(row.session_id, {
          status: row.status,
          comment: row.status === "in" ? row.reason?.trim() || null : null,
        });
      }
    }
  }

  const statusFor = (sessionId: number): PresenceStatus =>
    rsvpBySession.get(sessionId)?.status ?? "open";
  const commentFor = (sessionId: number) =>
    rsvpBySession.get(sessionId)?.comment ?? null;

  if (true) {
    const auth = await getAuthContext();
    const membership = auth.memberships.find(m => m.club_id === clubId);
    const isAdmin = auth.isPowerUser || membership?.role === "admin";
    const { data: leaderRecord } = viewPlayer?.id ? await supabase.from("players").select("can_lead_training").eq("id", viewPlayer.id).eq("club_id", clubId).maybeSingle() : { data: null };
    const canCreateTraining = !isSupportView && (isAdmin || leaderRecord?.can_lead_training === true);
    const canCancelSessions = !isSupportView && !!membership && (membership.role === "admin" || membership.role === "owner" || leaderRecord?.can_lead_training === true);
    type PilotPerson={id:number;name:string|null;first_name:string|null;last_name:string|null;photo_path:string|null;photo_position_x:number|null;photo_position_y:number|null;photo_zoom:number|null};
    type PilotMember={session_id:number;player_id:number;players:PilotPerson|PilotPerson[]|null};
    type PilotReply={session_id:number;player_id:number;status:string;reason:string|null};
    const upcomingIds=sessions.filter(s=>s.date>=todayIso).map(s=>s.id);
    const [{data:memberRows},{data:replyRows}]=await Promise.all([
      upcomingIds.length?supabase.from("session_players").select("session_id,player_id,players(id,name,first_name,last_name,photo_path,photo_position_x,photo_position_y,photo_zoom)").in("session_id",upcomingIds):Promise.resolve({data:[]}),
      upcomingIds.length?supabase.from("session_rsvps").select("session_id,player_id,status,reason").eq("club_id",clubId).in("session_id",upcomingIds):Promise.resolve({data:[]})
    ]);
    const pilotMembers=(memberRows??[]) as unknown as PilotMember[];
    const pilotReplies=(replyRows??[]) as PilotReply[];
    // Index loaded data once rather than rescanning every RSVP and participant for each session.
    const membersBySession = new Map<number, PilotMember[]>();
    const repliesBySession = new Map<number, PilotReply[]>();
    for (const member of pilotMembers) {
      const group = membersBySession.get(member.session_id) ?? [];
      group.push(member);
      membersBySession.set(member.session_id, group);
    }
    for (const reply of pilotReplies) {
      const group = repliesBySession.get(reply.session_id) ?? [];
      group.push(reply);
      repliesBySession.set(reply.session_id, group);
    }
    // Resolve every referenced player directly within the authenticated club.
    // The RSVP relation alone can be null even for existing roster members.
    const attendeeIds = [...new Set([...pilotMembers.map(p => p.player_id), ...pilotReplies.map(r => r.player_id)])];
    const {data:attendeePeople} = attendeeIds.length
      ? await supabase.from("players").select("id,name,first_name,last_name,photo_path,photo_position_x,photo_position_y,photo_zoom").eq("club_id",clubId).in("id",attendeeIds)
      : {data:[]};
    const attendeePeopleById=new Map(((attendeePeople??[]) as PilotPerson[]).map(p=>[p.id,p]));
    return <main className="min-h-screen bg-neutral-100"><section className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4 sm:px-6">
      <PageHero eyebrow={locale === "de" ? "Übersicht" : "Overview"} title={locale === "de" ? "Termine" : "Sessions"} description={locale === "de" ? "Alle Trainings und Spiele auf einen Blick." : "All training sessions and matches."} primaryColorKey={club?.primary_color} backLabel={t("session.back")} backHref="/" compact/>
      {canCreateTraining ? <SessionAnnouncementPicker clubName={club?.display_name || "Dein Team"} sessions={sessions.filter(s => !s.cancelled_at && s.date >= todayIso && (s.type !== "event" || s.event_kind === "match")).sort(sortAscByDate).map(s => ({ id: s.id, date: s.date, startTime: s.start_time, title: s.event_kind === "match" ? (s.event_title || "Spiel") : "Training", kind: s.event_kind === "match" ? "match" as const : "training" as const }))} /> : null}
      <PilotSessionsList locale={locale} isAdmin={isAdmin} canCreateTraining={canCreateTraining} canCancelSessions={canCancelSessions} readOnly={isSupportView} clubDeadline={clubDeadlineMinutes} requireAbsenceReason={requireAbsenceReason} sessions={sessions.map(s=>{
        const members=membersBySession.get(s.id) ?? [];
        const replies=repliesBySession.get(s.id) ?? [];
        const memberByPlayer=new Map(members.map(p=>[p.player_id,p]));
        const replyByPlayer=new Map(replies.filter(r=>r.status==="in").map(r=>[r.player_id,r]));
        const person=(p:PilotPerson|null,id:number)=>({
          id,name:[p?.first_name,p?.last_name].filter(Boolean).join(" ").trim()||p?.name?.trim()||"Spieler",
          photoUrl:p?.photo_path?supabase.storage.from("player-photos").getPublicUrl(p.photo_path).data.publicUrl:null,
          photoPositionX:p?.photo_position_x??null,photoPositionY:p?.photo_position_y??null,photoZoom:p?.photo_zoom??null
        });
        const info=(id:number)=>{const direct=attendeePeopleById.get(id);const raw=memberByPlayer.get(id)?.players??null;return direct??(Array.isArray(raw)?raw[0]??null:raw);};
        return {...s,status:statusFor(s.id),comment:commentFor(s.id),participants:members.map(p=>({...person(info(p.player_id),p.player_id),comment:replyByPlayer.get(p.player_id)?.reason??null})),absentPlayers:replies.filter(r=>r.status==="out").map(r=>({...person(info(r.player_id),r.player_id),reason:r.reason??null}))};
      })}/>
    </section></main>;
  }

  return (
    <main className="min-h-screen bg-neutral-100">
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8">
        <PageHero eyebrow="Sessions" title={t("session.pageTitle")} description={t("session.pageDescription")} primaryColorKey={club?.primary_color} backLabel={t("session.back")} backHref="/" topRightSlot={<Link href="/sessions/new" className="inline-flex items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-white/90">{t("session.newEntry")}</Link>} compact />

        {successMessage ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{successMessage}</div> : null}
        {totalSessions > 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600">
            {t("session.entriesSaved", {
              count: totalSessions,
              label: t(totalSessions === 1 ? "session.entry" : "session.entries"),
            })}
            <span className="ml-2 text-slate-400">· {totalTrainings} {t(totalTrainings === 1 ? "session.typeTraining" : "session.trainings")}</span>
            <span className="ml-2 text-slate-400">· {totalEvents} {t(totalEvents === 1 ? "session.event" : "session.events")}</span>
            {currentSeason ? <span className="ml-2 text-slate-400">· {t("session.activeSeason", { name: currentSeason.name })}</span> : null}
          </div>
        ) : null}

        {totalSessions === 0 ? (
          <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-sm font-semibold text-slate-500">{t("session.emptyEyebrow")}</div>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">{t("session.emptyTitle")}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{t("session.emptyText")}</p>
            <div className="mt-4 flex gap-2"><Link href="/sessions/new" className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white">{t("session.createFirst")}</Link></div>
          </div>
        ) : (
          <div className="space-y-5">
            {nextSession ? <SectionCard title={t("session.next")} subtitle={t("session.nextHint")}><SessionCard session={nextSession} rsvpStatus={statusFor(nextSession.id)} rsvpComment={commentFor(nextSession.id)} allowRsvp={!!playerId} readOnlyRsvp={isSupportView} clubDeadlineMinutes={clubDeadlineMinutes} requireAbsenceReason={requireAbsenceReason} locale={locale} /></SectionCard> : null}

            <SectionCard title={t("session.upcoming")} subtitle={currentSeason ? t("session.currentSeasonHint", { name: currentSeason.name ? ` · ${currentSeason.name}` : "" }) : t("session.allUpcoming")}>
              {moreUpcomingSessions.length > 0 ? <div className="space-y-3">{moreUpcomingSessions.map((session) => <SessionCard key={session.id} session={session} rsvpStatus={statusFor(session.id)} rsvpComment={commentFor(session.id)} allowRsvp={!!playerId} readOnlyRsvp={isSupportView} clubDeadlineMinutes={clubDeadlineMinutes} requireAbsenceReason={requireAbsenceReason} locale={locale} />)}</div> : futureCurrentSeasonSessions.length > 0 ? <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">{t("session.noMoreUpcoming")}</div> : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">{t("session.noUpcoming")}</div>}
            </SectionCard>

            <details className="group rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm">
              <summary className="cursor-pointer list-none"><div className="flex items-center justify-between gap-3"><div><div className="text-sm font-semibold text-slate-900">{t("session.past")}</div><div className="mt-1 text-xs text-slate-500">{currentSeason ? t("session.currentSeasonPast", { name: currentSeason.name }) : t("session.past")}</div></div><div className="rounded-full border border-black/10 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">⌄</div></div></summary>
              <div className="mt-4 border-t border-slate-100 pt-4">{pastCurrentSeasonSessions.length > 0 ? <div className="space-y-3">{pastCurrentSeasonSessions.map((session) => <SessionCard key={session.id} session={session} clubDeadlineMinutes={clubDeadlineMinutes} requireAbsenceReason={requireAbsenceReason} locale={locale} />)}</div> : <div className="text-sm text-slate-500">{t("session.noPast")}</div>}</div>
            </details>

            {withoutSeason.length > 0 ? <details className="group rounded-[28px] border border-amber-200 bg-amber-50 p-4 shadow-sm"><summary className="cursor-pointer list-none"><div className="text-sm font-semibold text-amber-900">{t("session.noSeason", { count: withoutSeason.length })}</div></summary><div className="mt-4 space-y-3">{withoutSeason.map((session) => <SessionCard key={session.id} session={session} clubDeadlineMinutes={clubDeadlineMinutes} requireAbsenceReason={requireAbsenceReason} locale={locale} />)}</div></details> : null}

            <section className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><div className="text-sm font-semibold text-slate-900">{t("session.archive")}</div><div className="mt-1 text-sm text-slate-500">{t("session.archiveHint")}</div></div><Link href="/sessions/archive" className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">{t("session.openArchive")}{archivedSeasons.length > 0 ? ` (${archivedSeasons.length})` : ""}</Link></div></section>
          </div>
        )}
      </section>
    </main>
  );
}
