import { redirect } from "next/navigation";
import { canManageClub } from "@/lib/auth/access";
import { requireClub } from "@/lib/auth/guards";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { createAdminClient } from "@/lib/supabase/admin";
import CashboxSetupWizard from "./CashboxSetupWizard";
import { getDuesOrganizationMode } from "@/lib/cashbox/membership-dues";
import { getServerI18n } from "@/lib/i18n/server";
import type { AppLocale } from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/messages";
import { EMPTY_PILOT_CASHBOX, isCashboxPilotClub, parsePilotCashboxStructure } from "@/lib/cashbox/pilot-structure";

type Props = {
  searchParams?: Promise<{ error?: string; module?: string; edit?: string; intro?: string }>;
};

type PlayerRow = {
  id: number;
  user_id: string | null;
  first_name: string | null;
  last_name: string | null;
  nickname: string | null;
  name: string | null;
};

function playerName(player: PlayerRow, locale: AppLocale) {
  return (
    player.nickname?.trim() ||
    [player.first_name, player.last_name].filter(Boolean).join(" ") ||
    player.name ||
    translate(locale, "cashbox.playerFallback", { id: player.id })
  );
}

function errorText(value: string | undefined, locale: AppLocale) {
  if (value === "module") return translate(locale, "cashSetup.errorModule");
  if (value === "price") return translate(locale, "cashSetup.errorPrice");
  if (value === "paypal") return translate(locale, "cashSetup.errorPaypal");
  if (value === "manager") return translate(locale, "cashSetup.errorManager");
  if (value === "accounts") return locale === "en" ? "Please check the accounts: all added entries need a valid name." : "Bitte die Konten prüfen: Hinzugefügte Konten benötigen einen gültigen Namen.";
  if (value === "payments") return locale === "en" ? "Please check the payment links: only official HTTPS PayPal or SumUp destinations are allowed." : "Bitte die Zahlungslinks prüfen: Erlaubt sind nur offizielle HTTPS-Ziele von PayPal oder SumUp.";
  if (value) return translate(locale, "cashSetup.errorGeneric");
  return "";
}

export default async function Page({ searchParams }: Props) {
  const { locale } = await getServerI18n();
  const q = await searchParams;
  const ctx = await requireClub();

  if (!canManageClub({ isPowerUser: ctx.isPowerUser, role: ctx.membership.role })) {
    redirect("/mannschaftskasse");
  }

  // Legacy setup links should not force beer-only clubs through the full cashbox wizard.
  // The full wizard remains available via an explicit module=full entry.
  if (q?.module !== "full" && q?.edit !== "1" && !q?.error) {
    redirect("/mannschaftskasse/bier/einstellungen");
  }

  const admin = createAdminClient();
  const duesMode = q?.intro === "1" ? await getDuesOrganizationMode() : null;
  const cashboxPilot = (await getClubBillingAccess(admin, ctx.clubId)).isPro;
  const [{ data: settings }, { data: playersData }, { data: managersData }, { data: pilotData }] =
    await Promise.all([
      admin
        .from("club_settings")
        .select(
          "cashbox_setup_completed,cashbox_penalties_enabled,cashbox_contributions_enabled,beerkasse_enabled,beerkasse_home_enabled,beerkasse_paypal_url,beerkasse_paypal_me_url,beerkasse_sumup_url,beerkasse_cash_enabled,beerkasse_price_cents",
        )
        .eq("club_id", ctx.clubId)
        .maybeSingle(),
      admin
        .from("players")
        .select("id,user_id,first_name,last_name,nickname,name")
        .eq("club_id", ctx.clubId)
        .eq("is_guest", false)
        .eq("is_active", true)
        .not("user_id", "is", null)
        .order("first_name"),
      admin
        .from("cashbox_managers")
        .select("user_id")
        .eq("club_id", ctx.clubId),
      cashboxPilot
        ? admin.from("cashbox_pilot_structures").select("config").eq("club_id", ctx.clubId).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const managers = new Set(
    (managersData ?? []).map((row) => String(row.user_id)),
  );
  const players = ((playersData ?? []) as PlayerRow[])
    .filter((player) => Boolean(player.user_id))
    .map((player) => ({
      id: player.id,
      userId: player.user_id as string,
      name: playerName(player, locale),
      selected: managers.has(player.user_id as string),
    }));

  return (
    <CashboxSetupWizard
      premiumBeer={true}
      cashboxPilot={cashboxPilot}
      initialPilotStructure={cashboxPilot && pilotData?.config ? parsePilotCashboxStructure(pilotData.config) : EMPTY_PILOT_CASHBOX}
      initialPenaltiesEnabled={settings?.cashbox_penalties_enabled === true}
      initialContributionsEnabled={settings?.cashbox_contributions_enabled === true}
      initialBeerEnabled={settings?.beerkasse_enabled === true}
      initialBeerPrice={((settings?.beerkasse_price_cents ?? 200) / 100)
        .toFixed(2)
        .replace(".", ",")}
      initialPaypalUrl={settings?.beerkasse_paypal_url ?? ""}
      initialPaypalMeUrl={settings?.beerkasse_paypal_me_url ?? ""}
      initialSumupUrl={settings?.beerkasse_sumup_url ?? ""}
      initialCashEnabled={settings?.beerkasse_cash_enabled !== false}
      initialBeerHomeEnabled={settings?.beerkasse_home_enabled === true}
      players={players}
      error={errorText(q?.error, locale)}
      isExistingSetup={settings?.cashbox_setup_completed === true}
      withIntroduction={q?.intro === "1"}
      hasParent={duesMode?.hasParent === true}
      duesCentral={duesMode?.hasParent === true && duesMode.mode === "central"}
    />
  );
}
