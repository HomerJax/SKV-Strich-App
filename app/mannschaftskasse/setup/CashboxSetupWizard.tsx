"use client";

import BeerWorkflowHelp from "@/components/cashbox/BeerWorkflowHelp";

import Link from "next/link";
import Image from "next/image";
import { ClipboardList, Landmark, Wallet } from "lucide-react";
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
  withIntroduction?: boolean;
  hasParent?: boolean;
  duesCentral?: boolean;
};

type StepId =
  | "intro_overview"
  | "intro_roles"
  | "intro_structure"
  | "welcome"
  | "modules"
  | "membership_dues"
  | "accounts"
  | "payments"
  | "beer_price"
  | "paypal"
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
        "w-full rounded-2xl border px-4 py-3.5 text-left transition",
        active
          ? "border-slate-900 bg-slate-950 text-white"
          : "border-slate-200 bg-white text-slate-950 hover:border-slate-300",
      ].join(" ")}
    >
      <div className="text-base font-bold">{title}</div>
      <div
        className={[
          "mt-1 text-xs font-medium leading-5",
          active ? "text-white/65" : "text-slate-500",
        ].join(" ")}
      >
        {text}
      </div>
    </button>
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
  withIntroduction = false,
  hasParent = false,
  duesCentral = false,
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
  const [stepId, setStepId] = useState<StepId>(withIntroduction ? "intro_overview" : "welcome");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [manageMembershipDues, setManageMembershipDues] = useState(false);

  const steps = useMemo<StepId[]>(() => {
    const result: StepId[] = withIntroduction
      ? ["intro_overview", "intro_roles", "intro_structure", "modules", "membership_dues", "managers"]
      : ["welcome", "modules", "membership_dues", "managers"];
    if (cashboxPilot && showAdvanced) result.push("accounts", "payments");
    if (premiumBeer && beerEnabled) result.push("beer_price");
    if (premiumBeer && beerEnabled && showAdvanced) result.push("paypal");
    result.push("review");
    return result;
  }, [beerEnabled, premiumBeer, cashboxPilot, showAdvanced, withIntroduction]);

  const safeStepId = steps.includes(stepId) ? stepId : "managers";
  const safeStepIndex = Math.max(0, steps.indexOf(safeStepId));
  const progress = ((safeStepIndex + 1) / steps.length) * 100;
  const stepNames: Record<StepId,string> = { intro_overview:"So funktioniert’s", intro_roles:"Aufgaben & Zugriff", intro_structure:"Kassenbereiche", welcome:"Start", modules:"Bereiche", membership_dues:"Mitgliedsbeiträge", managers:"Verantwortliche", accounts:"Konten", payments:"Zahlungswege", beer_price:"Bierpreis", paypal:"Bierzahlung", review:"Überblick" };
  const stepName=stepNames[safeStepId];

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
      <form action={saveCashboxSetupAction} onSubmit={event => { if (safeStepId !== "review") event.preventDefault(); }} onKeyDown={event => { if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault(); }} className="flex h-full min-h-0 flex-col">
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
        {manageMembershipDues ? <input type="hidden" name="continue_to_dues" value="on" /> : null}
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

        <div className="z-10 shrink-0 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:h-[72px]">
            <div className="flex items-center gap-2"><Image src="/icon-dark.png" alt="strikr" width={40} height={40} className="h-9 w-9 rounded-xl sm:h-10 sm:w-10" priority/><span className="text-[28px] font-black lowercase leading-none tracking-[-.04em] sm:text-[32px]">strikr</span></div>
            <Link href="/mannschaftskasse" className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-700">Schließen</Link>
          </div>
          <div className="border-t border-slate-100 bg-slate-50 px-5 py-3">
            <div className="mx-auto flex max-w-3xl items-center justify-between"><span className="text-xs font-bold text-slate-700">{withIntroduction ? "Einführung & Kasseneinstellungen" : "Kasseneinstellungen"}</span><span className="text-xs font-bold tabular-nums text-slate-500">{safeStepIndex + 1} / {steps.length} · {stepName}</span></div>
            <div className="mx-auto mt-3 h-1 max-w-3xl overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-slate-950 transition-[width]" style={{ width:`${progress}%` }}/></div>
          </div>
        </div>

        <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-y-auto px-5 py-8 sm:justify-center sm:px-8 sm:py-10">
          {error ? (
            <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800">
              {error}
            </div>
          ) : null}

          {safeStepId === "intro_overview" ? (
            <section className="space-y-5">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white"><Wallet size={28} strokeWidth={1.8}/></div>
              <p className="text-xs font-black uppercase tracking-widest text-sky-700">01 · Verständnis</p>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Was ist die Mannschaftskasse?</h1>
              <p className="text-base leading-7 text-slate-600">Einnahmen und Ausgaben werden als Buchungen festgehalten. Der Verlauf zeigt, was passiert ist; offene Posten zeigen, wo noch Zahlungen ausstehen.</p>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">Die Bierkasse und Beiträge haben eigene Abläufe. Ihr müsst nicht alles verwenden.</div>
            </section>
          ) : null}
          {safeStepId === "intro_roles" ? (
            <section className="space-y-5">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white"><ClipboardList size={28} strokeWidth={1.8}/></div>
              <p className="text-xs font-black uppercase tracking-widest text-sky-700">02 · Verständnis</p>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Wer verwaltet, wer sieht was?</h1>
              <p className="text-base leading-7 text-slate-600">Teamadmins und ausgewählte Kassenwarte verwalten Buchungen und prüfen gemeldete Zahlungen. Spieler sehen ihre persönlichen offenen Posten und die vorgesehenen Übersichten.</p>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">Eine Zahlung gilt erst nach Bestätigung des tatsächlichen Geldeingangs als erledigt.</div>
            </section>
          ) : null}
          {safeStepId === "intro_structure" ? (
            <section className="space-y-5">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white"><Landmark size={28} strokeWidth={1.8}/></div>
              <p className="text-xs font-black uppercase tracking-widest text-sky-700">03 · Übergang zur Einrichtung</p>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Alles dort, wo es hingehört.</h1>
              <p className="text-base leading-7 text-slate-600">{hasParent
                ? duesCentral
                  ? "Bei euch werden Mitgliedsbeiträge zentral im Dachverein verwaltet. Die Teamkasse und optionalen Bereiche bleiben davon getrennt."
                  : "Eure Mannschaft ist mit einem Dachverein verbunden. Beiträge werden derzeit je Mannschaft verwaltet, die Kassenbereiche bleiben getrennt."
                : "Neben der normalen Mannschaftskasse gibt es optional Teambeiträge, Strafen und Bierkasse. Einen Dachverein braucht ihr dafür nicht."}</p>
              <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm leading-6 text-slate-800"><b>Als Nächstes richtet ihr eure Kasse ein.</b> Alle bisherigen Werte sind bereits übernommen. Erst am Ende wird gespeichert.</div>
            </section>
          ) : null}

          {safeStepId === "welcome" ? (
            <section className="space-y-5">
              <div className="text-xs font-black uppercase tracking-[.2em] text-sky-700">STRIKR · Mannschaftskasse</div>
              <h1 className="max-w-xl text-3xl font-black tracking-tight sm:text-4xl">{isExistingSetup ? "Eure Kasse anpassen" : "Eure Mannschaftskasse. Einfach eingerichtet."}</h1>
              <p className="max-w-xl text-base leading-7 text-slate-600">Einnahmen, Ausgaben und offene Posten übersichtlich verwalten. Bierkasse, Beiträge und Strafen sind optional.</p>
              <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">Wähle die Bereiche, bestimme bei Bedarf einen Kassenwart und starte die Kasse. Zusätzliche Konten und Zahlungsarten kannst du jederzeit später einrichten.</p>
              {isExistingSetup ? <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Eure vorhandenen Einstellungen sind bereits übernommen. Änderungen werden erst beim abschließenden Speichern aktiv.</p> : <p className="text-sm text-slate-500">Für die normale Kasse braucht ihr weder Bankdaten noch PayPal. Das könnt ihr jederzeit nachtragen.</p>}
            </section>
          ) : null}

          {safeStepId === "modules" ? (
            <section className="space-y-5">
              <p className="text-xs font-black uppercase tracking-[.2em] text-sky-700">Eure Bereiche</p>
              <h1 className="text-3xl font-black tracking-tight">Was wollt ihr nutzen?</h1>
              <p className="text-sm leading-6 text-slate-600">Die normale Mannschaftskasse ist immer dabei. Hier entscheidest du, welche zusätzlichen Bereiche eure Mannschaft wirklich benötigt.</p>
              <div className="rounded-2xl bg-slate-950 p-4 text-white">
                <span className="font-bold">Mannschaftskasse</span>
                <span className="float-right text-xs font-bold text-white/75">Immer dabei</span>
                <p className="mt-1 text-xs leading-5 text-white/75">Zum Beispiel: 50 € für einen neuen Spielball in der Kasse erfassen oder eine Ausgabe für Platzmiete buchen.</p>
              </div>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {([
                  {key:"penalties",title:"Strafen",detail:"Zum Beispiel 2 € für Zuspätkommen oder eine Kiste für einen verschossenen Elfmeter. Offene Strafen werden den Spielern angezeigt.",active:penaltiesEnabled,toggle:()=>setPenaltiesEnabled(!penaltiesEnabled)},
                  {key:"contributions",title:"Teamumlagen / Mannschaftsbeiträge",detail:"Zum Beispiel: Jeder zahlt 10 € für die Weihnachtsfeier oder einen gemeinsamen Ausflug. Das sind interne Teamumlagen – nicht die Mitgliedsbeiträge an den Verein.",active:contributionsEnabled,toggle:()=>setContributionsEnabled(!contributionsEnabled)},
                  {key:"beer",title:"Bierkasse",detail:"Wer hat ein Bier genommen, was ist noch offen und wer hat am meisten ausgegeben? Mit eigener Rangliste und Zahlungsbestätigung.",active:beerEnabled,toggle:()=>setBeerEnabled(!beerEnabled)}
                ] as const).map(item=><label key={item.key} className="flex cursor-pointer items-center justify-between gap-4 px-4 py-4">
                  <span><span className="block text-sm font-bold text-slate-950">{item.title}</span><span className="mt-1 block text-xs text-slate-500">{item.detail}</span></span>
                  <input type="checkbox" checked={item.active} onChange={item.toggle} className="h-5 w-5 shrink-0 accent-slate-950"/>
                </label>)}
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                <label className="flex cursor-pointer items-start justify-between gap-4">
                  <span><span className="block text-sm font-bold text-slate-950">Zusätzliche Einstellungen anzeigen</span>
                    <span className="mt-1 block text-xs leading-5 text-slate-500">Nur bei Bedarf: Zahlungsarten für die Bierkasse (PayPal, SumUp, Barzahlung), Bierkasse auf Home anzeigen und – sofern verfügbar – getrennte Kassenkonten. Sonst kannst du diese Punkte überspringen.</span></span>
                  <input type="checkbox" checked={showAdvanced} onChange={event=>setShowAdvanced(event.target.checked)} className="mt-1 h-5 w-5 accent-slate-950"/>
                </label>
              </div>
              <p className="text-xs leading-5 text-slate-500">Diese Auswahl legt nur fest, welche Bereiche ihr nutzt. Es werden hier noch keine Beiträge, Strafen oder Zahlungen angelegt. Gespeichert wird erst im letzten Schritt.</p>
            </section>
          ) : null}

          {safeStepId === "membership_dues" ? (
            <section className="space-y-5">
              <p className="text-xs font-black uppercase tracking-widest text-sky-700">Mitgliedsbeiträge · eigener Bereich</p>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Soll strikr auch eure Mitgliedsbeiträge verwalten?</h1>
              <p className="text-sm leading-6 text-slate-600">Gemeint ist zum Beispiel der jährliche Vereinsbeitrag von 30 € pro Mitglied. Das ist etwas anderes als eine einmalige Mannschaftsumlage für eine Feier oder Ausrüstung.</p>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h2 className="text-sm font-black text-slate-950">So funktioniert die Beitragsverwaltung</h2>
                <div className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                  <p><b className="text-slate-900">Beitrag festlegen:</b> Beitragshöhe und Beitragsjahr angeben. Erst dann werden offene Posten erstellt.</p>
                  <p><b className="text-slate-900">Bezahlung:</b> Mitglieder können über hinterlegte PayPal- oder SumUp-Links bezahlen, alternativ per Überweisung oder bar.</p>
                  <p><b className="text-slate-900">Zahlungsstatus:</b> Offen → Zahlung gemeldet → vom Kassenwart bestätigt. Eine Zahlung wird nicht automatisch durch PayPal oder SumUp bestätigt.</p>
                </div>
              </div>
              {hasParent?<p className="rounded-xl bg-sky-50 px-4 py-3 text-xs leading-5 text-sky-900">{duesCentral?"Bei euch laufen Mitgliedsbeiträge zentral über den Dachverein. Die separate Beitragsverwaltung ist dafür zuständig.":"Bei euch werden Mitgliedsbeiträge derzeit je Mannschaft verwaltet. Der Dachvereins-Admin kann die Verwaltung zentral umstellen."}</p>:null}
              <div className="grid gap-3">
                <button type="button" onClick={()=>setManageMembershipDues(true)} className={`rounded-2xl border-2 p-4 text-left ${manageMembershipDues?"border-slate-950 bg-slate-950 text-white":"border-slate-200 bg-white"}`}>
                  <span className="block font-black">Ja, Mitgliedsbeiträge verwalten</span><span className={`mt-1 block text-xs leading-5 ${manageMembershipDues?"text-white/75":"text-slate-500"}`}>Nach dem Speichern die Beitragsverwaltung öffnen und den Jahresbeitrag sowie PayPal/SumUp bei Bedarf einrichten.</span>
                </button>
                <button type="button" onClick={()=>setManageMembershipDues(false)} className={`rounded-2xl border-2 p-4 text-left ${!manageMembershipDues?"border-slate-950 bg-slate-950 text-white":"border-slate-200 bg-white"}`}>
                  <span className="block font-black">Nein, vorerst nicht</span><span className={`mt-1 block text-xs leading-5 ${!manageMembershipDues?"text-white/75":"text-slate-500"}`}>Keine Beitragsforderungen anlegen. Die Funktion ist später jederzeit erreichbar.</span>
                </button>
              </div>
              <p className="text-xs leading-5 text-slate-500">Die Auswahl legt noch keine Beiträge an. Ein Jahresbeitrag wird erst durch ausdrückliches Anlegen in der Beitragsverwaltung fällig.</p>
            </section>
          ) : null}

          {cashboxPilot && (safeStepId === "accounts" || safeStepId === "payments") ? (
            <CashboxPilotStructureSteps step={safeStepId} value={pilotStructure} onChange={setPilotStructure} />
          ) : null}

          {safeStepId === "beer_price" ? (
            <section>
              <div className="text-4xl">🍺</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                {t("cashSetup.beerPrice")}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                {t("cashSetup.beerPriceTitle")}
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                {t("cashSetup.beerPriceHint")}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">Dieser Betrag wird pro Bier in eurer Bierkasse verwendet. Er hat nichts mit den normalen Mannschaftsbeiträgen zu tun.</p>
              <div className="relative mt-6 max-w-sm">
                <input
                  value={beerPrice}
                  onChange={(event) => setBeerPrice(event.target.value)}
                  inputMode="decimal"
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
              <div className="text-4xl">🍺</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                Zahlungsarten · ausschließlich Bierkasse
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                Wie bezahlen eure Spieler die Bierkasse?
              </h1>
              <p className="mt-3 max-w-xl text-base font-medium leading-7 text-slate-500">
                Hier hinterlegst du freiwillig die Zahlungswege für Bier. Das ist keine allgemeine Einstellung für eure Mannschaftskasse. Meldungen werden weiterhin vom Verantwortlichen geprüft.
              </p>
              <label className="mt-6 block text-sm font-bold text-slate-800">PayPal-Link für die Bierkasse (optional)</label>
              <input
                value={paypalUrl}
                onChange={(event) => setPaypalUrl(event.target.value)}
                inputMode="url"
                className="mt-2 w-full rounded-[20px] border-2 border-slate-200 bg-white px-4 py-4 text-base font-bold outline-none transition focus:border-slate-950"
                placeholder="https://paypal.me/euername"
              />
              <div className="mt-5 space-y-4">
                <label className="block text-sm font-black">Alternativer PayPal.Me-Link für Bier (optional)
                  <input value={paypalMeUrl} onChange={(event) => setPaypalMeUrl(event.target.value)} inputMode="url" placeholder="https://paypal.me/euername" className="mt-2 w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-semibold" />
                </label>
                <label className="block text-sm font-black">SumUp-Link für die Bierkasse (optional)
                  <input value={sumupUrl} onChange={(event) => setSumupUrl(event.target.value)} inputMode="url" placeholder="https://pay.sumup.com/..." className="mt-2 w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-semibold" />
                </label>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={cashEnabled} onChange={(event) => setCashEnabled(event.target.checked)} /> Barzahlung anbieten</label>
                </div>
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold"><span>Bierkasse als Schnellzugriff auf der Startseite anzeigen</span><input type="checkbox" checked={beerHomeEnabled} onChange={event=>setBeerHomeEnabled(event.target.checked)} className="h-5 w-5 accent-slate-950"/></label><p className="text-xs leading-5 text-slate-500">Nur hinterlegen, was ihr wirklich nutzt. Digitale Zahlungen muss der Kassenwart bis zur automatischen Schnittstelle bestätigen.</p>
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

          {safeStepId === "managers" ? (
            <section>
              <div className="text-xs font-black uppercase tracking-widest text-sky-700">Verantwortung</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-slate-400">
                {t("cashSetup.treasurer")}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                Wer kümmert sich um die Kasse?
              </h1>
              <p className="mt-3 max-w-xl text-base leading-7 text-slate-600">
                Teamadmins behalten den Zugriff. Optional kannst du weitere Personen bestimmen, die Einnahmen, Ausgaben und offene Zahlungen verwalten dürfen. Du musst niemanden auswählen.
              </p>

              <div className="mt-5 max-h-[42vh] space-y-2 overflow-y-auto pr-1">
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
              <p className="mt-3 text-xs leading-5 text-slate-500">Niemand ausgewählt? Kein Problem: Teamadmins behalten den Zugriff. Du kannst Kassenwarte später ergänzen.</p>
            </section>
          ) : null}

          {safeStepId === "review" ? (
            <section>
              <div className="text-xs font-black uppercase tracking-widest text-sky-700">Letzter Schritt</div>
              <div className="mt-6 text-xs font-black uppercase tracking-[.2em] text-emerald-600">
                {t("cashSetup.done")}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                So startet eure Kasse
              </h1>
              <p className="mt-3 max-w-xl text-base leading-7 text-slate-600">
                Hier siehst du alle Einstellungen auf einen Blick. Diese Seite bleibt geöffnet, bis du ausdrücklich auf „Speichern“ klickst. Vorher wird nichts geändert und es werden keine Buchungen erzeugt.
              </p>

              <div className="mt-6 space-y-2">
                <div className="flex items-center justify-between rounded-2xl bg-slate-950 px-4 py-4 text-white">
                  <span className="font-bold">Normale Mannschaftskasse</span><b>Bereit</b>
                </div>
                {cashboxPilot && showAdvanced ? (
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
                  <span className="font-bold">Strafen</span>
                  <b>{penaltiesEnabled ? t("cashSetup.on") : t("cashSetup.off")}</b>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                  <span className="font-bold">Teamumlagen / Mannschaftsbeiträge</span>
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
                      <span className="font-bold">Zahlungsarten Bierkasse</span>
                      <b>{[paypalUrl, paypalMeUrl, sumupUrl].filter((value) => value.trim()).length + (cashEnabled ? 1 : 0)} Zahlungsarten</b>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                      <span className="font-bold">{t("cashSetup.homeButton")}</span>
                      <b>{beerHomeEnabled ? t("cashSetup.on") : t("cashSetup.off")}</b>
                    </div>
                  </>
                ) : null}
                <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                  <span className="font-bold">Mitgliedsbeiträge</span>
                  <b>{manageMembershipDues?"Danach einrichten":"Später"}</b>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                  <span className="font-bold">Kassenwarte</span>
                  <b>{managerIds.length}</b>
                </div>
                <p className="pt-2 text-xs leading-5 text-slate-500">Das Speichern übernimmt nur eure Auswahl. Ein vorhandener Kassenbestand kann später separat eingetragen werden. Es werden keine Geldbewegungen erzeugt.</p>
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
                {isExistingSetup ? "Änderungen speichern" : "Einstellungen speichern"}
              </button>
            ) : (
              <button
                type="button"
                onClick={goNext}
                disabled={!canContinue}
                className="min-h-12 flex-[1.7] rounded-2xl bg-slate-950 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {safeStepId === "intro_structure" ? "Zu den Einstellungen" : safeStepId === "intro_overview" || safeStepId === "intro_roles" ? "Weiter" : safeStepId === "welcome" ? "Einrichtung starten" : safeStepId === "accounts" && pilotStructure.accounts.length === 0
                  ? (locale === "en" ? "Continue without accounts" : "Ohne Konten fortfahren")
                  : safeStepId === "modules" ? "Weiter zu Mitgliedsbeiträgen" : safeStepId === "membership_dues" ? "Weiter zu Verantwortlichen" : t("cashSetup.next")}
              </button>
            )}
          </div>
        </div>
      </form>
    </main>
  );
}
