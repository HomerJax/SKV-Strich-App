"use client";

import { usePathname } from "next/navigation";

type RouteAwareAppShellProps = {
  children: React.ReactNode;
  header: React.ReactNode;
  achievementTeaser: React.ReactNode;
  authChrome: React.ReactNode;
};

export default function RouteAwareAppShell({
  children,
  header,
  achievementTeaser,
  authChrome,
}: RouteAwareAppShellProps) {
  const pathname = usePathname();
  // The internal QA route deliberately renders without the authenticated app chrome.
  // It remains protected server-side by requirePowerUser() on its page.
  const isMarketingLanding = pathname === "/" || pathname === "/demo/ronald" || pathname === "/demo/praesentation" || pathname === "/power-user/pro-trial-preview" || pathname === "/power-user/season-end-preview" || pathname === "/power-user/onboarding-simulator" || pathname.startsWith("/power-user/onboarding-simulator/") || pathname === "/admin/setup" || pathname === "/club-setup";

  if (isMarketingLanding) {
    return <>{children}</>;
  }

  return (
    <>
      {header}

      <div className="min-h-[100dvh] w-full min-w-0 overflow-x-hidden pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-[calc(3.5rem+env(safe-area-inset-top)+3px)] sm:pt-[calc(4.5rem+env(safe-area-inset-top)+3px)]">
        {achievementTeaser}
        {children}
      </div>

      {authChrome}
    </>
  );
}
