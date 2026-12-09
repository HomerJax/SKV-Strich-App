"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  Award,
  CalendarDays,
  ChartColumn,
  Check,
  Home,
  LockKeyhole,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Users,
  Wallet,
  Play,
  Square,
} from "lucide-react";
import AchievementBadgeVisual from "@/components/badges/AchievementBadgeVisual";
import LandingPageTracker from "@/components/analytics/LandingPageTracker";
import TeamBalanceReveal from "./TeamBalanceReveal";
import SeasonChampionTrophy from "@/components/awards/SeasonChampionTrophy";
import { addRanks } from "@/app/standings/standings-ui";
import { generateBalancedTeamMap } from "@/lib/team-generator/server-balanced";
import { playerGeneratorScore } from "@/app/sessions/[id]/session-ui";
import type { Player } from "@/app/sessions/[id]/session-types";
import {
  DEFAULT_PRESENT_IDS,
  DEMO_BADGES,
  DEMO_CLUB,
  DEMO_PLAYERS,
  DEMO_RECENT_SESSIONS,
  DEMO_STANDINGS,
  getDemoPlayer,
  type DemoPlayer,
  type DemoStanding,
} from "@/lib/demo/data";

type DemoView = "home" | "training" | "standings" | "stats" | "badges" | "cashbox" | "season";
type TeamSide = "A" | "B";
type TeamMap = Record<number, TeamSide>;
type DemoMatch = { teams: TeamMap; goalsA: number; goalsB: number };

// One completed example training, one game, no database writes.
type DemoRank = DemoStanding & { rank: number };
function updatedStandings(match: DemoMatch | null): DemoRank[] {
  const rows = new Map(DEMO_STANDINGS.map(row => [row.playerId, { ...row }]));
  if (match) {
    const winner = match.goalsA === match.goalsB ? null : match.goalsA > match.goalsB ? "A" : "B";
    for (const [id, side] of Object.entries(match.teams)) {
      const playerId = Number(id);
      const row = rows.get(playerId) ?? { playerId, appearances: 0, wins: 0, points: 0, streak: 0 };
      const won = winner === side;
      rows.set(playerId, { ...row, appearances: row.appearances + 1, wins: row.wins + Number(won), streak: winner === null ? row.streak : won ? row.streak + 1 : 0 });
    }
  }
  const ranked = addRanks([...rows.values()].map(row => ({
    player_id: row.playerId, name: getDemoPlayer(row.playerId)?.name ?? "",
    wins: row.wins, sessions: row.appearances, mvps: 0, currentWinStreak: row.streak,
    currentLossStreak: 0, currentAttendanceStreak: 0
  })));
  return ranked.map(row => ({ ...rows.get(row.player_id)!, rank: row.rank }));
}

function scrollToDemo(id: string) {
  window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" }));
}

type DemoAppProps = {
  logoUrl: string;
  recording?: boolean;
};

const NAV_ITEMS: Array<{
  key: DemoView;
  label: string;
  icon: typeof Home;
}> = [
  { key: "home", label: "Home", icon: Home },
  { key: "training", label: "Training", icon: Users },
  { key: "standings", label: "Tabelle", icon: Trophy },
  { key: "stats", label: "Stats", icon: ChartColumn },
  { key: "badges", label: "Badges", icon: Award },
  { key: "cashbox", label: "Kasse", icon: Wallet },
];

function positionLabel(position: DemoPlayer["position"]) {
  if (position === "goalkeeper") return "Torwart";
  if (position === "defense") return "Hinten";
  return "Vorne";
}

// Adapt only public example players to the production calculation engine.
const DEMO_BALANCE_OPTIONS = { useStrength: true, useCategories: true, balanceCategories: [
  { key: "u32", label: "Ü32", isStrong: true },
  { key: "ah", label: "AH", isStrong: false },
] };
function toGeneratorPlayer(player: DemoPlayer): Player {
  return { id: player.id, name: player.name, age_group: player.category,
    category_key: player.category === "Ü32" ? "u32" : "ah",
    preferred_position: player.position, strength: player.strength,
    balance_group: player.balanceGroup ?? null, is_active: true };
}
function playerScore(player: DemoPlayer) {
  return playerGeneratorScore(toGeneratorPlayer(player), DEMO_BALANCE_OPTIONS);
}
function buildBalancedTeams(players: DemoPlayer[]): TeamMap {
  if (players.length < 2) return {};
  const { teams } = generateBalancedTeamMap(players.map(toGeneratorPlayer), DEMO_BALANCE_OPTIONS);
  const map: TeamMap = {};
  for (const player of players) {
    const side = teams[player.id];
    if (side === "A" || side === "B") map[player.id] = side;
  }
  return map;
}

function DemoPill() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-amber-900">
      <Sparkles className="h-3 w-3" />
      Demo
    </span>
  );
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
      <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-500">{label}</div>
      <div className="mt-1 text-2xl font-black tracking-tight text-zinc-950">{value}</div>
      <div className="mt-1 text-xs leading-5 text-zinc-500">{hint}</div>
    </div>
  );
}

function HomeView({ onOpenTraining }: { onOpenTraining: () => void }) {
  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-[28px] bg-black p-6 text-white shadow-xl sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <DemoPill />
          <span className="text-xs font-semibold text-white/50">Donnerstag · 19:00 Uhr</span>
        </div>
        <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">Teste faire Teams in Sekunden.</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
          Anwesenheit auswählen, faire Teams generieren und direkt sehen, wie strikr den Trainingsabend organisiert.
        </p>
        <button
          type="button"
          onClick={onOpenTraining}
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-black transition hover:bg-zinc-100"
        >
          Faire Teams ausprobieren
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard label="Kader" value={`${DEMO_PLAYERS.length}`} hint="Spieler in dieser Demo" />
        <MetricCard label="Aktuelle Serie" value="3 Siege" hint="Form wird automatisch sichtbar" />
        <MetricCard label="Nächstes Training" value="Donnerstag" hint="19:00 Uhr · Demo-Session" />
      </div>

      <section className="rounded-[24px] border border-black/10 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.12em] text-zinc-500">Letzte Trainings</div>
            <h2 className="mt-1 text-xl font-black text-zinc-950">Was zuletzt passiert ist</h2>
          </div>
          <CalendarDays className="h-6 w-6 text-zinc-400" />
        </div>
        <div className="mt-4 divide-y divide-zinc-100">
          {DEMO_RECENT_SESSIONS.map((session) => (
            <div key={session.date} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <div>
                <div className="font-bold text-zinc-900">{session.label}</div>
                <div className="mt-0.5 text-xs text-zinc-500">{session.date} · {session.participants} Teilnehmer</div>
              </div>
              <div className="rounded-xl bg-zinc-950 px-3 py-1.5 text-sm font-black text-white">{session.score}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function TrainingView({
  presentIds,
  setPresentIds,
  teams,
  setTeams,
  match,
  onResult,
  recording,
}: {
  presentIds: number[];
  setPresentIds: (ids: number[]) => void;
  teams: TeamMap | null;
  setTeams: (teams: TeamMap | null) => void;
  match: DemoMatch | null;
  onResult: (match: DemoMatch | null) => void;
  recording: boolean;
}) {
  const [goalsA, setGoalsA] = useState(String(match?.goalsA ?? 7));
  const [goalsB, setGoalsB] = useState(String(match?.goalsB ?? 5));
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationRun, setGenerationRun] = useState(0);
  const generationTimer = useRef<number | null>(null);

  const presentPlayers = DEMO_PLAYERS.filter((player) => presentIds.includes(player.id));
  const teamA = teams ? presentPlayers.filter((player) => teams[player.id] === "A") : [];
  const teamB = teams ? presentPlayers.filter((player) => teams[player.id] === "B") : [];
  const scoreA = teamA.reduce((sum, player) => sum + playerScore(player), 0);
  const scoreB = teamB.reduce((sum, player) => sum + playerScore(player), 0);

  function cancelGeneration() {
    if (generationTimer.current !== null) {
      window.clearTimeout(generationTimer.current);
      generationTimer.current = null;
    }
    setIsGenerating(false);
  }

  function togglePresence(playerId: number) {
    cancelGeneration();
    const next = presentIds.includes(playerId)
      ? presentIds.filter((id) => id !== playerId)
      : [...presentIds, playerId];
    setPresentIds(next);
    setTeams(null);
    onResult(null);
  }

  function generate() {
    if (presentPlayers.length < 2 || isGenerating) return;

    const nextTeams = buildBalancedTeams(presentPlayers);
    cancelGeneration();
    setTeams(null);
    onResult(null);
    setIsGenerating(true);

    generationTimer.current = window.setTimeout(() => {
      setTeams(nextTeams);
      setGenerationRun((run) => run + 1);
      setIsGenerating(false);
      generationTimer.current = null;
    }, 650);
  }

  useEffect(() => () => { if (generationTimer.current !== null) window.clearTimeout(generationTimer.current); }, []);
  useEffect(() => { if (!recording && generationRun > 0 && teams) scrollToDemo("demo-teams"); }, [generationRun, teams, recording]);

  function reset() {
    cancelGeneration();
    setPresentIds(DEFAULT_PRESENT_IDS);
    setTeams(null);
    setGoalsA("7");
    setGoalsB("5");
    onResult(null);
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] border border-black/10 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2"><DemoPill /><span className="text-xs font-semibold text-zinc-500">lokal in deinem Browser</span></div>
            <h1 className="mt-3 text-2xl font-black text-zinc-950">{recording ? "Donnerstagstraining" : "Dein Trainingsabend"}</h1>
            <p className="mt-1 text-sm text-zinc-600">Die Beispielspieler sind schon ausgewählt. Teste die faire Einteilung oder passe die Anwesenheit an.</p>
          </div>
          <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-bold text-zinc-700 hover:bg-zinc-50">
            <RotateCcw className="h-3.5 w-3.5" /> Zurücksetzen
          </button>
        </div>

        <div className="mt-5 flex items-center justify-between rounded-2xl bg-zinc-950 px-4 py-3 text-white">
          <div><div className="text-xs text-white/50">Anwesend</div><div className="text-xl font-black">{presentIds.length}</div></div>
          <div className="text-right"><div className="text-xs text-white/50">Teamgröße</div><div className="text-xl font-black">{Math.ceil(presentIds.length / 2)} : {Math.floor(presentIds.length / 2)}</div></div>
        </div>


        <div className="mt-4 rounded-2xl border border-cyan-200 bg-cyan-50 p-4">
          <p className="text-[11px] font-black uppercase tracking-[0.12em] text-cyan-900">
            Bereit zum Ausprobieren
          </p>
          <p className="mt-1 mb-3 text-sm font-medium leading-6 text-slate-700">
            {presentPlayers.length} Spieler sind bereits ausgewählt. Ein Klick und du siehst, wie strikr die Teams aufteilt.
          </p>
        <button
          type="button"
          onClick={generate}
          data-analytics-event="demo_generate_click"
          disabled={presentPlayers.length < 2 || isGenerating}
          className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#0c1822] px-5 py-3.5 text-base font-extrabold text-white shadow-lg transition hover:bg-[#17334a] disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
        >
          {isGenerating ? (
            <>
              <Sparkles className="h-4 w-4 animate-pulse" /> Teams werden berechnet …
            </>
          ) : (
            <>
              <Shuffle className="h-4 w-4" /> Jetzt faire Teams erstellen
            </>
          )}
        </button>
          <p className="mt-3 text-xs text-slate-600">
            Alles nur Demo – du brauchst weder Account noch eigene Spieler.
          </p>
        </div>

        <details className="group mt-4 rounded-2xl border border-zinc-200 bg-zinc-50">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-zinc-900">
            <span>Anwesenheit anpassen ({presentPlayers.length} ausgewählt)</span>
            <span className="text-xl text-zinc-500 transition group-open:rotate-180">⌄</span>
          </summary>
          <div className="border-t border-zinc-200 p-3 sm:p-4">
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_PLAYERS.map((player) => {
            const active = presentIds.includes(player.id);
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => togglePresence(player.id)}
                className={`flex items-center justify-between gap-3 rounded-2xl border px-3 py-3 text-left transition ${
                  active ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{player.name}</div>
                  <div className={`mt-0.5 text-[11px] ${active ? "text-white/55" : "text-zinc-500"}`}>{player.category} · {positionLabel(player.position)} · Stärke {player.strength}</div>
                </div>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${active ? "border-white/30 bg-white text-black" : "border-zinc-300"}`}>
                  {active ? <Check className="h-3.5 w-3.5" /> : null}
                </span>
              </button>
            );
          })}
        </div>
          </div>
        </details>
      </section>

      {isGenerating ? (
        <section className="overflow-hidden rounded-[28px] bg-zinc-950 p-5 text-white shadow-xl">
          <div className="flex items-center gap-2 text-sm font-black">
            <Sparkles className="h-4 w-4 animate-pulse text-emerald-300" />
            strikr berechnet die fairste Aufteilung …
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="h-24 animate-pulse rounded-2xl bg-white/[0.06]" />
            <div className="h-24 animate-pulse rounded-2xl bg-white/[0.06]" />
          </div>
        </section>
      ) : null}

      {teams ? (
        <div id="demo-teams" className="scroll-mt-40 space-y-3">{!recording?<button type="button" onClick={()=>scrollToDemo("demo-result")} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm font-black text-cyan-950">Teams stehen – Ergebnis eingeben <ArrowRight className="h-4 w-4"/></button>:null}<TeamBalanceReveal
          teamA={teamA}
          teamB={teamB}
          scoreA={scoreA}
          scoreB={scoreB}
          runId={generationRun}
        /></div>
      ) : null}

      {teams && recording ? (
        <div className="rounded-[24px] border border-cyan-200 bg-[#08121d] p-5 text-white shadow-sm"><div className="text-[11px] font-black uppercase tracking-[0.15em] text-cyan-300">Das war erst der Anfang.</div><h2 className="mt-2 text-xl font-black">Jetzt mit deinem eigenen Team spielen.</h2><p className="mt-2 text-sm leading-6 text-white/70">Alle Zusagen, die fairen Teams und eure Ergebnisse an einem Ort. Starte kostenlos mit deiner Mannschaft.</p><Link href="/signup?next=%2Fclub-setup" data-analytics-event="demo_signup_after_teams_click" className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-black text-slate-950">Eigenes Team kostenlos starten <ArrowRight className="h-4 w-4"/></Link></div>
      ) : null}

      {teams && !recording ? (
        <button type="button" onClick={() => scrollToDemo("demo-result")} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0c1822] px-4 py-3 text-sm font-black text-white">
          Weiter zum Spielergebnis <ArrowRight className="h-4 w-4" />
        </button>
      ) : null}

      {teams ? (
        <section id="demo-result" className="scroll-mt-40 rounded-[24px] border border-black/10 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><Trophy className="h-5 w-5" /><h2 className="text-xl font-black text-zinc-950">Ergebnis ausprobieren</h2></div>
          <p className="mt-1 text-sm text-zinc-600">Wer gewinnt heute? Gib ein Ergebnis ein und sieh, wie sich eure interne Liga verändert.</p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="text-xs font-bold text-zinc-600">Team A<input value={goalsA} onChange={(event) => setGoalsA(event.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" className="mt-1 block w-20 rounded-xl border border-zinc-300 px-3 py-2 text-center text-xl font-black" /></label>
            <div className="pb-2 text-xl font-black text-zinc-400">:</div>
            <label className="text-xs font-bold text-zinc-600">Team B<input value={goalsB} onChange={(event) => setGoalsB(event.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" className="mt-1 block w-20 rounded-xl border border-zinc-300 px-3 py-2 text-center text-xl font-black" /></label>
            <button type="button" disabled={!goalsA || !goalsB} data-analytics-event="demo_result_save_click" onClick={() => onResult({ teams, goalsA: Number(goalsA), goalsB: Number(goalsB) })} className="min-h-12 w-full rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-zinc-800 disabled:opacity-40 sm:w-auto">{recording ? "Demo-Ergebnis speichern" : "Ergebnis speichern & Training abschließen"}</button>
          </div>
          {match ? <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">✓ Ergebnis {match.goalsA}:{match.goalsB} in deiner Demo gespeichert.</div> : null}
        </section>
      ) : null}
    </div>
  );
}

function StandingsView({ match, onSeason }: { match: DemoMatch | null; onSeason?: () => void }) {
  const standings = updatedStandings(match);
  const oldRanks = new Map(updatedStandings(null).map(row => [row.playerId,row.rank]));
  const movement = standings.map(row => ({row, rank:row.rank, previous:oldRanks.get(row.playerId), delta:(oldRanks.get(row.playerId) ?? row.rank)-row.rank})).filter(item => item.previous !== undefined && item.delta !== 0);
  const risers = movement.filter(item=>item.delta>0).sort((a,b)=>b.delta-a.delta).slice(0,3);
  const fallers = movement.filter(item=>item.delta<0).sort((a,b)=>a.delta-b.delta).slice(0,2);
  const participants = standings.filter(row=>match?.teams[row.playerId]);
  const [pickedPlayer,setPickedPlayer] = useState<number|null>(null);
  const personal = participants.find(row=>row.playerId===pickedPlayer) ?? participants[0];
  const delta = personal ? (oldRanks.get(personal.playerId) ?? personal.rank)-personal.rank : 0;
  return (
    <section className="rounded-[28px] border border-black/10 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div><div className="text-xs font-bold uppercase tracking-[0.12em] text-zinc-500">Saison 2026</div><h1 className="mt-1 text-2xl font-black text-zinc-950">Tabelle</h1></div>
        <Trophy className="h-7 w-7 text-zinc-400" />
      </div>
      {match ? <div className="mt-4 space-y-3">
        <div className="rounded-2xl bg-[#081522] p-4 text-white">
          <div className="text-xs font-black uppercase tracking-widest text-cyan-300">Dein Ergebnis zählt</div>
          <div className="mt-2 text-3xl font-black tabular-nums">{match.goalsA} : {match.goalsB}</div>
          <p className="mt-2 text-sm text-white/75">{match.goalsA===match.goalsB?"Unentschieden – kein zusätzlicher Sieg.":`Team ${match.goalsA>match.goalsB?"A":"B"} gewinnt. Jeder Spieler des Siegerteams erhält einen Sieg.`} Die Tabelle sortiert wie in strikr nach Siegen und Teilnahmen.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">{[...risers,...fallers].map(item=><div key={item.row.playerId} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3"><span className="font-bold">{getDemoPlayer(item.row.playerId)?.name}</span><span className={item.delta>0?"font-black text-emerald-700":"font-black text-rose-700"}>{item.delta>0?"↑":"↓"} {Math.abs(item.delta)} · Platz {item.rank}</span></div>)}</div>
        {!movement.length?<p className="rounded-xl bg-zinc-100 p-3 text-sm text-zinc-700">Diesmal bleiben die bisherigen Platzierungen gleich. Siege und Teilnahmen sind trotzdem aktualisiert.</p>:null}
        <div className="rounded-2xl border border-zinc-200 p-3"><div className="mb-2 text-xs font-black uppercase tracking-widest text-zinc-500">Aktuelle Top 5</div>{standings.slice(0,5).map(row=><div key={row.playerId} className="flex items-center justify-between gap-2 border-b border-zinc-100 py-2 text-sm last:border-0"><span className="font-bold">{row.rank}. {getDemoPlayer(row.playerId)?.name}</span><b className="tabular-nums">{row.wins} Siege</b></div>)}</div>
        {personal?<section className="rounded-2xl bg-slate-950 p-4 text-white">
          <p className="text-xs font-black uppercase tracking-widest text-cyan-300">Dein persönlicher Trainingsmoment</p>
          <label className="mt-3 block text-xs text-white/70">Schlüpfe in die Rolle eines Spielers<select value={personal.playerId} onChange={e=>setPickedPlayer(Number(e.target.value))} className="mt-1 block w-full rounded-lg bg-white px-3 py-2 text-sm font-bold text-slate-950">{participants.map(row=><option key={row.playerId} value={row.playerId}>{getDemoPlayer(row.playerId)?.name}</option>)}</select></label>
          <div className="mt-4 flex items-center justify-between"><div><div className="text-2xl font-black">{getDemoPlayer(personal.playerId)?.name}</div><div className="mt-1 text-sm text-white/70">{match.goalsA===match.goalsB?"Unentschieden":match.teams[personal.playerId]===(match.goalsA>match.goalsB?"A":"B")?"Heute gewonnen!":"Heute leider verloren."}</div></div><div className="text-right"><div className="text-3xl font-black">#{personal.rank}</div><div className={delta>0?"font-bold text-emerald-300":delta<0?"font-bold text-rose-300":"text-sm text-white/60"}>{oldRanks.has(personal.playerId)?delta>0?"↑ +"+delta:delta<0?"↓ "+Math.abs(delta):"Unverändert":"Neu in der Tabelle"}</div></div></div>
          <div className="mt-4 grid grid-cols-2 gap-2"><div className="rounded-xl bg-white/10 p-3"><div className="text-xs text-white/60">Saisonsiege</div><div className="text-xl font-black">{personal.wins}</div></div><div className="rounded-xl bg-white/10 p-3"><div className="text-xs text-white/60">Teilnahmen</div><div className="text-xl font-black">{personal.appearances}</div></div></div>
          <p className="mt-3 text-xs text-white/60">Beispielansicht deiner persönlichen Entwicklung.</p>
        </section>:null}
        {onSeason?<button type="button" data-analytics-event="demo_season_click" onClick={onSeason} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-3 font-black text-slate-950">Saisonmoment erleben <ArrowRight className="h-4 w-4"/></button>:null}
      </div>:null}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[270px] text-xs sm:text-sm">
          <thead><tr className="border-b border-zinc-200 text-left text-[11px] font-bold uppercase tracking-wide text-zinc-500"><th className="py-3 pr-3">#</th><th className="py-3 pr-3">Spieler</th><th className="py-3 pr-2 text-right">Siege</th><th className="py-3 pr-2 text-right">Teiln.</th><th className="hidden py-3 text-right sm:table-cell">Quote*</th></tr></thead>
          <tbody>
            {standings.map(row => {
              const player = getDemoPlayer(row.playerId);
              if (!player) return null;
              const quote = row.appearances ? Math.round((row.wins / row.appearances) * 100) : 0;
              return <tr key={row.playerId} className="border-b border-zinc-100 last:border-0"><td className="py-3 pr-3 font-black text-zinc-500">{row.rank}{match && (oldRanks.get(row.playerId) ?? row.rank) > row.rank ? <span className="ml-1 text-emerald-700">↑</span> : match && (oldRanks.get(row.playerId) ?? row.rank) < row.rank ? <span className="ml-1 text-rose-700">↓</span> : null}</td><td className="py-3 pr-3 font-bold text-zinc-950">{player.name}</td><td className="py-3 pr-2 text-right font-black text-zinc-950">{row.wins}</td><td className="py-3 pr-2 text-right text-zinc-600">{row.appearances}</td><td className="hidden py-3 text-right text-zinc-600 sm:table-cell">{quote}%</td></tr>;
            })}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-zinc-500">Gleiche Siege und Teilnahmen ergeben den gleichen Rang. <span className="hidden sm:inline">*Beispielquote bei einem Spiel pro Training.</span></p>
      </div>
    </section>
  );
}

function StatsView({ match }: { match: DemoMatch | null }) {
  const standings = updatedStandings(match);
  const [playerId, setPlayerId] = useState(standings[0]?.playerId ?? DEMO_PLAYERS[0].id);
  const standing = standings.find((row) => row.playerId === playerId) ?? standings[0];
  const player = getDemoPlayer(playerId) ?? DEMO_PLAYERS[0];
  const winRate = standing?.appearances ? Math.round((standing.wins / standing.appearances) * 100) : 0;

  return (
    <div className="space-y-4">
      <section className="rounded-[28px] border border-black/10 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><div className="text-xs font-bold uppercase tracking-[0.12em] text-zinc-500">Persönliche Stats</div><h1 className="mt-1 text-2xl font-black text-zinc-950">Spieler vergleichen</h1></div>
          <label className="text-xs font-bold text-zinc-600">Demo-Spieler<select value={playerId} onChange={(event) => setPlayerId(Number(event.target.value))} className="mt-1 block min-w-52 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-900">{standings.map((row) => { const optionPlayer = getDemoPlayer(row.playerId); return optionPlayer ? <option key={row.playerId} value={row.playerId}>{optionPlayer.name}</option> : null; })}</select></label>
        </div>
        <div className="mt-5 rounded-2xl bg-zinc-950 p-5 text-white">
          <div className="text-xs font-bold uppercase tracking-wide text-white/45">{player.category} · {positionLabel(player.position)}</div>
          <div className="mt-1 text-2xl font-black">{player.name}</div>
          <div className="mt-1 text-sm text-white/60">Stärke {player.strength} · aktuelle Serie {standing?.streak ?? 1}</div>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-4">
        <MetricCard label="Teilnahmen" value={String(standing?.appearances ?? 0)} hint="Saison 2026" />
        <MetricCard label="Siege" value={String(standing?.wins ?? 0)} hint="gewonnene Trainings" />
        <MetricCard label="Siegquote" value={`${winRate}%`} hint="Beispiel: ein Spiel pro Training" />
        <MetricCard label="Tabellenplatz" value={String(standing?.rank ?? "–")} hint="nach Siegen und Teilnahmen" />
      </div>
      <section className="rounded-[24px] border border-black/10 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2"><Activity className="h-5 w-5 text-zinc-500" /><h2 className="font-black text-zinc-950">Form · Beispielverlauf</h2></div>
        <div className="mt-4 flex gap-2">{["S", "S", "N", "S", "S"].map((result, index) => <span key={`${result}-${index}`} className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-black ${result === "S" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>{result}</span>)}</div>
      </section>
    </div>
  );
}

function BadgesView() {
  return (
    <section className="rounded-[28px] border border-black/10 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div><div className="text-xs font-bold uppercase tracking-[0.12em] text-zinc-500">Hall of Fame</div><h1 className="mt-1 text-2xl font-black text-zinc-950">Badges & Auszeichnungen</h1><p className="mt-1 text-sm text-zinc-600">Ein paar Badges sind in der Demo schon freigeschaltet. Die großen Karriere-Stufen warten noch.</p></div>
        <Award className="h-7 w-7 text-zinc-400" />
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {DEMO_BADGES.map((badge) => (
          <div key={badge.key} className={`rounded-2xl border p-4 text-center ${badge.unlocked ? "border-zinc-200 bg-zinc-50" : "border-zinc-200 bg-white"}`}>
            <div className="mx-auto flex h-24 items-center justify-center">
              <AchievementBadgeVisual badgeKey={badge.key} size="xl" grayscale={!badge.unlocked} />
            </div>
            <div className="mt-2 font-black text-zinc-950">{badge.title}</div>
            <div className="mt-1 text-xs leading-5 text-zinc-500">{badge.description}</div>
            <div className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${badge.unlocked ? "bg-emerald-100 text-emerald-800" : "bg-zinc-100 text-zinc-500"}`}>{badge.unlocked ? <Check className="h-3 w-3" /> : <LockKeyhole className="h-3 w-3" />}{badge.unlocked ? "Freigeschaltet" : "Noch gesperrt"}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function CashboxDemo({scene}:{scene?:string}) {
  const [tab,setTab]=useState<"open"|"beer"|"penalties"|"dues">("open");
  const [payment,setPayment]=useState<"open"|"reported"|"paid">("open");
  const [wheel,setWheel]=useState<string|null>(null);
  const [spin,setSpin]=useState(false);
  const [beer,setBeer]=useState(3);
  const [duePaid,setDuePaid]=useState(false);
  useEffect(()=>{if(!spin)return;const t=setTimeout(()=>{setWheel(["Doppelt","Halbiert","Joker","Unverändert"][Math.floor(Math.random()*4)]);setSpin(false)},850);return()=>clearTimeout(t)},[spin]);
  useEffect(()=>{if(scene==="cash-pay"){setTab("open");setPayment("reported")}else if(scene==="cash-confirm"){setTab("open");setPayment("paid")}else if(scene==="beer"){setTab("beer");setBeer(4)}else if(scene==="wheel"){setTab("penalties");setSpin(true)}else if(scene==="dues"){setTab("dues");setDuePaid(true)}},[scene]);
  const button="rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white disabled:opacity-50";
  return <div className="space-y-4">
    <section className="rounded-[28px] bg-slate-950 p-5 text-white"><p className="text-xs font-bold uppercase tracking-widest text-sky-300">Beispieldaten · keine echten Zahlungen</p><h1 className="mt-2 text-3xl font-black">Mannschaftskasse</h1><p className="mt-2 text-sm text-white/65">Bier, Strafen und Beiträge getrennt im Blick.</p><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl bg-white/10 p-4"><p className="text-xs text-white/60">Kassenstand</p><p className="text-2xl font-black">{payment==="paid"?"132,00":"128,00"} €</p></div><div className="rounded-xl bg-white/10 p-4"><p className="text-xs text-white/60">Offene Posten</p><p className="text-2xl font-black">{(payment==="paid"?0:1)+(duePaid?0:1)}</p></div></div></section>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{([["open","Offene Posten"],["beer","Bierkasse"],["penalties","Strafen"],["dues","Mitgliedsbeiträge"]] as const).map(([id,label])=><button key={id} onClick={()=>setTab(id)} className={"rounded-xl border p-3 text-xs font-bold "+(tab===id?"bg-slate-950 text-white":"bg-white text-slate-700")}>{label}</button>)}</div>
    {tab==="open"?<section className="space-y-3 rounded-2xl bg-white p-5"><h2 className="text-xl font-black">Offene Posten</h2><div className="flex items-center justify-between rounded-xl bg-slate-100 p-3"><span><b>Max · Trainingsstrafe</b><span className="block text-xs text-slate-500">{payment==="open"?"Offen":payment==="reported"?"Zahlung gemeldet":"Bestätigt"}</span></span><b>4,00 €</b></div>{payment!=="paid"?<button className={button} onClick={()=>setPayment(payment==="open"?"reported":"paid")}>{payment==="open"?"Barzahlung melden":"Als Kassenwart bestätigen"}</button>:<p className="font-bold text-emerald-700">✓ Zahlung bestätigt und verbucht.</p>}</section>:null}
    {tab==="beer"?<section className="space-y-4 rounded-2xl bg-white p-5"><h2 className="text-xl font-black">Bierkasse</h2><div className="rounded-2xl bg-slate-100 p-4"><p className="text-sm text-slate-500">Mein Verbrauch</p><p className="text-3xl font-black">{beer} Bier</p><p className="text-sm font-bold">{(beer*2).toFixed(2).replace(".",",")} €</p></div><button className={button} onClick={()=>setBeer(v=>v+1)}>+ Bier eintragen</button><h3 className="font-black">Bier-Rangliste</h3>{["Tobias · 12","Max · "+beer,"Marco · 2"].map(n=><div key={n} className="border-b border-slate-100 py-2 text-sm font-bold">{n}</div>)}</section>:null}
    {tab==="penalties"?<section className="space-y-4 rounded-2xl bg-white p-5"><h2 className="text-xl font-black">Kabinenregeln & Glücksrad</h2><p className="text-sm">Elfmeter verschossen · 4,00 €</p><div className="mx-auto grid h-48 w-48 place-items-center rounded-full border-4 border-slate-950 text-center font-black text-white" style={{background:"conic-gradient(#0f172a 0 25%,#0284c7 25% 50%,#475569 50% 75%,#0369a1 75%)",transform:spin?"rotate(720deg)":"rotate(0deg)",transition:"transform 800ms ease-out"}}><span className="rounded-full bg-slate-950 px-4 py-4">{spin?"…":wheel??"Glücksrad"}</span></div><div className="grid grid-cols-2 gap-2 text-center text-xs font-bold">{["Doppelt","Halbiert","Joker","Unverändert"].map(v=><span key={v} className="rounded-lg bg-slate-100 p-2">{v} · 25 %</span>)}</div><button disabled={spin||wheel!==null} className={button} onClick={()=>setSpin(true)}>Glücksrad drehen</button>{wheel?<p className="font-bold">Ergebnis: {wheel} · {wheel==="Joker"?"0,00":wheel==="Halbiert"?"2,00":wheel==="Doppelt"?"8,00":"4,00"} €</p>:null}</section>:null}
    {tab==="dues"?<section className="space-y-3 rounded-2xl bg-white p-5"><p className="text-xs font-bold text-sky-700">PRO</p><h2 className="text-xl font-black">Mitgliedsbeiträge</h2><p className="text-sm text-slate-500">Jahresbeitrag · 2026</p>{["Max","Tobias","Marco"].map((n,i)=><div key={n} className="flex justify-between rounded-xl bg-slate-100 p-3 text-sm font-bold"><span>{n} · 50 €</span><span className={i===0&&!duePaid?"text-amber-700":"text-emerald-700"}>{i===0&&!duePaid?"Offen":"Bezahlt"}</span></div>)}<button disabled={duePaid} className={button} onClick={()=>setDuePaid(true)}>Beispielzahlung bestätigen</button></section>:null}
  </div>;
}

function SeasonMoment({ match, onExplore }: { match: DemoMatch | null; onExplore: () => void }) {
  const leaders = updatedStandings(match).filter(row=>row.rank===1);
  const leader = leaders[0];
  const names = leaders.map(row=>getDemoPlayer(row.playerId)?.name ?? "Spieler").join(" & ");
  return <section className="overflow-hidden rounded-[28px] bg-[#081522] p-5 text-white shadow-xl sm:p-8">
    <p className="text-xs font-black uppercase tracking-widest text-cyan-300">Beispiel · Saisonrückblick</p>
    <h1 className="mt-3 text-3xl font-black tracking-tight">Aus einem Kick wird eine Saison.</h1>
    <p className="mt-2 text-sm leading-6 text-white/70">So könnte euer Saisonmeister am Ende des Jahres gefeiert werden. Das ist eine Vorschau auf eine abgeschlossene Saison, keine echte Saisonwertung.</p>
    <div className="mt-5"><SeasonChampionTrophy year="2026" place={1}/></div>
    <div className="mt-4 text-center"><div className="text-xs font-bold uppercase tracking-widest text-amber-300">{leaders.length>1?"Geteilter 1. Platz":"Beispiel-Saisonmeister"}</div><div className="mt-1 text-3xl font-black">{names}</div><div className="mt-1 text-sm text-white/70">{leader.wins} Siege · {leader.appearances} Teilnahmen</div></div>
    <p className="mt-5 text-center text-sm text-white/75">Persönliche Siegercards, Saisonpokale, Statistiken und Badges – Erinnerungen für eure Mannschaft.</p>
    <Link href="/signup?next=%2Fclub-setup" data-analytics-event="demo_signup_season_click" className="mt-5 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-3 text-base font-black text-slate-950">Eure eigene Liga kostenlos starten <ArrowRight className="h-5 w-5"/></Link>
    <p className="mt-3 text-center text-xs text-white/60">28 Tage PRO testen · keine automatische Verlängerung</p>
    <button type="button" onClick={onExplore} className="mt-4 w-full rounded-xl border border-white/20 px-4 py-3 text-sm font-bold text-white">Weitere Funktionen entdecken</button>
  </section>;
}

export default function DemoApp({ logoUrl, recording = false }: DemoAppProps) {
  const [view, setView] = useState<DemoView>("training");
  const [presentIds, setPresentIdsState] = useState<number[]>(DEFAULT_PRESENT_IDS);
  const [teams, setTeamsState] = useState<TeamMap | null>(null);
  const [match, setMatch] = useState<DemoMatch | null>(null);
  const [intro, setIntro] = useState(!recording);
  const [summaryOpen,setSummaryOpen]=useState(false);
  const [demoShareError,setDemoShareError]=useState("");
  const [demoSharing,setDemoSharing]=useState(false);
  function goTo(next: DemoView) { setIntro(false); setView(next); window.scrollTo({top:0,behavior:"instant"}); }
  function saveMatch(next: DemoMatch | null) { setMatch(next); setDemoShareError(""); setSummaryOpen(Boolean(next) && !recording); }
  async function shareDemoCard(){
    if(!match||demoSharing)return;
    setDemoSharing(true);setDemoShareError("");
    try {
      const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1350;
      const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Bild konnte nicht erstellt werden.");
      ctx.fillStyle="#081522";ctx.fillRect(0,0,1080,1350);
      ctx.fillStyle="#5eead4";ctx.font="bold 42px sans-serif";ctx.fillText("strikr. · DEMO",70,100);
      ctx.fillStyle="#ffffff";ctx.font="bold 64px sans-serif";ctx.fillText("TRAINING",70,300);
      ctx.font="bold 190px sans-serif";ctx.fillText(match.goalsA+" : "+match.goalsB,70,540);
      ctx.font="bold 52px sans-serif";ctx.fillText(match.goalsA===match.goalsB?"Unentschieden":"Team "+(match.goalsA>match.goalsB?"A":"B")+" gewinnt",70,680);
      ctx.font="40px sans-serif";ctx.fillText(Object.keys(match.teams).length+" Teilnehmer · 1 Spiel",70,790);
      ctx.fillStyle="#5eead4";ctx.fillText("Euer Training. Eure eigene Liga.",70,1110);
      ctx.fillStyle="#ffffff";ctx.fillText("Beispieldaten · strikr.team",70,1200);
      const data=canvas.toDataURL("image/png");const bytes=Uint8Array.from(atob(data.split(",")[1]),ch=>ch.charCodeAt(0));
      const file=new File([bytes],"strikr-demo-ergebnis.png",{type:"image/png"});
      if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){await navigator.share({files:[file],title:"strikr Demo"});}
      else{const url=URL.createObjectURL(file);const link=document.createElement("a");link.href=url;link.download=file.name;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
    }catch(error){if(!(error instanceof Error&&error.name==="AbortError"))setDemoShareError("Beispielkarte konnte nicht geteilt werden. Bitte erneut versuchen.");}
    finally{setDemoSharing(false);}
  }
  useEffect(()=>{if(!summaryOpen)return;const previous=document.body.style.overflow;document.body.style.overflow="hidden";const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")setSummaryOpen(false)};document.addEventListener("keydown",escape);return()=>{document.body.style.overflow=previous;document.removeEventListener("keydown",escape)}},[summaryOpen]);

  const [tour,setTour]=useState(false);
  const [scene,setScene]=useState("");
  const [mode,setMode]=useState("all");
  const [caption,setCaption]=useState("");
  const [finished,setFinished]=useState(false);
  useEffect(()=>{
    if(!tour)return;
    const steps:{view:DemoView;scene:string;caption:string}[]=[
      {view:"home",scene:"home",caption:"Euer Training. Eure Liga."},
      {view:"training",scene:"attendance",caption:"Wer ist heute dabei?"},
      {view:"training",scene:"teams",caption:"Faire Teams auf Knopfdruck."},
      {view:"training",scene:"result",caption:"Ergebnis erfassen."},
      {view:"standings",scene:"table",caption:"Jedes Trainingsspiel zählt."},
      {view:"stats",scene:"stats",caption:"Deine persönliche Saison."},
      {view:"cashbox",scene:"cash-pay",caption:"Zahlung einfach melden."},
      {view:"cashbox",scene:"cash-confirm",caption:"Kassenwart bestätigt."},
      {view:"cashbox",scene:"beer",caption:"Bierkasse im Blick."},
      {view:"cashbox",scene:"wheel",caption:"Das Glücksrad entscheidet."},
      {view:"cashbox",scene:"dues",caption:"Mitgliedsbeiträge im Überblick."},
    ];
    const selected=mode==="all"?steps:mode==="training"?steps.slice(1,6):mode==="cashbox"?steps.slice(6,8):mode==="beer"?steps.slice(8,10):steps.slice(10);
    let i=0;
    let scrollTimer:number|undefined;
    const show=()=>{const step=selected[i];setView(step.view);setScene(step.scene);setCaption(step.caption);window.scrollTo({top:0,behavior:"instant"});
      if(step.scene==="attendance"){setPresentIdsState(DEFAULT_PRESENT_IDS);setTeamsState(null);setMatch(null);}
      if(step.scene==="teams"||step.scene==="result"){setTeamsState(buildBalancedTeams(DEMO_PLAYERS.filter(p=>DEFAULT_PRESENT_IDS.includes(p.id))));scrollTimer=window.setTimeout(()=>document.getElementById(step.scene==="teams"?"demo-teams":"demo-result")?.scrollIntoView({behavior:"smooth",block:"center"}),350);}
    };
    show();const timer=setInterval(()=>{i++;if(i>=selected.length){setFinished(true);setTour(false);return;}show();},4500);
    return()=>{clearInterval(timer);if(scrollTimer!==undefined)clearTimeout(scrollTimer)};
  },[tour,mode]);
  const selectedLabel = useMemo(() => NAV_ITEMS.find((item) => item.key === view)?.label ?? (view === "season" ? "Saisonmoment" : "Demo"), [view]);

  return (
    <main className={recording?"mx-auto min-h-[100dvh] w-full max-w-[430px] bg-neutral-100 pb-24 text-zinc-950":"min-h-[calc(100dvh-4rem)] bg-neutral-100 pb-44 text-zinc-950"}>
      <LandingPageTracker />
      <div className={recording?"sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white":"sticky top-[calc(3.5rem+env(safe-area-inset-top)+3px)] z-30 border-b border-amber-200 bg-amber-50/95 backdrop-blur sm:top-[calc(4.5rem+env(safe-area-inset-top)+3px)]"}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logoUrl} alt="1. FC Strikr 2026" className="h-9 w-9 shrink-0 rounded-xl border border-black/10 bg-white object-contain p-1" />
            <div className="min-w-0"><div className="flex items-center gap-2"><DemoPill /><span className="truncate text-sm font-black">{DEMO_CLUB.name}</span></div><div className="mt-0.5 truncate text-[11px] text-amber-900/70">{selectedLabel} · Änderungen werden nicht gespeichert</div></div>
          </div>
          <Link href="/signup?next=%2Fclub-setup" data-analytics-event="demo_signup_header_click" className="hidden shrink-0 items-center gap-1 rounded-full bg-black px-3 py-2 text-xs font-bold text-white hover:bg-zinc-800 sm:inline-flex">Eigenes Team starten <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
        {recording?<div className={tour?"hidden":"mb-3 flex flex-wrap items-center gap-2"}><select aria-label="Präsentation auswählen" value={mode} disabled={tour} onChange={e=>setMode(e.target.value)} className="rounded-xl border bg-white p-2 text-sm"><option value="all">Kompletter Überblick</option><option value="training">Training & Tabelle</option><option value="cashbox">Zahlungen</option><option value="beer">Bier & Glücksrad</option><option value="dues">Mitgliedsbeiträge</option></select><button type="button" onClick={()=>{setFinished(false);setTour(v=>!v)}} className="mb-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold">{tour?<Square className="h-4 w-4"/>:<Play className="h-4 w-4"/>}{tour?"Präsentation stoppen":"Präsentation starten"}</button></div>:null}{tour?<div className={recording?"sticky top-14 z-20 mb-4 rounded-xl bg-slate-950 p-3 text-center text-base font-black text-white":"sticky top-32 z-20 mb-4 rounded-xl bg-slate-950 p-3 text-center text-base font-black text-white"}>{caption}</div>:null}
        {recording&&!tour&&finished?<section className="rounded-3xl bg-slate-950 p-8 text-center text-white"><p className="text-4xl font-black">strikr.</p><p className="mt-4 text-xl font-black">Euer Training. Eure Liga.</p><p className="mt-5 text-sky-300 font-bold">Kostenlos ausprobieren · strikr.team</p></section>:null}
        {!recording && intro ? <section className="rounded-[28px] bg-[#081522] p-5 text-white shadow-xl sm:p-8">
          <p className="text-xs font-black uppercase tracking-widest text-cyan-300">Interaktive Live-Demo · mit Beispieldaten</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">Euer Training.<br/>Eure eigene Liga.</h1>
          <p className="mt-3 text-sm leading-6 text-white/75 sm:text-base">Wer ist bei euch der Trainingsmeister? Erlebe einen Trainingsabend: Anwesenheit, faire Teams, Ergebnis und eure persönliche Tabelle.</p>
          <button type="button" data-analytics-event="demo_tour_start_click" onClick={()=>goTo("training")} className="mt-5 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-3 text-base font-black text-slate-950 sm:w-auto">Trainingsabend erleben <ArrowRight className="h-5 w-5"/></button>
          <p className="mt-3 text-xs text-white/60">Kostenlos · ohne Anmeldung · keine echten Vereinsdaten verändert</p>
          <button type="button" onClick={()=>goTo("home")} className="mt-3 text-sm font-bold text-white/85 underline underline-offset-4">Lieber frei erkunden</button>
        </section> : null}
        {!recording && !intro && ["training","standings","season"].includes(view) ? <div className="mb-4 grid grid-cols-3 gap-1 text-center text-[11px] font-bold" aria-label="Demo-Fortschritt">{["Teams","Ergebnis & Tabelle","Saisonmoment"].map((label,i)=><div key={label} className={"rounded-lg p-2 "+(i<=(view==="season"?2:view==="standings"?1:0)?"bg-cyan-100 text-cyan-950":"bg-white text-zinc-500")}>{i+1}. {label}</div>)}</div>:null}
        {!intro && (!recording||!finished)&&view === "cashbox" ? <CashboxDemo scene={tour?scene:undefined}/> : null}
        {!intro && (!recording||!finished)&&view === "home" ? <HomeView onOpenTraining={() => goTo("training")} /> : null}
        {!intro && (!recording||!finished)&&view === "training" ? <TrainingView presentIds={presentIds} setPresentIds={setPresentIdsState} teams={teams} setTeams={setTeamsState} match={match} onResult={saveMatch} recording={recording} /> : null}
        {!intro && (!recording||!finished)&&view === "standings" ? <StandingsView match={match} onSeason={recording?undefined:()=>goTo("season")} /> : null}
        {!intro && (!recording||!finished)&&view === "stats" ? <StatsView match={match} /> : null}
        {!intro && (!recording||!finished)&&view === "badges" ? <BadgesView /> : null}
        {!intro && !recording && view === "season" ? <SeasonMoment match={match} onExplore={()=>goTo("home")}/> : null}
        {!intro && !recording && (view==="training"||view==="standings")?<div className="mt-5 text-center"><Link href="/signup?next=%2Fclub-setup" data-analytics-event={view==="training"?"demo_signup_after_teams_click":"demo_signup_table_click"} className="inline-flex items-center gap-2 text-sm font-black text-slate-700 underline underline-offset-4">Eigenes Team kostenlos starten <ArrowRight className="h-4 w-4"/></Link></div>:null}
      </div>

      <div className={recording?"fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[430px] border-t border-zinc-200 bg-white":"fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"}>
        <div className="mx-auto flex max-w-3xl items-stretch justify-around px-1 sm:px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.key === view;
            return <button key={item.key} type="button" onClick={() => {setFinished(false);setTour(false);goTo(item.key)}} className={`flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[10px] font-bold transition sm:text-xs ${active ? "text-black" : "text-zinc-400 hover:text-zinc-700"}`}><span className={`flex h-8 w-10 items-center justify-center rounded-xl ${active ? "bg-black text-white" : "bg-transparent"}`}><Icon className="h-4 w-4" /></span><span className="truncate">{item.label}</span></button>;
          })}
        </div>
      </div>

      {summaryOpen && match && !recording ? <div role="dialog" aria-modal="true" aria-labelledby="demo-summary-title" className="fixed inset-0 z-[1000] flex items-end justify-center bg-slate-950/60 p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:items-center"><div className="max-h-[calc(100dvh-2rem-env(safe-area-inset-bottom))] w-full max-w-lg overflow-y-auto rounded-[28px] bg-white shadow-2xl"><div className="relative bg-gradient-to-br from-slate-950 to-teal-950 p-5 text-white"><button type="button" onClick={()=>setSummaryOpen(false)} aria-label="Schließen" className="absolute right-4 top-4 h-10 w-10 rounded-full bg-white/10">✕</button><p className="text-xs font-black uppercase tracking-widest text-teal-300">✓ Demo · Ergebnis gespeichert</p><h2 id="demo-summary-title" className="mt-2 pr-10 text-2xl font-black">Training abgeschlossen!</h2><p className="mt-4 text-center text-6xl font-black tabular-nums">{match.goalsA} : {match.goalsB}</p><p className="mt-2 text-center font-bold text-teal-200">{match.goalsA===match.goalsB?"Unentschieden":"Team "+(match.goalsA>match.goalsB?"A":"B")+" gewinnt"}</p><div className="mt-4 grid grid-cols-2 gap-2 text-center"><div className="rounded-xl bg-white/10 p-3"><b className="text-xl">{Object.keys(match.teams).length}</b><p className="text-xs text-white/70">Teilnehmer</p></div><div className="rounded-xl bg-white/10 p-3"><b className="text-xl">1</b><p className="text-xs text-white/70">Spiel</p></div></div></div><div className="space-y-3 p-4"><p className="text-sm text-slate-600">Im echten Training kannst du hier auch euer Siegerfoto teilen. Diese Karte verwendet nur Beispieldaten.</p><button type="button" disabled={demoSharing} onClick={()=>void shareDemoCard()} className="min-h-12 w-full rounded-xl bg-teal-400 px-4 py-3 font-black text-slate-950 disabled:opacity-50">{demoSharing?"Beispielkarte wird erstellt …":"Beispiel-Siegercard teilen"}</button>{demoShareError?<p role="alert" className="text-sm text-red-700">{demoShareError}</p>:null}<button type="button" onClick={()=>{setSummaryOpen(false);goTo("standings")}} className="min-h-12 w-full rounded-xl bg-slate-950 px-4 py-3 font-black text-white">Aktualisierte Tabelle ansehen →</button><div className="grid grid-cols-2 gap-2"><button type="button" onClick={()=>{setSummaryOpen(false);goTo("home")}} className="min-h-12 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold">Zur Startseite</button><button type="button" onClick={()=>setSummaryOpen(false)} className="min-h-12 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold">Training ansehen</button></div></div></div></div>:null}
      {!recording && !intro && !["training","standings","season"].includes(view)?<Link href="/signup?next=%2Fclub-setup" data-analytics-event="demo_signup_mobile_click" className="fixed bottom-24 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-black px-4 py-3 text-xs font-extrabold text-white shadow-xl sm:hidden">Team starten <ArrowRight className="h-3.5 w-3.5" /></Link>:null}
    </main>
  );
}
