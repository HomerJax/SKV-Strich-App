"use client";

import { useEffect } from "react";

function getParam(searchParams: URLSearchParams, key: string) {
  const value = searchParams.get(key);
  return value && value.trim() ? value.trim() : null;
}

function sendAnalyticsEvent(endpoint: string, payload: Record<string, unknown>) {
  const body = JSON.stringify(payload);

  if (navigator.sendBeacon) {
    try {
      if (navigator.sendBeacon(endpoint, new Blob([body], { type: "application/json" }))) return;
    } catch { /* use fetch fallback */ }
  }

  void fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // Tracking darf nie UX kaputt machen.
  });
}

export default function LandingPageTracker() {
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);

    const payload = {
      path: window.location.pathname,
      automated_browser: navigator.webdriver === true,
      referrer: document.referrer || null,
      utm_source: getParam(searchParams, "utm_source"),
      utm_medium: getParam(searchParams, "utm_medium"),
      utm_campaign: getParam(searchParams, "utm_campaign"),
      utm_content: getParam(searchParams, "utm_content"),
      utm_term: getParam(searchParams, "utm_term"),
    };

    const visitKey = `strikr-landing-visit-${window.location.pathname}-${new Date()
      .toISOString()
      .slice(0, 10)}`;

    let shouldTrack = true;
    try {
      shouldTrack = !sessionStorage.getItem(visitKey);
      if (shouldTrack) sessionStorage.setItem(visitKey, "1");
    } catch { /* storage may be unavailable in embedded browsers */ }
    if (shouldTrack) sendAnalyticsEvent("/api/analytics/landing-visit", payload);

    // Only the home landing page has the adaptive start buttons and scroll milestones.
    const isHomeLanding = ["/", "/en"].includes(window.location.pathname);
    const sticky = document.querySelector<HTMLElement>("[data-landing-sticky]");
    const heroStart = document.querySelector<HTMLElement>("[data-landing-hero-start]");
    const scrollMilestones = [25, 50, 75, 100];
    const reached = new Set<number>();
    let pendingFrame = 0;
    if (isHomeLanding) {
      const ua = navigator.userAgent;
      const isAndroid = /Android/i.test(ua);
      const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const platform = isAndroid ? "android" : isIOS ? "ios" : "web";
      document.querySelectorAll<HTMLAnchorElement>("a[data-start-team]").forEach((link) => {
        const placement = link.dataset.startTeam;
        if (placement !== "hero" && placement !== "sticky") return;
        if (platform === "android") {
          const store = new URL("https://play.google.com/store/apps/details?id=team.strikr.app");
          const campaign = new URLSearchParams();
          for (const key of ["utm_source", "utm_medium", "utm_campaign"] as const) {
            const value = getParam(searchParams, key);
            if (value && /^[a-zA-Z0-9._-]{1,120}$/.test(value)) campaign.set(key, value);
          }
          if (campaign.size) store.searchParams.set("referrer", campaign.toString());
          link.href = store.toString();
        } else if (platform === "ios") {
          link.href = "https://apps.apple.com/de/app/strikr-team-training/id6789918875";
        }
        link.dataset.analyticsEvent = `landing_${placement}_start_${platform}_click`;
      });
    }
    function trackScroll() {
      pendingFrame = 0;
      if (!isHomeLanding) return;
      if (sticky && heroStart) sticky.hidden = heroStart.getBoundingClientRect().bottom > 0;
      const available = document.documentElement.scrollHeight - window.innerHeight;
      if (available <= 0 || window.scrollY <= 0) return;
      const depth = Math.min(100, (window.scrollY + 2) / available * 100);
      for (const mark of scrollMilestones) {
        if (depth < mark || reached.has(mark)) continue;
        reached.add(mark);
        const key = `${visitKey}-scroll-${mark}`;
        try {
          if (sessionStorage.getItem(key)) continue;
          sessionStorage.setItem(key, "1");
        } catch { /* storage unavailable */ }
        sendAnalyticsEvent("/api/analytics/landing-event", { ...payload, event_name: `landing_scroll_${mark}` });
      }
    }
    function onScroll() {
      if (!pendingFrame) pendingFrame = requestAnimationFrame(trackScroll);
    }
    if (isHomeLanding) {
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      trackScroll();
    }

    function handleClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const trigger = target.closest("[data-analytics-event]");
      if (!(trigger instanceof HTMLElement)) return;

      const eventName = trigger.dataset.analyticsEvent;
      if (!eventName) return;

      sendAnalyticsEvent("/api/analytics/landing-event", {
        ...payload,
        event_name: eventName,
      });
    }

    document.addEventListener("click", handleClick, true);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (pendingFrame) cancelAnimationFrame(pendingFrame);
    };
  }, []);

  return null;
}
