import Link from "next/link";
import {
  Award,
  BarChart3,
  Beer,
  Building2,
  CalendarDays,
  CreditCard,
  MailCheck,
  MessageSquareText,
  BellRing,
  MailOpen,
  MousePointerClick,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Activity,
} from "lucide-react";
import { BADGE_DEFINITIONS } from "@/lib/badges/catalog";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePowerUser } from "@/lib/auth/power-user";
import { getServerI18n } from "@/lib/i18n/server";
import type { AppLocale } from "@/lib/i18n/config";
import { listAllAuthUsers } from "@/lib/supabase/power-user-admin";

type ClubRow = {
  id: string;
  display_name: string | null;
  name: string | null;
};

type InviteUsageRow = {
  id: string;
  club_id: string;
  role: "admin" | "member";
  created_at: string;
  accepted_at: string | null;
};

type SessionRow = {
  id: number;
  club_id: string;
  created_at: string;
  date: string | null;
  notes: string | null;
};

type RecentActivity = { created_at: string; user_id: string | null; club_id: string | null; event_name: string; path: string | null };
type ActivityPlayer = { user_id: string | null; club_id: string; name: string | null; first_name: string | null; last_name: string | null };
const activityLabels: Record<string, string> = { home_open: "Startseite geöffnet", admin_open: "Verwaltung geöffnet", sessions_open: "Trainings geöffnet", session_detail_open: "Training angesehen", standings_open: "Tabelle angesehen", my_stats_open: "Statistiken angesehen", player_pass_open: "Spielerpass geöffnet", team_cashbox_open: "Mannschaftskasse geöffnet", team_feed_open: "Kabinentalk geöffnet", other_page_open: "Seite geöffnet" };

type KpiCardProps = {
  href: string;
  label: string;
  value: string;
  description: string;
  icon: React.ReactNode;
  detailsLabel: string;
};

function KpiCard({ href, label, value, description, icon, detailsLabel }: KpiCardProps) {
  return (
    <Link
      href={href}
      className="group rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            {label}
          </div>
          <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950">
            {value}
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
        </div>

        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
          {icon}
        </div>
      </div>

      <div className="mt-5 flex items-center text-sm font-medium text-slate-900">
        {detailsLabel}
        <span className="ml-2 transition group-hover:translate-x-1">→</span>
      </div>
    </Link>
  );
}

function formatDateTime(value: string | null | undefined, locale: AppLocale) {
  if (!value) return "–";
  return new Date(value).toLocaleString(locale === "de" ? "de-DE" : "en-GB");
}

function formatDate(value: string | null | undefined, locale: AppLocale) {
  if (!value) return "–";
  return new Date(value).toLocaleDateString(locale === "de" ? "de-DE" : "en-GB");
}

function getSafeCount(
  result:
    | { count: number | null; error: { message: string } | null }
    | undefined
) {
  if (!result || result.error) return 0;
  return result.count ?? 0;
}

export default async function PowerUserPage({ searchParams }: { searchParams: Promise<{ hideMe?: string }> }) {
  await requirePowerUser();
  const { locale, t } = await getServerI18n();
  const detailsLabel = t("power.details");

  const { hideMe } = await searchParams;
  const excludeOwnActivity = hideMe === "1";
  const supabase = await createClient();
  const { data: { user: currentUser } } = await supabase.auth.getUser();
  const adminSupabase = createAdminClient();
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const sevenDaysAgoIso = sevenDaysAgo.toISOString();

  const [
    clubsCountResult,
    acceptedInvitesCountResult,
    openInvitesCountResult,
    sessionsCountResult,
    sessionsLast7DaysCountResult,
    clubsResult,
    latestInviteUsagesResult,
    latestSessionsResult,
    beerConsumptionsResult,
    authUsers,
    recentActivityResult,
    activityPlayersResult,
  ] = await Promise.all([
    supabase.from("clubs").select("id", { count: "exact", head: true }),

    supabase
      .from("invites")
      .select("id", { count: "exact", head: true })
      .not("accepted_at", "is", null),

    supabase
      .from("invites")
      .select("id", { count: "exact", head: true })
      .is("accepted_at", null),

    supabase.from("sessions").select("id", { count: "exact", head: true }),

    supabase
      .from("sessions")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sevenDaysAgoIso),

    supabase
      .from("clubs")
      .select("id, display_name, name")
      .order("display_name", { ascending: true }),

    supabase
      .from("invites")
      .select("id, club_id, role, created_at, accepted_at")
      .not("accepted_at", "is", null)
      .order("accepted_at", { ascending: false })
      .limit(8),

    supabase
      .from("sessions")
      .select("id, club_id, created_at, date, notes")
      .order("created_at", { ascending: false })
      .limit(8),

    adminSupabase
      .from("beer_consumptions")
      .select("quantity,total_cents,club_id,payment_method,payment_status"),

    listAllAuthUsers().catch(() => []),
    adminSupabase.from("product_analytics_events").select("created_at,user_id,club_id,event_name,path").order("created_at", { ascending: false }).limit(100),
    adminSupabase.from("players").select("user_id,club_id,name,first_name,last_name").not("user_id", "is", null),
  ]);

  const clubs = clubsResult.error ? [] : ((clubsResult.data ?? []) as ClubRow[]);

  const clubNameById = new Map(
    clubs.map((club) => [
      club.id,
      club.display_name?.trim() || club.name?.trim() || t("power.unnamedClub"),
    ])
  );

  const latestInviteUsages = latestInviteUsagesResult.error
    ? []
    : ((latestInviteUsagesResult.data ?? []) as InviteUsageRow[]);

  const latestSessions = latestSessionsResult.error
    ? []
    : ((latestSessionsResult.data ?? []) as SessionRow[]);

  const recentActivity = recentActivityResult.error ? [] : (recentActivityResult.data ?? []) as RecentActivity[];
  const visibleRecentActivity = excludeOwnActivity && currentUser ? recentActivity.filter(event => event.user_id !== currentUser.id) : recentActivity;
  const activityPlayers = activityPlayersResult.error ? [] : (activityPlayersResult.data ?? []) as ActivityPlayer[];
  const activityNames = new Map(activityPlayers.filter(p => p.user_id).map(p => [p.user_id!, [p.first_name, p.last_name].filter(Boolean).join(" ") || p.name || "Spieler"]));
  const lastSignIns = [...authUsers].filter(u => u.last_sign_in_at).sort((a,b) => (b.last_sign_in_at ?? "").localeCompare(a.last_sign_in_at ?? "")).slice(0,8);
  const clubsCount = getSafeCount(clubsCountResult);
  const usersCount = authUsers.length;
  const acceptedInvitesCount = getSafeCount(acceptedInvitesCountResult);
  const openInvitesCount = getSafeCount(openInvitesCountResult);
  const sessionsCount = getSafeCount(sessionsCountResult);
  const sessionsLast7DaysCount = getSafeCount(sessionsLast7DaysCountResult);
  const beerRows = beerConsumptionsResult.error
    ? []
    : ((beerConsumptionsResult.data ?? []) as {
        quantity: number;
        total_cents: number;
        club_id: string;
        payment_method: "paypal" | "paypal_me" | "sumup" | "cash";
        payment_status: "pending" | "paid" | "cancelled";
      }[]);
  const activeBeerRows = beerRows.filter(
    (row) => row.payment_status !== "cancelled",
  );
  const beerCount = activeBeerRows.reduce(
    (sum, row) => sum + (Number(row.quantity) || 0),
    0
  );
  const beerValueCents = activeBeerRows.reduce(
    (sum, row) => sum + (Number(row.total_cents) || 0),
    0
  );
  const paidBeerValueCents = activeBeerRows
    .filter((row) => row.payment_status === "paid")
    .reduce((sum, row) => sum + (Number(row.total_cents) || 0), 0);

  return (
    <main className="min-h-screen bg-neutral-100">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center justify-center rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:border-slate-900/20"
          >
            ← {t("power.adminBack")}
          </Link>
        </div>

        <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <div className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
                Power User
              </div>

              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                strikr Dashboard
              </h1>

              <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
                {t("power.dashboard.description")}
              </p>
            </div>

            <div className="rounded-3xl border border-violet-200 bg-violet-50 px-5 py-4 text-violet-950">
              <div className="text-sm font-medium">{t("power.access")}</div>
              <div className="mt-1 text-2xl font-bold">Power User</div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <KpiCard href="/power-user/badge-launch-preview" label="Saison-Badges · Einführung" value="Pop-up Vorschau" description="Admin-Einführung und Startauswahl simulieren, ohne Vereine zu aktivieren." icon={<Sparkles className="h-6 w-6"/>} detailsLabel={detailsLabel}/>
          <KpiCard href="/power-user/season-recap?view=podium&place=1" label="Saisonabschluss simulieren" value="Siegercards & Pop-ups" description="Gold, Silber, Bronze und andere Spieler simulieren – mit Bild- und Videoexport." icon={<Sparkles className="h-6 w-6"/>} detailsLabel={detailsLabel}/>
          <KpiCard href="/power-user/season-recap" label="Saisonrückblick" value="Vorschau" description="Alle Saisonfolien und das komplette Podest ansehen." icon={<Sparkles className="h-6 w-6"/>} detailsLabel={detailsLabel}/>
          <KpiCard href="/power-user/share-cards" label="Karten-Galerie" value="Vorschau" description="Siegercards, persönliche Siegercards, MVP, Teamaufstellung, Tabellen und weitere Designs ansehen." icon={<Award className="h-6 w-6"/>} detailsLabel={detailsLabel}/>
          <KpiCard href="/power-user/permissions" label="Berechtigungen" value="Rollenmatrix" description="Pro Verein prüfen, wer Admin, Trainingsleiter oder Spieler ist und welche Aktionen erlaubt sind." icon={<Shield className="h-6 w-6" />} detailsLabel={detailsLabel} />
          <KpiCard
            href="/power-user/clubs"
            label={t("power.clubsBilling")}
            value={String(clubsCount)}
            description={t("power.clubsBillingDesc")}
            icon={<CreditCard className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/pricing"
            label="Free vs. PRO"
            value="Matrix"
            description="Auf einen Blick: Welche aktuellen strikr-Funktionen sind Free und welche gehören zu PRO?"
            icon={<Shield className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/clubs/cleanup"
            label={t("power.cleanup")}
            value={t("power.cleanupValue")}
            description={t("power.cleanupDesc")}
            icon={<Trash2 className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/landing-stats"
            label={t("power.analytics")}
            value="Live"
            description={t("power.analyticsDesc")}
            icon={<BarChart3 className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/growth"
            label="Growth Funnel"
            value="Neu"
            description="Besuche, erfolgreiche Registrierungen, Vereinsgründungen und Trainingsabschlüsse in einem Funnel."
            icon={<BarChart3 className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/pilot-feedback"
            label="Pilotteams Feedback"
            value="Antworten"
            description="Feedback von Marc und Stefan vergleichen: Mehrwert, Kritik, Wünsche und Preisbereitschaft."
            icon={<MessageSquareText className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/notifications"
            label="Notifications"
            value="Matrix & Nutzer"
            description="Alle Push-Auslöser, Empfänger und Live-Übersicht der aktivierten und deaktivierten Nutzer-Einstellungen."
            icon={<BellRing className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard href="/power-user/club-activity" label="Vereinsaktivität" value="Live" description="Pro Verein sehen, wer wann welche Bereiche geöffnet hat – mit Zeitstrahl und aktiven Nutzern." icon={<MousePointerClick className="h-6 w-6" />} detailsLabel={detailsLabel} />

          <KpiCard
            href="/power-user/product-analytics"
            label="Product Analytics"
            value="Live"
            description="Sieh live, welche Bereiche, Seiten und Features die Teams wirklich nutzen."
            icon={<MousePointerClick className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/beerkasse"
            label={t("power.beerCaptured")}
            value={`${beerCount} 🍺`}
            description={t("power.beerDesc", { value: (beerValueCents / 100).toLocaleString(locale === "de" ? "de-DE" : "en-GB", { style: "currency", currency: "EUR" }), paid: (paidBeerValueCents / 100).toLocaleString(locale === "de" ? "de-DE" : "en-GB", { style: "currency", currency: "EUR" }) })}
            icon={<Beer className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/onboarding-simulator"
            label={t("power.onboardingSimulator")}
            value={t("power.start")}
            description={t("power.onboardingDesc")}
            icon={<Sparkles className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/badges"
            label={t("power.badgeCatalog")}
            value={String(BADGE_DEFINITIONS.length)}
            description={t("power.badgeCatalogDesc")}
            icon={<Award className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/users"
            label={t("power.usersTotal")}
            value={String(usersCount)}
            description={t("power.usersTotalDesc")}
            icon={<Users className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/invites?status=accepted"
            label={t("power.invitesAccepted")}
            value={String(acceptedInvitesCount)}
            description={t("power.invitesAcceptedDesc")}
            icon={<MailCheck className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/invites?status=open"
            label={t("power.invitesOpen")}
            value={String(openInvitesCount)}
            description={t("power.invitesOpenDesc")}
            icon={<MailOpen className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/sessions"
            label={t("power.sessionsTotal")}
            value={String(sessionsCount)}
            description={t("power.sessionsTotalDesc")}
            icon={<BarChart3 className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />

          <KpiCard
            href="/power-user/sessions?range=7d"
            label={t("power.sessions7")}
            value={String(sessionsLast7DaysCount)}
            description={t("power.sessions7Desc")}
            icon={<CalendarDays className="h-6 w-6" strokeWidth={2.1} />}
            detailsLabel={detailsLabel}
          />
        </div>

        <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Power User · Live-Einblick</div><h2 className="mt-2 text-xl font-bold text-slate-950">Letzte Aktivitäten</h2><p className="mt-1 text-sm text-slate-600">Neueste erfasste Seitenaufrufe aller Vereine und die letzten bestätigten Anmeldungen. Kein vollständiges Aktionsprotokoll.</p></div>
            <Link href="/power-user/club-activity" className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white">Vereinsaktivität ansehen →</Link>
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr,1fr]">
            <div><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold text-slate-900">Letzte Nutzung · bis zu 100 Aktivitäten</h3><Link href={excludeOwnActivity ? "/power-user" : "/power-user?hideMe=1"} className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100">{excludeOwnActivity ? "Eigene Aktivitäten einblenden" : "Meine Aktivitäten ausblenden"}</Link></div><details className="mt-2" open><summary className="cursor-pointer rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-800">Aktivitäten anzeigen / einklappen ({visibleRecentActivity.length})</summary><div className="mt-2 max-h-[600px] overflow-y-auto divide-y divide-slate-100">
              {visibleRecentActivity.map((event,index) => <div key={index} className="flex items-start justify-between gap-3 py-2.5 text-sm"><div><div className="font-semibold text-slate-900">{event.user_id ? activityNames.get(event.user_id) ?? "Konto ohne Spielerprofil" : "Nicht zugeordnet"}</div><div className="text-xs text-slate-600">{clubNameById.get(event.club_id ?? "") ?? "Verein unbekannt"} · {activityLabels[event.event_name] ?? event.event_name}</div></div><time className="shrink-0 text-xs text-slate-500">{formatDateTime(event.created_at,locale)}</time></div>)}
              {visibleRecentActivity.length === 0 && <p className="py-4 text-sm text-slate-500">Keine erfassten Aktivitäten vorhanden.</p>}
            </div></details></div>
            <div><h3 className="text-sm font-bold text-slate-900">Zuletzt angemeldet</h3><div className="mt-2 divide-y divide-slate-100">
              {lastSignIns.map(user => <div key={user.id} className="py-2.5 text-sm"><div className="break-all font-semibold text-slate-900">{activityNames.get(user.id) ?? user.email ?? "Unbekanntes Konto"}</div><div className="text-xs text-slate-500">{formatDateTime(user.last_sign_in_at,locale)} · Auth-Login</div></div>)}
              {lastSignIns.length === 0 && <p className="py-4 text-sm text-slate-500">Keine Anmeldedaten verfügbar.</p>}
            </div></div>
          </div>
          <p className="mt-4 text-xs text-slate-500">Zuletzt aktiv bedeutet hier: letzter erfasster Seitenaufruf. Ein Auth-Login ist nicht dasselbe wie eine App-Öffnung. Nicht instrumentierte Aktionen erscheinen nicht.</p>
        </section>

        <div className="grid gap-4 xl:grid-cols-[1.05fr,1fr]">
          <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  {t("power.registrations")}
                </div>
                <h2 className="mt-2 text-xl font-semibold text-slate-950">
                  {t("power.latestAccepted")}
                </h2>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
                <Shield className="h-5 w-5" strokeWidth={2.1} />
              </div>
            </div>

            <div className="mt-5">
              {latestInviteUsages.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  {t("power.noAccepted")}
                </div>
              ) : (
                <div className="space-y-3">
                  {latestInviteUsages.map((invite) => {
                    const clubName =
                      clubNameById.get(invite.club_id) ?? t("power.unknownClub");
                    const roleLabel =
                      invite.role === "admin" ? "Admin" : t("power.invites.member");

                    return (
                      <div
                        key={invite.id}
                        className="rounded-2xl border border-slate-200 px-4 py-3"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <div className="text-sm font-semibold text-slate-950">
                              {clubName}
                            </div>
                            <div className="mt-1 text-xs text-slate-500">
                              {t("power.users.role", { role: roleLabel })}
                            </div>
                          </div>

                          <div className="text-xs text-slate-500">
                            {t("power.acceptedAt", { date: formatDateTime(invite.accepted_at, locale) })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              {t("power.activity")}
            </div>
            <h2 className="mt-2 text-xl font-semibold text-slate-950">
              {t("power.latestSessions")}
            </h2>

            <div className="mt-5">
              {latestSessions.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  {t("power.noSessions")}
                </div>
              ) : (
                <div className="space-y-3">
                  {latestSessions.map((session) => {
                    const clubName =
                      clubNameById.get(session.club_id) ?? t("power.unknownClub");

                    return (
                      <div
                        key={String(session.id)}
                        className="rounded-2xl border border-slate-200 px-4 py-3"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <div className="text-sm font-semibold text-slate-950">
                              {t("power.sessions.trainingOn", { date: formatDate(session.date, locale) })}
                            </div>
                            <div className="mt-1 text-xs text-slate-500">
                              {t("power.sessions.club", { club: clubName })}
                            </div>
                            {session.notes?.trim() ? (
                              <div className="mt-1 text-xs text-slate-500">
                                {t("power.note", { note: session.notes.trim() })}
                              </div>
                            ) : null}
                          </div>

                          <div className="text-xs text-slate-500">
                            {t("power.createdAt", { date: formatDateTime(session.created_at, locale) })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                {t("power.overview")}
              </div>
              <h2 className="mt-2 text-xl font-semibold text-slate-950">
                Clubs & Billing
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {t("power.clubsOverviewDesc")}
              </p>
            </div>

            <Link
              href="/power-user/clubs"
              className="text-sm font-medium text-slate-900 hover:underline"
            >
              {t("power.allClubs")}
            </Link>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {clubs.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                {t("power.noClubs")}
              </div>
            ) : (
              clubs.map((club) => (
                <Link
                  key={club.id}
                  href="/power-user/clubs"
                  className="rounded-2xl border border-slate-200 px-4 py-3 transition hover:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-950">
                        {club.display_name?.trim() ||
                          club.name?.trim() ||
                          t("power.unnamedClub")}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        ID: {club.id}
                      </div>
                    </div>

                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                      <Building2 className="h-4 w-4" />
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
      </section>
    </main>
  );
}
