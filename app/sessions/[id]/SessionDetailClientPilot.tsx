"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import TournamentWinnerCard from "./TournamentWinnerCard";
import SessionHeaderCard from "./SessionHeaderCard";
import SessionEventReportCard from "./SessionEventReportCard";
import SessionAttendanceCard from "./SessionAttendanceCard";
import SessionAdminRsvpCard from "./SessionAdminRsvpCard";
import SessionTeamsCard from "./SessionTeamsCard";
import SessionWinnerPhotoCard from "./SessionWinnerPhotoCard";
import SessionScoreCard from "./SessionScoreCard";
import SessionMvpCard from "./SessionMvpCard";
import SessionGameTimerLoader from "./SessionGameTimerLoader";
import SessionTournamentCard from "./SessionTournamentCard";
import TrainingSessionWizard from "./TrainingSessionWizard";
import TrainingAttendanceStep from "./TrainingAttendanceStep";
import SessionCompletedTeamCorrection from "./SessionCompletedTeamCorrection";
import TrainingClosingCheck from "./TrainingClosingCheck";
import type { TrainingClosingAnswers } from "./TrainingClosingCheck";
import PilotTeamBalanceOverlay from "./PilotTeamBalanceOverlay";
import { Clock3, Play, Sparkles } from "lucide-react";
import SessionEndModal from "@/components/SessionEndModal";
import TrainingCompletionSummary from "./TrainingCompletionSummary";
import { updateSessionTypeAction } from "./session-type-actions";
import type { Player, SessionGameResult, SessionRow, TeamMap } from "./session-types";
import type { ClubSettings } from "./session-detail-helpers";
import { normalizeGoalValue, sumTeamScore } from "./session-ui";
import { getSessionDeadlineEpochMs } from "@/lib/session-rsvp-deadline";
import type { BalanceCategory } from "./session-ui";
import { useSessionDetail } from "./useSessionDetail";
import { useI18n } from "@/components/i18n/I18nProvider";
import { hasGuidedTrainingAssistant } from "@/lib/training-wizard-pilots";

type SessionDetailClientProps = {
  sessionId: number;
  announcementSlot?: React.ReactNode;
  cancellationSlot?: React.ReactNode;
  initialSession: SessionRow;
  initialPlayers: Player[];
  initialPresentIds: number[];
  initialManualTeams: TeamMap;
  initialClubId: string;
  initialIsAdmin: boolean;
  initialIsClubAdmin?: boolean;
  initialCurrentPlayerId: number | null;
  initialClubSettings: ClubSettings;
  initialBalanceCategories?: BalanceCategory[];
  initialWinnerPhotoUrl: string | null;
  initialEventPhotoUrl?: string | null;
  initialGoalsA: string;
  initialGoalsB: string;
  initialHasResult: boolean;
  initialResults: SessionGameResult[];
  initialPrimaryColor?: string | null;
  initialMvpVotingEnabled: boolean;
  initialUseNicknames?: boolean;
  initialUseFieldView?: boolean;
  initialHomeSessionRsvpEnabled?: boolean;
  initialSessionType?: "training" | "event";
  sessionTypesEnabled?: boolean;
  initialRsvpDeadlineMinutesBefore?: number;
  initialIsPro?: boolean;
};


type SectionKey = "attendance" | "teams" | "photo" | "result" | "mvp";
type TrainingWizardStepKey = "settings" | "attendance" | "mode" | "teams" | "timer" | "live" | "finish" | "recheck" | "photo" | "result" | "winner" | "check";

function NoticeCard({
  tone,
  children,
}: {
  tone: "default" | "success" | "error";
  children: React.ReactNode;
}) {
  const className =
    tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : tone === "error"
        ? "border-red-200 bg-red-50 text-red-700"
        : "border-slate-200 bg-white text-slate-600";

  return (
    <div className={`rounded-xl border p-3 text-xs ${className}`}>{children}</div>
  );
}

function WorkspaceIntro({
  step,
  title,
  description,
}: {
  step: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
        {step}
      </div>
      <h2 className="text-lg font-extrabold tracking-tight text-slate-950">
        {title}
      </h2>
      {description ? (
        <p className="text-sm leading-6 text-slate-600">{description}</p>
      ) : null}
    </div>
  );
}

export default function SessionDetailClient(props: SessionDetailClientProps) {
  const { t } = useI18n();
  const [pilotView, setPilotView] = useState<"admin" | "leader" | "player">(props.initialIsClubAdmin ? "admin" : "leader");
  const [pilotFinished, setPilotFinished] = useState(false);
  const [completionSummaryOpen, setCompletionSummaryOpen] = useState(false);
  const [pilotPhotoSkipped, setPilotPhotoSkipped] = useState(false);
  const [closeCheckReviewed, setCloseCheckReviewed] = useState(false);
  const [closeCheckReady, setCloseCheckReady] = useState(false);
  const [pilotResultSaveWorking, setPilotResultSaveWorking] = useState(false);
  const [pilotFinalizingResult, setPilotFinalizingResult] = useState(false);
  const [pilotNoScoreClosing, setPilotNoScoreClosing] = useState(false);
  const [winnerReviewed, setWinnerReviewed] = useState(false);
  const [pilotStep, setPilotStep] = useState<TrainingWizardStepKey | null>(null);
  const [pilotEntryView, setPilotEntryView] = useState<"overview" | "choose" | "data">("overview");
  const [settingsReviewed, setSettingsReviewed] = useState(false);
  const [wizardManualSelection, setWizardManualSelection] = useState(false);
  const [normalModeReviewed, setNormalModeReviewed] = useState(false);
  const [attendanceReviewed, setAttendanceReviewed] = useState(false);
  const [attendanceRosterSignature, setAttendanceRosterSignature] = useState("");
  const [trainingStarted, setTrainingStarted] = useState(false);
  const [trainingWizardOpen, setTrainingWizardOpen] = useState(false);
  const [clockStarted, setClockStarted] = useState(false);
  const [useGameClock, setUseGameClock] = useState(false);
  const [trainingEnded, setTrainingEnded] = useState(false);
  const [teamChangedChoice, setTeamChangedChoice] = useState<"yes" | "no" | null>(null);
  const [stagedPhotoFile, setStagedPhotoFile] = useState<File | null>(null);
  const [stagedPhotoPreview, setStagedPhotoPreview] = useState<string | null>(null);
  const [photoUploadWorking, setPhotoUploadWorking] = useState(false);
  const [photoUploadWarning, setPhotoUploadWarning] = useState("");
  const photoUploadLock = useRef(false);
  const completionTrackingRequest = useRef<Promise<boolean> | null>(null);
  const completionTrackingRecorded = useRef(false);
  const completionAutoFinishStarted = useRef(false);
  const [timerChoice, setTimerChoice] = useState<"with" | null>(null);
  const [balanceOverlayOpen, setBalanceOverlayOpen] = useState(false);
  const [balanceGenerating, setBalanceGenerating] = useState(false);
  const [balanceSaving, setBalanceSaving] = useState(false);
  const [balanceError, setBalanceError] = useState("");
  const [pilotManualTeamsOpen, setPilotManualTeamsOpen] = useState(false);
  const [closingAnswers, setClosingAnswers] = useState<TrainingClosingAnswers | null>(null);
  const [progressLoaded, setProgressLoaded] = useState(!props.initialIsAdmin);
  const [progressError, setProgressError] = useState("");
  const progressVersion = useRef(0);
  const progressSent = useRef("");
  const progressPending = useRef<string | null>(null);
  const progressWriting = useRef(false);
  const progressConflict = useRef(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("strikr-wizard-" + props.sessionId);
      const allowed: TrainingWizardStepKey[] = ["settings", "attendance", "mode", "teams", "timer", "live", "finish", "recheck", "photo", "result", "winner", "check"];
      if (saved && allowed.includes(saved as TrainingWizardStepKey)) {
        setPilotStep(saved as TrainingWizardStepKey);
      }
      setSettingsReviewed(window.localStorage.getItem("strikr-settings-reviewed-" + props.sessionId) === "true");
      setNormalModeReviewed(window.localStorage.getItem("strikr-mode-reviewed-" + props.sessionId) === "true");
      setAttendanceReviewed(window.localStorage.getItem("strikr-attendance-reviewed-" + props.sessionId) === "true");
      setAttendanceRosterSignature(window.localStorage.getItem("strikr-attendance-roster-" + props.sessionId) ?? "");
      const startConfirmed = window.localStorage.getItem("strikr-clock-started-" + props.sessionId) === "true";
      // Older wizard builds marked a training as started merely by opening it.
      setTrainingStarted(startConfirmed && window.localStorage.getItem("strikr-training-started-" + props.sessionId) === "true");
      setClockStarted(startConfirmed);
      const clockChoice = window.localStorage.getItem("strikr-use-game-clock-" + props.sessionId);
      setUseGameClock(clockChoice === "true" || (clockChoice === null && startConfirmed));
      setTrainingEnded(window.localStorage.getItem("strikr-training-ended-" + props.sessionId) === "true");
      const changed = window.localStorage.getItem("strikr-teams-changed-" + props.sessionId);
      setTeamChangedChoice(changed === "yes" || changed === "no" ? changed : null);
      setPilotPhotoSkipped(window.localStorage.getItem("strikr-photo-skipped-" + props.sessionId) === "true");
      setPilotFinished(window.localStorage.getItem("strikr-training-finished-" + props.initialClubId + "-" + props.sessionId) === "true");
      const wasReviewed = window.localStorage.getItem("strikr-closing-reviewed-" + props.sessionId) === "true";
      // Previously completed 3-question checks must not silently skip the new
      // deadline-cancellation question when no result has been saved yet.
      let hasLateCancelAnswer = false;
      try {
        const answers = JSON.parse(window.localStorage.getItem("strikr-closing-check-" + props.sessionId) ?? "null") as
          { lateCancel?: "yes" | "no" } | null;
        hasLateCancelAnswer = answers?.lateCancel === "yes" || answers?.lateCancel === "no";
      } catch { /* Treat old/corrupt answer records as incomplete. */ }
      setCloseCheckReviewed(wasReviewed && (props.initialHasResult || hasLateCancelAnswer));
      setWinnerReviewed(window.localStorage.getItem("strikr-winner-reviewed-" + props.sessionId) === "true");
      try {
        const answers = JSON.parse(window.localStorage.getItem("strikr-closing-check-" + props.sessionId) ?? "null") as TrainingClosingAnswers | null;
        if (answers) setClosingAnswers(answers);
      } catch { /* Optional local fallback. */ }
    } catch { /* Storage is optional. */ }
  }, [props.sessionId]);


  useEffect(() => {
    if (!props.initialIsAdmin) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/sessions/${props.sessionId}/wizard-progress`, {
          signal: controller.signal, cache: "no-store",
        });
        if (!response.ok) throw new Error("Trainingsfortschritt konnte nicht geladen werden.");
        const data = await response.json() as { state: Record<string, unknown> | null; version: number };
        if (controller.signal.aborted) return;
        progressVersion.current = data.version ?? 0;
        if (data.state) {
          const saved = data.state;
          const validSteps = ["settings", "attendance", "mode", "teams", "timer", "live", "finish", "recheck", "photo", "result", "winner", "check"];
          const restoredStep = typeof saved.step === "string" && validSteps.includes(saved.step)
            ? saved.step as TrainingWizardStepKey : null;
          setPilotStep(restoredStep);
          if (restoredStep && !props.initialHasResult && !props.initialSession.tournament_completed_at) {
            setWizardManualSelection(true);
            setTrainingWizardOpen(true);
          } else {
            setTrainingWizardOpen(false);
          }
          const checked = (key: string) => saved[key] === true;
          // Opening the session is read-only: do not create a write/conflict
          // just because another device loaded the same persisted progress.
          progressSent.current = JSON.stringify({
            step: restoredStep,
            settingsReviewed: checked("settingsReviewed"),
            normalModeReviewed: checked("normalModeReviewed"),
            attendanceReviewed: checked("attendanceReviewed"),
            attendanceRosterSignature: typeof saved.attendanceRosterSignature === "string" ? saved.attendanceRosterSignature : "",
            trainingStarted: checked("trainingStarted"),
            clockStarted: checked("clockStarted"),
            useGameClock: checked("useGameClock"),
            trainingEnded: checked("trainingEnded"),
            teamChangedChoice: saved.teamChangedChoice === "yes" || saved.teamChangedChoice === "no" ? saved.teamChangedChoice : null,
            photoSkipped: checked("photoSkipped"),
            finished: checked("finished"),
            closeCheckReviewed: checked("closeCheckReviewed"),
            winnerReviewed: checked("winnerReviewed"),
            closingAnswers: saved.closingAnswers ?? null,
          });
          setSettingsReviewed(checked("settingsReviewed"));
          setNormalModeReviewed(checked("normalModeReviewed"));
          setAttendanceReviewed(checked("attendanceReviewed"));
          setAttendanceRosterSignature(typeof saved.attendanceRosterSignature === "string" ? saved.attendanceRosterSignature : "");
          setTrainingStarted(checked("trainingStarted"));
          setClockStarted(checked("clockStarted"));
          setUseGameClock(checked("useGameClock"));
          setTrainingEnded(checked("trainingEnded"));
          setPilotPhotoSkipped(checked("photoSkipped"));
          setPilotFinished(checked("finished"));
          setCloseCheckReviewed(checked("closeCheckReviewed"));
          setWinnerReviewed(checked("winnerReviewed"));
          setTeamChangedChoice(saved.teamChangedChoice === "yes" || saved.teamChangedChoice === "no" ? saved.teamChangedChoice : null);
          setClosingAnswers((saved.closingAnswers ?? null) as TrainingClosingAnswers | null);
        } else if (!props.initialHasResult) {
          // Migrate locally saved pilot progress to the server on the first visit.
          if (window.localStorage.getItem("strikr-wizard-" + props.sessionId)) {
            setWizardManualSelection(true);
            setTrainingWizardOpen(true);
          }
        }
        setProgressLoaded(true);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setProgressError(cause instanceof Error ? cause.message : "Fortschritt konnte nicht geladen werden.");
        setProgressLoaded(true);
      }
    })();
    return () => controller.abort();
  }, [props.sessionId, props.initialIsAdmin, props.initialHasResult, props.initialSession.tournament_completed_at]);

  const progressSnapshot = JSON.stringify({
    step: pilotStep, settingsReviewed, normalModeReviewed, attendanceReviewed,
    attendanceRosterSignature, trainingStarted, clockStarted, useGameClock,
    trainingEnded, teamChangedChoice, photoSkipped: pilotPhotoSkipped,
    finished: pilotFinished, closeCheckReviewed, winnerReviewed, closingAnswers,
  });
  useEffect(() => {
    if (!props.initialIsAdmin || !progressLoaded || progressConflict.current) return;
    progressPending.current = progressSnapshot;
    const timer = window.setTimeout(() => {
      const flush = async () => {
        if (progressWriting.current || progressConflict.current) return;
        progressWriting.current = true;
        try {
          while (progressPending.current !== null && !progressConflict.current) {
            const pending = progressPending.current;
            progressPending.current = null;
            if (pending === progressSent.current) continue;
            const response = await fetch(`/api/sessions/${props.sessionId}/wizard-progress`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ expectedVersion: progressVersion.current, state: JSON.parse(pending) }),
              keepalive: true,
            });
            if (!response.ok) {
              progressConflict.current = true;
              setProgressError(response.status === 409
                ? "Zwischenzeitlich hat jemand anderes diesen Wizard gespeichert. Bitte neu laden, bevor du weiterbearbeitest."
                : "Fortschritt konnte nicht gespeichert werden. Bitte Verbindung prüfen und neu laden.");
              break;
            }
            const result = await response.json() as { version: number };
            progressVersion.current = result.version;
            progressSent.current = pending;
            setProgressError("");
          }
        } catch {
          progressConflict.current = true;
          setProgressError("Speichern fehlgeschlagen. Bitte neu laden, um Änderungen abzugleichen.");
        } finally {
          progressWriting.current = false;
        }
      };
      void flush();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [props.initialIsAdmin, props.sessionId, progressLoaded, progressSnapshot]);

  useEffect(() => {
    if (pilotStep === null) return;
    try { window.localStorage.setItem("strikr-wizard-" + props.sessionId, pilotStep); } catch { /* Storage is optional. */ }
  }, [props.sessionId, pilotStep]);

  useEffect(() => {
    if (!trainingStarted) return;
    try { window.localStorage.setItem("strikr-training-started-" + props.sessionId, "true"); } catch { /* Storage is optional. */ }
  }, [props.sessionId, trainingStarted]);

  useEffect(() => {
    if (!attendanceReviewed) return;
    try {
      window.localStorage.setItem("strikr-attendance-reviewed-" + props.sessionId, "true");
      window.localStorage.setItem("strikr-attendance-roster-" + props.sessionId, attendanceRosterSignature);
    } catch { /* Storage is optional. */ }
  }, [props.sessionId, attendanceReviewed, attendanceRosterSignature]);

  useEffect(() => {
    if (!settingsReviewed) return;
    try { window.localStorage.setItem("strikr-settings-reviewed-" + props.sessionId, "true"); } catch { /* Optional storage. */ }
  }, [props.sessionId, settingsReviewed]);

  useEffect(() => {
    if (!normalModeReviewed) return;
    try { window.localStorage.setItem("strikr-mode-reviewed-" + props.sessionId, "true"); } catch { /* Storage is optional. */ }
  }, [props.sessionId, normalModeReviewed]);

  useEffect(() => {
    if (!pilotPhotoSkipped) return;
    try { window.localStorage.setItem("strikr-photo-skipped-" + props.sessionId, "true"); } catch { /* Storage is optional. */ }
  }, [props.sessionId, pilotPhotoSkipped]);
  const tournamentWizardRef = useRef<{ next: () => void; ready: boolean; label: string } | null>(null);
  const [tournamentWizardStage, setTournamentWizardStage] = useState<"teams" | "games">("teams");
  const [tournamentTeamsReady, setTournamentTeamsReady] = useState(false);
  const setupWizardRef = useRef<{ next: () => void; ready: boolean; label: string } | null>(null);
  const [setupWizardReady, setSetupWizardReady] = useState(false);
  const [configuringTournament, setConfiguringTournament] = useState(false);
  const [showProInfo, setShowProInfo] = useState(false);
  const {
    router,
    resultRef,
    teamsRef,
    attendanceRef,
    winnerPhotoInputRef,

    session,
    isAdmin,
    clubSettings,
    useFieldView,
    primaryColorKey,
    mvpVotingEnabled,

    allowTeams,
    allowResult,
    allowWinnerPhoto,
    isTrainingSession,
    isEventSession,

    winnerPhotoUrl,
    goalsA,
    goalsB,
    setGoalsA,
    setGoalsB,
    results,
    hasResult,
    hasWinnerPhoto,
    teamsConfirmed,
    showSessionEndModal,
    setShowSessionEndModal,

    showGuestForm,
    guestName,
    setGuestName,
    guestPosition,
    setGuestPosition,
    guestAgeGroup,
    setGuestAgeGroup,
    guestStrength,
    setGuestStrength,
    guestSaving,
    deletingGuestPlayerId,

    draftPresentIds,
    attendanceCollapsed,
    setAttendanceCollapsed,
    teamsCollapsed,
    setTeamsCollapsed,
    winnerPhotoCollapsed,
    setWinnerPhotoCollapsed,
    resultCollapsed,
    setResultCollapsed,

    saving,
    savingTeams,
    savingPresence,
    photoBusy,
    sharingLineup,
    sharingResult,
    deletingSession,
    msg,
    err,

    preparingResultShare,
    resultShareReady,
    resultShareMessage,

    attendanceDirty,
    presentPlayers,
    teamA,
    teamB,
    teamGenerationRunId,
    serverTeamAggregate,
    displayPlayers,
    displayTeamA,
    displayTeamB,
    displayUnassigned,

    canShareLineup,
    teamsComplete,
    canUploadWinnerPhoto,
    scoreAValue,
    scoreBValue,
    dayWinnerSide,

    showMvpSection,
    nextStepLabel,

    metaA,
    metaB,
    directAttendanceSaveEnabled,
    attendanceMultiSelectEnabled,

    toggleGuestForm,
    toggleAttendanceMultiSelect,
    confirmTeams,
    confirmPilotTeams,
    handleShareLineup,
    handleShareResult,
    handleDeleteGuestPlayer,
    handleDeleteSession,
    togglePresence,
    savePresence,
    addGuestPlayer,
    generateTeams,
    setSide,
    saveResult,
    updateResult,
    deleteResult,
    handleWinnerPhotoUpload,
    uploadWinnerPhotoFile,
    handleWinnerPhotoDelete,
  } = useSessionDetail({ ...props, forceAttendanceBatchMode: true });

  const stagedPhotoUploader = useRef(uploadWinnerPhotoFile);
  stagedPhotoUploader.current = uploadWinnerPhotoFile;

  const requestTrainingCompletionTracking = useCallback(async () => {
    if (completionTrackingRecorded.current) return true;
    if (completionTrackingRequest.current) return completionTrackingRequest.current;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    const request = (async () => {
      try {
        const formData = new FormData();
        formData.set("intent", "complete_training");
        const response = await fetch(`/api/sessions/${props.sessionId}`, {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });
        completionTrackingRecorded.current = response.ok;
      } catch {
        // Never claim the training is completed if the server did not confirm it.
      } finally {
        window.clearTimeout(timeout);
      }
      return completionTrackingRecorded.current;
    })();
    completionTrackingRequest.current = request;
    const recorded = await request;
    if (!recorded) completionTrackingRequest.current = null;
    return recorded;
  }, [props.sessionId]);

  useEffect(() => {
    if (!stagedPhotoFile) {
      setStagedPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(stagedPhotoFile);
    setStagedPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [stagedPhotoFile]);

  useEffect(() => {
    if (!hasResult || !stagedPhotoFile || !dayWinnerSide || saving || photoBusy || photoUploadLock.current) return;
    photoUploadLock.current = true;
    setPhotoUploadWorking(true);
    setPhotoUploadWarning("");
    void stagedPhotoUploader.current(stagedPhotoFile).then((saved) => {
      if (saved) {
        setStagedPhotoFile(null);
      } else {
        setPhotoUploadWarning("Foto konnte nicht hochgeladen werden. Erneut versuchen oder ohne Foto fortfahren.");
      }
    }).catch(() => setPhotoUploadWarning("Foto konnte nicht hochgeladen werden."))
      .finally(() => {
        setPhotoUploadWorking(false);
        photoUploadLock.current = false;
      });
  }, [hasResult, dayWinnerSide, stagedPhotoFile, saving, photoBusy]);

  // Persisted result is the last normal-training step. Finish without a
  // second confirmation or follow-up after any selected photo is secured.
  useEffect(() => {
    if (!pilotFinalizingResult || !hasResult || saving || photoBusy || photoUploadWorking) return;
    if (stagedPhotoFile && dayWinnerSide) return; // Waiting for photo or recoverable upload error.
    if (completionAutoFinishStarted.current) return;
    completionAutoFinishStarted.current = true;

    void (async () => {
      const recorded = await requestTrainingCompletionTracking();
      if (!recorded) {
        completionAutoFinishStarted.current = false;
        setPilotFinalizingResult(false);
        setProgressError("Das Trainingsergebnis ist gespeichert, aber der Abschluss konnte nicht bestätigt werden. Bitte erneut abschließen.");
        return;
      }
      setPilotFinished(true);
      try { window.localStorage.setItem("strikr-training-finished-" + props.initialClubId + "-" + props.sessionId, "true"); }
      catch { /* Optional. */ }
      setPilotFinalizingResult(false);
      // Open the summary only after successful result/photo and server-confirmed completion.
      setTrainingWizardOpen(false);
      setPilotEntryView("overview");
      setWizardManualSelection(false);
      setCompletionSummaryOpen(true);
    })();
  }, [pilotFinalizingResult, hasResult, saving, photoBusy, photoUploadWorking,
    stagedPhotoFile, dayWinnerSide, router, props.initialClubId, props.sessionId,
    requestTrainingCompletionTracking]);

  useEffect(() => {
    if (hasResult && stagedPhotoFile && !dayWinnerSide) {
      setStagedPhotoFile(null);
      setPhotoUploadWarning("Unentschieden: Kein Siegerfoto nötig.");
    }
  }, [hasResult, dayWinnerSide, stagedPhotoFile]);

  if (err && !session) {
    return <div className="bg-red-50 p-4 text-sm text-red-700">{err}</div>;
  }

  if (!session) {
    return null;
  }

  const pilotAdmin = props.initialIsClubAdmin === true;
  const enableBalanceReveal = hasGuidedTrainingAssistant(props.initialClubId);
  const playerPreview = !isAdmin || (pilotAdmin && pilotView === "player");
  const currentSessionType = session.type === "event" ? "event" : "training";
  const isTournamentMode = session.session_mode === "tournament";
  const sessionTypeSwitchEnabled = props.sessionTypesEnabled === true;
  // Persisted scores / tournament completion also work across devices.
  // A local completion marker without valid saved data never marks a session done.
  const hasSavedNormalResult = results.some(result => result.goals_team_a != null && result.goals_team_b != null);
  // A completed tournament bracket is not the same as a finished close-check.
  const trainingCompleted = isTournamentMode
    ? pilotFinished && Boolean(session.tournament_completed_at)
    : hasSavedNormalResult || pilotFinished;
  const liveOrPrepared = trainingStarted || hasResult || Boolean(session.tournament_completed_at);
  const currentAttendanceSignature = [...draftPresentIds].sort((a,b) => a-b).join(",");
  const attendanceConfirmed = attendanceReviewed && attendanceRosterSignature === currentAttendanceSignature;
  const expectedCount = displayPlayers.filter(p => !p.is_guest && p.rsvp_status === "in").length;
  const declinedCount = displayPlayers.filter(p => !p.is_guest && p.rsvp_status === "out").length;
  const noResponseCount = displayPlayers.filter(p => !p.is_guest && !p.rsvp_status).length;

  function enterTrainingWizard() {
    setPilotEntryView("overview");
    // Opening the wizard is not the same as starting the actual training.
    // First opening begins with a short check; returning users resume their step.
    if (!settingsReviewed || pilotStep === null) setPilotStep("settings");
    setTrainingWizardOpen(true);
  }

  function openTraining() {
    if (props.initialIsClubAdmin === true) {
      setPilotEntryView("choose");
    } else {
      enterTrainingWizard();
    }
  }

  function openCompletedSteps() {
    setPilotView(props.initialIsClubAdmin === true ? "admin" : "leader");
    setPilotStep("settings");
    setWizardManualSelection(true);
    setTrainingWizardOpen(true);
  }

  function openCompletedData() {
    setPilotView(props.initialIsClubAdmin === true ? "admin" : "leader");
    setTrainingWizardOpen(false);
    setWizardManualSelection(false);
    setPilotEntryView("data");
  }

  function leaveTrainingWizard() {
    if (attendanceDirty && !window.confirm("Es gibt noch ungespeicherte Änderungen bei der Anwesenheit. Assistent trotzdem schließen?")) return;
    setTrainingWizardOpen(false);
    setPilotEntryView("overview");
  }
  const rsvpDeadlineEpochMs = getSessionDeadlineEpochMs({
    date: session.date,
    startTime: session.start_time ?? null,
    sessionOverrideMinutes: session.rsvp_deadline_minutes_before ?? null,
    clubDefaultMinutes: props.initialRsvpDeadlineMinutesBefore ?? 30,
  });

  let activeSection: SectionKey | null = null;

  if (isEventSession) {
    activeSection = "attendance";
  } else if (isTournamentMode) {
    activeSection = attendanceDirty || presentPlayers.length < 2 ? "attendance" : null;
  } else if (attendanceDirty || presentPlayers.length < 2) {
    activeSection = "attendance";
  } else if (!teamsComplete || !teamsConfirmed) {
    activeSection = "teams";
  } else if (!hasResult) {
    activeSection = "result";
  } else if (dayWinnerSide && !hasWinnerPhoto) {
    activeSection = "photo";
  } else {
    activeSection = showMvpSection ? "mvp" : null;
  }

  function renderAttendance() {
    if (isAdmin && isTrainingSession && !playerPreview) {
      return (
        <div ref={attendanceRef}>
          <TrainingAttendanceStep
            players={displayPlayers}
            selectedIds={draftPresentIds}
            dirty={attendanceDirty}
            saving={savingPresence}
            locked={hasResult}
            onToggle={(playerId) => { void togglePresence(playerId); }}
            onSave={() => { void savePresence(); }}
            showGuestForm={showGuestForm}
            guestName={guestName}
            guestPosition={guestPosition}
            guestAgeGroup={guestAgeGroup}
            guestStrength={guestStrength}
            guestSaving={guestSaving}
            onToggleShowGuestForm={toggleGuestForm}
            onGuestNameChange={setGuestName}
            onGuestPositionChange={setGuestPosition}
            onGuestAgeGroupChange={setGuestAgeGroup}
            onGuestStrengthChange={setGuestStrength}
            onAddGuestPlayer={() => { void addGuestPlayer(); }}
          />
        </div>
      );
    }
    return (
      <div ref={attendanceRef} className="space-y-3">
        {!(true && isAdmin && isTrainingSession) && !playerPreview ? <SessionAdminRsvpCard
          sessionId={props.sessionId}
          players={displayPlayers}
          hasResult={hasResult}
          isAdmin={isAdmin}
        /> : null}

        <SessionAttendanceCard
          sessionId={props.sessionId}
          currentPlayerId={props.initialCurrentPlayerId}
          selfRsvpEnabled={props.initialHomeSessionRsvpEnabled === true || (playerPreview && props.initialCurrentPlayerId !== null)}
          rsvpDeadlineEpochMs={rsvpDeadlineEpochMs}
          players={displayPlayers}
          presentIds={draftPresentIds}
          hasResult={hasResult}
          isAdmin={isAdmin && !playerPreview}
          showGuestForm={showGuestForm}
          guestName={guestName}
          guestPosition={guestPosition}
          guestAgeGroup={guestAgeGroup}
          guestStrength={guestStrength}
          guestSaving={guestSaving}
          clubSettings={clubSettings}
          collapsed={true && isAdmin && isTrainingSession ? false : attendanceCollapsed}
          savingPresence={savingPresence}
          dirty={attendanceDirty}
          directSaveEnabled={directAttendanceSaveEnabled}
          multiSelectEnabled={attendanceMultiSelectEnabled}
          deletingGuestPlayerId={deletingGuestPlayerId}
          onToggleMultiSelect={toggleAttendanceMultiSelect}
          onToggleCollapsed={() => setAttendanceCollapsed((prev) => !prev)}
          pilotWizard={true && isAdmin && isTrainingSession}
          onToggleShowGuestForm={toggleGuestForm}
          onGuestNameChange={setGuestName}
          onGuestPositionChange={setGuestPosition}
          onGuestAgeGroupChange={setGuestAgeGroup}
          onGuestStrengthChange={setGuestStrength}
          onAddGuestPlayer={addGuestPlayer}
          onDeleteGuestPlayer={handleDeleteGuestPlayer}
          onTogglePresence={(playerId) => {
            void togglePresence(playerId);
          }}
          onSavePresence={savePresence}
        />
      </div>
    );
  }

  function startWithoutClock() {
    window.dispatchEvent(new CustomEvent("strikr:training-timer-stop", { detail: { sessionId: props.sessionId } }));
    setTrainingStarted(true);
    setClockStarted(true);
    setUseGameClock(false);
    try {
      window.localStorage.setItem("strikr-clock-started-" + props.sessionId, "true");
      window.localStorage.setItem("strikr-use-game-clock-" + props.sessionId, "false");
    } catch { /* Optional storage. */ }
    setPilotStep("live");
    setWizardManualSelection(true);
  }

  function handleClockStarted() {
    setTrainingStarted(true);
    setClockStarted(true);
    setUseGameClock(true);
    try {
      window.localStorage.setItem("strikr-clock-started-" + props.sessionId, "true");
      window.localStorage.setItem("strikr-use-game-clock-" + props.sessionId, "true");
    } catch { /* Optional storage. */ }
    setPilotStep("live");
    setWizardManualSelection(true);
  }

  async function runPilotTeamGeneration() {
    if (balanceGenerating || balanceSaving || savingTeams || attendanceDirty || hasResult) return;
    setBalanceOverlayOpen(true);
    setBalanceGenerating(true);
    setBalanceError("");
    try {
      // Give React a paint frame before starting the CPU-intensive optimization.
      // This makes the generating status visible immediately, even on slow phones.
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => window.setTimeout(resolve, 60));
      });
      const saved = await generateTeams();
      if (!saved) setBalanceError("Die Teams konnten nicht gespeichert werden. Bitte erneut generieren.");
    } catch {
      setBalanceError("Die Teamverteilung ist fehlgeschlagen. Bitte erneut versuchen.");
    } finally {
      setBalanceGenerating(false);
    }
  }

  async function acceptPilotTeams() {
    if (balanceGenerating || balanceSaving) return;
    setBalanceSaving(true);
    setBalanceError("");
    try {
      const saved = await confirmPilotTeams();
      if (!saved) {
        setBalanceError("Die Teamaufstellung konnte nicht gespeichert werden. Bitte erneut versuchen.");
        return;
      }
      setBalanceOverlayOpen(false);
      setPilotManualTeamsOpen(false);
      setPilotStep(pilotStep === "recheck" ? "photo" : "timer");
      setWizardManualSelection(true);
    } catch {
      setBalanceError("Speichern fehlgeschlagen. Bitte erneut versuchen.");
    } finally {
      setBalanceSaving(false);
    }
  }

  function renderTeams() {
    if (!allowTeams) return null;

    if (trainingWizardOpen && !pilotManualTeamsOpen) {
      return (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-[24px] bg-gradient-to-br from-[#091525] via-slate-950 to-[#10505a] p-5 text-white shadow-lg">
            <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[.2em] text-teal-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> strikr balance
            </div>
            <h3 className="mt-3 text-2xl font-black tracking-tight">Zwei Teams. Fair verteilt.</h3>
            <p className="mt-2 text-sm leading-6 text-white/70">strikr berücksichtigt die Spieler und eure Team-Einstellungen.</p>
            <button type="button" onClick={() => { void runPilotTeamGeneration(); }}
              disabled={saving || savingTeams || balanceGenerating || attendanceDirty || hasResult || presentPlayers.length < 2}
              className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-teal-300 px-4 text-base font-black text-slate-950 transition hover:bg-teal-200 disabled:opacity-50">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              {teamsComplete ? "Teams neu generieren" : "Teams generieren"}
            </button>
          </div>
          {teamsComplete ? (
            <div className="rounded-[20px] border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-sm font-black text-slate-900">Eure Aufstellung</span>
                <span className={"rounded-full px-2.5 py-1 text-[11px] font-bold " + (teamsConfirmed ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800")}>
                  {teamsConfirmed ? "✓ Bestätigt" : "Noch nicht bestätigt"}
                </span>
              </div>
              {(() => {
                const scoreOptions = { useStrength: clubSettings?.use_strength ?? true,
                  useCategories: clubSettings?.use_categories ?? true,
                  balanceCategories: props.initialBalanceCategories ?? [] };
                const totalA = pilotAdmin
                  ? sumTeamScore(displayTeamA, scoreOptions)
                  : serverTeamAggregate?.a ?? 0;
                const totalB = pilotAdmin
                  ? sumTeamScore(displayTeamB, scoreOptions)
                  : serverTeamAggregate?.b ?? 0;
                const max = pilotAdmin ? Math.max(1, totalA, totalB) : 100;
                return (
                  <div className="mb-4 grid grid-cols-2 gap-3" aria-label="Team-Balance">
                    {([{ title: "Team A", score: totalA }, { title: "Team B", score: totalB }] as const).map(team => (
                      <div key={team.title} className="min-w-0">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-slate-900">{team.title}</span>
                          <span className="text-[11px] font-bold text-slate-600">
                            {!pilotAdmin && !serverTeamAggregate ? "–" : pilotAdmin && pilotView === "admin" ? team.score : Math.round(team.score / max * 100) + " %"}
                          </span>
                        </div>
                        <div role="img" aria-label={team.title + " Gesamtbalance"} className="h-3 overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-teal-400"
                            style={{ width: Math.round(team.score / max * 100) + "%" }} />
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
              <div className="grid grid-cols-2 gap-2">
                {([{ title: "Team A", players: displayTeamA }, { title: "Team B", players: displayTeamB }]).map(team => (
                  <div key={team.title} className="min-w-0 rounded-xl bg-slate-50 p-3">
                    <p className="text-xs font-black text-slate-900">{team.title} · {team.players.length}</p>
                    <p className="mt-2 text-xs leading-5 text-slate-600">
                      {team.players.slice(0, 3).map(player => player.name?.trim() || player.first_name || "Spieler").join(", ")}
                      {team.players.length > 3 ? " …" : ""}
                    </p>
                  </div>
                ))}
              </div>
              {!teamsConfirmed ? (
                <button type="button" disabled={saving || savingTeams || balanceSaving}
                  onClick={() => { void acceptPilotTeams(); }}
                  className="mt-4 min-h-12 w-full rounded-xl bg-slate-950 px-4 text-sm font-black text-white disabled:opacity-50">
                  {balanceSaving ? "Speichere Teams …" : "Teams übernehmen →"}
                </button>
              ) : null}
            </div>
          ) : null}
          {teamsComplete && !teamsConfirmed && err ? <NoticeCard tone="error">{err}</NoticeCard> : null}
          {teamsComplete ? (
            <button type="button" onClick={() => setPilotManualTeamsOpen(true)}
              className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700">
              Spieler manuell anpassen
            </button>
          ) : null}
        </div>
      );
    }

    return (
      <div ref={teamsRef} className="space-y-3">
        {trainingWizardOpen ? (
          <button type="button" onClick={() => setPilotManualTeamsOpen(false)}
            className="min-h-11 text-sm font-bold text-slate-600">← Zur kompakten Teamansicht</button>
        ) : null}
        <SessionTeamsCard
          protectedPlayerId={clubSettings?.protected_player_id ?? null}
          enableBalanceReveal={enableBalanceReveal && pilotAdmin && !trainingWizardOpen}
          generationRunId={enableBalanceReveal ? teamGenerationRunId : 0}
          showStrengthNumbers={enableBalanceReveal && pilotAdmin && pilotView === "admin"}
          scoreOptions={{useStrength:clubSettings?.use_strength??true,useCategories:clubSettings?.use_categories??true,balanceCategories:props.initialBalanceCategories??[]}}
          teamA={displayTeamA}
          teamB={displayTeamB}
          unassigned={displayUnassigned}
          metaA={metaA}
          metaB={metaB}
          hasResult={hasResult}
          saving={saving || savingTeams}
          teamsComplete={teamsComplete}
          teamsConfirmed={teamsConfirmed}
          canShareLineup={canShareLineup}
          sharingLineup={sharingLineup}
          collapsed={false}
          attendanceDirty={attendanceDirty}
          enableFieldView={useFieldView}
          onToggleCollapsed={() => setTeamsCollapsed((prev) => !prev)}
          onGenerateTeams={trainingWizardOpen ? () => { void runPilotTeamGeneration(); } : generateTeams}
          onConfirmTeams={() => {
            if (!trainingWizardOpen) {
              confirmTeams();
              return;
            }
            void confirmPilotTeams().then((saved) => {
              if (!saved) return;
              setPilotStep(pilotStep === "recheck" ? "photo" : "timer");
              setWizardManualSelection(true);
            });
          }}
          onShareLineup={handleShareLineup}
          onSetSide={setSide}
        />
      </div>
    );
  }

  function renderWinnerPhoto() {
    if (!allowWinnerPhoto || !hasResult || !dayWinnerSide) return null;

    return (
      <SessionWinnerPhotoCard
        sessionId={props.sessionId}
        hasResult={hasResult}
        saving={saving}
        photoBusy={photoBusy}
        collapsed={winnerPhotoCollapsed}
        canUploadWinnerPhoto={canUploadWinnerPhoto}
        winnerPhotoUrl={winnerPhotoUrl}
        hasWinnerPhoto={hasWinnerPhoto}
        winnerPhotoInputRef={winnerPhotoInputRef}
        onWinnerPhotoUpload={handleWinnerPhotoUpload}
        onWinnerPhotoDelete={handleWinnerPhotoDelete}
        onToggleCollapsed={() => setWinnerPhotoCollapsed((prev) => !prev)}
        title={t("sessionDetail.winnerPhoto")}
      />
    );
  }

  async function closePilotTrainingWithoutResult() {
    if (pilotNoScoreClosing || saving || savingTeams || attendanceDirty || presentPlayers.length < 2) return;
    if (!window.confirm("Training wirklich ohne Ergebnis abschließen? Die tatsächliche Anwesenheit wird bestätigt.")) return;
    setPilotNoScoreClosing(true);
    setProgressError("");
    try {
      const form = new FormData();
      form.set("intent", "complete_training_no_score");
      const response = await fetch(`/api/sessions/${props.sessionId}`, {
        method: "POST", body: form, credentials: "same-origin",
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Trainingsabschluss fehlgeschlagen.");
      setPilotFinished(true);
      try { window.localStorage.setItem("strikr-training-finished-" + props.initialClubId + "-" + props.sessionId, "true"); } catch { /* Optional */ }
      setTrainingWizardOpen(false);
      setPilotEntryView("overview");
      setWizardManualSelection(false);
      setCompletionSummaryOpen(true);
      router.refresh();
    } catch (error) {
      setProgressError(error instanceof Error ? error.message : "Trainingsabschluss fehlgeschlagen.");
    } finally {
      setPilotNoScoreClosing(false);
    }
  }

  async function savePilotFinalResult() {
    if (pilotResultSaveWorking || pilotFinalizingResult || saving || !closeCheckReviewed) return;
    setPilotResultSaveWorking(true);
    setPhotoUploadWarning("");
    try {
      const saved = await saveResult({ skipFirstConfirmation: true });
      if (saved) setPilotFinalizingResult(true);
    } finally {
      setPilotResultSaveWorking(false);
    }
  }

  async function retryPilotPhotoUpload() {
    if (!stagedPhotoFile || !hasResult || photoUploadWorking || photoBusy || photoUploadLock.current) return;
    photoUploadLock.current = true;
    setPhotoUploadWorking(true);
    setPhotoUploadWarning("");
    try {
      const saved = await stagedPhotoUploader.current(stagedPhotoFile);
      if (saved) setStagedPhotoFile(null);
      else setPhotoUploadWarning("Siegerfoto konnte nicht gespeichert werden.");
    } catch {
      setPhotoUploadWarning("Siegerfoto konnte nicht gespeichert werden.");
    } finally {
      setPhotoUploadWorking(false);
      photoUploadLock.current = false;
    }
  }

  function renderResult() {
    if (!allowResult) return null;

    return (
      <div ref={resultRef}>
        <SessionScoreCard
          results={results}
          saving={saving || (trainingWizardOpen && !isTournamentMode && (pilotResultSaveWorking || pilotFinalizingResult))}
          collapsed={resultCollapsed}
          goalsA={goalsA}
          goalsB={goalsB}
          onGoalsAChange={(value) => setGoalsA(normalizeGoalValue(value))}
          onGoalsBChange={(value) => setGoalsB(normalizeGoalValue(value))}
          onSaveResult={trainingWizardOpen && !isTournamentMode ? () => { void savePilotFinalResult(); } : () => { void saveResult(); }}
          onUpdateResult={(gameNo, nextA, nextB) => {
            void updateResult(gameNo, nextA, nextB);
          }}
          onDeleteResult={(gameNo) => {
            void deleteResult(gameNo);
          }}
          onToggleCollapsed={() => setResultCollapsed((prev) => !prev)}
          isPro={props.initialIsPro === true}
          title={t("sessionDetail.gamesResults")}
        />
      </div>
    );
  }

  function renderMvp() {
    return showMvpSection ? <SessionMvpCard sessionId={props.sessionId} /> : null;
  }

  const activeTitle =
    activeSection === "attendance"
      ? isAdmin
        ? isEventSession
          ? t("sessionDetail.setParticipants")
          : t("sessionDetail.checkAttendance")
        : t("sessionDetail.whoIsIn")
      : activeSection === "teams"
        ? t("sessionDetail.checkTeams")
        : activeSection === "photo"
          ? t("sessionDetail.addWinnerPhoto")
          : activeSection === "result"
            ? t("sessionDetail.enterResult")
            : activeSection === "mvp"
              ? t("sessionDetail.mvpVoting")
              : null;

  const activeDescription =
    activeSection === "attendance"
      ? isAdmin
        ? isEventSession
          ? t("sessionDetail.eventRsvpDescription")
          : t("sessionDetail.attendanceDescription")
        : t("sessionDetail.playerRsvpDescription")
      : activeSection === "teams"
        ? t("sessionDetail.teamsDescription")
        : activeSection === "photo"
          ? t("sessionDetail.photoDescription")
          : activeSection === "result"
            ? t("sessionDetail.resultDescription")
            : activeSection === "mvp"
              ? t("sessionDetail.mvpDescription")
              : undefined;

  function renderWorkflowSection(key: SectionKey, node: React.ReactNode) {
    if (!node) return null;

    const isActive = activeSection === key;

    return (
      <section className="space-y-3">
        {isActive && activeTitle ? (
          <WorkspaceIntro
            step={t("sessionDetail.now")}
            title={activeTitle}
            description={activeDescription}
          />
        ) : null}
        {node}
      </section>
    );
  }

  const sessionEndModal = !isTournamentMode && allowResult ? (
    <SessionEndModal
      open={showSessionEndModal || (completionSummaryOpen && hasSavedNormalResult)}
      onClose={() => {setShowSessionEndModal(false);setCompletionSummaryOpen(false);}}
      completionSummary={completionSummaryOpen && hasSavedNormalResult ? {attendance:presentPlayers.length,games:results.filter(r=>r.goals_team_a!=null&&r.goals_team_b!=null).length,winner:dayWinnerSide,onHome:()=>{setShowSessionEndModal(false);setCompletionSummaryOpen(false);router.push("/home");}} : undefined}
      scoreA={scoreAValue}
      scoreB={scoreBValue}
      wasUnderdog={false}
      winnerPhotoUrl={winnerPhotoUrl}
      onShareSocial={handleShareResult}
      sharingSocial={sharingResult}
      resultShareReady={resultShareReady}
      preparingResultShare={preparingResultShare}
      resultShareMessage={resultShareMessage}
      pilotStoryEnabled={props.initialClubId === "12f0d9fe-9a79-4ea9-b8e9-c9d2cbba7c60"}
      mvpVotingEnabled={mvpVotingEnabled}
    />
  ) : null;

  return (
    <>
      <div className="space-y-4">
        {(pilotEntryView === "data" || playerPreview) && pilotAdmin ? <div className="rounded-2xl border border-slate-200 bg-white p-3"><div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{playerPreview ? "Spieleransicht · Vorschau" : pilotView === "leader" || props.initialIsClubAdmin === false ? "Trainingsleitung · Vorschau" : "Adminansicht · Verwaltung"}</div><div className="flex gap-1 rounded-xl bg-slate-100 p-1">{(props.initialIsClubAdmin === false ? [{key:"leader",label:"Trainingsleitung"},{key:"player",label:"Spieler"}] : [{key:"admin",label:"Admin"},{key:"leader",label:"Trainingsleitung"},{key:"player",label:"Spieler"}]).map(item=><button key={item.key} type="button" onClick={()=>setPilotView(item.key as "admin" | "leader" | "player")} aria-pressed={pilotView===item.key} className={`flex-1 rounded-lg px-2 py-2.5 text-xs font-bold sm:text-sm ${pilotView===item.key?"bg-slate-950 text-white shadow-sm":"text-slate-600"}`}>{item.label}</button>)}</div>{pilotView==="leader"&&props.initialIsClubAdmin!==false?<p className="mt-2 text-xs text-slate-500">Vorschau: Trainingsleitung kann Anwesenheiten, Teams und Ergebnisse bearbeiten, aber keine Termine verwalten.</p>:null}</div> : null}
        {(pilotEntryView === "data" || playerPreview || !isTrainingSession || !isAdmin) ? <SessionHeaderCard
          announcementSlot={props.announcementSlot}
          sessionId={props.sessionId}
          date={session.date}
          notes={session.notes ?? null}
          startTime={session.start_time ?? null}
          sessionRsvpDeadlineMinutesBefore={session.rsvp_deadline_minutes_before ?? null}
          clubRsvpDeadlineMinutesBefore={props.initialRsvpDeadlineMinutesBefore ?? 30}
          presentCount={presentPlayers.length}
          teamACount={allowTeams ? teamA.length : 0}
          teamBCount={allowTeams ? teamB.length : 0}
          hasResult={allowResult ? hasResult : false}
          nextStepLabel={nextStepLabel}
          isAdmin={isAdmin && !playerPreview && pilotView === "admin" && props.initialIsClubAdmin !== false}
          deletingSession={deletingSession}
          primaryColorKey={primaryColorKey}
          onDeleteSession={handleDeleteSession}
          onBack={() => router.push("/sessions")}
          onScrollToTeams={() =>
            teamsRef.current?.scrollIntoView({ behavior: "smooth" })
          }
          onScrollToResult={() =>
            resultRef.current?.scrollIntoView({ behavior: "smooth" })
          }
          onOpenResultModal={() => setShowSessionEndModal(true)}
          sessionType={currentSessionType}
          eventKind={session.event_kind ?? "event"}
          sessionTypesEnabled={sessionTypeSwitchEnabled}
          onSessionTypeChange={updateSessionTypeAction}
          scoreA={scoreAValue}
          scoreB={scoreBValue}
          hasWinnerPhoto={hasWinnerPhoto}
          winnerPhotoUrl={winnerPhotoUrl}
          mvpVotingEnabled={showMvpSection}
          resultCount={results.length}
          seriesId={session.series_id ?? null}
          isPro={props.initialIsPro === true}
          compactPilot={true && isAdmin && isTrainingSession}
          trainingStarted={liveOrPrepared}
        /> : null}
        {isEventSession ? (
          <SessionEventReportCard
            sessionId={props.sessionId}
            data={session}
            initialPhotoUrl={props.initialEventPhotoUrl ?? null}
            canEdit={isAdmin && !playerPreview}
          />
        ) : null}

        {err ? <NoticeCard tone="error">{err}</NoticeCard> : null}
        {msg ? <NoticeCard tone="success">{msg}</NoticeCard> : null}
        {progressError && isAdmin && isTrainingSession ? <NoticeCard tone="error">{progressError}</NoticeCard> : null}

        {!progressLoaded && isAdmin && isTrainingSession
          ? <div className="rounded-2xl bg-white p-6 text-center text-sm font-semibold text-slate-700">Trainingsfortschritt wird geladen …</div>
          : playerPreview ? <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-slate-950 to-teal-950 p-5 text-white">
            <p className="text-xs font-black uppercase tracking-widest text-teal-300">Dein Trainingsüberblick</p>
            <h2 className="mt-2 text-2xl font-black">Alles Wichtige auf einen Blick.</h2>
            <p className="mt-2 text-sm leading-6 text-white/70">
              {hasResult ? "Das Ergebnis ist da. Hier findest du Teams und Resultate."
                : teamsComplete ? "Die Teams stehen fest. Schau nach, wo du spielst."
                  : "Sieh dir Zusagen und die Planung für euer Training an."}
              {" "}Organisationsfragen und Spielerstärken bleiben ausgeblendet.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-4 text-center">
              <div><div className="text-xl font-black">{presentPlayers.length}</div><div className="text-[11px] text-white/60">Dabei</div></div>
              <div><div className="text-xl font-black">{teamsComplete ? displayTeamA.length + " : " + displayTeamB.length : "–"}</div><div className="text-[11px] text-white/60">Teams</div></div>
              <div><div className="text-xl font-black">{hasResult ? scoreAValue + " : " + scoreBValue : "–"}</div><div className="text-[11px] text-white/60">Ergebnis</div></div>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3"><h2 className="mb-2 text-base font-bold text-slate-950">Anwesenheiten</h2><p className="mb-3 text-xs text-slate-500">Alle Zusagen im Überblick. Nur deine eigene Teilnahme kannst du ändern.</p>{renderAttendance()}</div>{teamsComplete ? <SessionTeamsCard generationRunId={0} showStrengthNumbers={false} scoreOptions={{useStrength:clubSettings?.use_strength??true,useCategories:clubSettings?.use_categories??true,balanceCategories:props.initialBalanceCategories??[]}} teamA={displayTeamA} teamB={displayTeamB} unassigned={displayUnassigned} metaA={metaA} metaB={metaB} hasResult={hasResult} saving={false} teamsComplete={teamsComplete} teamsConfirmed={teamsConfirmed} canShareLineup={false} sharingLineup={false} collapsed={false} attendanceDirty={false} enableFieldView={useFieldView} readOnly onToggleCollapsed={() => {}} onGenerateTeams={() => {}} onConfirmTeams={() => {}} onShareLineup={() => {}} onSetSide={() => {}} /> : null}{hasResult ? <div className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="mb-2 text-base font-bold">Ergebnisse</h2>{results.map(r => <div key={r.id} className="py-1 text-sm">Spiel {r.game_no}: {r.goals_team_a ?? "–"} : {r.goals_team_b ?? "–"}</div>)}</div> : null}</div>  : true && isAdmin && isTrainingSession && pilotEntryView !== "data" ? (!trainingWizardOpen ? (
          <section className="mx-auto max-w-xl space-y-4" aria-label="Training starten">

            {trainingCompleted ? (
              <div className="space-y-4 rounded-[26px] border border-teal-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="rounded-2xl bg-gradient-to-br from-slate-950 to-teal-950 p-5 text-white">
                  <p className="text-xs font-black uppercase tracking-widest text-teal-300">✓ Training abgeschlossen</p>
                  <h1 className="mt-2 text-2xl font-black">Alles gespeichert.</h1>
                  <p className="mt-2 text-sm leading-6 text-white/70">
                    Du kannst das Datenblatt öffnen oder die einzelnen Schritte wieder ansehen.
                    Ein erneutes Öffnen startet das Training nicht neu.
                  </p>
                  {!isTournamentMode && hasResult ? (
                    <div className="mt-4 border-t border-white/15 pt-4 text-center text-3xl font-black tabular-nums">
                      {scoreAValue} : {scoreBValue}
                    </div>
                  ) : null}
                </div>
                <button type="button" onClick={openCompletedData}
                  className="flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl bg-slate-950 px-5 py-4 text-left text-white">
                  <span><strong className="block text-base">▤ Datenblatt öffnen</strong>
                    <span className="mt-1 block text-xs text-white/65">Anwesenheit, Teams, Ergebnisse und Fotos</span></span>
                  <span aria-hidden="true">→</span>
                </button>
                <button type="button" onClick={openCompletedSteps}
                  className="flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-left text-slate-950">
                  <span><strong className="block text-base">☷ Einzelne Schritte ansehen</strong>
                    <span className="mt-1 block text-xs text-slate-600">Direkt zu Einstellungen, Teams, Abschlusscheck und Ergebnis</span></span>
                  <span aria-hidden="true">→</span>
                </button>
                {trainingCompleted ? (
                  <button type="button" onClick={() => setCompletionSummaryOpen(true)}
                    className="min-h-12 w-full rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-bold text-teal-900">
                    Abschluss &amp; Zusammenfassung ansehen ↗
                  </button>
                ) : null}
                <button type="button" onClick={() => router.push("/sessions")}
                  className="min-h-12 w-full rounded-xl px-4 py-3 text-sm font-bold text-slate-600">
                  ← Zur Trainingsliste
                </button>
              </div>
            ) : pilotEntryView === "choose" ? (
              <div className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <button type="button" onClick={() => setPilotEntryView("overview")}
                  className="mb-5 text-sm font-bold text-slate-500 hover:text-slate-950">← Zurück</button>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-700">Training öffnen</p>
                <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
                  Wie möchtest du arbeiten?
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Beide Ansichten verwenden dieselben gespeicherten Trainingsdaten.
                  Du kannst jederzeit wechseln.
                </p>
                {props.cancellationSlot ? <div className="mt-4">{props.cancellationSlot}</div> : null}
                <div className="mt-6 space-y-3">
                  <button type="button" onClick={enterTrainingWizard}
                    className="group flex min-h-28 w-full items-center justify-between gap-4 rounded-2xl border-2 border-teal-400 bg-slate-950 px-5 py-5 text-left text-white shadow-md transition hover:bg-slate-900">
                    <span>
                      <span className="block text-lg font-black">✨ Geführter Trainingsstart</span>
                      <span className="mt-1 block text-sm leading-6 text-white/65">Ein Schritt nach dem anderen. Ideal für den Spieltag.</span>
                    </span>
                    <span className="text-2xl text-teal-300">→</span>
                  </button>
                  <button type="button" onClick={() => setPilotEntryView("data")}
                    className="flex min-h-24 w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-5 text-left text-slate-950 transition hover:border-slate-400 hover:bg-white">
                    <span>
                      <span className="block text-lg font-black">▤ Datenansicht</span>
                      <span className="mt-1 block text-sm leading-6 text-slate-600">Alles im Überblick. Für erfahrene Admins.</span>
                    </span>
                    <span className="text-2xl text-slate-500">→</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-gradient-to-br from-[#08121f] via-slate-950 to-[#123b43] p-4 text-white shadow-md sm:p-6">
                <div className="text-[11px] font-black uppercase tracking-[0.2em] text-teal-300">strikr · Training</div>
                <h1 className="mt-1 text-xl font-black tracking-tight sm:text-2xl">
                  {trainingCompleted ? "Training abgeschlossen." : liveOrPrepared ? "Weiter geht’s." : "Bereit für euer Training?"}
                </h1>
                <p className="mt-1 text-xs leading-5 text-white/65">
                  {trainingCompleted
                    ? "Die Ergebnisse sind gespeichert. Du kannst sie im Assistenten ansehen oder ändern."
                    : "Schritt für Schritt durch euren Trainingsabend. Nur das, was du gerade brauchst."}
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 border-y border-white/10 py-2">
                  <div className="text-center"><div className="text-xl font-black">{expectedCount}</div><div className="text-xs text-white/60">Zusagen</div></div>
                  <div className="text-center"><div className="text-2xl font-black">{declinedCount}</div><div className="text-xs text-white/60">Absagen</div></div>
                  <div className="text-center"><div className="text-2xl font-black">{noResponseCount}</div><div className="text-xs text-white/60">Offen</div></div>
                </div>
                {!trainingCompleted ? props.announcementSlot : null}
                <button type="button" onClick={openTraining}
                  className="mt-3 min-h-11 w-full rounded-xl bg-teal-300 px-5 py-3 text-base font-black text-slate-950 transition hover:bg-white">
                  {trainingCompleted ? "Training ansehen →" : liveOrPrepared ? "Training fortsetzen →" : "Training starten →"}
                </button>
                <p className="mt-2 text-center text-[11px] text-white/55">
                  {pilotAdmin ? "Du wählst anschließend zwischen Wizard und Datenansicht." : "Geführt und übersichtlich – jederzeit schließen."}
                </p>
              </div>
            )}
            {pilotEntryView === "overview" && !trainingCompleted && !hasResult && props.cancellationSlot ? <div className="rounded-2xl border border-slate-200 bg-white p-3">{props.cancellationSlot}</div> : null}
          </section>
        ) : (() => {
          const steps = [
            { key: "settings" as const, title: "Einstellungen prüfen", done: settingsReviewed, summary: "Termin & Spielregeln kurz kontrollieren" },
            { key: "attendance" as const, title: "Anwesenheit", done: !attendanceDirty && presentPlayers.length >= 2 && (attendanceConfirmed || hasResult), summary: `${presentPlayers.length} Spieler dabei` },
            { key: "mode" as const, title: "Spielmodus", done: isTournamentMode || normalModeReviewed || teamsComplete || hasResult, summary: isTournamentMode ? "Turniermodus" : "Normales Spiel" },
            ...(!isTournamentMode ? [
              { key: "teams" as const, title: "Faire Teams", done: teamsComplete && teamsConfirmed, summary: `${displayTeamA.length} : ${displayTeamB.length} Spieler` },
              { key: "timer" as const, title: "Training starten", done: trainingStarted || clockStarted || hasResult, summary: "Mit oder ohne Spieluhr" },
              { key: "live" as const, title: "Training läuft", done: trainingEnded || hasResult, summary: "Spieluhr und Trainingsende" },
              { key: "finish" as const, title: "Abschlusscheck", done: (teamChangedChoice !== null && closeCheckReviewed) || hasResult, summary: "Teams, Anwesenheit, Pünktlichkeit & Vorfälle" },
              ...(teamChangedChoice === "yes" && !hasResult ? [
                { key: "recheck" as const, title: "Teams korrigieren", done: teamsComplete && teamsConfirmed, summary: "Änderungen prüfen und bestätigen" },
              ] : []),
              { key: "photo" as const, title: "Foto auswählen", optional: true, done: hasWinnerPhoto || pilotPhotoSkipped || stagedPhotoFile !== null || hasResult, summary: "Optional: Siegerfoto vorbereiten" },
              { key: "result" as const, title: "Ergebnis speichern", done: hasResult, summary: "Letzter Schritt: speichern und fertig" },
            ] : [
              { key: "result" as const, title: "Turnier durchführen", done: Boolean(session.tournament_completed_at), summary: session.tournament_completed_at ? "Turnier abgeschlossen" : "Spielplan & Ergebnisse" },
              { key: "photo" as const, title: "Siegerfoto", optional: true, done: hasWinnerPhoto || pilotPhotoSkipped, summary: hasWinnerPhoto ? "Foto vorhanden" : pilotPhotoSkipped ? "Ohne Foto fortgesetzt" : "Optional" },
              { key: "winner" as const, title: "Siegercard", done: winnerReviewed, summary: "Turniersieg ansehen" },
              { key: "check" as const, title: "Abschlusscheck", done: closeCheckReviewed, summary: "Anwesenheit, Pünktlichkeit & Vorfälle" },
            ]),
          ];
          const current = steps.find(s => !s.done)?.key ?? steps[steps.length - 1].key;
          const rememberedIndex = steps.findIndex(s => s.key === pilotStep);
           const rememberedAvailable = rememberedIndex >= 0 && steps.slice(0, rememberedIndex).every(s => s.done);
           const selected = trainingCompleted && wizardManualSelection && rememberedIndex >= 0
            ? steps[rememberedIndex].key
            : rememberedAvailable && (wizardManualSelection || !steps[rememberedIndex].done)
              ? steps[rememberedIndex].key : current;
          const selectedIndex = steps.findIndex(s => s.key === selected);
          const renderStep = (key: typeof steps[number]["key"]) => {
            if (key === "settings") return (
              <section className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-lg font-black text-slate-950">Passt alles für heute?</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Kontrolliere kurz die wichtigsten Daten. Keine Änderungen nötig? Dann einfach weiter.
                  </p>
                  <dl className="mt-5 divide-y divide-slate-100">
                    {[
                      { title: "Datum", value: new Date(session.date + "T12:00:00").toLocaleDateString("de-DE", {weekday: "short",day:"2-digit",month:"2-digit",year:"numeric"}) },
                      { title: "Start", value: session.start_time ? session.start_time.slice(0,5) + " Uhr" : "Keine Uhrzeit hinterlegt" },
                      { title: "Spielart", value: isTournamentMode ? "Turnier" : "Normales Training" },
                      { title: "Teameinteilung", value: clubSettings?.use_strength === false ? "Ohne Spielerstärken" : "Mit Spielerstärken" },
                      { title: "Kategorien", value: clubSettings?.use_categories === false ? "Nicht berücksichtigen" : "Berücksichtigen" },
                      { title: "Aktuelle Zusagen", value: String(expectedCount) + " Spieler" },
                    ].map(item => (
                      <div key={item.title} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <dt className="font-semibold text-slate-500">{item.title}</dt>
                        <dd className="text-right font-bold text-slate-950">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <p className="px-1 text-center text-sm text-slate-500">
                  Ändern kannst du Details bei Bedarf in der Datenansicht.
                </p>
              </section>
            );
            if (trainingCompleted && (key === "timer" || key === "live")) return (
              <div className="rounded-2xl border border-teal-200 bg-white p-5">
                <h3 className="text-lg font-black text-slate-950">Training bereits abgeschlossen</h3>
                <p className="mt-2 text-sm text-slate-600">Die Spieluhr wird nicht erneut gestartet. Das gespeicherte Ergebnis und die Teams findest du im Datenblatt.</p>
                <button type="button" onClick={openCompletedData}
                  className="mt-4 min-h-12 rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white">Datenblatt öffnen →</button>
              </div>
            );
            if (key === "timer" || key === "live") return (
              <section className="space-y-4">
                {key === "timer" ? (
                  <>
                    <div className="rounded-[22px] bg-slate-950 p-5 text-white">
                      <p className="text-[11px] font-black uppercase tracking-[.18em] text-teal-300">Trainingsstart</p>
                      <h3 className="mt-2 text-xl font-black tracking-tight">Ihr entscheidet, wie ihr spielt.</h3>
                      <p className="mt-2 text-sm text-white/65">Beide Wege sind gleichwertig. Die Spieluhr ist freiwillig.</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button type="button" aria-pressed={timerChoice === "with"}
                        onClick={() => setTimerChoice("with")}
                        className={"flex min-h-44 flex-col items-start rounded-[20px] border-2 p-4 text-left shadow-sm transition " +
                          (timerChoice === "with" ? "border-teal-400 bg-[#0d2937] text-white" : "border-slate-200 bg-white text-slate-950 hover:border-teal-300")}>
                        <span className={"flex h-11 w-11 items-center justify-center rounded-xl " +
                          (timerChoice === "with" ? "bg-teal-300 text-slate-950" : "bg-teal-50 text-teal-800")}>
                          <Clock3 className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <strong className="mt-4 text-base font-black">Mit Spieluhr</strong>
                        <span className={"mt-1 text-xs leading-5 " + (timerChoice === "with" ? "text-white/70" : "text-slate-500")}>
                          Zeit festlegen und losspielen.
                        </span>
                        <span className={"mt-auto pt-3 text-xs font-black " + (timerChoice === "with" ? "text-teal-300" : "text-teal-700")}>
                          {timerChoice === "with" ? "✓ Ausgewählt" : "Zeit einstellen →"}
                        </span>
                      </button>
                      <button type="button" onClick={startWithoutClock}
                        className="flex min-h-44 flex-col items-start rounded-[20px] border-2 border-slate-200 bg-white p-4 text-left text-slate-950 shadow-sm transition hover:border-teal-300">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                          <Play className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <strong className="mt-4 text-base font-black">Ohne Spieluhr</strong>
                        <span className="mt-1 text-xs leading-5 text-slate-500">Direkt spielen, ohne Timer.</span>
                        <span className="mt-auto pt-3 text-xs font-black text-teal-700">Direkt starten →</span>
                      </button>
                    </div>
                    {timerChoice === "with" ? (
                      <div className="overflow-hidden rounded-[22px] border border-teal-200 bg-white shadow-sm">
                        <div className="bg-teal-50 px-4 py-3">
                          <h3 className="text-sm font-black text-slate-950">Spielzeit einstellen</h3>
                          <p className="mt-1 text-xs text-slate-600">Dauer wählen und anschließend den Timer starten.</p>
                        </div>
                        <SessionGameTimerLoader sessionId={props.sessionId}
                          showAvailabilityMessage startLabel="▶ Mit Spieluhr starten" onStarted={handleClockStarted} />
                      </div>
                    ) : null}
                  </>
                ) : (
                  <>
                    <div className="rounded-[24px] bg-gradient-to-br from-[#081522] to-[#134650] p-5 text-white">
                      <p className="text-[11px] font-black uppercase tracking-[.18em] text-teal-300">
                        {useGameClock ? "Training mit Spieluhr" : "Training ohne Spieluhr"}
                      </p>
                      <h3 className="mt-2 text-2xl font-black tracking-tight">Euer Training läuft.</h3>
                      <p className="mt-2 text-sm leading-6 text-white/70">
                        {useGameClock ? "Die Zeit läuft auch bei einem App-Wechsel weiter." :
                          "Ganz ohne Timer. Wenn ihr fertig seid, beendet ihr das Training unten."}
                      </p>
                    </div>
                    {useGameClock ? (
                      <SessionGameTimerLoader sessionId={props.sessionId}
                        showAvailabilityMessage onStarted={handleClockStarted} />
                    ) : (
                      <div className="flex items-center gap-3 rounded-[18px] border border-teal-100 bg-teal-50 p-4">
                        <Play className="h-6 w-6 shrink-0 text-teal-700" aria-hidden="true" />
                        <p className="text-sm font-semibold text-slate-800">Ohne Uhr gestartet. Ihr könnt direkt spielen.</p>
                      </div>
                    )}
                  </>
                )}
              </section>
            );
            if (key === "finish") return <TrainingClosingCheck
              sessionId={props.sessionId}
              players={displayPlayers}
              presentIds={draftPresentIds}
              onReadyChange={setCloseCheckReady}
              beforeResult
              teamChangedChoice={teamChangedChoice}
              savedAnswers={closingAnswers}
              onAnswersChange={setClosingAnswers}
              onTeamChangedChoice={value => {
                setTeamChangedChoice(value);
                try { window.localStorage.setItem("strikr-teams-changed-" + props.sessionId, value); }
                catch { /* Optional progress. */ }
              }}
            />;
            if (key === "recheck") return <section className="space-y-3">
              <p className="rounded-xl bg-teal-50 p-3 text-sm leading-6 text-slate-700">
                Prüfe die Teams und passe sie bei Bedarf an. Danach Aufstellung bestätigen.
              </p>
              {renderTeams()}
            </section>;
            if (key === "photo" && !isTournamentMode && !hasResult) return (
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-[11px] font-black uppercase tracking-[0.15em] text-teal-700">Optional</div>
                <h3 className="mt-2 text-lg font-black text-slate-950">Habt ihr ein Siegerfoto gemacht?</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Du kannst es jetzt auswählen oder fotografieren. strikr speichert es nach dem Ergebnis automatisch beim Siegerteam.
                  Bei einem Unentschieden ist kein Siegerfoto erforderlich.
                </p>
                <input type="file" accept="image/*"
                  aria-label="Siegerfoto auswählen"
                  onChange={event => {
                    const file = event.target.files?.[0] ?? null;
                    event.target.value = "";
                    if (file && file.type.startsWith("image/") && file.size <= 20 * 1024 * 1024) {
                      setStagedPhotoFile(file);
                      setPhotoUploadWarning("");
                      setPilotPhotoSkipped(false);
                    } else if (file) {
                      setPhotoUploadWarning("Bitte ein Foto mit maximal 20 MB auswählen.");
                    }
                  }}
                  className="mt-5 block w-full text-sm text-slate-700 file:mr-3 file:rounded-xl file:border-0 file:bg-slate-950 file:px-4 file:py-3 file:font-black file:text-white" />
                {stagedPhotoPreview ? <div className="mt-4 space-y-2">
                  <img src={stagedPhotoPreview} alt="Ausgewähltes Siegerfoto" className="max-h-64 w-full rounded-xl bg-slate-100 object-contain" />
                  <p className="text-xs font-semibold text-teal-700">✓ Foto ausgewählt – wird nach dem Ergebnis hochgeladen.</p>
                  <button type="button" onClick={() => setStagedPhotoFile(null)} className="text-xs font-bold text-slate-600 underline underline-offset-2">Foto entfernen</button>
                </div> : null}
                {photoUploadWarning ? <p role="alert" className="mt-3 text-xs font-bold text-rose-700">{photoUploadWarning}</p> : null}
                <p className="mt-4 text-xs text-slate-500">Kein Foto? Einfach unten auf Weiter tippen.</p>
              </section>
            );
                        if (key === "attendance") return renderAttendance();
            if (key === "mode") return <div className="space-y-3">
              <h3 className="text-base font-black text-slate-950">Wie wollt ihr spielen?</h3>
              <div className={`rounded-xl border-2 bg-white p-3 ${!isTournamentMode ? "border-teal-500" : "border-slate-200"}`}>
                <div className="flex items-center justify-between"><span className="text-sm font-bold">⚽ Normales Spiel</span><span className="text-xs font-bold text-teal-700">{!isTournamentMode ? "✓ Ausgewählt" : "Nicht ausgewählt"}</span></div>
                <p className="mt-1 text-xs text-slate-500">Zwei Teams, Spiele und Ergebnisse</p>
              </div>
              <div className={`rounded-xl border-2 bg-white p-3 ${isTournamentMode ? "border-teal-500" : "border-slate-200"}`}>
                <div className="flex items-center justify-between"><span className="text-sm font-bold">🏆 Turniermodus</span><span className="text-xs font-bold text-teal-700">{isTournamentMode ? "✓ Ausgewählt" : "Optional"}</span></div>
                <p className="mt-1 text-xs text-slate-500">Mehrere Teams, Spielplan und Turniertabelle</p>
                {!isTournamentMode && hasResult ? <p className="mt-2 text-xs font-semibold text-amber-700">Wechsel gesperrt: Ergebnisse sind bereits erfasst.</p> : null}
                {!isTournamentMode && !hasResult ? (props.initialIsPro === true ? (
                  configuringTournament ? (
                    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                      <button type="button" onClick={() => { setConfiguringTournament(false); setSetupWizardReady(false); setupWizardRef.current = null; }}
                        className="text-xs font-bold text-slate-600 underline underline-offset-2">
                        ← Zur normalen Spielauswahl
                      </button>
                      <SessionTournamentCard sessionId={props.sessionId} enabled={false} isAdmin={isAdmin}
                        presentCount={presentPlayers.length} hasNormalResult={false}
                        onActivated={() => { setConfiguringTournament(false); setPilotStep("result"); setTournamentWizardStage("teams"); router.refresh(); }}
                        wizardControl={setupWizardRef} onWizardReady={setSetupWizardReady} />
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfiguringTournament(true)}
                      className="mt-4 min-h-12 w-full rounded-xl border border-teal-200 bg-teal-50 px-4 text-sm font-black text-teal-900 transition hover:bg-teal-100">
                      Turnier einrichten →
                    </button>
                  )
                ) : <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50 p-3"><div className="text-sm font-black text-violet-900">🔒 Turniermodus mit PRO</div><p className="mt-1 text-xs text-violet-800">Free enthält ein Spiel pro Training. Der Turniermodus mit mehreren Spielen ist mit PRO verfügbar.</p><button type="button" onClick={() => setShowProInfo(true)} className="mt-2 inline-flex text-xs font-bold text-violet-900 underline underline-offset-2">PRO-Funktionen ansehen →</button></div>) : null}
              </div>
            </div>;
                        if (key === "teams") return renderTeams();
            if (key === "result") return isTournamentMode
              ? <SessionTournamentCard sessionId={props.sessionId} enabled={true} isAdmin={isAdmin} presentCount={presentPlayers.length} hasNormalResult={false} onActivated={() => router.refresh()} tournamentWizardControl={tournamentWizardRef} onTournamentWizardChange={(stage, ready) => { setTournamentWizardStage(stage); setTournamentTeamsReady(ready); }} onFinalized={() => { setPilotStep("photo"); router.refresh(); }} />
              : <div className="space-y-3">
                {photoUploadWorking ? <p role="status" className="rounded-xl bg-cyan-50 p-3 text-sm font-bold text-cyan-900">Siegerfoto wird gespeichert …</p> : null}
                {photoUploadWarning ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
                  {photoUploadWarning}
                  {hasResult && stagedPhotoFile && dayWinnerSide ? (
                    <span className="mt-2 flex flex-wrap gap-3">
                      <button type="button" onClick={() => { void retryPilotPhotoUpload(); }} className="font-bold underline">Foto erneut hochladen</button>
                      <button type="button" onClick={() => setStagedPhotoFile(null)} className="font-bold underline">Ohne Foto abschließen</button>
                    </span>
                  ) : null}
                </p> : null}
                {pilotFinalizingResult && !photoUploadWarning ? <p role="status" className="rounded-xl bg-teal-50 p-3 text-sm font-bold text-teal-900">
                  {stagedPhotoFile && dayWinnerSide ? "Ergebnis gespeichert. Siegerfoto wird gesichert …" : "Ergebnis gespeichert. Training wird abgeschlossen …"}
                </p> : null}
                {renderResult()}
              </div>;
            if (key === "photo") return isTournamentMode && session.tournament_completed_at
              ? <SessionWinnerPhotoCard sessionId={props.sessionId} hasResult={hasResult} saving={saving} photoBusy={photoBusy} collapsed={false} canUploadWinnerPhoto={canUploadWinnerPhoto} winnerPhotoUrl={winnerPhotoUrl} hasWinnerPhoto={hasWinnerPhoto} winnerPhotoInputRef={winnerPhotoInputRef} onWinnerPhotoUpload={handleWinnerPhotoUpload} onWinnerPhotoDelete={handleWinnerPhotoDelete} onToggleCollapsed={() => setWinnerPhotoCollapsed(prev => !prev)} title={t("sessionDetail.winnerPhoto")} />
              : <div className="space-y-3">{hasResult && dayWinnerSide ? <SessionWinnerPhotoCard sessionId={props.sessionId} hasResult={hasResult} saving={saving} photoBusy={photoBusy} collapsed={false} canUploadWinnerPhoto={canUploadWinnerPhoto} winnerPhotoUrl={winnerPhotoUrl} hasWinnerPhoto={hasWinnerPhoto} winnerPhotoInputRef={winnerPhotoInputRef} onWinnerPhotoUpload={handleWinnerPhotoUpload} onWinnerPhotoDelete={handleWinnerPhotoDelete} onToggleCollapsed={() => {}} title={t("sessionDetail.winnerPhoto")} /> : <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{hasResult ? "Unentschieden: Kein Siegerfoto nötig. Du kannst das Training abschließen." : "Bitte zuerst ein Ergebnis mit Sieger erfassen."}</p>}</div>;
            if (key === "winner") return <TournamentWinnerCard sessionId={props.sessionId} photoUrl={winnerPhotoUrl} pilotStoryEnabled={props.initialClubId === "12f0d9fe-9a79-4ea9-b8e9-c9d2cbba7c60"} onBack={() => setPilotStep("result")} />;
            if (key === "check") return <TrainingClosingCheck sessionId={props.sessionId} players={displayPlayers} presentIds={draftPresentIds} onReadyChange={setCloseCheckReady} beforeResult={!isTournamentMode} savedAnswers={closingAnswers} onAnswersChange={setClosingAnswers} />;
            return null;
          };
          const nextDisabled =
            (selected === "attendance" && (attendanceDirty || presentPlayers.length < 2 || savingPresence)) ||
            (selected === "mode" && !isTournamentMode && configuringTournament && !setupWizardReady) ||
            (selected === "teams" && !isTournamentMode && (!teamsComplete || !teamsConfirmed || saving || savingTeams)) ||
            (selected === "finish" && (teamChangedChoice === null || !closeCheckReady)) ||
            (selected === "recheck" && (!teamsComplete || !teamsConfirmed || savingTeams)) ||
            (selected === "result" && isTournamentMode && (tournamentWizardStage === "teams" ? !tournamentTeamsReady : !session.tournament_completed_at)) ||
            (selected === "photo" && isTournamentMode && !session.tournament_completed_at) ||
            (selected === "check" && !closeCheckReady);
          const helperText = selected === "settings"
            ? "Prüfe kurz eure Einstellungen. Wenn alles passt, geht es direkt weiter."
            : selected === "attendance"
              ? "Markiere die tatsächlich anwesenden Spieler und speichere die Auswahl."
              : selected === "mode"
                ? "Wählt ein normales Spiel oder richtet bei Bedarf ein Turnier ein."
                : selected === "teams" || selected === "recheck"
                  ? "Erstelle ausgeglichene Teams, passe sie bei Bedarf an und bestätige die Aufstellung."
                  : selected === "timer"
                    ? "Die Spieluhr ist optional. Ohne Uhr direkt starten oder die Spielzeit einstellen."
                    : selected === "live"
                      ? "Das Training läuft. Wenn ihr fertig seid, schließe die Einheit mit dem Button unten ab."
                      : selected === "finish"
                        ? "Prüfe Teams, Anwesenheit, Pünktlichkeit und Vorfälle auf dieser Seite."
                        : selected === "photo"
                          ? "Optional: Siegerfoto auswählen. Es wird beim Speichern des Ergebnisses gesichert."
                          : selected === "result"
                            ? "Letzter Schritt: Ergebnis eintragen und speichern. Danach seid ihr fertig."
                            : selected === "check"
                              ? "Prüfe Anwesenheit, Pünktlichkeit und Vorfälle vor dem Ergebnis."
                              : "Deine Siegerkarte ist bereit.";
          const statusHint = selected === "attendance" && (attendanceDirty || presentPlayers.length < 2)
            ? "Mindestens zwei anwesende Spieler auswählen und offene Änderungen speichern."
            : selected === "teams" && !teamsComplete
              ? "Erstelle zuerst beide Teams vollständig."
              : selected === "teams" && !teamsConfirmed
                ? "Bestätige die Aufstellung in der Teamansicht."
                : selected === "result" && !isTournamentMode && !hasResult
                  ? "Ergebnis speichern – danach endet das Training automatisch."
                  : selected === "result" && isTournamentMode && tournamentWizardStage === "games" && !session.tournament_completed_at
                    ? "Beende zuerst das Turnier."
                    : null;
          const nextStep = steps[selectedIndex + 1];
          const nextLabel = selected === "check" ? (isTournamentMode ? "Training abschließen ✓" : "Weiter zum Ergebnis →")
            : selected === "live" ? "Training abschließen →"
            : selected === "finish" ? (teamChangedChoice === "yes" ? "Abschluss geprüft · Teams korrigieren →" : "Abschluss geprüft · Foto wählen →")
            : selected === "recheck" ? "Teams passen · Foto auswählen →"
            : selected === "photo" && !isTournamentMode ? "Weiter zum Ergebnis →"
            : selected === "timer" ? "Ohne Spieluhr starten →"
            : selected === "settings" ? "Passt · Anwesenheit prüfen →"
            : selected === "mode" && !isTournamentMode
            ? (configuringTournament ? (setupWizardRef.current?.label ?? "Turnier einrichten →") : "Normal spielen · Teams erstellen →")
            : selected === "result" && isTournamentMode && tournamentWizardStage === "teams"
              ? "Teams bestätigt · Turnier starten →"
              : selected === "attendance" ? "Anwesenheit passt · weiter →"
              : !nextStep ? "Training abschließen ✓"
              : selected === "photo" ? "Weiter zur Siegerkarte →"
              : selected === "result" && !isTournamentMode ? "Ergebnis gespeichert · weiter →"
              : "Weiter →";
          return (
            <TrainingSessionWizard
              steps={steps}
              selectedIndex={selectedIndex}
              completed={trainingCompleted}
              fullscreen
              onClose={leaveTrainingWizard}
              overlayContent={sessionEndModal}
              helperText={statusHint}
              nextDisabled={nextDisabled}
              nextLabel={nextLabel}
              hideNext={trainingCompleted || selected === "timer" || (!isTournamentMode && selected === "result")}
              onSelect={(index) => { setPilotStep(steps[index].key); setWizardManualSelection(true); }}
              onBack={() => {
                if (selectedIndex > 0) {
                  setPilotStep(steps[selectedIndex - 1].key);
                  setWizardManualSelection(true);
                }
              }}
              onNext={async () => {
                if (trainingCompleted || nextDisabled) return;
                if (selected === "settings") {
                  setSettingsReviewed(true);
                  setPilotStep("attendance");
                  setWizardManualSelection(true);
                  return;
                }
                if (selected === "attendance") {
                  setAttendanceRosterSignature(currentAttendanceSignature);
                  setAttendanceReviewed(true);
                  setPilotStep("mode");
                  setWizardManualSelection(true);
                  return;
                }
                if (selected === "mode" && !isTournamentMode) {
                  if (configuringTournament && setupWizardRef.current) setupWizardRef.current.next();
                  else {
                    setNormalModeReviewed(true);
                    setPilotStep("teams");
                    setWizardManualSelection(true);
                  }
                  return;
                }
                if (selected === "result" && isTournamentMode && tournamentWizardStage === "teams") {
                  tournamentWizardRef.current?.next();
                  return;
                }
                if (selected === "timer") {
                  startWithoutClock();
                  return;
                }
                if (selected === "live") {
                  // Cancel any active game-timer alarms before leaving the live screen.
                  window.dispatchEvent(new CustomEvent("strikr:training-timer-stop", { detail: { sessionId: props.sessionId } }));
                  setTrainingEnded(true);
                  try { window.localStorage.setItem("strikr-training-ended-" + props.sessionId, "true"); } catch { /* Optional. */ }
                  setPilotStep("finish");
                  setWizardManualSelection(true);
                  return;
                }
                if (selected === "finish") {
                  setCloseCheckReviewed(true);
                  try { window.localStorage.setItem("strikr-closing-reviewed-" + props.sessionId, "true"); } catch { /* Optional. */ }
                  setPilotStep(teamChangedChoice === "yes" ? "recheck" : "photo");
                  setWizardManualSelection(true);
                  return;
                }
                if (selected === "recheck") {
                  setPilotStep("photo");
                  setWizardManualSelection(true);
                  return;
                }
                if (selected === "check" && !isTournamentMode) {
                  setCloseCheckReviewed(true);
                  try { window.localStorage.setItem("strikr-closing-reviewed-" + props.sessionId, "true"); }
                  catch { /* Optional storage. */ }
                  setPilotStep("result");
                  setWizardManualSelection(true);
                  return;
                }
                if (nextStep) {
                  if (selected === "photo" && !hasWinnerPhoto && !stagedPhotoFile) setPilotPhotoSkipped(true);
                  if (selected === "winner") {
                    setWinnerReviewed(true);
                    try { window.localStorage.setItem("strikr-winner-reviewed-" + props.sessionId, "true"); } catch { /* Optional storage. */ }
                  }
                  setPilotStep(nextStep.key);
                  setWizardManualSelection(true);
                } else {
                  if (selected === "check") {
                    setCloseCheckReviewed(true);
                    try { window.localStorage.setItem("strikr-closing-reviewed-" + props.sessionId, "true"); } catch { /* Optional storage. */ }
                  }
                  if (!hasWinnerPhoto) setPilotPhotoSkipped(true);
                  const recorded = await requestTrainingCompletionTracking();
                  if (!recorded) {
                    setProgressError("Der Trainingsabschluss wurde nicht gespeichert. Bitte erneut versuchen.");
                    return;
                  }
                  setPilotFinished(true);
                  try { window.localStorage.setItem("strikr-training-finished-" + props.initialClubId + "-" + props.sessionId, "true"); } catch { /* Storage is optional. */ }
                  setTrainingWizardOpen(false);
                  setPilotEntryView("overview");
                  setWizardManualSelection(false);
                  setCompletionSummaryOpen(true);
                }
              }}

              beforeContent={<>
                {selected === "result" && !isTournamentMode && !trainingCompleted && session.date >= "2026-11-10" ? (
                  <div className="rounded-xl border border-teal-200 bg-white p-4">
                    <p className="text-sm font-bold text-slate-900">Kein Ergebnis gespielt oder erfasst?</p>
                    <p className="mt-1 text-xs text-slate-600">Du kannst das Training auch ohne Ergebnis abschließen. Die bestätigte Anwesenheit bleibt erhalten.</p>
                    <button type="button" onClick={() => void closePilotTrainingWithoutResult()}
                      disabled={pilotNoScoreClosing || saving || savingTeams || attendanceDirty || presentPlayers.length < 2}
                      className="mt-3 min-h-12 w-full rounded-xl bg-teal-400 px-4 py-3 text-sm font-black text-slate-950 disabled:opacity-50">
                      {pilotNoScoreClosing ? "Abschluss wird gespeichert…" : "Training ohne Ergebnis abschließen ✓"}
                    </button>
                  </div>
                ) : null}
                {pilotAdmin ? (
                  <div className="rounded-xl border border-teal-100 bg-white p-3 shadow-sm">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-slate-700">Ansicht testen</span>
                      <span className="text-[10px] text-slate-500">Vorschau · keine Änderung der Rechte</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {([{ key: "admin", title: "Admin" }, { key: "leader", title: "Trainingsleiter" }] as const).map(option => (
                        <button key={option.key} type="button" aria-pressed={pilotView === option.key}
                          onClick={() => setPilotView(option.key)}
                          className={`min-h-11 rounded-lg border px-3 py-2 text-xs font-bold ${pilotView === option.key
                            ? "border-teal-500 bg-teal-50 text-teal-950" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
                          {option.title}{pilotView === option.key ? " ✓" : ""}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] leading-5 text-slate-500">
                      Vorschau: Einzelstärken werden bei Trainingsleitung ausgeblendet. Berechtigungen vergibt der Club-Admin unter Mitglieder.
                    </p>
                  </div>
                ) : (
                  <p className="rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-600">
                    Trainingsleiteransicht · Spieler-Einzelstärken ausgeblendet.
                  </p>
                )}
                {selected === "photo" && !isTournamentMode && hasResult ? (
                <div className="overflow-hidden rounded-xl bg-slate-950 p-4 text-center text-white">
                  <div className="text-[10px] font-black uppercase tracking-[0.2em] text-teal-300">Spielergebnis</div>
                  <div className="mt-2 text-4xl font-black tabular-nums">{scoreAValue} <span className="text-teal-400">:</span> {scoreBValue}</div>
                  {winnerPhotoUrl ? <img src={winnerPhotoUrl} alt="Siegerfoto" className="mx-auto mt-3 max-h-64 w-full rounded-lg object-contain" /> : null}
                  <button type="button" onClick={() => setShowSessionEndModal(true)} className="mt-3 rounded-lg bg-teal-400 px-4 py-2.5 text-sm font-bold text-slate-950">
                    {hasWinnerPhoto ? "Ergebnis und Siegerfoto teilen ↗" : "Ergebnis teilen ↗"}
                  </button>
                </div>
              ) : null}
              </>}
            >
              {err ? <NoticeCard tone="error">{err}</NoticeCard> : null}
              {renderStep(selected)}
              {selected === "photo" && !isTournamentMode && showMvpSection ? (
                <details className="rounded-xl border border-slate-200 bg-white p-3">
                  <summary className="cursor-pointer text-sm font-bold text-slate-900">⭐ MVP-Abstimmung ansehen</summary>
                  <div className="mt-3">{renderMvp()}</div>
                </details>
              ) : null}
            </TrainingSessionWizard>
          );
        })()) : (
        <>
        {renderWorkflowSection("attendance", renderAttendance())}

        {isTrainingSession ? (
          <SessionTournamentCard
            sessionId={props.sessionId}
            enabled={isTournamentMode}
            isAdmin={isAdmin}
            presentCount={presentPlayers.length}
            hasNormalResult={hasResult && !isTournamentMode}
            onActivated={() => router.refresh()}
          />
        ) : null}

        {!isTournamentMode && allowTeams ? renderWorkflowSection("teams", renderTeams()) : null}
        {!isTournamentMode && hasResult && props.initialIsClubAdmin === true ? (
          <SessionCompletedTeamCorrection
            sessionId={props.sessionId}
            teamA={displayTeamA}
            teamB={displayTeamB}
          />
        ) : null}

        {!isTournamentMode && isTrainingSession && !hasResult ? (
          <SessionGameTimerLoader sessionId={props.sessionId} />
        ) : null}

        {!isTournamentMode && allowResult ? renderWorkflowSection("result", renderResult()) : null}
        {!isTournamentMode && allowWinnerPhoto
          ? renderWorkflowSection("photo", renderWinnerPhoto())
          : null}

        {isTournamentMode && session.tournament_completed_at && isAdmin ? (
          <SessionWinnerPhotoCard
            sessionId={props.sessionId}
            hasResult={hasResult}
            saving={saving}
            photoBusy={photoBusy}
            collapsed={winnerPhotoCollapsed}
            canUploadWinnerPhoto={canUploadWinnerPhoto}
            winnerPhotoUrl={winnerPhotoUrl}
            hasWinnerPhoto={hasWinnerPhoto}
            winnerPhotoInputRef={winnerPhotoInputRef}
            onWinnerPhotoUpload={handleWinnerPhotoUpload}
            onWinnerPhotoDelete={handleWinnerPhotoDelete}
            onToggleCollapsed={() => setWinnerPhotoCollapsed((prev) => !prev)}
            title={t("sessionDetail.winnerPhoto")}
          />
        ) : null}

        {!isTournamentMode && hasResult && !dayWinnerSide ? (
          <NoticeCard tone="default">
            {t("sessionDetail.noDayWinner", { scoreA: scoreAValue, scoreB: scoreBValue })}
          </NoticeCard>
        ) : null}

        {!isTournamentMode && showMvpSection ? renderWorkflowSection("mvp", renderMvp()) : null}

        {!isTournamentMode && isTrainingSession && hasResult && !activeSection ? (
          <NoticeCard tone="default">
            {t("sessionDetail.savedMoreGames")}
          </NoticeCard>
        ) : null}

        {isEventSession ? (
          <NoticeCard tone="default">
            {t("sessionDetail.eventMode")}
          </NoticeCard>
        ) : null}
        </>
        )}
        {pilotEntryView === "data" && isAdmin && isTrainingSession ? (
          <button type="button" onClick={() => { setPilotView("admin"); setPilotEntryView("overview"); }}
            className="sticky bottom-4 z-10 mx-auto block rounded-full border border-teal-300 bg-slate-950 px-5 py-3 text-sm font-black text-white shadow-xl">
            ← Zur Trainingsauswahl
          </button>
        ) : null}
      </div>

      {balanceOverlayOpen && trainingWizardOpen && !playerPreview && typeof document !== "undefined" ? createPortal(
        <PilotTeamBalanceOverlay
          teamA={displayTeamA}
          teamB={displayTeamB}
          generationRunId={teamGenerationRunId}
          scoreOptions={{ useStrength: clubSettings?.use_strength ?? true, useCategories: clubSettings?.use_categories ?? true, balanceCategories: props.initialBalanceCategories ?? [] }}
          teamBalancePercent={!pilotAdmin ? serverTeamAggregate : null}
          showStrengthNumbers={pilotAdmin && pilotView === "admin"}
          generating={balanceGenerating}
          saving={balanceSaving}
          error={balanceError}
          onAccept={() => { void acceptPilotTeams(); }}
          onRegenerate={() => { void runPilotTeamGeneration(); }}
          onManual={() => { setBalanceOverlayOpen(false); setPilotManualTeamsOpen(true); }}
          onClose={() => setBalanceOverlayOpen(false)}
        />,
        document.body
      ) : null}
      {showProInfo && typeof document !== "undefined" ? createPortal(
        <div className="fixed inset-0 z-[10050] flex items-center justify-center px-4 py-6">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" aria-hidden="true"
            onClick={() => setShowProInfo(false)} />
          <div role="dialog" aria-modal="true" aria-labelledby="strikr-pro-dialog-title"
            className="relative w-full max-w-[420px] rounded-[26px] border border-violet-200 bg-white p-6 text-slate-950 shadow-[0_30px_90px_rgba(0,0,0,.45)]">
            <div className="inline-flex rounded-full bg-violet-100 px-3 py-1.5 text-xs font-black text-violet-800">strikr PRO</div>
            <h2 id="strikr-pro-dialog-title" className="mt-4 text-2xl font-black tracking-tight">Mehr Möglichkeiten für euer Team</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Der Turniermodus mit mehreren Teams, Spielplan und Live-Tabelle ist in strikr PRO enthalten.
              Im kostenlosen Tarif könnt ihr weiterhin normale Trainings und faire Teams nutzen.
            </p>
            <p className="mt-3 rounded-xl bg-violet-50 p-3 text-sm font-bold text-violet-800">
              Du bleibst hier im Wizard. Dein Training bleibt unverändert.
            </p>
            <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50 p-3 text-violet-950"><p className="text-2xl font-black">49,99 € <span className="text-sm">/ Jahr</span></p><p className="text-sm font-black">Für die ganze Mannschaft. Nicht pro Spieler.</p></div>
            <button type="button" onClick={() => setShowProInfo(false)}
              className="mt-5 min-h-12 w-full rounded-xl bg-slate-950 px-5 py-3 text-sm font-black text-white hover:bg-slate-800">
              Verstanden · zurück zum Training
            </button>
          </div>
        </div>,
        document.body
      ) : null}
      {!(trainingWizardOpen && isAdmin && isTrainingSession && !playerPreview) ? sessionEndModal : null}
      {completionSummaryOpen && (isTournamentMode || !hasSavedNormalResult || !allowResult) ? <TrainingCompletionSummary sessionId={props.sessionId} attendance={presentPlayers.length} tournament={isTournamentMode} photoUrl={winnerPhotoUrl} pilotStoryEnabled={props.initialClubId === "12f0d9fe-9a79-4ea9-b8e9-c9d2cbba7c60"} onClose={()=>setCompletionSummaryOpen(false)} onHome={()=>{setCompletionSummaryOpen(false);router.push("/home");}}/> : null}
    </>
  );
}
