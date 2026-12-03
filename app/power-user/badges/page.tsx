import Link from "next/link";
import { EyeOff, Layers3, Sparkles, Trophy } from "lucide-react";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";
import SeasonBadgeDesignPreview, { SeasonBadgeDesign } from "@/components/badges/SeasonBadgeDesignPreview";
import { requirePowerUser } from "@/lib/auth/power-user";
import { ALL_BADGE_DEFINITIONS, getLocalizedBadgeDefinition } from "@/lib/badges/catalog";
import { getServerI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/messages";
import { getBadgeVisualMeta } from "@/lib/badges/visual-catalog";
import { getAttendanceBadgeArtwork } from "@/lib/badges/attendance-artwork";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSeasonYearLabel } from "@/lib/seasons/year-label";

export const dynamic = "force-dynamic";

type BadgeSectionKey =
  | "career-appearances"
  | "career-wins"
  | "attendance"
  | "wins"
  | "losses"
  | "special";

type Translate = (key: MessageKey, params?: Record<string, string | number | null | undefined>) => string;

function getSections(t: Translate) {
  return [
    { key: "career-appearances" as const, title: t("power.badges.section.careerAppearances.title"), eyebrow: t("power.badges.section.careerAppearances.eyebrow"), description: t("power.badges.section.careerAppearances.description") },
    { key: "career-wins" as const, title: t("power.badges.section.careerWins.title"), eyebrow: t("power.badges.section.careerWins.eyebrow"), description: t("power.badges.section.careerWins.description") },
    { key: "attendance" as const, title: t("power.badges.section.attendance.title"), eyebrow: t("power.badges.section.attendance.eyebrow"), description: t("power.badges.section.attendance.description") },
    { key: "wins" as const, title: t("power.badges.section.wins.title"), eyebrow: t("power.badges.section.wins.eyebrow"), description: t("power.badges.section.wins.description") },
    { key: "losses" as const, title: t("power.badges.section.losses.title"), eyebrow: t("power.badges.section.losses.eyebrow"), description: t("power.badges.section.losses.description") },
    { key: "special" as const, title: t("power.badges.section.special.title"), eyebrow: t("power.badges.section.special.eyebrow"), description: t("power.badges.section.special.description") },
  ];
}

function getBadgeSectionKey(badgeKey: string): BadgeSectionKey {
  if (badgeKey.startsWith("career_appearances_")) return "career-appearances";
  if (badgeKey.startsWith("career_wins_")) return "career-wins";
  if (badgeKey === "season_kickoff" || badgeKey.startsWith("attendance_streak_")) return "attendance";
  if (badgeKey.startsWith("win_streak_")) return "wins";
  if (badgeKey.startsWith("loss_streak_")) return "losses";
  return "special";
}

export default async function PowerUserBadgesPage() {
  const ctx = await requirePowerUser();
  const { locale, t } = await getServerI18n();
  const admin = createAdminClient();
  const activeClubId = ctx.activeClubId;
  const [{ data: activeClub }, { data: badgeSettings }] = activeClubId
    ? await Promise.all([
        admin.from("clubs").select("display_name,name").eq("id", activeClubId).maybeSingle<{ display_name: string | null; name: string | null }>(),
        admin.from("club_settings").select("awards_started_at").eq("club_id", activeClubId).maybeSingle<{ awards_started_at: string | null }>(),
      ])
    : [{ data: null }, { data: null }];
  const activeClubName = activeClub?.display_name?.trim() || activeClub?.name?.trim() || "Aktiver Club";
  const { data: currentSeasons } = activeClubId ? await admin.from("seasons").select("start_date,end_date").eq("club_id", activeClubId).order("start_date", { ascending: false }).limit(1) : { data: null };
  const seasonYear = getSeasonYearLabel(currentSeasons?.[0]?.start_date ?? null, currentSeasons?.[0]?.end_date ?? null);
  const sections = getSections(t);

  const badges = ALL_BADGE_DEFINITIONS.map((badge) => ({
    ...(getLocalizedBadgeDefinition(badge.key, locale) ?? badge),
    sectionKey: getBadgeSectionKey(badge.key),
    visual: getBadgeVisualMeta(badge.key),
    artwork: getAttendanceBadgeArtwork(badge.key),
  }));

  return (
    <main className="min-h-screen bg-neutral-100">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8">
        <div>
          <Link href="/power-user" className="inline-flex items-center justify-center rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:border-slate-900/20">
            ← {t("power.backDashboard")}
          </Link>
        </div>

        <section className="overflow-hidden rounded-[32px] bg-slate-950 p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Power User · Hall of Fame · Designvorschau</div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{t("power.badgeCatalog")}</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">Alle Badges auf einen Blick. Teilnahme & Disziplin zeigt die freigegebenen 3D-Motive; weitere Saisonmotive sind noch Entwürfe. Freischaltungen und Bildkarten können ohne echte Vergabe simuliert werden.</p>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 sm:px-4"><div className="text-2xl font-black">{badges.length}</div><div className="text-[10px] text-slate-400 sm:text-xs">Badges</div></div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 sm:px-4"><div className="text-2xl font-black">{sections.length}</div><div className="text-[10px] text-slate-400 sm:text-xs">{t("power.badges.sections")}</div></div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 sm:px-4"><div className="text-2xl font-black">{badges.filter((badge) => badge.visual.secret).length}</div><div className="text-[10px] text-slate-400 sm:text-xs">Secret</div></div>
            </div>
          </div>
        </section>

        <section className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
            Badge-Zählung · interner Startpunkt
          </div>
          {activeClubId ? (
            <>
              <div className="mt-2 text-lg font-black text-slate-950">{activeClubName}</div>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Legt fest, ab welchem Datum neue Badge-Freischaltungen gezählt werden. Nur Power User.
              </p>
              <form method="post" action="/api/admin/settings" className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                <input type="hidden" name="redirect_to" value="/power-user/badges" />
                <label className="flex-1 text-sm font-bold text-slate-800">
                  Startdatum
                  <input
                    type="date"
                    name="awards_started_at"
                    defaultValue={badgeSettings?.awards_started_at ?? ""}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  />
                </label>
                <button className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-black text-white">
                  Speichern
                </button>
                {badgeSettings?.awards_started_at ? (
                  <button
                    name="awards_started_at"
                    value=""
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700"
                  >
                    Zurücksetzen
                  </button>
                ) : null}
              </form>
            </>
          ) : (
            <div className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
              Erst einen Club im Power-User-Kontext auswählen.
            </div>
          )}
        </section>

        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-2 font-semibold text-slate-950"><Trophy className="h-4 w-4" /> {t("power.badges.difficulty")}</div><p className="mt-2 text-sm leading-5 text-slate-600">{t("power.badges.difficultyDesc")}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-2 font-semibold text-slate-950"><Layers3 className="h-4 w-4" /> {t("power.badges.motif")}</div><p className="mt-2 text-sm leading-5 text-slate-600">{t("power.badges.motifDesc")}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-2 font-semibold text-slate-950"><Sparkles className="h-4 w-4" /> {t("power.badges.center")}</div><p className="mt-2 text-sm leading-5 text-slate-600">{t("power.badges.centerDesc")}</p></div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm"><div className="flex items-center gap-2 font-semibold text-amber-950"><EyeOff className="h-4 w-4" /> Secret</div><p className="mt-2 text-sm leading-5 text-amber-800">{t("power.badges.secretDesc")}</p></div>
        </section>

        <nav className="sticky top-[calc(3.5rem+env(safe-area-inset-top)+8px)] z-20 -mx-1 flex gap-2 overflow-x-auto bg-neutral-100/95 px-1 py-2 backdrop-blur sm:top-[calc(4.5rem+env(safe-area-inset-top)+8px)]">
          {sections.map((section) => {
            const count = badges.filter((badge) => badge.sectionKey === section.key).length;
            return <a key={section.key} href={`#${section.key}`} className="whitespace-nowrap rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm">{section.title} · {count}</a>;
          })}
        </nav>

        {sections.map((section) => {
          const sectionBadges = badges.filter((badge) => badge.sectionKey === section.key);
          return (
            <section id={section.key} key={section.key} className="scroll-mt-28 overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 px-5 py-5 text-white sm:px-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-[0.2em] text-white/45">{section.eyebrow}</div>
                    <h2 className="mt-1 text-2xl font-black tracking-tight">{section.title}</h2>
                    <p className="mt-1 max-w-3xl text-sm leading-5 text-white/60">{section.description}</p>
                  </div>
                  <div className="shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-black text-white/70">{sectionBadges.length} Badges</div>
                </div>
              </div>

              <div className="relative grid gap-3 bg-slate-950 p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
                {sectionBadges.map((badge) => (
                  <article key={badge.key} className="relative overflow-hidden rounded-[24px] border border-white/10 bg-white/[0.055] p-4 text-white transition">
                    {badge.artwork ? <div className="overflow-hidden rounded-2xl border border-white/10 bg-black"><img src={badge.artwork.poster} alt={`${badge.title} · ${badge.visual.tierLabel}`} width={1254} height={1254} loading="lazy" className="aspect-square w-full object-contain"/><div className="px-3 py-2 text-center text-xs font-bold text-white/70">{seasonYear ? `Saison ${seasonYear}` : badge.description}</div></div> : <div className="flex items-center gap-3">
                      <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center">
                        <div className="absolute inset-1 rounded-[24px] bg-white/[0.04] blur-lg" />
                        {badge.scope==="season"?<SeasonBadgeDesign badgeKey={badge.key} seasonYear={seasonYear} size={76}/>:<AchievementBadgeVisual badgeKey={badge.key} size="xl"/>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-black tracking-tight sm:text-base">{badge.title}</h3>
                          {badge.visual.secret ? <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.1em] text-slate-950">Secret</span> : null}
                        </div>
                        <p className="mt-1 text-xs font-medium leading-5 text-white/60">{badge.description}</p><p className="mt-2 text-[10px] font-semibold text-cyan-200/80">{badge.visual.tierLabel} · {badge.visual.motifLabel}</p>
                        <div className="mt-2 text-[9px] font-black uppercase tracking-[0.16em] text-white/35">{badge.scope === "career" ? t("power.badges.career") : t("power.badges.seasonSeries")}</div>
                      </div>
                    </div>}
                    <SeasonBadgeDesignPreview badgeKey={badge.key} seasonYear={seasonYear} clubName={activeClubName}/>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </section>
    </main>
  );
}
