import Link from "next/link";
import type { Metadata } from "next";
import { getServerI18n } from "@/lib/i18n/server";
import { ArrowRight, Check, Crown } from "lucide-react";
import { FREE_HIGHLIGHTS, PRODUCT_MATRIX, PRO_HIGHLIGHTS } from "@/lib/billing/product-matrix";
import { getAuthContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { isProTrialEnabled } from "@/lib/billing/pro-trial";
import { isStripeCheckoutConfigured } from "@/lib/billing/stripe";
import { INTRO_PRICING, getAnnualSavingsPercent } from "@/lib/billing/pricing";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getServerI18n();
  const title = locale === "en" ? "strikr Pro – more flexibility for your team" : "strikr Pro – mehr Möglichkeiten für euer Team";
  const description = locale === "en"
    ? "Compare strikr Free and Pro. Pro adds more players, flexible training settings, custom seasons and deeper stats."
    : "strikr Free und Pro vergleichen: Pro ergänzt mehr Spieler, flexible Trainingseinstellungen, eigene Saisons und tiefere Statistiken.";
  return {
    title,
    description,
    alternates: { canonical: "/pro" },
    openGraph: { type: "website", siteName: "strikr", title, description, url: "/pro" },
  };
}

export default async function ProPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await getServerI18n();
  const areas = Array.from(new Set(PRODUCT_MATRIX.map((row) => row.area)));
  const params = (await searchParams) ?? {};
  const checkoutState = typeof params.checkout === "string" ? params.checkout : "";
  const billingState = typeof params.billing === "string" ? params.billing : "";

  const ctx = await getAuthContext();
  const canBuyForActiveClub = Boolean(ctx.user && ctx.activeClubId && ctx.memberships.some((m) => m.club_id === ctx.activeClubId));
  const supabase = await createClient();
  const billingAccess = ctx.activeClubId
    ? await getClubBillingAccess(supabase, ctx.activeClubId)
    : null;
  const [monthlyConfigured, yearlyConfigured] = await Promise.all([
    isStripeCheckoutConfigured("pro_monthly"),
    isStripeCheckoutConfigured("pro_yearly"),
  ]);
  const trialEnabled = isProTrialEnabled();
  const trialEndsAt = billingAccess?.isTrial
    ? billingAccess.billing.trial_ends_at
    : null;
  const trialDaysLeft = trialEndsAt
    ? Math.max(1, Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / 86400000))
    : 0;
  const hasStripeSubscription = Boolean(
    billingAccess?.billing.billing_provider === "stripe" &&
      billingAccess.billing.stripe_customer_id,
  );

  return (
    <main className="min-h-screen bg-[#05080e] text-white">
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="text-sm font-bold text-white/70 hover:text-white">← strikr</Link>
          <Link href="/signup?next=%2Fclub-setup" className="rounded-full bg-white px-4 py-2 text-xs font-black text-slate-950">
            Kostenlos starten
          </Link>
        </div>

        <div className="mx-auto max-w-3xl py-14 text-center sm:py-20">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-400/10 px-4 py-2 text-xs font-black uppercase tracking-[0.16em] text-violet-200">
            <Crown className="h-4 w-4" /> strikr PRO
          </div>
          <h1 className="mt-6 text-4xl font-black tracking-[-0.055em] sm:text-6xl">
            Free reicht zum Spielen.
            <span className="block bg-gradient-to-r from-cyan-200 to-violet-300 bg-clip-text text-transparent">
              PRO macht daraus mehr.
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-white/60 sm:text-base">
            Mehr Spieler, mehr Flexibilität, Saisonhistorie, Karriere-Stats und tiefere Auswertungen.
            Die Kernfunktionen bleiben bewusst auch in Free nutzbar.
          </p>
          {trialEnabled ? (
            <p className="mx-auto mt-4 text-sm font-bold text-violet-200">
              {locale === "en"
                ? "New teams: try all PRO features for 28 days. No credit card, no automatic subscription."
                : "Für neue Teams: 28 Tage alle PRO-Funktionen testen. Ohne Kreditkarte, ohne Abo-Automatik."}
            </p>
          ) : null}
        </div>

        {checkoutState === "success" ? (
          <div className="mb-8 overflow-hidden rounded-[28px] border border-emerald-300/25 bg-gradient-to-br from-emerald-300/12 via-white/[0.05] to-cyan-300/10 p-6 text-center shadow-[0_22px_80px_rgba(16,185,129,0.12)] sm:p-8">
            <div className="text-4xl">🎉</div>
            <div className="mt-3 text-[11px] font-black uppercase tracking-[0.18em] text-emerald-200">
              Willkommen bei strikr PRO
            </div>
            <h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
              Yeah – richtige Entscheidung.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/60">
              {billingAccess?.isPro
                ? "PRO ist jetzt für euer Team aktiv. Viel Spaß mit den zusätzlichen Stats, Saisons und PRO-Funktionen."
                : "Die Zahlung war erfolgreich. PRO wird gerade automatisch für euer Team freigeschaltet – das dauert normalerweise nur einen Moment."}
            </p>
            <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
              <Link
                href="/home"
                className="inline-flex items-center justify-center rounded-2xl bg-white px-6 py-3.5 text-sm font-black text-slate-950"
              >
                Weiter zu strikr
              </Link>
              <Link
                href="/pro"
                className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] px-6 py-3.5 text-sm font-black text-white/80"
              >
                PRO-Übersicht
              </Link>
            </div>
          </div>
        ) : checkoutState === "cancelled" ? (
          <div className="mb-5 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-sm font-bold text-white/70">
            Checkout abgebrochen – es wurde nichts geändert.
          </div>
        ) : checkoutState ? (
          <div className="mb-5 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm font-bold text-amber-100">
            PRO konnte gerade nicht gestartet werden. Bitte später erneut versuchen.
          </div>
        ) : ["failed", "payer_only"].includes(billingState) ? (
          <div className="mb-5 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm font-bold text-amber-100">
            Das Abo-Portal konnte gerade nicht geöffnet werden. Nur der zahlende Nutzer kann sein Abo verwalten.
          </div>
        ) : null}

        {billingAccess?.isTrial ? (
          <div className="mb-6 rounded-2xl border border-violet-300/25 bg-violet-400/10 px-5 py-4 text-sm text-violet-100">
            <div className="font-black">
              {locale === "en" ? `Your 28-day PRO trial is active – ${trialDaysLeft} days left` : `Euer 28-Tage-PRO-Test läuft – noch ${trialDaysLeft} Tage`}
            </div>
            <p className="mt-1 text-white/70">
              {locale === "en"
                ? "No payment method needed. After the trial, your team continues on Free unless you choose PRO."
                : "Keine Zahlungsart nötig. Danach läuft euer Team kostenlos mit Free weiter, außer ihr entscheidet euch für PRO."}
            </p>
          </div>
        ) : billingAccess?.billing.plan_key === "pro_trial" ? (
          <div className="mb-6 rounded-2xl border border-white/15 bg-white/[0.04] px-5 py-4 text-sm text-white/70">
            {locale === "en" ? "Your PRO trial has ended. Your team continues on Free; upgrade only if you want to." : "Euer PRO-Test ist abgelaufen. Euer Team nutzt weiterhin Free – ein Upgrade ist freiwillig."}
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-[30px] border border-white/10 bg-white/[0.05] p-6">
            <div className="text-xs font-black uppercase tracking-[0.16em] text-white/45">FREE</div>
            <h2 className="mt-2 text-2xl font-black">Direkt loslegen.</h2>
            <div className="mt-5 space-y-2">
              {FREE_HIGHLIGHTS.map((feature) => (
                <div key={feature} className="flex gap-3 rounded-2xl bg-white/[0.05] px-3 py-2.5 text-sm font-semibold text-white/75">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  {feature}
                </div>
              ))}
            </div>
            <Link href="/signup?next=%2Fclub-setup" className="mt-6 inline-flex w-full items-center justify-center rounded-2xl border border-white/10 bg-white px-5 py-3.5 text-sm font-black text-slate-950">
              Team kostenlos starten
            </Link>
          </div>

          <div className="relative overflow-hidden rounded-[30px] border border-violet-300/25 bg-gradient-to-br from-violet-500/16 via-white/[0.06] to-cyan-400/10 p-6">
            <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-violet-400/20 blur-3xl" />
            <div className="relative text-xs font-black uppercase tracking-[0.16em] text-violet-200">PRO</div>
            <h2 className="relative mt-2 text-2xl font-black">Mehr Tiefe für euer Team.</h2>
            <div className="relative mt-4 rounded-2xl border border-violet-300/15 bg-violet-300/[0.08] p-4">
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-amber-200">{INTRO_PRICING.badge}</div>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2"><span className="text-4xl font-black tracking-tight">{INTRO_PRICING.yearly.label}</span><span className="text-base font-bold text-violet-200">{locale === "en" ? "/ year" : "/ Jahr"}</span></div>
              <p className="mt-1 text-base font-black text-white">{locale === "en" ? "For the entire team. One full year." : "Für die ganze Mannschaft. Ein ganzes Jahr."}</p>
              <p className="mt-1 text-sm font-semibold text-violet-200">{locale === "en" ? "Not per player." : "Nicht pro Spieler."} · {locale === "en" ? "Save approx." : "Ca."} {getAnnualSavingsPercent()}% {locale === "en" ? "vs. monthly" : "sparen"}</p>
              <p className="mt-3 border-t border-white/15 pt-3 text-sm text-white/80">{locale === "en" ? "Alternatively" : "Alternativ"} {INTRO_PRICING.monthly.label} {locale === "en" ? "/ month for the whole team" : "/ Monat fürs gesamte Team"}</p>
              <p className="mt-2 text-xs leading-5 text-white/60">{locale === "en" ? "Introductory price. Prices for future new customers may increase." : "Günstiger Startpreis für die ersten Teams. Für spätere Neukunden kann der Preis steigen."}</p>
            </div>
            <div className="relative mt-5 space-y-2">
              {PRO_HIGHLIGHTS.map((feature) => (
                <div key={feature} className="flex gap-3 rounded-2xl bg-white/[0.07] px-3 py-2.5 text-sm font-semibold text-white/80">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-200" />
                  {feature}
                </div>
              ))}
            </div>
            <div className="relative mt-6 rounded-2xl border border-white/10 bg-black/20 p-4">
              {billingAccess?.isPro && !billingAccess.isTrial ? (
                <div className="text-center">
                  <div className="text-sm font-black text-emerald-200">✓ PRO ist für euren Club aktiv</div>
                  <div className="mt-1 text-xs leading-5 text-white/50">
                    {billingAccess.planLabel}
                    {billingAccess.billing.cancel_at_period_end ? " · Kündigung zum Periodenende vorgemerkt" : ""}
                  </div>
                  {hasStripeSubscription ? (
                    <form method="post" action="/api/billing/portal" className="mt-3">
                      <button className="inline-flex w-full items-center justify-center rounded-xl border border-white/10 bg-white px-4 py-3 text-sm font-black text-slate-950">
                        Abo als zahlendes Mitglied verwalten
                      </button>
                    </form>
                  ) : null}
                </div>
              ) : canBuyForActiveClub ? (
                <div>
                  <div className="text-center text-sm font-black">PRO für euer Team freischalten</div>
                  <p className="mt-2 text-center text-xs leading-5 text-white/70">{locale === "en" ? "Any team member can subscribe. You pay, the whole team benefits. Only you manage your subscription." : "Jedes Teammitglied darf buchen – auch ohne Admin-Rechte. Du zahlst, das gesamte Team profitiert. Nur du verwaltest dein Abo."}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <form method="post" action="/api/billing/checkout">
                      <input type="hidden" name="plan" value="pro_monthly" />
                      <button
                        disabled={!monthlyConfigured}
                        className="inline-flex w-full items-center justify-center rounded-xl bg-white px-4 py-3 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {monthlyConfigured ? `${INTRO_PRICING.monthly.label} / Monat · Team` : `${INTRO_PRICING.monthly.label} · noch nicht live`}
                      </button>
                    </form>
                    <form method="post" action="/api/billing/checkout">
                      <input type="hidden" name="plan" value="pro_yearly" />
                      <button
                        disabled={!yearlyConfigured}
                        className="inline-flex w-full items-center justify-center rounded-xl bg-violet-500 px-4 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {yearlyConfigured ? `${INTRO_PRICING.yearly.label} / Jahr · gesamtes Team` : `${INTRO_PRICING.yearly.label} · noch nicht live`}
                      </button>
                    </form>
                  </div>
                  {!monthlyConfigured && !yearlyConfigured ? (
                    <div className="mt-2 text-center text-xs leading-5 text-white/45">
                      Der PRO-Checkout ist derzeit nicht verfügbar. Bitte versucht es später erneut.
                    </div>
                  ) : null}
                </div>
              ) : ctx.user ? (
                <div className="text-center">
                  <div className="text-sm font-black">Jedes Teammitglied kann PRO fürs Team übernehmen.</div>
                  <div className="mt-1 text-xs leading-5 text-white/50">
                    Wähle zuerst einen Verein, in dem du Mitglied bist.
                  </div>
                </div>
              ) : (
                <div className="text-center">
                  <div className="text-sm font-black">Einloggen, Club wählen, PRO aktivieren.</div>
                  <Link
                    href="/login?next=%2Fpro"
                    className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-white px-4 py-3 text-sm font-black text-slate-950"
                  >
                    Einloggen
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        <section id="feature-matrix" className="mt-12 scroll-mt-5 overflow-hidden rounded-[30px] border border-white/10 bg-white/[0.04]">
          <div className="border-b border-white/10 px-5 py-5 sm:px-6">
            <h2 className="text-2xl font-black">Free vs. PRO im Detail</h2>
            <p className="mt-2 text-sm text-white/65">
              {locale === "en"
                ? "Start a club for free: invite teammates, appoint training leaders, arrange sessions, create fair teams and save results. Upgrade only when you need more capacity or advanced features."
                : "Kostenlos starten: Team einladen, Trainingsleiter benennen, Termine planen, faire Teams bilden und Ergebnisse speichern. PRO lohnt sich erst, wenn ihr mehr Kapazität oder zusätzliche Funktionen braucht."}
            </p>
            <p className="mt-2 text-xs leading-5 text-white/40">
              {locale === "en"
                ? "The guided training wizard is still limited to selected pilot clubs; Free/PRO does not change this rollout."
                : "Der geführte Trainingswizard ist unabhängig vom Tarif derzeit nur für ausgewählte Pilotvereine freigeschaltet."}
            </p>
          </div>
          {areas.map((area) => (
            <div key={area} className="border-b border-white/8 last:border-b-0">
              <div className="bg-white/[0.025] px-5 py-3 text-xs font-black uppercase tracking-[0.15em] text-cyan-200 sm:px-6">
                {area}
              </div>
              <div className="divide-y divide-white/7">
                {PRODUCT_MATRIX.filter((row) => row.area === area).map((row) => (
                  <div key={row.feature} className="grid gap-2 px-5 py-4 sm:grid-cols-[1.2fr_1fr_1fr] sm:items-center sm:px-6">
                    <div className="text-sm font-bold text-white">{row.feature}</div>
                    <div className="text-sm font-semibold text-white/55"><span className="mr-2 text-[10px] font-black text-white/30">FREE</span>{row.free}</div>
                    <div className="text-sm font-semibold text-violet-200"><span className="mr-2 text-[10px] font-black text-violet-300/60">PRO</span>{row.pro}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        <div className="py-12 text-center">
          <h2 className="text-3xl font-black">Mit Free starten. PRO später dazunehmen.</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/50">
            Der Checkout ordnet den Kauf dem aktuellen Verein zu. PRO wird nach bestätigter Zahlung automatisch freigeschaltet.
          </p>
          <Link href="/signup?next=%2Fclub-setup" className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-black text-slate-950">
            Team starten <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
