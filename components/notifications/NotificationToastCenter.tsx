"use client";

import BadgeUnlockMoment from "@/components/badges/BadgeUnlockMoment";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import MvpShareImage from "@/components/share/mvp-share/MvpShareImage";
import type { LeaderboardEntry as ShareLeaderboardEntry } from "@/components/share/mvp-share/mvp-share.types";
import { preloadMvpShareImage, shareMvpResult } from "@/lib/share/mvp-share";
import { useI18n } from "@/components/i18n/I18nProvider";

type PayloadLeaderboardEntry = {
  playerId: number;
  name: string;
  votes: number;
  mvpCount?: number;
};

type PayloadWinnerEntry = {
  playerId: number;
  name: string;
  votes: number;
  mvpCount?: number;
};

type BadgeUpgrade = {
  playerId: number;
  playerName: string;
  previousMvpCount: number;
  newMvpCount: number;
};

type NotificationPayload = {
  badgeKey?: string;
  seasonYear?: string | null;
  scope?: string;
  sessionId?: number;
  clubName?: string;
  clubLogoUrl?: string | null;
  winnerName?: string;
  isWinner?: boolean;
  shareImageUrl?: string | null;
  sessionHref?: string | null;
  leaderboard?: PayloadLeaderboardEntry[];
  winners?: PayloadWinnerEntry[];
  badgeUpgrade?: BadgeUpgrade | null;
};

type NotificationItem = {
  id: number;
  type: string;
  title: string;
  body: string | null;
  cta_href: string | null;
  cta_label: string | null;
  payload: NotificationPayload | null;
  created_at: string;
  seen_at: string | null;
};

function getTypeLabel(type: string, t: ReturnType<typeof useI18n>["t"]) {
  switch (type) {
    case "badge_awarded":
      return "Badge";
    case "mvp_winner":
      return "MVP";
    case "mvp_result":
      return t("toast.mvpResult");
    default:
      return "Info";
  }
}

function formatRelativeTime(dateString: string, t: ReturnType<typeof useI18n>["t"]) {
  const date = new Date(dateString);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 1000 / 60);

  if (diffMin < 1) return t("toast.justNow");
  if (diffMin < 60) return t("toast.minutesAgo", { count: diffMin });

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return t("toast.hoursAgo", { count: diffHours });

  const diffDays = Math.floor(diffHours / 24);
  return diffDays === 1 ? t("toast.dayAgo") : t("toast.daysAgo", { count: diffDays });
}

function isMvpNotification(notification: NotificationItem) {
  return notification.type === "mvp_winner" || notification.type === "mvp_result";
}

function safeNumber(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function getBadgeLabel(count: number, t: ReturnType<typeof useI18n>["t"]) {
  if (count >= 10) return "GOAT";
  if (count >= 7) return "Gold";
  if (count >= 5) return t("toast.silver");
  if (count >= 3) return "Bronze";
  return t("toast.tin");
}

function getBadgeKey(count: number) {
  if (count >= 10) return "goat";
  if (count >= 7) return "gold";
  if (count >= 5) return "silber";
  if (count >= 3) return "bronze";
  return "blech";
}

function toAbsoluteAssetUrl(url: string | null | undefined) {
  if (!url) return null;

  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:")
  ) {
    return url;
  }

  if (typeof window === "undefined") {
    return url;
  }

  return new URL(url, window.location.origin).toString();
}

function toShareEntry(
  entry: PayloadLeaderboardEntry | PayloadWinnerEntry,
  badgeUpgrade: BadgeUpgrade | null | undefined,
  t: ReturnType<typeof useI18n>["t"]
): ShareLeaderboardEntry {
  const fallbackCurrent = Math.max(safeNumber(entry.mvpCount), 1);

  const current =
    badgeUpgrade?.playerId === entry.playerId
      ? Math.max(safeNumber(badgeUpgrade.newMvpCount), fallbackCurrent)
      : fallbackCurrent;

  const previous =
    badgeUpgrade?.playerId === entry.playerId
      ? Math.max(safeNumber(badgeUpgrade.previousMvpCount), 0)
      : Math.max(current - 1, 0);

  const label = getBadgeLabel(current, t);

  return {
    playerId: entry.playerId,
    name: entry.name,
    votes: entry.votes,
    previous,
    current,
    badgeLabel: label,
    earnedBadgeText: `${label} strikr badge`,
  };
}

function normalizeName(value: string | null | undefined) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function pickNotificationWinnerSource(
  payload: NotificationPayload,
  isWinnerNotification: boolean
) {
  const winners = payload.winners ?? [];
  const leaderboard = payload.leaderboard ?? [];
  const allCandidates = [...winners, ...leaderboard];

  if (allCandidates.length === 0) return null;

  if (!isWinnerNotification) {
    return winners[0] ?? leaderboard[0] ?? null;
  }

  const badgePlayerId = payload.badgeUpgrade?.playerId ?? null;

  if (badgePlayerId !== null) {
    const byBadgePlayer = allCandidates.find(
      (entry) => entry.playerId === badgePlayerId
    );

    if (byBadgePlayer) return byBadgePlayer;
  }

  const payloadWinnerName = normalizeName(payload.winnerName);

  if (payloadWinnerName) {
    const byWinnerName = allCandidates.find(
      (entry) => normalizeName(entry.name) === payloadWinnerName
    );

    if (byWinnerName) return byWinnerName;
  }

  return winners[0] ?? leaderboard[0] ?? null;
}

function buildShareData(notification: NotificationItem, t: ReturnType<typeof useI18n>["t"]) {
  const payload = notification.payload;
  if (!payload) return null;

  const isWinner = payload.isWinner === true;
  const winnerSource = pickNotificationWinnerSource(payload, isWinner);
  if (!winnerSource) return null;

  const winners = (payload.winners ?? [winnerSource]).map((entry) =>
    toShareEntry(
      entry,
      payload.badgeUpgrade?.playerId === entry.playerId
        ? payload.badgeUpgrade
        : null,
      t
    )
  );

  const leaderboard = (payload.leaderboard ?? [winnerSource]).map((entry) =>
    toShareEntry(
      entry,
      payload.badgeUpgrade?.playerId === entry.playerId
        ? payload.badgeUpgrade
        : null,
      t
    )
  );

  const winnerBadgeUpgrade =
    payload.badgeUpgrade?.playerId === winnerSource.playerId
      ? payload.badgeUpgrade
      : null;

  const winner = toShareEntry(winnerSource, winnerBadgeUpgrade, t);
  const badgeKey = getBadgeKey(winner.current);
  const strikrLogoUrl =
    toAbsoluteAssetUrl("/brand/strikr-mark.png") ?? "/brand/strikr-mark.png";

  return {
    mode: isWinner ? "winner" : "team",
    clubName: payload.clubName ?? t("toast.team"),
    sessionDateLabel: t("toast.mvpResult"),
    strikrLogoUrl,
    clubLogoUrl: toAbsoluteAssetUrl(payload.clubLogoUrl) ?? strikrLogoUrl,
    badgeImageUrl:
      toAbsoluteAssetUrl(`/badges/hero/${badgeKey}.webp`) ??
      `/badges/hero/${badgeKey}.webp`,
    winner,
    winners,
    leaderboard,
  } as const;
}

function getDisplayText(notification: NotificationItem, t: ReturnType<typeof useI18n>["t"]) {
  const payload = notification.payload;
  const shareData = buildShareData(notification, t);
  const badgeLabel = shareData ? getBadgeLabel(shareData.winner.current, t) : null;
  const winnerName =
    payload?.winnerName ?? payload?.winners?.[0]?.name ?? payload?.leaderboard?.[0]?.name;

  if (notification.type === "mvp_winner") {
    return {
      title: t("toast.winnerTitle"),
      body: badgeLabel
        ? t("toast.badgeUnlocked", { badge: badgeLabel })
        : t("toast.cardReady"),
      cta: t("toast.share"),
    };
  }

  if (notification.type === "mvp_result") {
    return {
      title: winnerName ? t("toast.resultWinner", { name: winnerName }) : t("toast.resultReadyTitle"),
      body: badgeLabel
        ? t("toast.badgeUnlockedShort", { badge: badgeLabel })
        : t("toast.resultReady"),
      cta: t("toast.viewResult"),
    };
  }

  return {
    title: notification.title,
    body: notification.body,
    cta: notification.cta_label,
  };
}

export function NotificationToastCenter() {
  const { t } = useI18n();
  const pathname = usePathname();
  const shareRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const dismissedIdsRef = useRef<Set<number>>(new Set());
  const loadRequestRef = useRef(0);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyIds, setBusyIds] = useState<number[]>([]);
  const [errorById, setErrorById] = useState<Record<number, string>>({});

  async function loadNotifications() {
    const requestId = ++loadRequestRef.current;

    try {
      const res = await fetch("/api/notifications/unseen", {
        method: "GET",
        cache: "no-store",
      });

      if (!res.ok || requestId !== loadRequestRef.current) return;

      const json = (await res.json()) as {
        notifications?: NotificationItem[];
      };

      const dismissedIds = dismissedIdsRef.current;

      setNotifications(
        (json.notifications ?? []).filter(
          (notification) => !dismissedIds.has(notification.id),
        ),
      );
    } catch {
      // bewusst still
    } finally {
      if (requestId === loadRequestRef.current) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    void loadNotifications();
  }, [pathname]);

  useEffect(() => {
    function handleFocus() {
      void loadNotifications();
    }

    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  useEffect(() => {
    for (const notification of notifications) {
      if (!isMvpNotification(notification)) continue;

      const sessionId = notification.payload?.sessionId;
      const shareImageUrl = notification.payload?.shareImageUrl;
      const isWinner = notification.payload?.isWinner === true;

      if (!sessionId || !shareImageUrl) continue;

      void preloadMvpShareImage({
        imageUrl: shareImageUrl,
        fileName: isWinner
          ? `strikr-mvp-winner-${sessionId}.png`
          : `strikr-mvp-result-${sessionId}.png`,
      }).catch(() => {
        // Komfort-Preload. Beim Klick wird es erneut versucht.
      });
    }
  }, [notifications]);

  function hideNotification(id: number) {
    dismissedIdsRef.current.add(id);
    setNotifications((prev) => prev.filter((item) => item.id !== id));
    setErrorById((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function markSeenOnServer(id: number) {
    const res = await fetch(`/api/notifications/${id}/seen`, {
      method: "POST",
      keepalive: true,
    });

    if (!res.ok) {
      throw new Error(`Notification ${id} could not be marked as seen.`);
    }
  }

  async function markSeen(id: number) {
    await markSeenOnServer(id);
    hideNotification(id);
  }

  async function dismissNotification(id: number) {
    // Sofort ausblenden. Ein paralleler Reload darf die Notification
    // in dieser App-Sitzung danach nicht wieder einblenden.
    hideNotification(id);

    try {
      await markSeenOnServer(id);
    } catch (error) {
      console.error("Notification dismiss could not be persisted", error);
    }
  }

  async function handleCta(notification: NotificationItem) {
    const isMvp = isMvpNotification(notification);
    const isWinner = notification.payload?.isWinner === true;

    setBusyIds((prev) => [...prev, notification.id]);
    setErrorById((prev) => {
      const next = { ...prev };
      delete next[notification.id];
      return next;
    });

    try {
      if (isMvp) {
        const element = shareRefs.current[notification.id];

        if (!element) {
          throw new Error(t("toast.shareNotReady"));
        }

        const shareData = buildShareData(notification, t);
        const sessionId = notification.payload?.sessionId ?? null;
        const playerSpecificWinnerImageUrl =
          isWinner && sessionId && shareData?.winner.playerId
            ? `/api/share/mvp/${sessionId}/image?variant=winner&playerId=${shareData.winner.playerId}`
            : null;

        await shareMvpResult({
          element,
          // Winner-Card bei Gleichstand serverseitig, aber eindeutig per playerId rendern.
          // Dadurch bleiben Bilder/Badges stabil und Chris bekommt trotzdem Chris.
          imageUrl: playerSpecificWinnerImageUrl ?? notification.payload?.shareImageUrl ?? undefined,
          fileName: isWinner
            ? `strikr-mvp-winner-${notification.payload?.sessionId ?? notification.id}.png`
            : `strikr-mvp-result-${notification.payload?.sessionId ?? notification.id}.png`,
          title: isWinner ? t("toast.shareWinnerTitle") : t("toast.mvpResult"),
          text: isWinner
            ? t("toast.shareWinnerText")
            : t("toast.shareResultText"),
        });

        await markSeen(notification.id);
        return;
      }

      if (notification.cta_href) {
        await markSeen(notification.id);
        window.location.href = notification.cta_href;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setErrorById((prev) => ({
        ...prev,
        [notification.id]: t("toast.shareError"),
      }));
    } finally {
      setBusyIds((prev) => prev.filter((item) => item !== notification.id));
    }
  }

  const visibleNotifications = notifications.slice(0, 1);
  const queuedCount = Math.max(notifications.length - 1, 0);

  if (loading || visibleNotifications.length === 0) {
    return null;
  }

  const badgeNotification = visibleNotifications[0];
  if (badgeNotification.type === "badge_unlocked" && badgeNotification.payload?.scope === "season" && badgeNotification.payload.badgeKey) {
    return <BadgeUnlockMoment key={badgeNotification.id} badgeKey={badgeNotification.payload.badgeKey} title={badgeNotification.title} description={badgeNotification.body} seasonYear={badgeNotification.payload.seasonYear ?? null} remaining={queuedCount} onClose={() => void dismissNotification(badgeNotification.id)} onView={() => void handleCta(badgeNotification)} />;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-[70] flex flex-col items-center px-3 sm:top-[calc(5rem+env(safe-area-inset-top))] sm:px-4">
      {visibleNotifications.map((notification) => {
        const isBusy = busyIds.includes(notification.id);
        const isMvp = isMvpNotification(notification);
        const payload = notification.payload;
        const isWinner = payload?.isWinner === true;
        const shareData = isMvp ? buildShareData(notification, t) : null;
        const display = getDisplayText(notification, t);
        const toneIcon = isMvp ? (isWinner ? "⭐" : "🏅") : "•";

        return (
          <div
            key={notification.id}
            className="pointer-events-auto relative w-full max-w-[21rem] overflow-hidden rounded-[20px] border border-white/10 bg-[#020617]/95 shadow-lg backdrop-blur sm:max-w-sm"
          >
            {shareData ? (
              <div
                aria-hidden="true"
                style={{
                  position: "fixed",
                  left: "-10000px",
                  top: 0,
                  pointerEvents: "none",
                }}
              >
                <div
                  ref={(node) => {
                    shareRefs.current[notification.id] = node;
                  }}
                  style={{
                    width: 1080,
                    height: 1920,
                    background: "#020617",
                  }}
                >
                  <MvpShareImage
                    mode={shareData.mode}
                    strikrLogoUrl={shareData.strikrLogoUrl}
                    clubLogoUrl={shareData.clubLogoUrl}
                    clubName={shareData.clubName}
                    sessionDateLabel={shareData.sessionDateLabel}
                    badgeImageUrl={shareData.badgeImageUrl}
                    winner={shareData.winner}
                    winners={shareData.winners}
                    leaderboard={shareData.leaderboard}
                  />
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => void dismissNotification(notification.id)}
              disabled={isBusy}
              className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-xs font-black text-white/65 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              aria-label={t("toast.close")}
            >
              ×
            </button>

            <div className="p-3">
              <div className="flex items-start gap-3 pr-7">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-base">
                  {toneIcon}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white/60">
                      {getTypeLabel(notification.type, t)}
                    </span>
                    <span className="text-[10px] font-semibold text-white/35">
                      {formatRelativeTime(notification.created_at, t)}
                    </span>
                    {queuedCount > 0 ? (
                      <span className="text-[10px] font-semibold text-white/35">
                        {t("toast.queued", { count: queuedCount })}
                      </span>
                    ) : null}
                  </div>

                  <p className="text-[13px] font-black leading-snug text-white">
                    {display.title}
                  </p>

                  {display.body ? (
                    <p className="mt-0.5 line-clamp-2 text-[12px] font-semibold leading-snug text-white/55">
                      {display.body}
                    </p>
                  ) : null}
                </div>
              </div>

              {errorById[notification.id] ? (
                <div className="mt-2 rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-100">
                  {errorById[notification.id]}
                </div>
              ) : null}

              <div className="mt-2 flex flex-col gap-1.5">
                {display.cta ? (
                  <button
                    type="button"
                    onClick={() => void handleCta(notification)}
                    disabled={isBusy}
                    className="inline-flex w-full justify-center rounded-xl bg-white px-3 py-2 text-xs font-black text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isBusy
                      ? isMvp
                        ? t("toast.preparingCard")
                        : t("toast.opening")
                      : display.cta}
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => void dismissNotification(notification.id)}
                  className="mx-auto inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-white/45 transition hover:text-white/80"
                  aria-label={t("toast.close")}
                >
                  <span aria-hidden="true" className="text-sm leading-none">×</span>
                  <span>{t("toast.closeButton")}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}