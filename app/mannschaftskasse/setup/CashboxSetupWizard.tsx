"use client";

import BeerWorkflowHelp from "@/components/cashbox/BeerWorkflowHelp";

import Link from "next/link";
import { useMemo, useState } from "react";
import { saveCashboxSetupAction } from "./actions";
import CashboxPilotStructureSteps from "@/components/cashbox/CashboxPilotStructureSteps";
import type { PilotCashboxStructure } from "@/lib/cashbox/pilot-structure";
import { useI18n } from "@/components/i18n/I18nProvider";

type PlayerOption = {
  id: number;
  userId: string;
  name: string;
  selected: boolean;
};

type Props = {
  premiumBeer: boolean;
  cashboxPilot: boolean;
  initialPilotStructure: PilotCashboxStructure;
  initialPenaltiesEnabled: boolean;
  initialContributionsEnabled: boolean;
  initialBeerEnabled: boolean;
  initialBeerPrice: string;
  initialPaypalUrl: string;
  initialPaypalMeUrl: string;
  initialSumupUrl: string;
  initialCashEnabled: boolean;
  initialBeerHomeEnabled: boolean;
  players: PlayerOption[];
  error?: string;
  isExistingSetup: boolean;
};

type StepId =
  | "welcome"
  | "modules"
  | "accounts"
  | "payments"
  | "penalties"
  | "contributions"
  | "beer"
  | "beer_price"
  | "paypal"
  | "beer_home"
  | "managers"
  | "review";

function ChoiceButton({
  active,
  title,
  text,
  onClick,
}: {
  active: boolean;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "w-full rounded-[24px] border-2 p-5 text-left transition",
        active
          ? "border-slate-950 bg-slate-950 text-white shadow-lg"
          : "border-slate-200 bg-white text-slate-950 hover:border-slate-300",
      ].join(" ")}
    >
      <div className="text-lg font-black">{title}</div>
      <div
        className={[
          "mt-1 text-sm font-medium leading-6",
          active ? "text-white/65" : "text-slate-500",
        ].join(" ")}
      >
        {text}
      </div>
    </button>
  );
}

function ToggleQuestion({
  value,
  onChange,
  yesTitle,
  noTitle,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  yesTitle?: string;
  noTitle?: string;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <ChoiceButton
        active={value}
        title={yesTitle ?? t("cashSetup.yes")}
        text={t("cashSetup.enabledHint")}
        onClick={() => onChange(true)}
      />
      <ChoiceButton
        active={!value}
        title={noTitle ?? t("cashSetup.no")}
        text={t("cashSetup.disabledHint")}
        onClick={() => onChange(false)}
      />
    </div>
  );
}

export default function CashboxSetupWizard({
  premiumBeer,
  cashboxPilot,
  initialPilotStructure,
  initialPenaltiesEnabled,
  initialContributionsEnabled,
  initialBeerEnabled,
  initialBeerPrice,
  initialPaypalUrl,
  initialPaypalMeUrl,
  initialSumupUrl,
  initialCashEnabled,
  initialBeerHomeEnabled,
  players,
  error,
  isExistingSetup,
}: Props) {
  const { t, locale } = useI18n();
  const [pilotStructure, setPilotStructure] = useState<PilotCashboxStructure>(initialPilotStructure);
  const [penaltiesEnabled, setPenaltiesEnabled] = useState(initialPenaltiesEnabled);
  const [contributionsEnabled, setContributionsEnabled] = useState(
    initialContributionsEnabled,
  );
  const [beerEnabled, setBeerEnabled] = useState(
    premiumBeer && initialBeerEnabled,
  );
  const [beerPrice, setBeerPrice] = useState(initialBeerPrice);
  const [paypalUrl, setPaypalUrl] = useState(initialPaypalUrl);
  const [paypalMeUrl, setPaypalMeUrl] = useState(initialPaypalMeUrl);
  const [sumupUrl, setSumupUrl] = useState(initialSumupUrl);
  const [cashEnabled, setCashEnabled] = useState(initialCashEnabled);
  const [beerHomeEnabled, setBeerHomeEnabled] = useState(
    initialBeerHomeEnabled,
  );
  const [managerIds, setManagerIds] = useState<string[]>(
    players.filter((player) => player.selected).map((player) => player.userId),
  );
  const [stepId, setStepId] = useState<StepId>("welcome");

  const steps = useMemo<StepId[]>(() => {
    const result: StepId[] = ["welcome", "modules", "managers"];
    if (cashboxPilot) result.push("accounts", "payments");
    if (premiumBeer && beerEnabled) result.push("beer_price", "paypal", "beer_home");
    result.push("review");
    return result;
  }, [beerEnabled, premiumBeer, cashboxPilot]);

  const safeStepId = steps.includes(stepId) ? stepId : "managers";
  const safeStepIndex = Math.max(0, steps.indexOf(safeStepId));
  const progress = ((safeStepIndex + 1) / steps.length) * 100;

  function goNext() {
    const currentIndex = steps.indexOf(safeStepId);
    const next = steps[Math.min(currentIndex + 1, steps.length - 1)];
    setStepId(next);
  }

  function goBack() {
    const currentIndex = steps.indexOf(safeStepId);
    const previous = steps[Math.max(currentIndex - 1, 0)];
    setStepId(previous);
  }

  function toggleManager(userId: string) {
    setManagerIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId],
    );
  }

  const canContinue =
    safeStepId === "accounts"
        ? pilotStructure.accounts.every(account => account.name.trim().length > 0)
        : safeStepId === "beer_price"
          ? /^\d+(?:[,.]\d{1,2})?$/.test(beerPrice.trim())
          : true;

  return (
    <main className="fixed inset-0 z-[500] h-[100dvh] overflow-hidden bg-[#f5f6f8] text-slate-950">
      <form action={saveCashboxSetupAction} className="flex h-full min-h-0 flex-col">
        {penaltiesEnabled ? (
          <input type="hidden" name="penalties_enabled" value="on" />
        ) : null}
        {contributionsEnabled ? (
          <input type="hidden" name="contributions_enabled" value="on" />
        ) : null}
        {premiumBeer && beerEnabled ? (
          <input type="hidden" name="beer_enabled" value="on" />
        ) : null}
        <input type="hidden" name="beer_price" value={beerPrice} />
        {cashboxPilot ? (
          <input type="hidden" name="pilot_structure_json" value={JSON.stringify(pilotStructure)} />
        ) : null}
        <input type="hidden" name="paypal_url" value={paypalUrl} />
        <input type="hidden" name="paypal_me_url" value={paypalMeUrl} />
        <input type="hidden" name="sumup_url" value={sumupUrl} />
        {cashEnabled ? <input type="hidden" name="cash_enabled" value="on" /> : null}
        {premiumBeer && beerEnabled && beerHomeEnabled ? (
          <input type="hidden" name="beer_home_enabled" value="on" />
        ) : null}
        {managerIds.map((userId) => (
          <input
            key={userId}
            type="hidden"
            name="manager_user_ids"
            value={userId}
          />
        ))}

        <div className="z-10 shrink-0 border-b border-slate-200 bg-[#f5f6f8]/95 px-4 pb-3 pt-[max(14px,env(safe-area-inset-top))] backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <Link
              href="/mannschaftskasse"
              className="rounded-full bg-white px-3 py-2 text-xs font-black text-slate-600 shadow-sm ring-1 ring-slate-200"
            >
              {t("cashSetup.cancel")}
            </Link>
            <div className="text-center">
              <div className="text-[10px] font-black uppercase tracking-[.18em] text-slate-400">
                {t("cashSetup.title")}
              </div>
              <div className="text-xs font-black text-slate-700">
                {t("cashSetup.step", { current: safeStepIndex + 1, total: steps.length })}
              </div>
            </div>
            <div className="w-[82px]" />
          </div>

          <div className="mx-auto mt-3 h-1.5 max-w-3xl overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-slate-950 transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-y-auto px-5 py-8 sm:justify-center sm:px-8 sm:py-10">
          {error ? (
            <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800">
              {error}
            </div>
          ) : null}

          {safeStepId === "welcome" ? (
            <section className="space-y-5">
              <div className="text-xs font-black uppercase tracking-[.2em] text-sky-700">STRIKR · Mannschaftskasse</div>
              <h1 className="max-w-xl text-3xl font-black tracking-tight sm:text-4xl">{isExistingSetup ? "Eure Kasse anpassen" : "Eine Kasse. Alles im Blick."}</h1>
              <p className="max-w-xl text-base leading-7 text-slate-600">Hier richtet ihr eure Mannschaftskasse ein. Einnahmen und Ausgaben erfassen, offene Posten im Blick behalten und bei Bedarf Bierkasse oder Strafen nutzen – ohne komplizierte Buchhaltung.</p>
              <div className="grid gap-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4"><span className="font-black">1. Bereiche auswählen</span><p className="mt-1 text-sm text-slate-500">Nur das einschalten, was ihr wirklich nutzen wollt.</p></div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4"><span className="font-black">2. Verantwortliche und Zahlungen festlegen</span><p className="mt-1 text-sm text-slate-500">Kassenwarte bestimmen; Konten und Zahlungslinks sind optional.</p></div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4"><span className="font-black">3. Kasse starten</span><p className="mt-1 text-sm text-slate-500">Einstellungen prüfen und danach eine kurze Einführung erhalten.</p></div>
              </div>
              {isExistingSetup ? <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Eure vorhandenen Einstellungen sind bereits übernommen. Änderungen werden erst beim abschließenden Speichern aktiv.</p> : <p className="text-sm text-slate-500">Für die normale Kasse braucht ihr weder Bankdaten noch PayPal. Das könnt ihr jederzeit nachtragen.</p>}
            </section>
          ) : null}

          {safeStepId === "modules" ? (
            <section className="space-y-5">
              <p className="text-xs font-black uppercase tracking-[.2em] text-sky-700">Eure Bereiche</p>
              <h1 className="text-3xl font-black tracking-tight">Was wollt ihr nutzen?</h1>
              <p className="text-sm leading-6 text-slate-600">Die normale Mannschaftskasse für Einnahmen und Ausgaben ist immer dabei. Alles andere ist optional und lässt sich später ändern.</p>
              <div className="rounded-2xl border-2 border-slate-950 bg-white p-4"><span className="text-base font-black">Mannschaftskasse</span><p className="mt-1 text-sm text-slate-500">Einnahmen, Ausgaben, Buchungen und Kassenverlauf.</p><span className="mt-3 inline-block rounded-full bg-slate-950 px-3 py-1 text-xs font-bold text-white">Immer dabei</span></div>
              <ChoiceButton active={penaltiesEnabled} onClick={() => setPenaltiesEnabled(!penaltiesEnabled)} title={penaltiesEnabled ? "✓ Strafen aktiv" : "Strafen"} text="Strafenkatalog, fällige Strafen und Zahlungsbestätigungen." />
              <ChoiceButton active={contributionsEnabled} onClick={() => setContributionsEnabled(!contributionsEnabled)} title={contributionsEnabled ? "✓ Teambeiträge aktiv" : "Teambeiträge"} text="Zusätzliche Beiträge und Umlagen innerhalb der Mannschaft. Nicht der zentral verwaltete Dachvereinsbeitrag." />
              <ChoiceButton active={beerEnabled} onClick={() => setBeerEnabled(!beerEnabled)} title={beerEnabled ? "✓ Bierkasse aktiv" : "Bierkasse"} text="Bierpreise, Zahlungen und Bier-Rangliste – getrennt vom restlichen Kassenbestand." />
              <p className="text-xs text-slate-500">Auch wenn ihr keine Zusatzbereiche auswählt, könnt ihr die normale Kasse nutzen.</p>
            </section>
          ) : null}

          {cashboxPilot && (safeStepId === "accounts" || safeStepId === "payments") ? (
            <CashboxPilotStructureSteps step={safeStepId} value={pilotStructure} onChange={setPilotStructure} />
          ) : null}

          {safeStepId === "penalties" ? (
            <section>
              <div className="text-5xl">🤝</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                FBZG
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                {t("cashSetup.fbzgTitle")}
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                {t("cashSetup.fbzgText")}
              </p>
              <div className="mt-8">
                <ToggleQuestion
                  value={penaltiesEnabled}
                  onChange={setPenaltiesEnabled}
                />
              </div>
            </section>
          ) : null}

          {safeStepId === "contributions" ? (
            <section>
              <div className="text-5xl">💶</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                {t("cashSetup.contributions")}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                {t("cashSetup.contributionsTitle")}
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                {t("cashSetup.contributionsText")}
              </p>
              <div className="mt-8">
                <ToggleQuestion
                  value={contributionsEnabled}
                  onChange={setContributionsEnabled}
                />
              </div>
            </section>
          ) : null}

          {safeStepId === "beer" ? (
            <section>
              <div className="text-5xl">🍺</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                {t("cashSetup.beerFund")}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                {t("cashSetup.beerTitle")}
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                {t("cashSetup.beerText")}
              </p>
              <BeerWorkflowHelp audience="setup" className="mt-5" />

              {premiumBeer ? (
                <div className="mt-8">
                  <ToggleQuestion value={beerEnabled} onChange={setBeerEnabled} />
                </div>
              ) : (
                <div className="mt-8 rounded-[24px] border border-amber-200 bg-amber-50 p-5">
                  <div className="font-black text-amber-950">
                    {t("cashSetup.beerLockedTitle", { name: t("cashSetup.beerFund") })}
                  </div>
                  <p className="mt-1 text-sm font-medium leading-6 text-amber-800/70">
                    {t("cashSetup.beerLockedHint")}
                  </p>
                </div>
              )}
            </section>
          ) : null}

          {safeStepId === "beer_price" ? (
            <section>
              <div className="text-5xl">💰</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                {t("cashSetup.beerPrice")}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                {t("cashSetup.beerPriceTitle")}
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                {t("cashSetup.beerPriceHint")}
              </p>
              <div className="relative mt-8 max-w-sm">
                <input
                  value={beerPrice}
                  onChange={(event) => setBeerPrice(event.target.value)}
                  inputMode="decimal"
                  autoFocus
                  className="w-full rounded-[24px] border-2 border-slate-200 bg-white px-5 py-5 pr-16 text-3xl font-black outline-none transition focus:border-slate-950"
                  placeholder="2,00"
                />
                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-2xl font-black text-slate-400">
                  €
                </span>
              </div>
            </section>
          ) : null}

          {safeStepId === "paypal" ? (
            <section>
              <div className="text-5xl">📲</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                PayPal
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                {t("cashSetup.paypalTitle")}
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                {t("cashSetup.paypalText")}
              </p>
              <input
                value={paypalUrl}
                onChange={(event) => setPaypalUrl(event.target.value)}
                inputMode="url"
                className="mt-8 w-full rounded-[24px] border-2 border-slate-200 bg-white px-5 py-5 text-base font-bold outline-none transition focus:border-slate-950"
                placeholder="https://paypal.me/euername"
              />
              <div className="mt-5 space-y-4">
                <label className="block text-sm font-black">PayPal.Me-Link (optional)
                  <input value={paypalMeUrl} onChange={(event) => setPaypalMeUrl(event.target.value)} inputMode="url" placeholder="https://paypal.me/euername" className="mt-2 w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-semibold" />
                </label>
                <label className="block text-sm font-black">SumUp-Zahlungslink (optional)
                  <input value={sumupUrl} onChange={(event) => setSumupUrl(event.target.value)} inputMode="url" placeholder="https://pay.sumup.com/..." className="mt-2 w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-semibold" />
                </label>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={cashEnabled} onChange={(event) => setCashEnabled(event.target.checked)} /> Barzahlung anbieten</label>
                </div>
                <p className="text-xs leading-5 text-slate-500">Aktivierte Zahlungsarten erscheinen beim Bierkauf. Digitale Zahlungen müssen bis zur automatischen Schnittstelle weiterhin vom Kassenwart geprüft werden.</p>
              </div>
              <button
                type="button"
                onClick={() => setPaypalUrl("")}
                className="mt-3 text-sm font-black text-slate-500"
              >
                {t("cashSetup.noPaypal")}
              </button>
            </section>
          ) : null}

          {safeStepId === "beer_home" ? (
            <section>
              <div className="text-5xl">🏠</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                {t("cashSetup.quickAccess")}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                {t("cashSetup.homeTitle")}
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                {t("cashSetup.homeHint")}
              </p>
              <div className="mt-8">
                <ToggleQuestion
                  value={beerHomeEnabled}
                  onChange={setBeerHomeEnabled}
                  yesTitle={t("cashSetup.homeYes")}
                  noTitle={t("cashSetup.homeNo")}
                />
              </div>
            </section>
          ) : null}

          {safeStepId === "managers" ? (
            <section>
              <div className="text-5xl">🔑</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                {t("cashSetup.treasurer")}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                {t("cashSetup.treasurerTitle")}
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                {t("cashSetup.treasurerHint")}<br/><span className="text-sm text-slate-400">Mehrere Kassenwarte sind möglich. Sie verwalten Beiträge, FBZG und – falls aktiviert – auch die Bierkasse.</span>
              </p>

              <div className="mt-8 max-h-[42vh] space-y-2 overflow-y-auto pr-1">
                {players.map((player) => {
                  const selected = managerIds.includes(player.userId);
                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => toggleManager(player.userId)}
                      className={[
                        "flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition",
                        selected
                          ? "border-slate-950 bg-slate-950 text-white"
                          : "border-slate-200 bg-white text-slate-900",
                      ].join(" ")}
                    >
                      <span className="font-black">{player.name}</span>
                      <span className="text-lg">{selected ? "✓" : "+"}</span>
                    </button>
                  );
                })}
                {players.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm font-medium text-slate-500">
                    {t("cashSetup.noLinkedMembers")}
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}

          {safeStepId === "review" ? (
            <section>
              <div className="text-5xl">✅</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-emerald-600">
                {t("cashSetup.done")}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                {t("cashSetup.reviewTitle")}
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                {t("cashSetup.reviewHint")}
              </p>

              <div className="mt-8 space-y-2">
                {cashboxPilot ? (
                  <>
                    <div className="rounded-2xl bg-teal-50 px-4 py-3 ring-1 ring-teal-200">
                      <div className="text-xs font-black text-teal-700">{locale === "en" ? "Club structure" : "Vereinsstruktur"}</div>
                      <div className="mt-1 text-sm font-bold text-teal-950">{locale === "en"
                        ? "Parent club and its administrators are managed separately in Club settings."
                        : "Dachverein und Vereinsadmins werden separat in den Club-Einstellungen verwaltet."}</div>
                      <Link href="/admin/organization" className="mt-2 inline-flex text-xs font-black text-teal-800 underline underline-offset-2">{locale === "en" ? "Manage parent club" : "Dachverein verwalten"}</Link>
                      <div className="mt-2 text-xs text-teal-800">{pilotStructure.accounts.length === 0
                         ? (locale === "en" ? "No accounts configured yet – add them later under Cashbox → Accounts." : "Noch keine Konten hinterlegt – später unter Mannschaftskasse → Konten einrichten.")
                         : pilotStructure.accounts.length === 1
                           ? (locale === "en" ? "1 real account set up" : "1 echtes Konto erfasst")
                           : `${pilotStructure.accounts.length} ${locale === "en" ? "real accounts set up" : "echte Konten erfasst"}`}</div>
                    </div>
                    <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                      <div className="text-xs font-black text-slate-500">{locale === "en" ? "Cashbox payment options" : "Zahlungswege Mannschaftskasse"}</div>
                      <div className="mt-1 text-sm font-bold text-slate-900">{[
                        pilotStructure.payments.paypalPoolUrl && "PayPal-Pool",
                        pilotStructure.payments.paypalMeUrl && "PayPal.Me",
                        pilotStructure.payments.sumupUrl && "SumUp",
                        pilotStructure.payments.cashEnabled && (locale === "en" ? "Cash" : "Bar")
                      ].filter(Boolean).join(" · ") || "–"}</div>
                    </div>
                    <p className="text-xs leading-5 text-slate-500">{locale === "en"
                      ? "Pilot: saving the structure does not transfer money or link other teams. Real account postings will be enabled only after verification."
                      : "Pilot: Das Speichern verschiebt kein Geld und verbindet keine anderen Mannschaften. Echte Kontobuchungen schalten wir erst nach Prüfung frei."}</p>
                  </>
                ) : null}
                <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                  <span className="font-bold">FBZG</span>
                  <b>{penaltiesEnabled ? t("cashSetup.on") : t("cashSetup.off")}</b>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                  <span className="font-bold">{t("cashSetup.contributions")}</span>
                  <b>{contributionsEnabled ? t("cashSetup.on") : t("cashSetup.off")}</b>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                  <span className="font-bold">{t("cashSetup.beerFund")}</span>
                  <b>{premiumBeer && beerEnabled ? t("cashSetup.on") : t("cashSetup.off")}</b>
                </div>
                {premiumBeer && beerEnabled ? (
                  <>
                    <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                      <span className="font-bold">{t("cashSetup.beerPrice")}</span>
                      <b>{beerPrice || "–"} €</b>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                      <span className="font-bold">PayPal</span>
                      <b>{[paypalUrl, paypalMeUrl, sumupUrl].filter((value) => value.trim()).length + (cashEnabled ? 1 : 0)} Zahlungsarten</b>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                      <span className="font-bold">{t("cashSetup.homeButton")}</span>
                      <b>{beerHomeEnabled ? t("cashSetup.on") : t("cashSetup.off")}</b>
                    </div>
                  </>
                ) : null}
                <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                  <span className="font-bold">Kassenwarte</span>
                  <b>{managerIds.length}</b>
                </div>
              </div>
            </section>
          ) : null}
        </div>

        <div className="z-10 shrink-0 border-t border-slate-200 bg-[#f5f6f8]/95 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              disabled={safeStepIndex === 0}
              className="min-h-12 flex-1 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-black text-slate-700 disabled:cursor-not-allowed disabled:opacity-30"
            >
              {t("cashSetup.back")}
            </button>

            {safeStepId === "review" ? (
              <button
                type="submit"
                className="min-h-12 flex-[1.7] rounded-2xl bg-emerald-500 px-4 text-sm font-black text-white shadow-lg shadow-emerald-500/20"
              >
                {isExistingSetup ? t("cashSetup.saveChanges") : t("cashSetup.start")}
              </button>
            ) : (
              <button
                type="button"
                onClick={goNext}
                disabled={!canContinue}
                className="min-h-12 flex-[1.7] rounded-2xl bg-slate-950 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {safeStepId === "welcome" ? "Einrichtung starten" : safeStepId === "accounts" && pilotStructure.accounts.length === 0
                  ? (locale === "en" ? "Continue without accounts" : "Ohne Konten fortfahren")
                  : t("cashSetup.next")}
              </button>
            )}
          </div>
        </div>
      </form>
    </main>
  );
}
