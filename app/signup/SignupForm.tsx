"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { signupAction, type SignupState } from "./actions";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/messages";
import { CAMPAIGN_KEYS, type CampaignParams } from "@/lib/analytics/campaign";

type SignupFormProps = {
  initialEmail?: string;
  initialError?: string;
  initialNext?: string;
  initialCampaign?: CampaignParams;
  qaPreview?: { onComplete: () => void };
};

function getErrorMessage(
  error: string,
  t: (key: MessageKey) => string,
) {
  switch (error) {
    case "missing-fields":
      return t("auth.signupMissing");
    case "password-mismatch":
      return t("auth.signupMismatch");
    case "password-too-short":
      return t("auth.signupTooShort");
    case "email-already-used":
      return t("auth.emailUsed");
    case "signup-failed":
      return t("auth.signupFailed");
    case "login-after-signup-failed":
      return t("auth.loginAfterSignupFailed");
    case "session-not-ready":
      return t("auth.signupSessionNotReady");
    default:
      return "";
  }
}

const INITIAL_STATE: SignupState = {
  error: "",
};

export default function SignupForm({
  initialEmail = "",
  initialError = "",
  initialNext = "",
  initialCampaign = {},
  qaPreview,
}: SignupFormProps) {
  const { t } = useI18n();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [hasEditedSinceSubmit, setHasEditedSinceSubmit] = useState(false);

  const [state, formAction, isPending] = useActionState(
    signupAction,
    INITIAL_STATE
  );

  const activeErrorCode = hasEditedSinceSubmit
    ? ""
    : state.error || initialError || "";

  const errorMessage = useMemo(
    () => getErrorMessage(activeErrorCode, t),
    [activeErrorCode, t]
  );

  const loginHref = initialNext
    ? `/login?next=${encodeURIComponent(initialNext)}`
    : "/login";

  const isTeamStart = initialNext.includes("club-setup");

  return (
    <main className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_12%_10%,rgba(34,211,238,.10),transparent_28%),radial-gradient(circle_at_86%_14%,rgba(124,58,237,.12),transparent_30%),#f5f7fb]">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl items-center px-4 py-6 sm:px-6 sm:py-10">
        <div className="grid w-full gap-3 sm:gap-5 lg:grid-cols-[1.02fr_.98fr]">
          <div className="relative overflow-hidden rounded-[24px] border border-white/10 bg-[#070b12] p-4 text-white sm:rounded-[34px] sm:p-8 shadow-[0_30px_90px_rgba(2,6,23,.25)] sm:p-8 lg:min-h-[640px]">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 left-0 h-60 w-60 rounded-full bg-cyan-400/15 blur-3xl" />

            <div className="relative flex h-full flex-col">
              <div className="flex items-center gap-3">
                <Image
                  src="/icon-light.png"
                  alt="strikr"
                  width={48}
                  height={48}
                  priority
                  className="h-12 w-12 rounded-2xl"
                />
                <div>
                  <div className="text-lg font-black tracking-[-.04em]">strikr</div>
                  <div className="text-[9px] font-black uppercase tracking-[.2em] text-white/35">
                    Training redefined.
                  </div>
                </div>
              </div>

              <div className="my-auto py-2 sm:py-10">
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/8 px-3 py-1.5 text-[10px] font-black uppercase tracking-[.18em] text-cyan-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  {isTeamStart ? t("auth.teamStartsHere") : t("auth.welcome")}
                </div>

                <h1 className="mt-3 max-w-xl text-3xl font-black leading-tight tracking-[-.055em] sm:mt-5 sm:text-5xl">
                  {isTeamStart ? (
                    <>
                      {t("auth.oneMoreAccount")}
                      <span className="block bg-gradient-to-r from-white via-cyan-200 to-violet-300 bg-clip-text text-transparent">
                        {t("auth.thenGood")}
                      </span>
                    </>
                  ) : (
                    <>
                      {t("auth.readyFor")}
                      <span className="block bg-gradient-to-r from-white via-cyan-200 to-violet-300 bg-clip-text text-transparent">
                        strikr.
                      </span>
                    </>
                  )}
                </h1>

                <p className="mt-2 max-w-xl text-xs font-medium leading-5 text-white/65 sm:mt-5 sm:text-base sm:leading-7">
                  {isTeamStart
                    ? t("auth.signupTeamHint")
                    : t("auth.signupHint")}
                </p>

                {isTeamStart ? (
                  <div className="mt-8 hidden space-y-3 sm:block">
                    {[
                      t("auth.signupBenefit1"),
                      t("auth.signupBenefit2"),
                      t("auth.signupBenefit3"),
                    ].map((item) => (
                      <div key={item} className="flex items-center gap-3 text-sm font-bold text-white/75">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-300/10 text-cyan-200 ring-1 ring-cyan-300/20">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        {item}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="hidden text-[10px] font-bold uppercase tracking-[.18em] text-white/25 sm:block">
                {t("auth.everyTrainingCounts")}
              </div>
            </div>
          </div>

          <div className="flex items-center rounded-[24px] border border-slate-200 bg-white p-5 sm:rounded-[34px] shadow-[0_24px_70px_rgba(15,23,42,.10)] sm:p-8">
            <div className="mx-auto w-full max-w-md">
              <div className="text-[10px] font-black uppercase tracking-[.2em] text-violet-600">
                {isTeamStart ? t("auth.accountStep") : t("auth.createAccount")}
              </div>
              <h2 className="mt-2 text-3xl font-black tracking-[-.04em] text-neutral-950">
                {isTeamStart ? t("auth.registerShort") : t("auth.register")}
              </h2>
              <p className="mt-2 text-sm font-medium leading-6 text-neutral-500">
                {isTeamStart
                  ? t("auth.signupTeamNext")
                  : t("auth.signupInviteNext")}
              </p>

              {qaPreview ? (
                <div className="mt-5 space-y-3">
                  <div className="rounded-2xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-xs font-bold text-cyan-900">
                    Interner Testmodus: Keine echte Registrierung, keine E-Mail und keine Datenbankänderungen.
                  </div>
                  <button
                    type="button"
                    onClick={qaPreview.onComplete}
                    className="flex w-full items-center justify-between rounded-2xl bg-cyan-600 px-5 py-4 text-left text-sm font-black text-white transition hover:bg-cyan-700"
                  >
                    Registrierung simulieren
                    <ArrowRight className="h-5 w-5" />
                  </button>
                  <p className="text-xs leading-5 text-neutral-500">
                    Ohne E-Mail oder Passwort direkt zum nächsten Schritt. Das Formular darunter kannst du alternativ testen – ebenfalls ohne Account anzulegen.
                  </p>
                </div>
              ) : null}

              {errorMessage ? (
                <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                  {errorMessage}
                </div>
              ) : null}

              <form
                action={qaPreview ? undefined : formAction}
                method={qaPreview ? "post" : undefined}
                onSubmit={(event) => {
                  setHasEditedSinceSubmit(false);
                  if (qaPreview) {
                    event.preventDefault();
                    if (password !== passwordConfirm || password.length < 8) return;
                    qaPreview.onComplete();
                  }
                }}
                className="mt-7 space-y-4"
              >
                <input type="hidden" name="next" value={initialNext} />
                {CAMPAIGN_KEYS.map((key) => initialCampaign[key] ? <input key={key} type="hidden" name={key} value={initialCampaign[key]} /> : null)}

                <label className="block">
                  <span className="mb-2 block text-xs font-black uppercase tracking-[.12em] text-neutral-500">
                    {t("auth.email")}
                  </span>
                  <input
                    name="email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setHasEditedSinceSubmit(true);
                    }}
                    required
                    autoComplete="email"
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-base outline-none transition placeholder:text-neutral-400 focus:border-cyan-400 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                    placeholder={t("auth.emailPlaceholder")}
                    disabled={isPending}
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-black uppercase tracking-[.12em] text-neutral-500">
                    {t("auth.password")}
                  </span>
                  <input
                    name="password"
                    type="password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setHasEditedSinceSubmit(true);
                    }}
                    required
                    autoComplete="new-password"
                    placeholder={t("auth.passwordMinPlaceholder")}
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-base outline-none transition placeholder:text-neutral-400 focus:border-cyan-400 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                    disabled={isPending}
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-black uppercase tracking-[.12em] text-neutral-500">
                    {t("auth.confirmPassword")}
                  </span>
                  <input
                    name="password_confirm"
                    type="password"
                    value={passwordConfirm}
                    onChange={(event) => {
                      setPasswordConfirm(event.target.value);
                      setHasEditedSinceSubmit(true);
                    }}
                    required
                    autoComplete="new-password"
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-base outline-none transition focus:border-cyan-400 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                    disabled={isPending}
                  />
                </label>

                <button
                  type="submit"
                  disabled={isPending}
                  className="group mt-2 flex w-full items-center justify-between rounded-2xl bg-slate-950 px-5 py-4 text-left text-white shadow-[0_12px_30px_rgba(15,23,42,.16)] transition hover:-translate-y-0.5 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    <span className="block text-[10px] font-black uppercase tracking-[.16em] text-cyan-300">
                      {isPending ? t("auth.oneMoment") : isTeamStart ? t("auth.continueSetup") : t("auth.createAccount")}
                    </span>
                    <span className="mt-0.5 block text-base font-black">
                      {isPending ? t("auth.registrationRunning") : t("auth.register")}
                    </span>
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-950 transition group-hover:translate-x-0.5">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </button>
              </form>

              {!qaPreview ? <div className="mt-6 text-center text-sm font-medium text-neutral-500">
                {t("auth.alreadyRegistered")}{" "}
                <Link
                  href={loginHref}
                  className="font-black text-neutral-900 hover:underline"
                >
                  {t("auth.toLogin")}
                </Link>
              </div> : null}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
