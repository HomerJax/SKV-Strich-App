import LandingTeamTryout from "@/components/marketing/LandingTeamTryout";
import NativeAppEntryRedirect from "@/components/native/NativeAppEntryRedirect";
import LandingPageTracker from "@/components/analytics/LandingPageTracker";
import ThatsStrikrSection from "@/components/marketing/ThatsStrikrSection";
import RecoveryLandingRedirect from "@/components/auth/RecoveryLandingRedirect";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { getServerI18n } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FREE_HIGHLIGHTS, PRO_HIGHLIGHTS } from "@/lib/billing/product-matrix";
import { INTRO_PRICING, getAnnualSavingsPercent } from "@/lib/billing/pricing";
import { isProTrialEnabled } from "@/lib/billing/pro-trial";
import {
  ArrowRight,
  Wallet,
  Beer,
  CircleDot,
  Camera,
  ChartColumn,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getServerI18n();
  const isEnglish = locale === "en";
  const title = isEnglish
    ? "strikr – Team management, training & your own league"
    : "strikr – Training organisieren, faire Teams & Mannschaftskasse";
  const description = isEnglish
    ? "Organize training, build balanced teams, play your own league and celebrate your highlights. More than team management — for recreational teams across sports."
    : "Organisiert euer Training. Spielt eure eigene Liga. Feiert eure Highlights. Mehr als nur Mannschaftsorganisation – für Freizeitteams jeder Sportart.";
  return {
    title,
    description,
    alternates: {
      canonical: isEnglish ? "/en" : "/",
      languages: { "de-DE": "/", en: "/en", "x-default": "/" },
    },
    openGraph: { type: "website", siteName: "strikr", title, description, url: isEnglish ? "/en" : "/" },
    twitter: { card: "summary", title, description },
  };
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

const APP_STORE_URL = "https://apps.apple.com/de/app/strikr-team-training/id6789918875";
const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=team.strikr.app";

const flowSteps = [
  {
    number: "01",
    title: "Wer ist dabei?",
    text: "Zusagen und Anwesenheit direkt im Team statt zwischen Chat-Nachrichten.",
    icon: Users,
  },
  {
    number: "02",
    title: "Faire Teams",
    text: "Aus eurer Gruppe möglichst ausgeglichene Teams erstellen und loslegen.",
    icon: Sparkles,
  },
  {
    number: "03",
    title: "Spielen & Ergebnis",
    text: "Gemeinsam spielen, Ergebnis speichern und eure Einheit festhalten.",
    icon: Camera,
  },
  {
    number: "04",
    title: "Alles zählt weiter",
    text: "Tabelle, persönliche Stats, Vergleiche und Trophäen entwickeln sich automatisch weiter.",
    icon: Trophy,
  },
];

const featureNavigation = [
  { href: "#feature-organisation", number: "01", title: "Organisation", hint: "Zusagen & Trainingsplanung", icon: Users },
  { href: "#feature-fair", number: "02", title: "Faire Teams", hint: "Ausgeglichen statt diskutieren", icon: Sparkles },
  { href: "#feature-stats", number: "03", title: "Stats & Badges", hint: "Jedes Training zählt weiter", icon: ChartColumn },
  { href: "#third-half", number: "04", title: "Mehr entdecken", hint: "Kasse, Glücksrad & Saison", icon: Trophy },
];

const gameBlocks = [
  {
    eyebrow: "DEINE KARRIERE",
    title: "Persönliche Stats, die bleiben.",
    text: "Einsätze, Siege, Serien und Karrierewerte machen aus einzelnen Trainings eine Geschichte.",
    icon: ChartColumn,
  },
  {
    eyebrow: "TROPHÄEN",
    title: "Verdienen statt nur teilnehmen.",
    text: "Erfolge und Badges geben Spielern Ziele, Fortschritt und kleine Momente zum Feiern.",
    icon: Trophy,
  },
  {
    eyebrow: "TEAM TALK",
    title: "Mehr Gesprächsstoff im Team.",
    text: "Wer führt? Wer hat die Serie? Wer gewinnt mit wem? Genau daraus entstehen Rivalität, Spaß und Team-Dynamik.",
    icon: Users,
  },
];

function StoreButtons({ isEnglish, hero = false }: { isEnglish: boolean; hero?: boolean }) {
  return (
    <div className="mx-auto grid w-full max-w-[360px] grid-cols-2 items-center justify-center gap-2 sm:gap-3">
      <a
        href={APP_STORE_URL}
        target="_blank"
        rel="noreferrer"
        data-analytics-event={hero ? "landing_hero_app_store_click" : "landing_app_store_click"}
        aria-label={isEnglish ? "Download strikr on the App Store" : "strikr im App Store laden"}
        className="flex h-14 min-w-0 items-center justify-center rounded-lg border border-white/15 bg-black transition hover:border-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-300"
      >
        <img
          src={`https://tools.applemediaservices.com/api/badges/download-on-the-app-store/black/${isEnglish ? "en-us" : "de-de"}?size=250x83`}
          alt={isEnglish ? "Download on the App Store" : "Im App Store laden"}
          className="h-auto max-h-11 w-full max-w-[140px] object-contain px-1"
          width={150} height={50}
        />
      </a>
      <a
        href={PLAY_STORE_URL}
        target="_blank"
        rel="noreferrer"
        data-analytics-event={hero ? "landing_hero_play_store_click" : "landing_play_store_click"}
        aria-label={isEnglish ? "Get strikr on Google Play" : "strikr bei Google Play laden"}
        className="flex h-14 min-w-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-black transition hover:border-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-300"
      >
        <img
          src={`https://play.google.com/intl/en_us/badges/static/images/badges/${isEnglish ? "en" : "de"}_badge_web_generic.png`}
          alt={isEnglish ? "Get it on Google Play" : "Jetzt bei Google Play"}
          className="h-auto max-h-14 w-full max-w-[160px] object-contain"
          width={168} height={56}
        />
      </a>
    </div>
  );
}

function ProductStage({ isEnglish }: { isEnglish: boolean }) {
  return (
    <div className="relative mx-auto mt-4 max-w-5xl">
      <div className="pointer-events-none absolute -left-16 top-12 h-64 w-64 rounded-full bg-cyan-400/25 blur-3xl strikr-glow" />
      <div className="pointer-events-none absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-violet-500/30 blur-3xl strikr-glow strikr-delay" />

      <div className="relative overflow-hidden rounded-[34px] border border-white/10 bg-white/[0.055] p-3 shadow-[0_35px_120px_rgba(0,0,0,0.48)] backdrop-blur-xl sm:p-5">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent" />
        <div className="grid gap-3 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="rounded-[27px] border border-white/10 bg-[#080d16]/95 p-5 text-left sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">
                  {isEnglish ? "Example · Thursday" : "Beispiel · Donnerstag"}
                </div>
                <div className="mt-1 text-xl font-black tracking-tight text-white">
                  {isEnglish ? "Training · 6 players" : "Training · 6 Spieler"}
                </div>
              </div>
              <div className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-[10px] font-black text-emerald-200">
                {isEnglish ? "READY" : "BEREIT"}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3">
              <div className="rounded-[18px] border border-cyan-300/15 bg-cyan-300/[0.06] p-3 sm:p-4">
                <div className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-200/80">
                  Team A
                </div>
                <div className="mt-3 space-y-2 text-sm font-bold text-white/90">
                  <div className="flex justify-between"><span>Alex</span><span className="text-white/35">8.2</span></div>
                  <div className="flex justify-between"><span>Chris</span><span className="text-white/35">7.4</span></div>
                  <div className="flex justify-between"><span>Marco</span><span className="text-white/35">6.8</span></div>
                </div>
              </div>
              <div className="rounded-[18px] border border-violet-300/15 bg-violet-300/[0.06] p-3 sm:p-4">
                <div className="text-[10px] font-black uppercase tracking-[0.18em] text-violet-200/80">
                  Team B
                </div>
                <div className="mt-3 space-y-2 text-sm font-bold text-white/90">
                  <div className="flex justify-between"><span>Daniel</span><span className="text-white/35">8.0</span></div>
                  <div className="flex justify-between"><span>Flo</span><span className="text-white/35">7.5</span></div>
                  <div className="flex justify-between"><span>Ben</span><span className="text-white/35">6.9</span></div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div className="rounded-full bg-white px-3 py-1.5 text-[11px] font-black text-black">
                {isEnglish ? "Balanced teams created" : "Faire Teams erstellt"}
              </div>
              <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-white/60">
                {isEnglish ? "Let’s play →" : "Los geht&apos;s →"}
              </div>
            </div>
          </div>

          <div className="grid gap-3">
            <div className="relative overflow-hidden rounded-[27px] border border-white/10 bg-gradient-to-br from-[#0b111c] to-[#111827] p-5 text-left">
              <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-cyan-400/25 blur-2xl" />
              <div className="relative text-[10px] font-black uppercase tracking-[0.18em] text-white/40">
                {isEnglish ? "Result saved" : "Ergebnis gespeichert"}
              </div>
              <div className="relative mt-2 flex items-end justify-between gap-4">
                <div className="text-5xl font-black tracking-[-0.08em] text-white">5:3</div>
                <div className="rounded-full bg-cyan-300 px-3 py-1 text-[10px] font-black text-slate-950">
                  {isEnglish ? "+1 WIN" : "+1 SIEG"}
                </div>
              </div>
              <div className="relative mt-4 text-xs font-semibold text-white/55">
                {isEnglish ? "Standings and stats updated" : "Tabelle & Stats aktualisiert"}
              </div>
            </div>

            <div className="grid grid-cols-[0.9fr_1.1fr] gap-3">
              <div className="strikr-float relative overflow-hidden rounded-[24px] border border-amber-300/20 bg-gradient-to-br from-amber-300/10 to-orange-500/5 p-3 text-center">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_15%,rgba(251,191,36,0.18),transparent_48%)]" />
                <Image
                  src="/awards/season-podium-1.png"
                  alt={isEnglish ? "Gold trophy" : "Gold Trophäe"}
                  width={170}
                  height={170}
                  className="relative mx-auto h-24 w-24 object-contain sm:h-28 sm:w-28"
                />
                <div className="relative -mt-1 text-[10px] font-black uppercase tracking-[0.16em] text-amber-200">
                  {isEnglish ? "Season award" : "Saisonpokal"}
                </div>
              </div>

              <div className="rounded-[24px] border border-white/10 bg-white/[0.055] p-4 text-left">
                <div className="text-[10px] font-black uppercase tracking-[0.16em] text-violet-200/70">
                  {isEnglish ? "Career" : "Karriere"}
                </div>
                <div className="mt-2 text-2xl font-black text-white">67%</div>
                <div className="text-xs font-semibold text-white/45">{isEnglish ? "Win rate" : "Siegquote"}</div>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400" />
                </div>
                <div className="mt-2 text-[10px] font-bold text-white/45">{isEnglish ? "12 wins · 18 appearances" : "12 Siege · 18 Einsätze"}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await getServerI18n();
  const isEnglish = locale === "en";
  const trialEnabled = isProTrialEnabled();
  const localizedFlowSteps = isEnglish ? [
    { number: "01", title: "Who’s in?", text: "Collect attendance with your team instead of chasing chat messages.", icon: Users },
    { number: "02", title: "Balanced teams", text: "Build balanced sides from your group and get straight to playing.", icon: Sparkles },
    { number: "03", title: "Play and record", text: "Play together, save the score and keep a record of each session.", icon: Camera },
    { number: "04", title: "Keep the story going", text: "Tables, player stats, comparisons and trophies grow with every game.", icon: Trophy },
  ] : flowSteps;
  const localizedFeatureNavigation = isEnglish ? [
    { href: "#feature-organisation", number: "01", title: "Organization", hint: "Attendance and planning", icon: Users },
    { href: "#feature-fair", number: "02", title: "Balanced teams", hint: "Fair sides, less debate", icon: Sparkles },
    { href: "#feature-stats", number: "03", title: "Stats and badges", hint: "Every session counts", icon: ChartColumn },
    { href: "#third-half", number: "04", title: "Explore more", hint: "Cashbox, fun wheel and season", icon: Trophy },
  ] : featureNavigation;
  const localizedGameBlocks = isEnglish ? [
    { eyebrow: "YOUR CAREER", title: "Stats that stay with you.", text: "Appearances, wins, streaks and career stats turn each session into part of your story.", icon: ChartColumn },
    { eyebrow: "TROPHIES", title: "Earn them as you play.", text: "Achievements and badges give players goals, progress and moments to celebrate.", icon: Trophy },
    { eyebrow: "TEAM TALK", title: "More to talk about.", text: "Who’s leading? Who’s on a streak? Friendly rivalries make every game more fun.", icon: Users },
  ] : gameBlocks;
  const freeHighlights = isEnglish ? [
    "Up to 25 registered players", "Attendance, balanced teams and one game per session",
    "Current season, standings and essential stats", "Results, winner photos and share cards",
    "Team chat, push notifications and announcements", "Team cashbox, beer tabs and payments",
  ] : FREE_HIGHLIGHTS;
  const proHighlights = isEnglish ? [
    "More players, guests, categories and balanced groups", "Second game, tournaments and flexible RSVP deadlines",
    "Custom seasons, archive and career history", "Win rates, deeper stats, comparisons and career badges",
    "Advanced team and beer cashbox reports",
  ] : PRO_HIGHLIGHTS;
  const params = await searchParams;
  const campaign = new URLSearchParams();
  for (const key of ["utm_source","utm_medium","utm_campaign"] as const) {
    const value = params[key];
    if (typeof value === "string" && /^[a-zA-Z0-9._-]{1,120}$/.test(value)) campaign.set(key,value);
  }
  const demoHref = campaign.size ? `/demo?${campaign.toString()}` : "/demo";
  const signupParams = new URLSearchParams({ next: "/club-setup" });
  campaign.forEach((value, key) => signupParams.set(key, value));
  const signupHref = `/signup?${signupParams.toString()}`;
  const code = typeof params.code === "string" ? params.code : "";

  if (code) {
    redirect(
      `/auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent(
        "/login/reset-password",
      )}`,
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) redirect("/home");

  return (
    <main className="min-h-screen overflow-hidden bg-[#04070d] pb-20 text-white md:pb-0">
      <RecoveryLandingRedirect />
      <NativeAppEntryRedirect />
      <LandingPageTracker />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "strikr",
            url: isEnglish ? "https://www.strikr.team/en" : "https://www.strikr.team/",
            applicationCategory: "SportsApplication",
            operatingSystem: "Web, iOS, Android",
            inLanguage: isEnglish ? "en" : "de-DE",
            description: isEnglish
              ? "Organize training, create balanced teams, record results and follow stats — for recreational and amateur teams."
              : "Trainings organisieren, faire Teams bilden, Ergebnisse festhalten und Statistiken verfolgen – für Freizeit- und Amateurteams.",
          }).replace(/</g, "\\u003c"),
        }}
      />

      <style>{`
        @keyframes strikrGlow {
          0%, 100% { opacity: .55; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.1); }
        }
        @keyframes strikrFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        @keyframes strikrLogoPulse {
          0%, 100% { filter: drop-shadow(0 0 12px rgba(103,232,249,.12)); }
          50% { filter: drop-shadow(0 0 30px rgba(103,232,249,.28)); }
        }
        .strikr-glow { animation: strikrGlow 5.5s ease-in-out infinite; }
        .strikr-delay { animation-delay: -2.2s; }
        .strikr-float { animation: strikrFloat 4.8s ease-in-out infinite; }
        .strikr-logo-pulse { animation: strikrLogoPulse 4.8s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .strikr-glow, .strikr-float, .strikr-logo-pulse { animation: none; }
        }
      `}</style>

      <section className="relative border-b border-white/8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(34,211,238,0.16),transparent_23%),radial-gradient(circle_at_13%_24%,rgba(34,211,238,0.16),transparent_30%),radial-gradient(circle_at_86%_11%,rgba(124,58,237,0.24),transparent_32%),radial-gradient(circle_at_66%_64%,rgba(59,130,246,0.13),transparent_36%)]" />
        <div className="pointer-events-none absolute left-1/2 top-24 h-72 w-72 -translate-x-1/2 rounded-full bg-cyan-400/10 blur-[90px] strikr-glow" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[460px] bg-[linear-gradient(to_bottom,rgba(255,255,255,0.035),transparent)]" />

        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-5 sm:px-6 lg:px-8 lg:pb-24">
          <header className="flex items-center justify-between gap-3">
            <Link href={isEnglish ? "/en" : "/"} className="flex items-center gap-3">
              <Image
                src="/icon-light.png"
                alt="strikr"
                width={42}
                height={42}
                className="h-10 w-10 rounded-xl"
                priority
              />
              <div>
                <div className="text-lg font-black tracking-[-0.04em]">strikr</div>
                <div className="-mt-0.5 text-[9px] font-black uppercase tracking-[0.2em] text-white/38">
                  Training redefined.
                </div>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              <Link href={isEnglish ? "/" : "/en"} hrefLang={isEnglish ? "de-DE" : "en"} lang={isEnglish ? "de" : "en"} className="rounded-full border border-white/12 px-3 py-2 text-xs font-bold text-white/70 hover:text-white">{isEnglish ? "Deutsch" : "English"}</Link>
              <Link
                href="/login"
                data-analytics-event="landing_login_click"
                className="hidden rounded-full px-2 py-2 text-xs font-bold text-white/75 transition hover:text-white sm:inline-flex sm:px-4"
              >
                Login
              </Link>
              <Link
                href={demoHref}
                data-analytics-event="landing_demo_click"
                className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/8 px-4 py-2 text-xs font-black text-white backdrop-blur-md transition hover:bg-white/12"
              >
                {isEnglish ? "Live demo" : "Live-Demo"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </header>

          <div className="mx-auto mt-5 max-w-4xl text-center sm:mt-10 lg:mt-12">
            <div className="relative mx-auto mb-4 hidden h-20 w-20 items-center justify-center sm:flex sm:mb-5 sm:h-24 sm:w-24">
              <div className="pointer-events-none absolute inset-[-34px] rounded-full bg-cyan-400/25 blur-3xl strikr-glow" />
              <div className="pointer-events-none absolute inset-[-18px] rounded-full bg-violet-500/20 blur-2xl strikr-glow strikr-delay" />
              <div className="pointer-events-none absolute inset-0 rounded-[34px] border border-cyan-200/15 bg-gradient-to-br from-cyan-300/10 via-white/[0.035] to-violet-400/10 shadow-[0_0_70px_rgba(34,211,238,0.16)]" />
              <Image
                src="/icon-light.png"
                alt="strikr Logo"
                width={150}
                height={150}
                className="strikr-logo-pulse relative h-[72px] w-[72px] rounded-[20px] object-contain sm:h-24 sm:w-24 lg:h-28 lg:w-28"
                priority
              />
            </div>

            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-gradient-to-r from-cyan-300/[0.09] to-violet-400/[0.08] px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-cyan-100 shadow-[0_0_38px_rgba(34,211,238,0.13)]">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_16px_rgba(103,232,249,1)]" />
              {isEnglish ? "For amateur and recreational teams" : "Für AH-, Amateur- & Freizeitteams"}
            </div>

            <h1 className="mt-4 text-[2.7rem] font-black leading-[0.98] tracking-[-0.06em] text-white sm:mt-7 sm:text-7xl lg:text-[5.6rem]">
              {isEnglish ? "Your training." : "Euer Training."}
              <span className="block bg-gradient-to-r from-white via-cyan-200 to-violet-300 bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(103,232,249,0.12)]">
                {isEnglish ? "Your own league." : "Eure eigene Liga."}
              </span>
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-sm font-semibold leading-6 text-white/85 sm:mt-6 sm:text-lg">
              {isEnglish ? "Less admin. More competition. More team spirit." : "Weniger Organisation. Mehr Wettbewerb. Mehr Teamgefühl."}
            </p>
            <div className="mx-auto mt-4 grid max-w-lg grid-cols-2 gap-2 text-left sm:mt-6">
              {(isEnglish ? [
                { icon: Users, text: "Training & attendance" },
                { icon: Sparkles, text: "Balanced teams in one tap" },
                { icon: Trophy, text: "Your league & player stats" },
                { icon: Wallet, text: "Team cashbox & beer stats" },
              ] : [
                { icon: Users, text: "Training & Zusagen" },
                { icon: Sparkles, text: "Faire Teams per Klick" },
                { icon: Trophy, text: "Eigene Liga & Spielerstatistik" },
                { icon: Wallet, text: "Mannschaftskasse & Bierstatistik" },
              ]).map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2.5 text-xs font-semibold text-white/90 sm:px-4 sm:text-sm">
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-cyan-300" /><span>{text}</span>
                </div>
              ))}
            </div>
            <div id="download" data-landing-hero-start className="mx-auto mt-5 max-w-md scroll-mt-6">
              <a href={signupHref} data-start-team="hero" data-analytics-event="landing_hero_start_web_click"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-base font-black text-slate-950 shadow-[0_0_32px_rgba(103,232,249,0.2)] transition hover:bg-cyan-50">
                {isEnglish ? "Get started for free" : "Kostenlos loslegen"} <ArrowRight className="h-4 w-4" />
              </a>
              <p className="mt-2 text-xs font-semibold leading-5 text-white/75">
                {trialEnabled ? (isEnglish ? "28 days of PRO free · No card · No automatic subscription" : "28 Tage PRO kostenlos · Keine Kreditkarte · Kein automatisches Abo") : (isEnglish ? "Start with Free · No subscription required" : "Kostenlos starten · Kein Abo nötig")}
              </p>
              <div className="mt-3"><StoreButtons isEnglish={isEnglish} hero /></div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Link href="#try-teams" data-analytics-event="landing_hero_mini_generator_click" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-cyan-300/40 px-3 py-2 text-sm font-bold text-cyan-100 hover:bg-cyan-300/10">
                  {isEnglish ? "Try without sign-up" : "Ohne Anmeldung ausprobieren"} <ArrowRight className="h-3.5 w-3.5 shrink-0"/>
                </Link>
                <Link href={signupHref} data-analytics-event="landing_hero_signup_web_click" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 px-3 py-2 text-sm font-bold text-white/85 hover:bg-white/10">
                  {isEnglish ? "Start in browser" : "Team im Browser starten"}
                </Link>
              </div>
            </div>
            <p className="mt-4 text-xs font-bold text-white/65">{isEnglish ? "Built from real team training. Free to start." : "Aus dem echten Trainingsalltag entwickelt. Kostenlos starten."}</p>
            <a href="#pricing" data-analytics-event="landing_hero_pricing_click" className="mt-2 inline-flex text-xs font-semibold text-cyan-200 underline underline-offset-4">
              {isEnglish ? `PRO: ${INTRO_PRICING.yearly.label}/year for the whole team` : `PRO: ${INTRO_PRICING.yearly.label}/Jahr fürs ganze Team`}
            </a>
            <a href="#features" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-cyan-200/85 underline decoration-cyan-300/30 underline-offset-4 transition hover:text-white">
              {isEnglish ? "Explore all features ↓" : "Alle Funktionen entdecken ↓"}
            </a>
          </div>

          <LandingTeamTryout isEnglish={isEnglish} signupHref={signupHref} />
          <div className="mx-auto mt-8 max-w-2xl text-center">
            <h2 className="text-xl font-black tracking-tight sm:text-3xl">{isEnglish ? "One session. A whole season of memories." : "Ein Trainingskick. Eine ganze Saison voller Momente."}</h2>
            <p className="mt-2 text-sm text-white/65">{isEnglish ? "See how attendance, balanced teams, results and standings work together." : "Zusagen, Teams einteilen, Ergebnis speichern – und eure Tabelle aktualisiert sich."}</p>
            <p className="mt-3 text-xs font-bold uppercase tracking-widest text-white/60">{isEnglish ? "Illustrative product preview" : "Beispielansicht"}</p>
          </div>
          <ProductStage isEnglish={isEnglish} />
        </div>
      </section>

      <section id="features" className="relative scroll-mt-8 bg-[#070b12] py-16 sm:py-20">
        <div className="pointer-events-none absolute left-[8%] top-12 h-48 w-48 rounded-full bg-cyan-500/8 blur-3xl" />
        <div className="pointer-events-none absolute right-[6%] bottom-10 h-52 w-52 rounded-full bg-violet-500/9 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-300">
              {isEnglish ? "What’s inside strikr" : "Das steckt in strikr"}
            </div>
            <h2 className="mt-3 text-3xl font-black tracking-[-0.045em] sm:text-5xl">
              {isEnglish ? "One app. More reasons to play again." : "Eine App. Viele Gründe, wieder zu spielen."}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/60 sm:text-base">
              {isEnglish ? "Everything together — or just the feature your team needs right now. See how strikr can change your game." : "Alles zusammen – oder genau das Feature, das euer Team gerade braucht. Entdecke, was strikr für eure Runde verändert."}
            </p>
          </div>

          <nav aria-label={isEnglish ? "Explore strikr features" : "strikr Features entdecken"} className="mt-9 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {localizedFeatureNavigation.map(({ href, number, title, hint, icon: Icon }) => (
              <a key={href} href={href}
                className="group flex min-h-28 flex-col rounded-[19px] border border-cyan-300/20 bg-gradient-to-br from-cyan-300/[0.07] to-violet-300/[0.05] p-3.5 transition hover:border-cyan-300/60 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan-300 sm:p-4">
                <span className="flex items-center justify-between text-[10px] font-black text-cyan-300/80">
                  {number}<Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="mt-3 text-sm font-black text-white">{title} ↗</span>
                <span className="mt-1 text-[11px] leading-4 text-white/50">{hint}</span>
              </a>
            ))}
          </nav>

          <div id="feature-organisation" className="mt-10 scroll-mt-10">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300/85">{isEnglish ? "Organize. Line up. Play." : "Organisiert. Aufgestellt. Losgespielt."}</div>
            <h3 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">{isEnglish ? "A training session with strikr." : "So läuft ein Training mit strikr."}</h3>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {localizedFlowSteps.map(({ number, title, text, icon: Icon }) => (
              <div
                key={number}
                className="group rounded-[26px] border border-white/9 bg-white/[0.045] p-5 transition hover:-translate-y-1 hover:border-cyan-300/20 hover:bg-white/[0.065]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/7 text-white">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-[11px] font-black tracking-[0.16em] text-white/22">
                    {number}
                  </div>
                </div>
                <h3 className="mt-5 text-lg font-black tracking-tight">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-white/50">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>


      <section id="feature-fair" className="relative scroll-mt-8 overflow-hidden bg-[#091523] py-16 sm:py-20">
        <div className="pointer-events-none absolute -right-24 top-0 h-80 w-80 rounded-full bg-cyan-400/10 blur-[85px]" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:items-center lg:gap-14 lg:px-8">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-300">
              {isEnglish ? "Feature 01 / Balanced teams" : "Feature 01 / Faire Teams"}
            </div>
            <h2 className="mt-4 text-4xl font-black leading-[1.02] tracking-[-0.06em] text-white sm:text-5xl">
              {isEnglish ? "One tap." : "Ein Klick."}<span className="block text-cyan-300">{isEnglish ? "Balanced teams." : "Faire Teams."}</span>
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-white/65 sm:text-base">
              {isEnglish ? "No more endless debates about who plays with whom. strikr uses player strengths and your settings to create balanced teams for your session." : "Keine ewigen Diskussionen, wer mit wem spielt: strikr berücksichtigt die hinterlegten Spielerstärken und Einstellungen, um möglichst ausgeglichene Teams für euren Trainingsabend zu erstellen."}
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs font-bold text-white/75">
              <span className="rounded-full border border-white/15 px-3 py-2">{isEnglish ? "Select players" : "Spieler auswählen"}</span>
              <span className="rounded-full border border-white/15 px-3 py-2">{isEnglish ? "Build teams" : "Teams berechnen"}</span>
              <span className="rounded-full border border-white/15 px-3 py-2">{isEnglish ? "Start playing" : "Losspielen"}</span>
            </div>
            <Link href={demoHref} data-analytics-event="landing_fair_feature_demo_click"
              className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-6 py-3 text-sm font-black text-slate-950 transition hover:bg-white">
              {isEnglish ? "Try it yourself" : "Selber ausprobieren"} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="relative rounded-[28px] border border-white/15 bg-white/[0.045] p-4 shadow-[0_30px_85px_rgba(0,0,0,.3)] sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-white/50">{isEnglish ? "Example · 10 players" : "Beispiel · 10 Spieler"}</span>
              <span className="rounded-full bg-cyan-300/10 px-3 py-1 text-[10px] font-black text-cyan-200">{isEnglish ? "BALANCED" : "AUSGEGLICHEN"}</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                { title: "Team A", color: "border-cyan-300/35 bg-cyan-300/[0.08]", players: ["Alex", "Chris", "Marco", "Flo", "Ben"] },
                { title: "Team B", color: "border-violet-300/35 bg-violet-300/[0.08]", players: ["Daniel", "Max", "Timo", "Sven", "Luca"] },
              ].map((team) => (
                <div key={team.title} className={`min-w-0 rounded-2xl border p-3 sm:p-4 ${team.color}`}>
                  <p className="text-sm font-black text-white">{team.title}</p>
                  <div className="mt-4 space-y-2">
                    {team.players.map((name) => (
                      <div key={name} className="flex items-center gap-2 text-xs font-semibold text-white/75">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white/60" />
                        <span className="truncate">{name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-center text-[11px] font-semibold text-white/45">
              {isEnglish ? "Your roster. Your settings. A fairer start." : "Dein Kader. Deine Einstellungen. Ein fairerer Start."}
            </p>
          </div>
        </div>
      </section>

      <section id="third-half" className="bg-[#0a131e] py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-black uppercase tracking-widest text-cyan-300">{isEnglish ? "Beyond the pitch" : "Die dritte Halbzeit"}</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{isEnglish ? "Your team cashbox, organized." : "Mannschaftskasse ohne Zettelwirtschaft."}</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">{(isEnglish ? [
            {icon:Wallet,title:"Team cashbox",text:"Manage contributions, penalties and open items — independently of training."},
            {icon:Beer,title:"Beer cashbox",text:"Record drinks, support cash, PayPal or card payments and see your team’s beer stats."},
            {icon:CircleDot,title:"Fun wheel",text:"A playful extra for the dressing room."}
          ] : [
            {icon:Wallet,title:"Mannschaftskasse",text:"Beiträge, Strafen und offene Posten zentral verwalten – unabhängig vom Trainingsbetrieb."},
            {icon:Beer,title:"Bierkasse",text:"Bier erfassen, bar, per PayPal oder Karte bezahlen und die Bierstatistik im Blick behalten."},
            {icon:CircleDot,title:"Glücksrad",text:"Ein bisschen zusätzlicher Kabinenspaß."}
          ]).map(({icon:Icon,title,text})=><div key={title} className="rounded-2xl border border-white/10 bg-white/5 p-4"><Icon className="h-6 w-6 text-cyan-300"/><h3 className="mt-3 font-black">{title}</h3><p className="mt-1 text-sm leading-6 text-white/65">{text}</p></div>)}</div>
          <Link href={demoHref} data-analytics-event="landing_cashbox_demo_click" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-cyan-300 underline underline-offset-4">{isEnglish ? "Explore in the demo" : "Mannschaftskasse ausprobieren"} <ArrowRight className="h-4 w-4"/></Link>
        </div>
      </section>
      <section id="feature-stats" className="relative scroll-mt-8 overflow-hidden bg-[#f5f7fa] py-16 text-slate-950 sm:py-24">
        <div className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-cyan-300/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-violet-300/35 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.22em] text-violet-600">
                {isEnglish ? "Feature 02 / Stats, tables and badges" : "Feature 02 / Stats, Tabellen & Badges"}
              </div>
              <h2 className="mt-3 max-w-xl text-4xl font-black leading-[0.98] tracking-[-0.055em] sm:text-5xl">
                {isEnglish ? "Every result moves your story forward." : "Jedes Ergebnis erzählt weiter."}
              </h2>
            </div>
            <p className="max-w-xl text-sm font-medium leading-7 text-slate-600 sm:text-base">
              {isEnglish ? "The game doesn’t end at the final whistle. Results, standings, career stats and badges show your progress — even if you don’t play in a league." : "Nach dem Spiel ist nicht Schluss: Ergebnisse, Tabellen, Karrierestatistiken und Badges machen Fortschritte sichtbar – auch wenn ihr keine Liga spielt."}
            </p>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {localizedGameBlocks.map(({ eyebrow, title, text, icon: Icon }, index) => (
              <div
                key={title}
                className={`relative overflow-hidden rounded-[30px] border border-slate-200/80 bg-white p-6 shadow-[0_18px_60px_rgba(15,23,42,0.07)] ${
                  index === 1 ? "lg:-translate-y-4" : ""
                }`}
              >
                <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-gradient-to-br from-cyan-200/55 to-violet-200/45 blur-2xl" />
                <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-lg">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="relative mt-5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
                  {eyebrow}
                </div>
                <h3 className="relative mt-2 text-xl font-black tracking-tight">
                  {title}
                </h3>
                <p className="relative mt-3 text-sm leading-6 text-slate-600">
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="season-moments" className="relative bg-[#081522] py-12 sm:py-16">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_0.8fr] lg:px-8">
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-amber-300">{isEnglish ? "Your season. Your moment." : "Eure Saison. Eure Momente."}</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">{isEnglish ? "Every session counts." : "Wer wird euer Saisonmeister?"}</h2>
            <p className="mt-4 max-w-lg text-sm leading-7 text-white/75 sm:text-base">{isEnglish ? "Celebrate wins, discover personal records and look back on your season with badges, share cards and animated trophies." : "Jeder Sieg zählt. Feiert eure Saisonbesten, entdeckt persönliche Rekorde und erlebt euren Rückblick mit Badges, Siegercards und animierten Saisonpokalen."}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold text-white/80">{(isEnglish ? ["Personal recap","Season trophies","Share cards"] : ["Persönlicher Rückblick","Saisonpokale","Siegercards"]).map(label=><span key={label} className="rounded-full border border-white/15 px-3 py-2">{label}</span>)}</div>
            <Link href={demoHref} data-analytics-event="landing_season_demo_click" className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-black text-slate-950">{isEnglish ? "Experience the demo" : "Saisonmoment in der Demo erleben"} <ArrowRight className="h-4 w-4"/></Link>
          </div>
          <div className="mx-auto w-full max-w-[280px]">
            <video src="/awards/season-podium-1.mp4" poster="/awards/season-podium-1.png" controls playsInline muted preload="none" className="aspect-square w-full rounded-2xl border border-amber-300/20 bg-[#080f1c] object-contain" aria-label={isEnglish ? "Original animated gold season trophy" : "Original animierter Gold-Saisonpokal"}/>
            <p className="mt-2 text-center text-xs text-white/60">{isEnglish ? "Original strikr season trophy · example" : "Original strikr-Saisonpokal · Beispiel"}</p>
          </div>
        </div>
      </section>
      <section className="border-y border-white/10 bg-[#081522] py-10 sm:py-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="text-xs font-black uppercase tracking-widest text-cyan-300">{isEnglish ? "Your team. Your choice." : "Euer Team. Eure Entscheidung."}</div>
          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{isEnglish ? "Already using a team app?" : "Ihr nutzt bereits SpielerPlus oder Spond?"}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">{isEnglish ? "Keep your existing team app or organize everything in strikr. Start with balanced teams, your own standings or the cashbox — use what your team needs." : "Kein Problem. Nutzt eure bisherige App weiter oder organisiert alles in strikr. Startet einfach mit fairen Teams, eurer eigenen Tabelle oder der Mannschaftskasse – genau so, wie es zu euch passt."}</p>
          <p className="mt-3 font-bold text-cyan-100">{isEnglish ? "Keep playing as before. Make more of every session." : "Ihr spielt wie bisher. Macht mehr aus eurem Training."}</p>
          <Link href={demoHref} data-analytics-event="landing_existing_app_demo_click" className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-black text-slate-950">{isEnglish ? "Explore the live demo" : "Einfach ausprobieren"} <ArrowRight className="h-4 w-4"/></Link>
        </div>
      </section>
      <section id="pricing" className="bg-[#f5f7fa] py-16 text-slate-950 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-violet-600">{isEnglish ? "Free or PRO" : "Free oder PRO"}</div>
            <h2 className="mt-3 text-3xl font-black tracking-[-0.045em] sm:text-5xl">
              {isEnglish ? "Start for free. Get more depth when you need it." : "Kostenlos anfangen. Mehr Tiefe, wenn ihr sie braucht."}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
              {isEnglish ? "Free gives your team the essentials. PRO adds flexibility, history, career stats and deeper insights." : "Free bleibt ein echtes Team-Produkt. PRO schaltet vor allem mehr Flexibilität, Historie, Karriere-Stats und tiefere Auswertungen frei."}
            </p>
            {trialEnabled ? (
              <p className="mx-auto mt-5 max-w-2xl rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-bold text-violet-900">
                {isEnglish
                  ? "New teams get 28 days of PRO at no cost. No credit card or automatic subscription. Afterwards you can keep playing on Free."
                  : "Neue Teams testen 28 Tage alle PRO-Funktionen kostenlos. Ohne Kreditkarte, ohne automatisches Abo. Danach könnt ihr Free dauerhaft weiternutzen."}
              </p>
            ) : null}
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-2">
            <div className="rounded-[30px] border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <div className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-700">FREE</div>
              <h3 className="mt-4 text-2xl font-black">{isEnglish ? "Everything for your next session." : "Alles für euren Trainingsabend."}</h3>
              <p className="mt-3 text-3xl font-black">0 € <span className="text-sm font-bold text-slate-500">{isEnglish ? "per team" : "pro Team"}</span></p>
              <div className="mt-5 space-y-2">
                {freeHighlights.map((feature) => (
                  <div key={feature} className="flex gap-3 rounded-2xl bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-700">
                    <span className="font-black text-emerald-600">✓</span><span>{feature}</span>
                  </div>
                ))}
              </div>
              <Link href={signupHref} data-analytics-event="landing_pricing_free_signup_click" className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-slate-950 px-5 py-3.5 text-sm font-black text-white">
                {isEnglish ? "Start your team for free" : "Team kostenlos starten"}
              </Link>
            </div>

            <div className="relative overflow-hidden rounded-[30px] border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-cyan-50 p-6 shadow-sm sm:p-7">
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-violet-300/30 blur-3xl" />
              <div className="relative inline-flex rounded-full bg-violet-700 px-3 py-1 text-xs font-black text-white">PRO</div>
              <div className="relative mt-4 flex flex-wrap items-end gap-x-3 gap-y-1">
                <h3 className="text-2xl font-black">{isEnglish ? "For teams ready for more." : "Für Teams, die mehr draus machen."}</h3>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-amber-800">{INTRO_PRICING.badge}</span>
              </div>
              <p className="relative mt-3 text-xs font-bold text-slate-600">{isEnglish ? "One subscription for the entire team" : "Ein PRO-Abo für die ganze Mannschaft"}</p>
            <div className="relative mt-4 flex flex-wrap items-end gap-4">
                <div className="w-full rounded-2xl border border-violet-200 bg-white/90 p-4"><div className="flex flex-wrap items-baseline gap-x-2"><span className="text-4xl font-black tracking-tight text-violet-800">{INTRO_PRICING.yearly.label}</span><span className="text-base font-bold text-violet-800">{isEnglish ? "/ year" : "/ Jahr"}</span></div><p className="mt-1 text-base font-black text-slate-950">{isEnglish ? "For the entire team. One full year." : "Für die ganze Mannschaft. Ein ganzes Jahr."}</p><p className="mt-1 text-sm font-semibold text-slate-600">{isEnglish ? "Not per player." : "Nicht pro Spieler."} · {isEnglish ? "Save approx." : "Ca."} {getAnnualSavingsPercent()}% {isEnglish ? "vs. monthly" : "sparen"}</p><p className="mt-2 border-t border-violet-100 pt-2 text-sm text-slate-600">{isEnglish ? "Alternatively" : "Alternativ"} {INTRO_PRICING.monthly.label} {isEnglish ? "/ month for the whole team" : "/ Monat fürs gesamte Team"}</p></div>
              </div>
              <div className="relative mt-5 space-y-2">
                {proHighlights.map((feature) => (
                  <div key={feature} className="flex gap-3 rounded-2xl bg-white/80 px-3 py-2.5 text-sm font-semibold text-slate-700">
                    <span className="font-black text-violet-600">✓</span><span>{feature}</span>
                  </div>
                ))}
              </div>
              {trialEnabled ? (
                <p className="relative mt-5 text-center text-sm font-bold text-violet-800">
                  {isEnglish ? "New teams: 28 days of PRO for free, then Free unless you upgrade." : "Neue Teams: 28 Tage PRO kostenlos testen, danach Free ohne Abo-Zwang."}
                </p>
              ) : null}
              <Link href={trialEnabled ? signupHref : "/pro"} data-analytics-event={trialEnabled ? "landing_pricing_pro_signup_click" : "landing_pro_click"} className="relative mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 py-3.5 text-sm font-black text-white transition hover:bg-violet-800">
                {trialEnabled
                  ? (isEnglish ? "Try PRO free for 28 days" : "28 Tage PRO kostenlos testen")
                  : (isEnglish ? "Explore PRO" : "PRO ansehen")} <ArrowRight className="h-4 w-4" />
              </Link>
              {trialEnabled ? (
                <Link href="/pro" data-analytics-event="landing_pro_click" className="relative mt-3 block text-center text-xs font-bold text-violet-800 underline underline-offset-2">
                  {isEnglish ? "Compare Free and PRO" : "Free und PRO vergleichen"}
                </Link>
              ) : null}
              <p className="relative mt-3 text-center text-xs font-semibold text-slate-500">
                {isEnglish ? "Introductory price for early teams. Prices for future customers may be higher." : "Einführungspreis für frühe Teams. Spätere Neukundenpreise können höher liegen."}
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-8 rounded-[34px] border border-slate-200 bg-white p-6 shadow-[0_20px_70px_rgba(15,23,42,0.08)] sm:p-9 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{isEnglish ? "Get started" : "Jetzt loslegen"}</div>
              <h2 className="mt-3 text-3xl font-black tracking-[-0.045em]">{isEnglish ? "Play first. Decide later if you need PRO." : "Erst spielen. Dann entscheiden, ob ihr PRO braucht."}</h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600">
                {trialEnabled
                  ? (isEnglish
                      ? "New teams start with 28 days of PRO. No payment method is required, and no paid plan starts automatically. When the trial ends, your team continues on Free unless you choose to upgrade."
                      : "Neue Teams starten mit 28 Tagen PRO. Ihr braucht keine Zahlungsart und es beginnt kein Abo automatisch. Danach nutzt ihr Free weiter – nur wenn ihr möchtet, wechselt ihr freiwillig zu PRO.")
                  : (isEnglish
                      ? "Start straight away with Free. Upgrade options appear where extra depth or flexibility makes sense."
                      : "Ihr könnt mit Free direkt starten. PRO wird dort sichtbar angeboten, wo zusätzliche Tiefe oder Flexibilität Sinn ergibt.")}
              </p>
            </div>
            <div className="rounded-[27px] bg-slate-950 p-5 text-white">
              <div className="text-center text-[10px] font-black uppercase tracking-[0.18em] text-white/40">{isEnglish ? "strikr on your phone" : "strikr aufs Smartphone"}</div>
              <div className="mt-3"><StoreButtons isEnglish={isEnglish} /></div>
              <div className="mt-3 text-center text-[11px] font-semibold text-white/35">iOS · Android · Web</div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label={isEnglish ? "Press coverage" : "Pressebericht"} className="border-y border-white/10 bg-[#080d16] px-4 py-10 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 text-center sm:flex-row sm:justify-center sm:gap-8 sm:text-left">
          <a
            href="https://startupvalley.news/de/strikr-app-faire-mannschaften-training/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={isEnglish ? "Read the strikr interview on StartupValley" : "strikr-Interview bei StartupValley lesen"}
            className="shrink-0 rounded-xl bg-white px-4 py-3 transition hover:bg-slate-100"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/StartupValley-logo.png"
              alt="StartupValley"
              width={184}
              height={72}
              loading="lazy"
              className="h-auto w-[150px] object-contain sm:w-[184px]"
            />
          </a>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-300/80">
              {isEnglish ? "Featured in StartupValley" : "strikr im StartupValley-Interview"}
            </p>
            <p className="mt-2 text-sm font-semibold text-white/80">
              {isEnglish ? "From recreational football to our own sports app." : "Vom Hobbykick zur eigenen Sport-App – unsere Geschichte."}
            </p>
            <a href="https://startupvalley.news/de/strikr-app-faire-mannschaften-training/" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-cyan-300 underline-offset-4 hover:underline">
              {isEnglish ? "Read the interview" : "Interview lesen"} <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      <ThatsStrikrSection />

      <section className="relative overflow-hidden border-y border-white/8 bg-[#0a0f19] py-16 sm:py-20">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[460px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/16 blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="mx-auto inline-flex rounded-full border border-white/10 bg-white/6 px-4 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-white/55">
            {isEnglish ? "No explanation needed" : "Keine Erklärung nötig"}
          </div>
          <h2 className="mt-5 text-4xl font-black tracking-[-0.055em] sm:text-6xl">
            {isEnglish ? "Jump in. Experience a session together." : "Klick rein. Erlebe eine gemeinsame Spieleinheit."}
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-white/55 sm:text-base">
            {isEnglish ? "The demo lets you explore strikr with a sample team — no sign-up or club setup required." : "Die Demo zeigt dir strikr mit einem gefüllten Beispielteam – ohne Registrierung und ohne vorher einen Club anzulegen."}
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={demoHref}
              data-analytics-event="landing_demo_click"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-7 py-4 text-sm font-black text-slate-950 transition hover:bg-cyan-50"
            >
              {isEnglish ? "Open demo" : "Demo öffnen"} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={signupHref}
              data-analytics-event="landing_signup_cta_click"
              className="inline-flex items-center justify-center rounded-2xl border border-white/12 bg-white/6 px-7 py-4 text-sm font-black text-white transition hover:bg-white/10"
            >
              {isEnglish ? "Start your own team" : "Eigenes Team starten"}
            </Link>
          </div>
        </div>
      </section>

      <div data-landing-sticky hidden className="fixed inset-x-0 bottom-0 z-40 border-t border-cyan-300/20 bg-[#080d16]/95 px-3 pt-2 shadow-2xl backdrop-blur-md md:hidden" style={{paddingBottom: "calc(env(safe-area-inset-bottom) + 8px)"}}>
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <a href={signupHref} data-start-team="sticky" data-analytics-event="landing_sticky_start_web_click" className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-cyan-300 px-3 py-2 text-sm font-black text-slate-950">{isEnglish ? "Start free" : "Kostenlos loslegen"}</a>
          <Link href="#try-teams" data-analytics-event="landing_sticky_mini_generator_click" className="flex min-h-11 items-center justify-center rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white">{isEnglish ? "Demo" : "Demo testen"}</Link>
        </div>
      </div>
      <footer className="border-t border-white/8 bg-[#04070d]">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 text-sm text-white/40 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <div className="font-black text-white">strikr</div>
            <div className="text-xs font-semibold text-white/35">Training redefined.</div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/login" className="hover:text-white">Login</Link>
            <Link href="/impressum" className="hover:text-white">{isEnglish ? "Imprint" : "Impressum"}</Link>
            <Link href="/datenschutz" className="hover:text-white">{isEnglish ? "Privacy policy" : "Datenschutz"}</Link>
            <Link href="/support" className="hover:text-white">Support</Link>
            <Link href={isEnglish ? "/en/faire-fussballteams" : "/faire-fussballteams"} className="hover:text-white">{isEnglish ? "Balanced football teams" : "Faire Fußballteams"}</Link>
            <Link href={isEnglish ? "/en/training-organisieren" : "/training-organisieren"} className="hover:text-white">{isEnglish ? "Training organization" : "Training organisieren"}</Link>
            <Link href={isEnglish ? "/en/mannschaftskasse-app" : "/mannschaftskasse-app"} className="hover:text-white">{isEnglish ? "Team cashbox app" : "Mannschaftskasse-App"}</Link>
            <Link href={isEnglish ? "/en/freizeitmannschaft-organisieren" : "/freizeitmannschaft-organisieren"} className="hover:text-white">{isEnglish ? "Organize a recreational team" : "Freizeitmannschaft organisieren"}</Link>
            <Link href={isEnglish ? "/en/tabelle-freizeitfussball" : "/tabelle-freizeitfussball"} className="hover:text-white">{isEnglish ? "Training standings" : "Tabelle für Freizeitfußball"}</Link>
            <Link href="/account-loeschen" className="hover:text-white">{isEnglish ? "Delete account" : "Konto löschen"}</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
