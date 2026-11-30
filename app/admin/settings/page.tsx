import WizardReturn from "@/components/admin/WizardReturn";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireClub } from "@/lib/auth/guards";
import { canManageClub } from "@/lib/auth/access";
import SetupChecklistVisibility from "@/components/admin/settings/SetupChecklistVisibility";
import ClubSettingsCard from "@/components/admin/settings/ClubSettingsCard";
import SeasonSettingsCard from "@/components/admin/settings/SeasonSettingsCard";
import TeamGeneratorSettingsCard from "@/components/admin/settings/TeamGeneratorSettingsCard";
import { CategorySettingsSection } from "@/components/admin/settings/CategorySettingsSection";
import { getServerI18n } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/config";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { FREE_RSVP_DEADLINE_MINUTES } from "@/lib/billing/product-limits";
import { isParentClubPilot } from "@/lib/cashbox/pilot-structure";
import { getDuesOrganizationMode } from "@/lib/cashbox/membership-dues";
import { createDuesBatchAction, saveParentDuesModeAction } from "@/app/mannschaftskasse/beitraege/actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatCents } from "@/lib/cashbox/money";

type PageProps = {
  searchParams?: Promise<{
    saved?: string;
    error?: string;
    message?: string;
    club_saved?: string;
    club_error?: string;
    season_message?: string;
    season_error?: string;
  }>;
};

type ClubSettingsRow = {
  default_locale: string | null;
  use_strength: boolean | null;
  use_categories: boolean | null;
  rsvp_deadline_minutes_before: number | null;
  require_rsvp_reason_on_absence: boolean | null;
  home_team_feed_enabled: boolean | null;
  protected_player_id: number | null;
};

function LanguageSettingsCard({
  value,
  saved,
  error,
  locale,
}: {
  value: string;
  saved: boolean;
  error: string;
  locale: AppLocale;
}) {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);

  return (
    <div className="space-y-4">
      {saved ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {t("settings.language.saved")}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {t("settings.language.error")}
        </div>
      ) : null}

      <form method="post" action="/api/admin/settings" className="space-y-4">
        <input type="hidden" name="redirect_to" value="/admin/settings" />
        <input type="hidden" name="settings_scope" value="language" />

        <label className="block rounded-[20px] border border-black/10 bg-neutral-50 p-4">
          <div className="text-sm font-semibold text-slate-950">
            {t("settings.language.label")}
          </div>
          <select
            name="default_locale"
            defaultValue={value}
            className="mt-3 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900"
          >
            <option value="auto">{t("settings.language.auto")}</option>
            <option value="de">{t("settings.language.de")}</option>
            <option value="en">{t("settings.language.en")}</option>
          </select>
          <div className="mt-2 text-xs leading-5 text-slate-500">
            {t("settings.language.hint")}
          </div>
        </label>

        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          {t("settings.language.save")}
        </button>
      </form>
    </div>
  );
}

function RsvpSettingsCard({
  value,
  requireReason,
  saved,
  error,
  locale,
  isPro,
}: {
  value: number;
  requireReason: boolean;
  saved: boolean;
  error: string;
  locale: AppLocale;
  isPro: boolean;
}) {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <div className="space-y-4">
      {saved ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {t("settings.rsvp.saved")}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {t("settings.rsvp.error")}
        </div>
      ) : null}

      <form method="post" action="/api/admin/settings" className="space-y-4">
        <input type="hidden" name="redirect_to" value="/admin/settings" />
        <input type="hidden" name="settings_scope" value="rsvp" />

        <label className="block rounded-[20px] border border-black/10 bg-neutral-50 p-4">
          <div className="text-sm font-semibold text-slate-950">
            {t("settings.rsvp.deadline")}
          </div>
          <div className="mt-1 text-sm leading-6 text-slate-600">
            {t("settings.rsvp.deadlineHint")}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <input
              name="rsvp_deadline_minutes_before"
              type="number"
              min={0}
              max={10080}
              step={15}
              defaultValue={isPro ? value : FREE_RSVP_DEADLINE_MINUTES}
              disabled={!isPro}
              className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900"
            />
            <span className="text-sm font-semibold text-slate-500">{t("settings.rsvp.minutesBefore")}</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {isPro ? t("settings.rsvp.defaultHint") : "Free: fest 30 Minuten vor Beginn · 🔒 individuell mit PRO"}
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-[20px] border border-black/10 bg-neutral-50 p-4">
          <input
            type="checkbox"
            name="require_rsvp_reason_on_absence"
            defaultChecked={isPro && requireReason}
            disabled={!isPro}
            className="mt-0.5 h-5 w-5 rounded border-slate-300 accent-slate-950"
          />
          <span>
            <span className="block text-sm font-semibold text-slate-950">
{t("settings.rsvp.reasonRequired")} {!isPro ? " · 🔒 PRO" : ""}
            </span>
            <span className="mt-1 block text-sm leading-6 text-slate-600">
              {t("settings.rsvp.reasonHint")}
            </span>
          </span>
        </label>

        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          {t("settings.rsvp.save")}
        </button>
      </form>
    </div>
  );
}

function HomeFeedSettingsCard({
  enabled,
  saved,
  error,
  locale,
}: {
  enabled: boolean;
  saved: boolean;
  error: string;
  locale: AppLocale;
}) {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <div className="space-y-4">
      {saved ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {t("settings.home.saved")}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {t("settings.home.error")}
        </div>
      ) : null}

      <form method="post" action="/api/admin/settings" className="space-y-4">
        <input type="hidden" name="redirect_to" value="/admin/settings" />
        <input type="hidden" name="settings_scope" value="home" />

        <label className="flex cursor-pointer items-start gap-3 rounded-[20px] border border-black/10 bg-neutral-50 p-4">
          <input
            type="checkbox"
            name="home_team_feed_enabled"
            defaultChecked={enabled}
            className="mt-0.5 h-5 w-5 rounded border-slate-300 accent-slate-950"
          />
          <span>
            <span className="block text-sm font-semibold text-slate-950">
              {t("settings.home.feedLabel")}
            </span>
            <span className="mt-1 block text-sm leading-6 text-slate-600">
              {t("settings.home.feedHint")}
            </span>
          </span>
        </label>

        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          {t("settings.home.save")}
        </button>
      </form>
    </div>
  );
}

function SettingsShell({
  title,
  description,
  children,
  initiallyOpen = false,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  initiallyOpen?: boolean;
}) {
  return (
    <details open={initiallyOpen} className="group rounded-[24px] border border-black/10 bg-white shadow-sm">
      <summary className="list-none cursor-pointer px-5 py-4 [&::-webkit-details-marker]:hidden">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-slate-950">
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{description}</p>
          </div>

          <div className="mt-0.5 shrink-0 rounded-full border border-black/10 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-500 transition group-open:rotate-180">
            ⌄
          </div>
        </div>
      </summary>

      <div className="border-t border-black/10 px-5 py-5">{children}</div>
    </details>
  );
}

export default async function AdminSettingsPage({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams;
  const { locale, t } = await getServerI18n();
  const { clubId, membership, isPowerUser } = await requireClub();

  const hasAdminAccess = canManageClub({
    isPowerUser,
    role: membership.role,
  });

  if (!hasAdminAccess) {
    redirect("/admin");
  }

  const duesOrg = await getDuesOrganizationMode();
  const duesDb = createAdminClient();
  const {data:existingDuesBatches,error:duesBatchesError}=duesOrg.hasParent&&duesOrg.parentId
    ?await duesDb.from("membership_dues_batches").select("id,title,amount_cents,due_date,created_at").eq("scope_type","parent").eq("scope_id",duesOrg.parentId).order("created_at",{ascending:false}).limit(30)
    :{data:[],error:null};
  if(duesBatchesError)throw new Error("Vorhandene Jahresbeiträge konnten nicht geladen werden.");
  const supabase = await createClient();

  const [{ data: settingsData }, { data: categoriesData }, billingAccess, { data: protectedCandidates }] = await Promise.all([
    supabase
      .from("club_settings")
      .select("default_locale, use_strength, use_categories, rsvp_deadline_minutes_before, require_rsvp_reason_on_absence, home_team_feed_enabled, protected_player_id")
      .eq("club_id", clubId)
      .maybeSingle(),
    supabase
      .from("club_categories")
      .select("id, key, label, sort_order, is_active, is_strong")
      .eq("club_id", clubId)
      .order("sort_order", { ascending: true }),
    getClubBillingAccess(supabase, clubId),
    supabase.from("players").select("id,name,first_name,last_name").eq("club_id", clubId).eq("is_active", true).neq("roster_role", "staff").order("name"),
  ]);

  const settings = (settingsData as ClubSettingsRow | null) ?? null;
  const categories = categoriesData ?? [];

  const clubSaved =
    resolvedSearchParams?.club_saved === "1" ||
    resolvedSearchParams?.saved === "1";
  const clubError =
    resolvedSearchParams?.club_error ?? resolvedSearchParams?.error ?? "";

  const seasonMessage =
    resolvedSearchParams?.season_message ?? resolvedSearchParams?.message ?? "";
  const seasonError =
    resolvedSearchParams?.season_error ?? resolvedSearchParams?.error ?? "";

  const { data: { user: checklistUser } } = await supabase.auth.getUser();

  return (
    <main className="min-h-screen bg-neutral-100">
      <WizardReturn />
      <section className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6">
        <SetupChecklistVisibility storageKey={`strikr:setup-checklist:${clubId}:${checklistUser?.id ?? "unknown"}`} />
        <div className="flex items-center">
          <Link
            href="/admin"
            className="inline-flex items-center justify-center rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:border-slate-900/20"
          >
            ← {t("settings.page.backAdmin")}
          </Link>
        </div>

        <div className="rounded-[24px] border border-black/10 bg-white px-5 py-5 shadow-sm">
          <h1 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">
            {t("settings.page.title")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            {t("settings.page.description")}
          </p>

          {isPowerUser ? (
            <div className="mt-4 inline-flex rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-900">
              {t("settings.page.powerUser")}
            </div>
          ) : null}
        </div>

        <SettingsShell title={t("settings.section.club")} description={t("settings.section.clubHint")}>
          <ClubSettingsCard saved={clubSaved} error={clubError} />
        </SettingsShell>

        {(isParentClubPilot(clubId) || isPowerUser || duesOrg.hasParent) ? (
          <SettingsShell initiallyOpen={duesOrg.hasParent && (duesOrg.canConfigure || isPowerUser)} title={locale === "en" ? "Parent club & teams" : "Dachverein & Mannschaften"}
            description={locale === "en"
              ? "Parent-club structure, teams and membership-fee administration."
              : "Dachverein, Mannschaften und Mitgliedsbeiträge gemeinsam verwalten."}>
            <Link href="/admin/organization" prefetch={false} className="inline-flex rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-900">
              Dachverein verwalten →
            </Link>
            {duesOrg.hasParent ? <div id="mitgliedsbeitraege" className="mt-4 rounded-2xl border-2 border-sky-300 bg-sky-50/40 p-4">
              <h3 className="text-lg font-black text-slate-950">Mitgliedsbeiträge verwalten</h3>
              <p className="mt-1 text-sm text-slate-600">Dachverein: <strong>{duesOrg.parentName}</strong></p>
              <p className="mt-1 text-sm text-slate-600">Wer verwaltet die Mitgliedsbeiträge für die Mannschaften?</p>
              {duesOrg.canConfigure ? <form action={saveParentDuesModeAction} className="mt-4 space-y-3">
                <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
                  <input type="radio" name="management_mode" value="team" defaultChecked={duesOrg.mode==="team"} className="mt-1"/>
                  <span><b className="block text-sm text-slate-950">Jede Mannschaft selbst</b><span className="text-xs text-slate-500">AH und WF führen getrennte Beitragslisten.</span></span>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
                  <input type="radio" name="management_mode" value="central" defaultChecked={duesOrg.mode==="central"} className="mt-1"/>
                  <span><b className="block text-sm text-slate-950">Zentral über den Dachverein</b><span className="text-xs text-slate-500">Eine gemeinsame Beitragsverwaltung für alle verbundenen Mannschaften.</span></span>
                </label>
                <button type="submit" className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Verwaltungsart speichern</button>
              </form> : <p className="mt-3 text-sm text-amber-900">Nur Dachvereins-Admins oder Power User können diese Einstellung ändern.</p>}
              {duesOrg.mode==="central" ? <section className="mt-5 border-t border-sky-200 pt-4">
                <h4 className="text-base font-black text-slate-950">Jahresbeitrag festlegen</h4>
                <p className="mt-1 text-sm text-slate-600">Für alle Mitglieder im Dachverein. Ein registriertes Mitglied in mehreren Mannschaften wird nur einmal berechnet.</p>
                {existingDuesBatches && existingDuesBatches.length>0?<div className="mt-3 space-y-2">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-500">Bereits angelegte Beiträge</p>
                  {existingDuesBatches.map(b=><Link key={b.id} href={`/mannschaftskasse/beitraege?scope=parent&batch=${b.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm">
                    <span><span className="block font-bold text-slate-900">{b.title}</span><span className="block text-xs text-slate-500">{b.due_date?"Fällig: "+b.due_date:"Keine Fälligkeit angegeben"}</span></span>
                    <span className="font-black text-slate-950">{formatCents(b.amount_cents)}</span>
                  </Link>)}
                </div>:<p className="mt-3 text-sm text-slate-500">Noch kein Jahresbeitrag angelegt.</p>}
                {duesOrg.canConfigure?<details className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                  <summary className="cursor-pointer font-black text-slate-950">+ Neuen Jahresbeitrag anlegen</summary>
                  <form action={createDuesBatchAction} className="mt-4 space-y-3">
                    <input type="hidden" name="scope" value="parent"/>
                    <label className="block text-sm font-bold text-slate-900">Beitragsjahr / Bezeichnung
                      <input name="title" required maxLength={120} placeholder="z. B. Mitgliedsbeitrag 2027" className="mt-1 block w-full rounded-xl border border-slate-300 p-3" />
                    </label>
                    <label className="block text-sm font-bold text-slate-900">Jahresbeitrag pro Mitglied (€)
                      <input name="amount" required inputMode="decimal" placeholder="z. B. 30,00" className="mt-1 block w-full rounded-xl border border-slate-300 p-3" />
                    </label>
                    <label className="block text-sm font-bold text-slate-900">Fällig bis (optional)
                      <input type="date" name="due_date" className="mt-1 block w-full rounded-xl border border-slate-300 p-3" />
                    </label>
                    <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-950">Achtung: Speichern erstellt sofort echte offene Beitragsforderungen für alle aktuell aktiven Mitglieder des Dachvereins.</p>
                    <button className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Jahresbeitrag festlegen & Mitgliederliste öffnen</button>
                  </form>
                </details>:null}
                <Link href="/mannschaftskasse/beitraege?scope=parent" className="mt-4 inline-flex text-sm font-bold text-sky-800">Gesamte Beitragsliste und Zahlungsstatus ansehen →</Link>
              </section>:<p className="mt-4 rounded-xl bg-white p-3 text-sm text-slate-600">Aktuell verwaltet jede Mannschaft ihren Jahresbeitrag selbst. Für einen gemeinsamen Jahresbeitrag zuerst „Zentral über den Dachverein“ wählen und speichern.</p>}
              <p className="mt-3 text-[11px] text-slate-500">Ansicht: Mitgliedsbeiträge 30.11.2026 · {isPowerUser?"Power User":"Admin"}</p>
            </div> : <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Für das ausgewählte Team ist kein Dachverein verknüpft. Wähle den Dachverein oder eine zugeordnete Mannschaft aus.</p>}
          </SettingsShell>
        ) : null}

        <SettingsShell
          title={t("settings.language.title")}
          description={t("settings.language.description")}
        >
          <LanguageSettingsCard
            value={settings?.default_locale ?? "auto"}
            saved={clubSaved}
            error={clubError}
            locale={locale}
          />
        </SettingsShell>

        <SettingsShell title={t("settings.section.home")} description={t("settings.section.homeHint")}>
          <HomeFeedSettingsCard
            enabled={settings?.home_team_feed_enabled === true}
            saved={clubSaved}
            error={clubError}
            locale={locale}
          />
        </SettingsShell>

        <SettingsShell title={t("settings.section.seasons")} description={t("settings.section.seasonsHint")}>
          <SeasonSettingsCard message={seasonMessage} error={seasonError} />
        </SettingsShell>

        <SettingsShell title={t("settings.section.categories")} description={t("settings.section.categoriesHint")}>
          <CategorySettingsSection
            categories={categories}
            useCategories={settings?.use_categories ?? false}
            isPro={billingAccess.isPro}
          />
        </SettingsShell>

        <SettingsShell title={t("settings.section.generator")} description={t("settings.section.generatorHint")}>
          <TeamGeneratorSettingsCard
            useStrength={settings?.use_strength ?? false}
            useCategories={settings?.use_categories ?? false}
          />
        </SettingsShell>

        <SettingsShell title="Unterzahl-Schutz" description="Optional: Ein Spieler soll bei ungerader Teilnehmerzahl im größeren Team spielen.">
          <form method="post" action="/api/admin/settings" className="space-y-3">
            <input type="hidden" name="redirect_to" value="/admin/settings" />
            <input type="hidden" name="settings_scope" value="protected_player" />
            <label htmlFor="protected_player_id" className="block text-sm font-semibold text-slate-900">Spieler auswählen</label>
            <select id="protected_player_id" name="protected_player_id" defaultValue={settings?.protected_player_id ?? ""} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3">
              <option value="">Kein Unterzahl-Schutz</option>
              {(protectedCandidates ?? []).map(player => (
                <option key={player.id} value={player.id}>{[player.first_name, player.last_name].filter(Boolean).join(" ") || player.name || `Spieler #${player.id}`}</option>
              ))}
            </select>
            <p className="text-sm text-slate-600">Nur bei ungerader Anzahl und Anwesenheit des Spielers. Die Mannschaftsstärken werden weiterhin möglichst fair verteilt. Manuelle Änderungen bleiben möglich.</p>
            <button type="submit" className="rounded-xl bg-slate-950 px-4 py-2.5 font-semibold text-white">Speichern</button>
          </form>
        </SettingsShell>

        <SettingsShell title={t("settings.section.rsvp")} description={t("settings.section.rsvpHint")}>
          <RsvpSettingsCard
            value={settings?.rsvp_deadline_minutes_before ?? FREE_RSVP_DEADLINE_MINUTES}
            requireReason={settings?.require_rsvp_reason_on_absence === true}
            saved={clubSaved}
            error={clubError}
            locale={locale}
            isPro={billingAccess.isPro}
          />
        </SettingsShell>

      </section>
    </main>
  );
}
